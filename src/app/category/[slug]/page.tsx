import { Metadata } from 'next';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { getAllSnapshotVideos, getTagBySlug, slugifyTag } from '@/lib/videoSnapshot.server';
import { filterAvailableVideos, isVideoSourceAvailable, sanitizeVideoUrl } from '@/lib/video-availability';
import type { Category, Video } from '@/lib/types';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowRight, Film, Sparkles, Users, Construction, Heart } from 'lucide-react';
import Image from 'next/image';
import { notFound, redirect } from 'next/navigation';
import { BrowseHero } from '@/components/BrowseHero';
import { VideoPlayer } from '@/components/VideoPlayer';
import { Skeleton } from '@/components/ui/skeleton';
import { VideoGrid } from '@/components/VideoGrid';
import { CategoryViewTracker } from '@/components/CategoryViewTracker';
import { getCategoryStudyGuide } from '@/lib/category-study-guides';

export const dynamic = 'force-dynamic';

const MOTION_COLLECTIONS = {
    running: {
        title: 'Running Animation Reference Clips: Jogging, Runs & Sprints',
        description: 'Browse running animation reference clips. Compare jogs, runs and sprints frame by frame to study foot contact, stride spacing and push-off.',
        studyLink: { href: '/resources/run-cycle-animation-reference', label: 'Read the frame-by-frame run cycle guide' },
    },
    jumping: {
        title: 'Jump Animation Reference Clips: Takeoff & Landing',
        description: 'Browse jump animation reference clips and study takeoff, airtime and landing frame by frame. Compare anticipation poses and how the body absorbs impact.',
        studyLink: { href: '/resources/body-mechanics-animation-reference', label: 'Study weight and balance in the body mechanics guide' },
    },
};

function getMotionCollection(slug: string) {
    return slug === 'running' || slug === 'jumping' ? MOTION_COLLECTIONS[slug] : undefined;
}

type Props = {
    params: Promise<{ slug: string }>;
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

const serializeVideo = (data: any): Video => {
    const serialized = { ...data };
    if (serialized.createdAt && typeof serialized.createdAt.toMillis === 'function') {
        serialized.createdAt = serialized.createdAt.toMillis();
    }
    return serialized as Video;
};

function getPreviewUrl(url?: string): string | undefined {
    if (!url) return undefined;
    let targetUrl: string | undefined = url.trim();
    if (targetUrl.includes('playlist.m3u8')) {
        targetUrl = targetUrl.replace('playlist.m3u8', 'play_480p.mp4');
    } else if (targetUrl.startsWith('<iframe')) {
        const match = targetUrl.match(/src=["']([^"']+)["']/);
        targetUrl = match ? match[1] : undefined;
    }
    return targetUrl;
}

function isUsableCover(url?: string): url is string {
    if (!url || url.startsWith('data:') || url.startsWith('blob:')) return false;
    const clean = url.toLowerCase();
    return !clean.includes('placehold.co') && !clean.includes('reflix.dev');
}

function getDerivedVideoCover(url?: string): string | undefined {
    if (!url) return undefined;
    const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/i);
    return match?.[1] ? `https://i.ytimg.com/vi/${match[1]}/hqdefault.jpg` : undefined;
}

function addVideoCoverFallbacks(videos: Video[]): Video[] {
    return videos.map((video) => {
        if (isUsableCover(video.thumbnailUrl) || isUsableCover(video.posterUrl)) return video;
        const derived = getDerivedVideoCover(video.videoUrl);
        return derived ? { ...video, thumbnailUrl: derived, posterUrl: derived } : video;
    });
}

const normalizeSlug = (s: string) =>
    (s || '')
        .toLowerCase()
        .trim()
        .replace(/&/g, ' and ')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

const stripCategorySuffix = (s: string) =>
    (s || '')
        .toLowerCase()
        .trim()
        .replace(/-animation-references?$/i, '')
        .replace(/-references?$/i, '')
        .replace(/-animations?$/i, '')
        .replace(/-reference-clips?$/i, '')
        .replace(/(^-|-$)/g, '');

