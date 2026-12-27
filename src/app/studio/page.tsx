import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDown, ArrowRight, Clapperboard, Compass, Film, LayoutGrid, Megaphone, Palette } from 'lucide-react';

export const metadata: Metadata = {
  title: 'AnimRef Studio',
  description: 'Find references, build boards, animate, and share your own work in AnimRef.',
  robots: { index: false, follow: true },
};

const stages = [
  {
    id: 'discover',
    title: 'Discover',
    icon: Compass,
    description: 'Find a performance, a pose, or a camera move worth studying. Step through the frames that make it work.',
    links: [{ href: '/home', label: 'Browse references' }, { href: '/categories', label: 'Explore categories' }],
  },
  {
    id: 'arrange',
    title: 'Arrange',
    icon: LayoutGrid,
    description: 'Collect useful clips, sketches, and notes on a board. Group them by what the shot needs: motion, acting, camera, or lighting.',
    links: [{ href: '/moodboard', label: 'Open boards' }],
  },
  {
    id: 'create',
    title: 'Create',
    icon: Clapperboard,
    description: 'Use the Studio plugins to bring reference into Maya or Blender. For 2D studies, sketch and draw over poses in the browser.',
    links: [{ href: '/tools', label: 'Maya & Blender tools' }, { href: '/paint', label: 'Open Drawovers' }],
  },
  {
    id: 'publish',
    title: 'Publish',
    icon: Film,
    description: 'Show the work you can share. Keep the final clip front and center, then add process and credit yourself and your collaborators.',
    links: [{ href: '/portfolio', label: 'Portfolio builder' }, { href: '/profile', label: 'Your profile' }],
  },
  {
    id: 'promote',
    title: 'Promote',
    icon: Megaphone,
    description: 'Share your finished work or breakdown with other animators, or learn from what the community is making.',
    links: [{ href: '/contribute', label: 'How to contribute' }, { href: '/feed', label: 'Explore community' }],
  },
] as const;

export default function StudioPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-8 sm:pt-12">
      <section aria-labelledby="studio-title" className="relative isolate overflow-hidden rounded-3xl border border-primary/20 bg-card p-6 shadow-lg sm:p-10">
        <div aria-hidden="true" className="pointer-events-none absolute -right-28 -top-36 -z-10 h-80 w-80 rounded-full bg-primary/15 blur-3xl" />
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          <Palette aria-hidden="true" className="h-4 w-4" /> AnimRef Studio
        </p>
        <h1 id="studio-title" className="mt-5 max-w-2xl text-4xl font-semibold tracking-tight sm:text-6xl">
          From reference to finished shot.
        </h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
          Find something to study, collect it on a board, bring it into your scene, and share what you make.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/moodboard" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-offset-4">
            Open my boards <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
          <a href="#studio-workflow" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-5 text-sm font-semibold hover:bg-muted focus-visible:outline-offset-4">
            Explore the workflow <ArrowDown aria-hidden="true" className="h-4 w-4" />
          </a>
        </div>
      </section>

      <section id="studio-workflow" aria-labelledby="workflow-title" className="mt-10 scroll-mt-24 sm:mt-14">
        <div className="mb-5">
          <h2 id="workflow-title" className="text-2xl font-semibold tracking-tight">Pick up wherever you are</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            These links open the tools already available in AnimRef. Boards, plugin drafts, and portfolio posts are saved separately for now.
          </p>
        </div>
        <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {stages.map(({ id, title, icon: Icon, description, links }, index) => (
            <li key={id} className="flex h-full min-w-0 flex-col rounded-2xl border border-border/80 bg-card p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-semibold">
                  <span className="mr-2 text-xs tabular-nums text-muted-foreground">{`0${index + 1}`}</span>
                  {title}
                </h3>
              </div>
              <p className="mb-4 mt-3 text-sm leading-6 text-muted-foreground">{description}</p>
              <ul className="mt-auto flex flex-wrap gap-x-4 gap-y-1" aria-label={`${title} tools`}>
                {links.map(({ href, label }) => (
                  <li key={href}>
                    <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-offset-4">
                      {label} <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
