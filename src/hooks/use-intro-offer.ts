'use client';

import { useMemo } from 'react';
import { useUser } from './use-user';
import { useAuth } from './use-auth';
import { formatUsd, getIntroOffer, getProOffers, isIntroEligible } from '@/lib/plans';

/** The monthly intro offer for guests and eligible accounts. */
export function useIntroOffer() {
  const { userProfile, loading } = useUser();
  const { user } = useAuth();
  const offer = useMemo(() => getIntroOffer(), []);
  // Render the public offer for guests; signed-in users wait for eligibility.
  const intro = (!user || !loading) && isIntroEligible(userProfile) ? offer : null;
  const regularCents = getProOffers().pro_monthly.amountCents;
  const regular = formatUsd(regularCents);
  const months = intro?.months ?? 1;
  const periodLabel = months > 1 ? `/month for the first ${months} months` : 'for the first month';
  const shortPrice = intro ? `${formatUsd(intro.amountCents)}${months > 1 ? periodLabel : ` ${periodLabel}`}` : `${regular}/month`;
  const totalCents = intro ? intro.amountCents * months : null;
  const savingsPct = intro ? Math.round((1 - intro.amountCents / regularCents) * 100) : 0;
  const renewal = `then ${regular}/month`;
  const summary = intro ? `${shortPrice}${months > 1 ? ` (${formatUsd(totalCents!)} total)` : ''}, ${renewal}.` : `${regular}/month.`;

  return {
    intro,
    regularCents,
    periodLabel,
    shortPrice,
    savingsPct,
    renewal,
    summary,
    terms: `${summary} Cancel anytime.`,
  };
}