const CATEGORY_ALIASES: Record<string, string[]> = {
    'running': ['running', 'run-cycle', 'run', 'sprint', 'jogging'],
    'walking': ['walking', 'walk-cycle', 'walk', 'locomotion'],
    'action': ['action', 'combat-action', 'combat', 'martial-arts', 'stunts'],
    'fighting': ['fighting', 'fighitng', 'brawl', 'melee'],
    'acting': ['acting', 'acting-dialogue', 'performance', 'pantomime'],
    'dialogue': ['dialogue', 'lip-sync', 'talking'],
    'body-mechanics': ['body-mechanics', 'body', 'weight', 'balance', 'physics'],
    'jumping': ['jumping', 'jump', 'leap', 'hop'],
    'facial-expressions': ['facial-expressions', 'facial', 'eye-animations', 'eye-animation', 'eyes', 'mouth'],
    'disney': ['disney', 'walt-disney'],
    'dreamworks': ['dreamworks', 'dream-works'],
    'live-action': ['live-action', 'liveaction', 'mocap', 'live'],
    '2d-animation': ['2d-animation', '2d'],
    '3d-animation': ['3d-animation', '3d'],
    'vfx': ['vfx', 'fx', '2d-effects', 'effects'],
};

async function getCategoryBySlug(slug: string): Promise<Category | null> {
    try {
        const categoriesRef = collection(db, 'categories');
        const targetSlug = slug.toLowerCase().trim();
        const strippedSlug = stripCategorySuffix(targetSlug);

        // 1. Direct query by exact slug if configured
        const qSlug = query(categoriesRef, where('slug', '==', targetSlug), limit(1));
        const snapshotSlug = await getDocs(qSlug);
        if (!snapshotSlug.empty) {
            const doc = snapshotSlug.docs[0];
            return { id: doc.id, ...doc.data() } as Category;
        }

        // 2. Fetch all categories and match flexibly
        const snapshotAll = await getDocs(categoriesRef);

        const found = snapshotAll.docs.find(doc => {
            const data = doc.data();
            const id = doc.id.toLowerCase();
            const docSlug = (data.slug || '').toLowerCase().trim();
            const rawTitle = data.title || '';
            const titleSlug = normalizeSlug(rawTitle);
            const titleWithoutAnd = rawTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
            const strippedTitle = stripCategorySuffix(titleSlug);

            // Exact ID or doc slug
            if (id === targetSlug || doc.id === slug || docSlug === targetSlug || docSlug === strippedSlug) {
                return true;
            }

            // Title slug matches
            if (titleSlug === targetSlug || titleSlug === strippedSlug) {
                return true;
            }
            if (titleWithoutAnd === targetSlug || titleWithoutAnd === strippedSlug) {
                return true;
            }
            if (strippedTitle === strippedSlug) {
                return true;
            }

            // Check aliases
            for (const [key, aliases] of Object.entries(CATEGORY_ALIASES)) {
                if (titleSlug === key || strippedTitle === key) {
                    if (aliases.includes(targetSlug) || aliases.includes(strippedSlug)) {
                        return true;
                    }
                }
            }

            return false;
        });

        if (found) {
            return { id: found.id, ...found.data() } as Category;
        }
    } catch (error) {
        console.error("Error fetching category by slug:", error);
    }
    return null;
}

/**
 * How many clips a category page renders. Was 20, which was fine when the page
 * only showed three of them as a teaser — as a full grid it made large
 * categories look nearly empty. Still capped rather than unbounded so a
 * category holding thousands of clips does not ship an enormous document.
 */
const CATEGORY_VIDEO_LIMIT = 200;

