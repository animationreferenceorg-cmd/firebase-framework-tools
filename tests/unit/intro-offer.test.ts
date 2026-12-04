import { describe, expect, it } from 'vitest';
import { getIntroOffer, isIntroEligible } from '@/lib/plans';
import { buildCheckoutSessionParams } from '@/lib/checkout';

const env = { NEXT_PUBLIC_STRIPE_PRICE_PRO_MONTHLY: 'price_monthly', NEXT_PUBLIC_STRIPE_PRICE_PRO_ANNUAL: 'price_annual' };

describe('getIntroOffer', () => {
  it('is off unless configured', () => {
    expect(getIntroOffer(env)).toBeNull();
  });


  it('returns the Christmas monthly offer', () => {
    expect(getIntroOffer({ ...env, NEXT_PUBLIC_CHRISTMAS_DEAL: 'on' })).toEqual({
      amountCents: 100, months: 3, label: 'Christmas Deal',
    });
  });
  it('can be explicitly disabled', () => {
    expect(getIntroOffer({ ...env, NEXT_PUBLIC_CHRISTMAS_DEAL: 'off' })).toBeNull();
  });
});

describe('isIntroEligible', () => {
  it('offers it to visitors and accounts that never subscribed', () => {
    expect(isIntroEligible(null)).toBe(true);
    expect(isIntroEligible({ role: 'user' })).toBe(true);
    expect(isIntroEligible({ role: 'user', subscriptionStatus: 'none' })).toBe(true);
  });

  it('hides it from past and current subscribers', () => {
    expect(isIntroEligible({ role: 'user', subscriptionStatus: 'canceled', isPremium: false })).toBe(false);
    expect(isIntroEligible({ role: 'user', isPremium: true, tier: 'tier5', plan: 'pro_monthly', subscriptionStatus: 'active' })).toBe(false);
    expect(isIntroEligible({ role: 'user', isPremium: true, tier: 'tier1', subscriptionStatus: 'active' })).toBe(false);
  });
});

describe('checkout with the intro coupon', () => {
  const base = { uid: 'u1', customerId: 'cus_1', origin: 'https://animationreference.org', env };

  it('applies the coupon to Pro monthly and drops promo-code entry (Stripe rejects both)', () => {
    const p = buildCheckoutSessionParams({ ...base, plan: 'pro_monthly', introCouponId: 'ANIMREF_CHRISTMAS_2026_prod_pro' }) as Record<string, any>;
    expect(p.discounts).toEqual([{ coupon: 'ANIMREF_CHRISTMAS_2026_prod_pro' }]);
    expect(p.allow_promotion_codes).toBeUndefined();
    expect(p.metadata.offer).toBe('christmas_3m_100c');
    expect(p.line_items).toEqual([{ price: 'price_monthly', quantity: 1 }]);
    expect(p.subscription_data.trial_period_days).toBeUndefined();
  });

  it('never applies it to the annual plan', () => {
    const p = buildCheckoutSessionParams({ ...base, plan: 'pro_annual', introCouponId: 'ANIMREF_CHRISTMAS_2026_prod_pro' }) as Record<string, any>;
    expect(p.discounts).toBeUndefined();
    expect(p.allow_promotion_codes).toBe(true);
  });

  it('keeps promo codes when there is no intro coupon', () => {
    const p = buildCheckoutSessionParams({ ...base, plan: 'pro_monthly' }) as Record<string, any>;
    expect(p.discounts).toBeUndefined();
    expect(p.allow_promotion_codes).toBe(true);
  });
});
