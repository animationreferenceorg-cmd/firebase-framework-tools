import type { Metadata } from 'next';
import { ACCESS_LIMITS, getProOffers, GUEST_UNLOCKED_LIMIT } from '@/lib/plans';
import { PricingPageClient } from '@/components/pricing/PricingPageClient';

export const metadata: Metadata = {
  title: 'Pricing: Free vs Pro Plans',
  description: 'Compare Free and Pro animator plans. Unlock unlimited reference video study, private boards, side-by-side playblast comparison, and clip downloads.',
  alternates: { canonical: 'https://animationreference.org/pricing' },
  openGraph: {
    title: 'Animation Reference Pricing | Free vs Pro Plans',
    description: 'Compare Free and Pro plans for animators. Unlimited reference studies, 24 FPS MP4 downloads, side-by-side playblast comparison, and private boards.',
    url: 'https://animationreference.org/pricing',
    type: 'website',
  },
};

const pricingFaqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'What does the Animation Reference Free plan include?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: `The Free plan includes ${ACCESS_LIMITS.free.maxUnlockedReferences} new reference clips every day (plus ${GUEST_UNLOCKED_LIMIT} guest views before signup), unlimited public reference boards, frame-by-frame controls, and community uploads. Any clip you have previously opened remains free to rewatch anytime.`,
      },
    },
    {
      '@type': 'Question',
      name: 'What extra features come with Animation Reference Pro?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Pro unlocks unlimited daily reference studies, private encrypted boards for NDA studio projects, 24 FPS MP4 video downloads, synchronized side-by-side playblast compare, and 1-click PureRef contact sheet exports.',
      },
    },
    {
      '@type': 'Question',
      name: 'Can I cancel my Pro subscription anytime?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Yes. You can cancel with 1 click anytime directly in the Stripe customer billing portal. You will retain Pro access until the end of your current billing period.',
      },
    },
    {
      '@type': 'Question',
      name: 'Is there a student pass or discount?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Yes! Students at partner animation programs and universities (including San José State University) get complimentary unlimited Pro access with their student email.',
      },
    },
  ],
};

const productSchema = {
  '@context': 'https://schema.org',
  '@type': 'Product',
  name: 'Animation Reference Pro Membership',
  image: 'https://animationreference.org/icon.png',
  description: 'Professional motion study platform for 2D and 3D animators with frame-by-frame scrubbing, playblast compare, and 24 FPS MP4 downloads.',
  brand: {
    '@type': 'Brand',
    name: 'Animation Reference',
  },
  offers: Object.values(getProOffers())
    .filter((offer) => offer.available)
    .map((offer) => ({
      '@type': 'Offer',
      name: offer.interval === 'month' ? 'Pro Monthly Membership' : 'Pro Annual Membership',
      price: (offer.amountCents / 100).toFixed(2),
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url: 'https://animationreference.org/pricing',
    })),
};

export default function PricingPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(pricingFaqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />
      <PricingPageClient />
    </>
  );
}