function getCategoryVideos(category: Category): Video[] {
    try {
        // Served from the static snapshot: zero Firestore reads per page view.
        const all = getAllSnapshotVideos();
        const matches = all.filter(v => (v.categoryIds || []).includes(category.id));

        // Top up with clips that share the category's tags, aliases, or title keywords
        if (matches.length < CATEGORY_VIDEO_LIMIT) {
            const catSlug = normalizeSlug(category.slug || category.title || '');
            const aliases = CATEGORY_ALIASES[catSlug] || CATEGORY_ALIASES[category.id] || [];
            const searchTerms = new Set([
                ...(category.tags || []).map(t => t.toLowerCase()),
                catSlug,
                ...aliases
            ]);
            const seen = new Set(matches.map(v => v.id));
            const wordPatterns = Array.from(searchTerms)
                .filter(t => t.length >= 3)
                .map(t => new RegExp(`\\b${t.replace(/-/g, '[-\\s]?')}\\w*\\b`, 'i'));

            for (let i = 0; i < all.length && matches.length < CATEGORY_VIDEO_LIMIT; i++) {
                const v = all[i];
                if (seen.has(v.id)) continue;
                const vTags = v.tags || [];
                let isMatch = false;

                for (const t of vTags) {
                    const s = slugifyTag(t);
                    if (searchTerms.has(s) || searchTerms.has(t.toLowerCase())) {
                        isMatch = true;
                        break;
                    }
                    if (wordPatterns.some(p => p.test(t))) {
                        isMatch = true;
                        break;
                    }
                }

                if (!isMatch && wordPatterns.some(p => p.test(v.title || ''))) {
                    isMatch = true;
                }

                if (isMatch) {
                    matches.push(v);
                    seen.add(v.id);
                }
            }
        }


        const getTs = (v: any): number => {
            if (typeof v.createdAt === 'number' && !isNaN(v.createdAt) && v.createdAt > 0) return v.createdAt;
            if (typeof v.updatedAt === 'number' && v.updatedAt > 0) return v.updatedAt;
            if (typeof v.uploadedAt === 'number' && v.uploadedAt > 0) return v.uploadedAt;
            if (typeof v.importedAt === 'number' && v.importedAt > 0) return v.importedAt;
            if (typeof v.createdAt === 'string') { const p = Date.parse(v.createdAt); if (!isNaN(p)) return p; }
            if (v.createdAt?.toMillis && typeof v.createdAt.toMillis === 'function') return v.createdAt.toMillis();
            if (v.createdAt?.seconds) return v.createdAt.seconds * 1000;
            return 0;
        };

        // Filter out unavailable/offline video hosts and sort newest first
        const availableMatches = filterAvailableVideos(matches).sort((a, b) => getTs(b) - getTs(a));

        return addVideoCoverFallbacks(availableMatches.slice(0, CATEGORY_VIDEO_LIMIT).map(v => serializeVideo(v)));
    } catch (error) {
        console.error("Error fetching category videos:", error);
        return [];
    }
}

export async function generateMetadata(
    { params }: Props
): Promise<Metadata> {
    const { slug } = await params;
    const category = await getCategoryBySlug(slug);

    if (!category) {
        const tagMatch = getTagBySlug(slug) || getTagBySlug(stripCategorySuffix(slug));
        if (tagMatch) {
            return {
                title: `${tagMatch.tag} Animation References | Animation Reference`,
                description: `Browse curated ${tagMatch.tag} animation reference clips. High-quality clips for professional artists.`,
            };
        }
        return {
            title: 'Category Not Found',
        };
    }

    const canonicalSlug = category.slug || normalizeSlug(category.title) || slug;
    const rawTitle = category.title.endsWith('Animation') ? category.title : `${category.title} Animation`;
    const motion = getMotionCollection(canonicalSlug);
    const title = motion?.title ?? `${rawTitle} References`;
    const description = motion?.description ?? `Study ${category.title} animation references with frame-by-frame controls. Curated motion clips, timing breakdowns, and visual boards for animators.`;

    const ogImage = category.imageUrl && !category.imageUrl.startsWith('data:') && !category.imageUrl.includes('reflix.dev')
        ? category.imageUrl
        : undefined;

    return {
        title: title,
        description: description,
        alternates: { canonical: `https://animationreference.org/category/${canonicalSlug}` },
        openGraph: {
            title: title,
            description: description,
            url: `https://animationreference.org/category/${slug}`,
            images: ogImage ? [ogImage] : [],
        },
    };
}

