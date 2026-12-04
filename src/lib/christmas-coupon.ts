import type Stripe from 'stripe';
import { PRO_MONTHLY_CENTS, type IntroOffer } from './plans';

function hasStripeCode(error: unknown, code: string): boolean {
  return !!error && typeof error === 'object' && 'code' in error && error.code === code;
}

/** Provision the private, product-scoped coupon in the same Stripe account as Checkout. */
export async function ensureChristmasCoupon(stripe: Stripe, priceId: string, offer: IntroOffer): Promise<string> {
  const price = await stripe.prices.retrieve(priceId);
  const product = typeof price.product === 'string' ? price.product : price.product?.id;
  if (!price.active || price.currency !== 'usd' || price.unit_amount !== PRO_MONTHLY_CENTS ||
      price.recurring?.interval !== 'month' || price.recurring.interval_count !== 1 ||
      price.recurring.usage_type !== 'licensed' || !product || offer.amountCents !== 100 || offer.months !== 3) {
    throw new Error('Christmas coupon requires an active $5 USD monthly Pro price.');
  }

  const id = `ANIMREF_CHRISTMAS_2026_${product}`;
  const percent = (PRO_MONTHLY_CENTS - offer.amountCents) * 100 / PRO_MONTHLY_CENTS;
  const expand = ['applies_to'];
  let coupon: Stripe.Coupon;
  try {
    coupon = await stripe.coupons.retrieve(id, { expand });
  } catch (error) {
    if (!hasStripeCode(error, 'resource_missing')) throw error;
    try {
      coupon = await stripe.coupons.create({
        id,
        name: 'AnimationReference Christmas: $1/mo for 3 months',
        percent_off: percent,
        duration: 'repeating',
        duration_in_months: offer.months,
        applies_to: { products: [product] },
        expand,
      }, { idempotencyKey: id });
    } catch (createError) {
      if (!hasStripeCode(createError, 'resource_already_exists')) throw createError;
      coupon = await stripe.coupons.retrieve(id, { expand });
    }
  }
  if (!coupon.valid || coupon.percent_off !== percent || coupon.duration !== 'repeating' ||
      coupon.duration_in_months !== offer.months || coupon.applies_to?.products.length !== 1 ||
      coupon.applies_to.products[0] !== product) {
    throw new Error('Stripe Christmas coupon does not match the advertised offer.');
  }
  return coupon.id;
}
