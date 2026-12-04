import { getProOffers, isCheckoutPlanId, type CheckoutPlanId, type PriceEnv } from './plans';

export class CheckoutPlanError extends Error {
  constructor(public code: 'INVALID_PLAN' | 'PLAN_UNAVAILABLE', message: string) {
    super(message);
  }
}

/** Resolves a requested plan to the Stripe price that checkout must charge. */
export function priceForCheckout(plan: unknown, env?: PriceEnv): { plan: CheckoutPlanId; priceId: string } {
  if (!isCheckoutPlanId(plan)) throw new CheckoutPlanError('INVALID_PLAN', 'Choose Pro monthly or Pro annual.');
  const offer = getProOffers(env)[plan];
  if (!offer.available || !offer.priceId) {
    throw new CheckoutPlanError('PLAN_UNAVAILABLE', 'Annual billing is not available yet.');
  }
  return { plan, priceId: offer.priceId };
}

export interface CheckoutSessionInput {
  plan: unknown;
  uid: string;
  customerId: string;
  origin: string;
  env?: PriceEnv;
  embedded?: boolean;
  /** Verified repeating Stripe coupon for eligible monthly customers. */
  introCouponId?: string | null;
}

/** Parameters for stripe.checkout.sessions.create. */
export function buildCheckoutSessionParams({
  plan,
  uid,
  customerId,
  origin,
  env,
  embedded,
  introCouponId,
}: CheckoutSessionInput) {
  const resolved = priceForCheckout(plan, env);
  const coupon = resolved.plan === 'pro_monthly' ? introCouponId : null;
  const subMetadata = { firebaseUID: uid, plan: resolved.plan, ...(coupon ? { offer: 'christmas_3m_100c' } : {}) };
  const base = {
    mode: 'subscription' as const,
    locale: 'auto' as const,
    customer: customerId,
    client_reference_id: uid,
    metadata: { userId: uid, ...subMetadata },
    subscription_data: { metadata: subMetadata },
    line_items: [{ price: resolved.priceId, quantity: 1 }],
    ...(coupon ? { discounts: [{ coupon }] } : { allow_promotion_codes: true }),
  };

  if (embedded) {
    return {
      ...base,
      ui_mode: 'embedded' as const,
      return_url: `${origin}/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
    };
  }

  return {
    ...base,
    // The profile page syncs from Stripe on ?sync=true, so access appears
    // even if the webhook is slow.
    success_url: `${origin}/profile?sync=true&checkout=success`,
    cancel_url: `${origin}/profile?checkout=canceled`,
  };
}