export default async function Page({ params }: Props) {
    const { slug } = await params;
    const category = await getCategoryBySlug(slug);

    if (!category) {
        const tagMatch = getTagBySlug(slug) || getTagBySlug(stripCategorySuffix(slug));
        if (tagMatch) {
            redirect(`/tags/${slugifyTag(tagMatch.tag)}`);
        }
        notFound();
    }

    const canonicalSlug = category.slug || normalizeSlug(category.title);
    if (canonicalSlug && normalizeSlug(slug) !== normalizeSlug(canonicalSlug)) {
        redirect(`/category/${canonicalSlug}`);
    }

    const motion = getMotionCollection(canonicalSlug || slug);
    const videos = getCategoryVideos(category);

    const canonicalUrl = `https://animationreference.org/category/${slug}`;
    const breadcrumbSchema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://animationreference.org' },
            { '@type': 'ListItem', position: 2, name: 'Categories', item: 'https://animationreference.org/categories' },
            { '@type': 'ListItem', position: 3, name: category.title, item: canonicalUrl },
        ],
    };
    const itemListSchema = {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `${category.title} Animation References`,
        description: motion?.description || category.seoDescription || category.description || undefined,
        url: canonicalUrl,
        mainEntity: {
            '@type': 'ItemList',
            numberOfItems: videos.length,
            itemListElement: videos.map((v, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                url: `https://animationreference.org/video/${v.id}`,
                name: v.title,
            })),
        },
    };

    // Hero Logic
    let heroVideo: Video | null = null;
    // Use artwork from a video in this category first so every category page
    // is visibly tied to the references it contains. Stored category artwork
    // is only a fallback for categories whose videos have no cover image.
    const videoCover = videos.find((video) => isUsableCover(video.thumbnailUrl) || isUsableCover(video.posterUrl));
    const catCover = videoCover?.thumbnailUrl || videoCover?.posterUrl ||
        (isUsableCover(category.imageUrl) ? category.imageUrl : undefined);
    if (category.videoUrl && isVideoSourceAvailable(category.videoUrl)) {
        heroVideo = {
            id: 'category-hero',
            title: category.title,
            description: category.description,
            thumbnailUrl: catCover,
            posterUrl: catCover,
            videoUrl: sanitizeVideoUrl(category.videoUrl),
            tags: category.tags,
            status: 'published'
        } as Video;
    } else if (videos.length > 0) {
        const playableCandidates = videos.filter(v => isVideoSourceAvailable(v.videoUrl));
        heroVideo = playableCandidates.length > 0 ? playableCandidates[0] : null;
    }

    // Vault Preview Videos (take 4 for density)
    const vaultPreviewVideos = videos
        .filter(v => v.id !== heroVideo?.id)
        .slice(0, 4);

    // Keywords removed as requested


    return (
        <div className="min-h-screen bg-transparent text-white overflow-x-hidden font-sans selection:bg-purple-500/30 -mt-24">
            {/* Record this category view in localStorage */}
            <CategoryViewTracker categoryId={category.id} />

            {/* 1. HERO SECTION */}
            {heroVideo ? (
                <BrowseHero video={heroVideo}>
                    <div className="w-full h-full flex flex-col justify-center items-center text-center pb-20 animate-fade-in-up">
                        {/* SEO Badge */}
                        <div className="flex justify-center mb-8 animate-fade-in">
                            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-black/40 border border-white/10 backdrop-blur-md shadow-[0_0_30px_-5px_rgba(109,40,217,0.3)]">
                                <Sparkles className="h-4 w-4 text-purple-400 animate-pulse" />
                                <span className="text-sm font-medium text-purple-100/90 capitalize">{category.title} Specialist Library</span>
                            </div>
                        </div>

                        <h1 className="text-5xl md:text-7xl lg:text-8xl font-black tracking-tight mb-8 leading-[1.1] md:leading-[1.1] max-w-5xl mx-auto drop-shadow-2xl">
                            <span className="bg-clip-text text-transparent bg-gradient-to-b from-white via-white to-white/70">
                                Animation References of
                            </span>
                            <br />
                            <span className="bg-clip-text text-transparent bg-gradient-to-r from-purple-400 via-pink-400 to-purple-400">
                                {category.title}
                            </span>
                        </h1>

                        <p className="text-lg md:text-xl text-zinc-100 mb-12 max-w-2xl mx-auto leading-relaxed drop-shadow-lg font-medium opacity-90">
                            {motion?.description ?? <><span className="font-semibold">{category.title} animation reference</span> is a curated collection of motion clips, timing charts, and body mechanics for 2D, 3D, and game artists. Study contact poses and balance frame by frame.</>}
                        </p>

                        <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                            <Button asChild className="h-16 px-10 rounded-2xl text-lg font-semibold bg-gradient-to-br from-[#7c3aed] to-[#6d28d9] hover:scale-105 shadow-[0_10px_40px_-10px_rgba(124,58,237,0.5)] border border-purple-400/20 transition-all duration-300 group text-white">
                                <Link href="#references">
                                    Access the Full {category.title} Library
                                    <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
                                </Link>
                            </Button>
                        </div>
                    </div>
                </BrowseHero>
            ) : (
                <div className="h-[80vh] w-full bg-[#030014] flex flex-col items-center justify-center text-center px-4">
                    <h1 className="text-6xl font-black text-white mb-6">{category.title} References</h1>
                    <Button asChild size="lg"><Link href="#references">View Collection</Link></Button>
                </div>
            )}

            {/* 2. THE REFERENCES — the reason people open this page.
                This used to sit near the bottom as three random "examples"
                behind a CTA to another page, so a category looked almost empty
                even when it held hundreds of clips. The full grid now leads,
                in the same layout as the home feed. The SEO sections below are
                kept, but they no longer stand between the visitor and the work. */}
            <section id="references" className="py-12 md:py-16 scroll-mt-24">
                <div className="container mx-auto px-6">
                    {videos.length > 0 ? (
                        <>
                            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
                                <h2 className="text-2xl md:text-3xl font-bold text-white">
                                    {category.title} References
                                </h2>
                                <span className="text-sm text-zinc-400">
                                    {videos.length} {videos.length === 1 ? 'clip' : 'clips'} indexed in catalog
                                </span>
                            </div>
                            {motion && (
                                <Link href={motion.studyLink.href} className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-violet-200 underline underline-offset-4 hover:text-white">
                                    {motion.studyLink.label}
                                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                                </Link>
                            )}
                            <VideoGrid title="" videos={videos} columns={4} />
                        </>
                    ) : (
                        <div className="py-16 text-center text-zinc-500">
                            <p>No references in this category yet.</p>
                        </div>
                    )}
                </div>
            </section>

            {/* 3. CONVERSATIONAL HOOK & SEO INTRO */}
            <section className="py-20 relative bg-black/20">
                <div className="container mx-auto px-6 max-w-4xl text-center">
                    <h2 className="text-3xl md:text-5xl font-bold mb-6 text-white leading-tight">
                        Finding good <span className="text-purple-400">{category.title.toLowerCase()} animation</span> reference is hard.
                    </h2>
                    <p className="text-xl md:text-2xl text-zinc-400 leading-relaxed mb-8">
                        We've curated the highest quality {category.title.toLowerCase()} animations from across the internet, all in one place for you to use. 
                        <span className="text-white font-semibold"> Stop wasting hours searching for the perfect reference</span> when we have them all right here.
                    </p>
                    <div className="flex justify-center gap-4 flex-wrap">
                        {['Keyframes', 'Breakdowns', 'Inbetweens', 'Weight & Balance'].map(tag => (
                            <span key={tag} className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-zinc-500 uppercase tracking-widest font-bold">
                                {tag}
                            </span>
                        ))}
                    </div>
                </div>
            </section>

            {/* 3. WHY THIS CATEGORY? (Features) */}
            <section className="py-24 relative">
                <div className="container mx-auto px-6">
                    <div className="text-center mb-16">
                        <h2 className="text-3xl md:text-5xl font-bold mb-4">Deconstruct <span className="text-purple-400">{category.title}</span> Mechanics</h2>
                        <p className="text-zinc-400 max-w-2xl mx-auto">Master the principles of animation specifically applied to {category.title.toLowerCase()} movement.</p>
                    </div>

                    <div className="grid md:grid-cols-3 gap-8">
                        {[
                            {
                                title: "Professional Curation",
                                desc: `Hand-picked ${category.title} examples from top industry studios.`,
                                icon: <Sparkles className="h-6 w-6 text-purple-400" />
                            },
                            {
                                title: "Frame-by-Frame Analysis",
                                desc: "Study the spacing and timing with our precision player.",
                                icon: <Film className="h-6 w-6 text-pink-400" />
                            },
                            {
                                title: "Artist Discovery",
                                desc: "Find the animators behind your favorite shots.",
                                icon: <Users className="h-6 w-6 text-blue-400" />
                            }
                        ].map((feat, i) => (
                            <div key={i} className="p-8 rounded-3xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] transition-colors">
                                <div className="mb-6 h-12 w-12 rounded-2xl bg-white/5 flex items-center justify-center">
                                    {feat.icon}
                                </div>
                                <h3 className="text-xl font-bold text-white mb-3">{feat.title}</h3>
                                <p className="text-zinc-400 leading-relaxed">{feat.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* 3. FRAME BY FRAME DEMO */}
            <section className="py-24 relative overflow-hidden">
                <div className="absolute top-1/2 left-0 w-[500px] h-[500px] bg-purple-600/10 blur-[120px] rounded-full -translate-y-1/2" />
                <div className="container mx-auto px-6">
                    <div className="flex flex-col lg:flex-row items-center gap-16">
                        {/* Visual (Mock Player) */}
                        <div className="w-full lg:w-1/2 relative order-2 lg:order-1">
                            <div className="relative rounded-xl border border-white/10 bg-[#0f0c1d] shadow-2xl overflow-hidden group">
                                <div className="aspect-video relative overflow-hidden ring-1 ring-white/10 shadow-inner bg-black">
                                    {heroVideo ? (
                                        <VideoPlayer
                                            video={heroVideo}
                                            muted={true}
                                            startsPaused={false}
                                            hideFullscreenControl={true}
                                            hidePlayControl={true}
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center">
                                            <Construction className="text-white/10 h-16 w-16" />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Text */}
                        <div className="w-full lg:w-1/2 text-left space-y-6 order-1 lg:order-2">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm font-medium">
                                <Film className="h-3 w-3" />
                                <span>Deep Analysis</span>
                            </div>
                            <h2 className="text-3xl md:text-5xl font-bold leading-tight">
                                Analyze <span className="text-purple-400">{category.title}</span> <br />
                                Frame by Frame
                            </h2>
                            <p className="text-lg text-zinc-400 leading-relaxed">
                                Don&apos;t miss a single smear or breakdown. Our custom-built player allows you to scrub through animations with frame-perfect precision.
                            </p>
                            <ul className="space-y-4 pt-4">
                                {[
                                    "Keyboard shortcuts for stepping (< >)",
                                    "Ghosting and loop regions",
                                    "Playback speed control"
                                ].map(item => (
                                    <li key={item} className="flex items-center gap-3 text-zinc-300">
                                        <div className="h-1.5 w-1.5 rounded-full bg-blue-400" />
                                        {item}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            </section>

            {/* 4. PERSONAL VAULT */}
            <section className="py-24 relative overflow-hidden bg-white/[0.02]">
                <div className="container mx-auto px-6">
                    <div className="flex flex-col lg:flex-row items-center gap-16">
                        {/* Text */}
                        <div className="w-full lg:w-1/2 text-left space-y-6">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-pink-500/10 border border-pink-500/20 text-pink-400 text-sm font-medium">
                                <Sparkles className="h-3 w-3" />
                                <span>Curated Collections</span>
                            </div>
                            <h2 className="text-3xl md:text-5xl font-bold leading-tight">
                                Build Your Personal <br />
                                <span className="text-transparent bg-clip-text bg-gradient-to-r from-pink-400 to-orange-400">{category.title} Vault</span>
                            </h2>
                            <p className="text-lg text-zinc-400 leading-relaxed">
                                Save references for your next shot. Organize clips by project, emotion, or mechanics. Never lose that perfect reference again.
                            </p>
                            <div className="pt-6">
                                <Button asChild variant="outline" className="rounded-full border-white/10 hover:bg-white/10">
                                    <Link href="/">
                                        Start Building Collection
                                    </Link>
                                </Button>
                            </div>
                        </div>

                        {/* Visual (Mock Cards) */}
                        <div className="w-full lg:w-1/2 relative">
                            <div className="relative z-10 grid grid-cols-2 gap-4">
                                {vaultPreviewVideos.length > 0 ? vaultPreviewVideos.map((video, i) => (
                                    <div key={video.id + '_vault'} className={`p-4 rounded-xl border border-white/5 bg-[#0f0c1d] shadow-xl ${i % 2 !== 0 ? 'translate-y-8' : ''} group`}>
                                        <div className="aspect-[4/3] bg-black rounded-lg mb-3 relative overflow-hidden">
                                            {/* Video Loop */}
                                            <video
                                                src={getPreviewUrl(video.videoUrl)}
                                                poster={video.thumbnailUrl || video.posterUrl}
                                                muted
                                                loop
                                                autoPlay
                                                playsInline
                                                className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity duration-500"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <h3 className="text-sm font-medium text-white/80 truncate">{video.title}</h3>
                                            <div className="h-1 lg:w-1/2 bg-white/5 rounded-full" />
                                        </div>
                                    </div>
                                )) : (
                                    [1, 2, 3, 4].map((i) => (
                                        <div key={i} className={`p-4 rounded-xl border border-white/5 bg-[#0f0c1d] shadow-xl ${i % 2 !== 0 ? 'translate-y-8' : ''}`}>
                                            <div className="aspect-[4/3] bg-white/5 rounded-lg mb-3 relative overflow-hidden">
                                                <Skeleton className="h-full w-full bg-white/5" />
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                            {/* Decorative Elements */}
                            <div className="absolute -inset-10 bg-gradient-to-tr from-pink-500/20 to-transparent blur-[100px] rounded-full pointer-events-none" />
                        </div>
                    </div>
                </div>
            </section>

            {/* 5. ANIMATOR FRAME-TIMING STUDY GUIDE & FAQ (High-Value Technical SEO + Rich Snippets) */}
            {(() => {
                const guide = getCategoryStudyGuide(slug, category.title, videos.length);
                const faqSchema = {
                    '@context': 'https://schema.org',
                    '@type': 'FAQPage',
                    mainEntity: guide.faqs.map((faq) => ({
                        '@type': 'Question',
                        name: faq.question,
                        acceptedAnswer: {
                            '@type': 'Answer',
                            text: faq.answer,
                        },
                    })),
                };
                const videoObjectsSchema = videos
                    .filter((v) => v.videoUrl && (v.thumbnailUrl || v.posterUrl))
                    .slice(0, 6)
                    .map((v) => ({
                        '@context': 'https://schema.org',
                        '@type': 'VideoObject',
                        name: v.title || `${category.title} Animation Reference`,
                        description: v.description || `Frame-by-frame ${category.title} animation reference clip for 2D and 3D animators.`,
                        thumbnailUrl: [v.thumbnailUrl || v.posterUrl],
                        contentUrl: v.videoUrl,
                        uploadDate: '2025-01-01T00:00:00Z',
                    }));

                return (
                    <>
                        <section className="py-20 border-t border-white/10 bg-[#070511]">
                            <div className="container mx-auto px-6 max-w-6xl space-y-12">
                                <div className="max-w-3xl space-y-3">
                                    <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/15 px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-violet-200">
                                        {guide.eyebrow}
                                    </span>
                                    <h2 className="text-3xl md:text-4xl font-black tracking-tight text-white">
                                        {guide.headline}
                                    </h2>
                                    <p className="text-sm md:text-base text-zinc-300 leading-relaxed">
                                        {guide.summary}
                                    </p>
                                </div>

                                {/* Key Frame-Timing Beats */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    {guide.beats.map((beat) => (
                                        <div key={beat.phase} className="rounded-2xl border border-white/10 bg-[#120e22] p-5 space-y-2">
                                            <div className="flex items-center justify-between gap-2">
                                                <h3 className="text-sm font-black text-white">{beat.phase}</h3>
                                                <span className="rounded-md bg-violet-500/20 border border-violet-400/30 px-2 py-0.5 font-mono text-[11px] font-bold text-violet-200">
                                                    {beat.frames}
                                                </span>
                                            </div>
                                            <p className="text-xs text-zinc-400 leading-relaxed">{beat.note}</p>
                                        </div>
                                    ))}
                                </div>

                                {/* Pro Tips + Maya/Blender Plugin Callout */}
                                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                                    <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-white/[0.02] p-6 space-y-3">
                                        <h3 className="text-base font-black text-white">Animator Study Checklist</h3>
                                        <ul className="space-y-2.5 text-sm text-zinc-300">
                                            {guide.proTips.map((tip) => (
                                                <li key={tip} className="flex items-start gap-2.5">
                                                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-violet-400 shrink-0" />
                                                    <span>{tip}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>

                                    <div className="lg:col-span-5 rounded-2xl border border-violet-500/35 bg-gradient-to-br from-[#1b1235] via-[#120e22] to-[#0a0814] p-6 space-y-3">
                                        <h3 className="text-base font-black text-white">Study Inside Maya &amp; Blender</h3>
                                        <p className="text-xs text-zinc-300 leading-relaxed">
                                            Drop any {category.title.toLowerCase()} clip directly onto a 60fps reference plane at (0,0,0) with our free auto-updating plugins.
                                        </p>
                                        <div className="flex flex-wrap gap-2 pt-1">
                                            <Link href="/maya-animation-reference-plugin" className="inline-flex h-9 items-center rounded-xl bg-violet-600 hover:bg-violet-500 px-3.5 text-xs font-extrabold text-white transition">
                                                Maya Plugin →
                                            </Link>
                                            <Link href="/blender-animation-reference-addon" className="inline-flex h-9 items-center rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-3.5 text-xs font-bold text-zinc-100 transition">
                                                Blender Add-on →
                                            </Link>
                                        </div>
                                    </div>
                                </div>

                                {/* FAQ Accordion Grid */}
                                <div className="space-y-4">
                                    <h3 className="text-xl font-black text-white">Frequently Asked Questions</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {guide.faqs.map((faq) => (
                                            <div key={faq.question} className="rounded-2xl border border-white/10 bg-[#110d1e] p-5 space-y-2">
                                                <h4 className="text-sm font-bold text-white">{faq.question}</h4>
                                                <p className="text-xs text-zinc-400 leading-relaxed">{faq.answer}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </section>

                        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
                        {videoObjectsSchema.length > 0 && (
                            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(videoObjectsSchema) }} />
                        )}
                    </>
                );
            })()}


            {/* 6. 3 EXAMPLES + CTA */}
            <section className="py-24">
                <div className="container mx-auto px-6">
                    {/* The example teaser that used to sit here is gone: every
                        clip is already in the grid at the top of the page, so
                        repeating a random three of them only padded the page. */}

                    {/* Final CTA */}
                    <div className="text-center">
                        <div className="inline-block p-[2px] rounded-2xl bg-gradient-to-r from-purple-500 via-pink-500 to-purple-500">
                            <Button asChild className="h-16 px-12 rounded-2xl text-xl font-bold bg-[#030014] text-white hover:bg-[#0a081f] border-0">
                                <Link href={`/categories?category=${category.id}`}>
                                    View All {videos.length > 0 ? videos.length : ''} {category.title} References
                                    <ArrowRight className="ml-3 h-6 w-6" />
                                </Link>
                            </Button>
                        </div>
                    </div>
                </div>
            </section>

            {/* 7. SEMANTIC KEYWORD FOOTER (SEO) */}
            <section className="py-24 border-t border-white/5 bg-black/40">
                <div className="container mx-auto px-6">
                    <h2 className="text-sm font-bold uppercase tracking-widest text-zinc-500 mb-8 text-center">Semantic Animation Lexicon</h2>
                    <div className="flex flex-wrap justify-center gap-x-8 gap-y-4 text-sm text-zinc-600">
                        {[
                            'Frame-by-frame analysis', 'Timing and Spacing', 'Squash and Stretch',
                            'Weight and Balance', 'Center of Gravity', 'Arcs of Motion',
                            'Anticipation and Follow-through', 'Smear Frames', 'Motion Blur',
                            `${category.title} mechanics`, `${category.title} reference library`,
                            'Professional animation workflow', 'Shot breakdown', 'Keyframe study'
                        ].map(keyword => (
                            <span key={keyword} className="hover:text-purple-400 transition-colors cursor-default">
                                {keyword}
                            </span>
                        ))}
                    </div>
                </div>
            </section>

            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }} />
        </div>
    );
}
