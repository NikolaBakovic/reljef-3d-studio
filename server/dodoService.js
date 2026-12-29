// DodoPayments REST Checkout & Standard Webhooks HMAC verification for MAKETA Studio
import crypto from 'node:crypto';

const SIZE_PRICES_RSD = {
  180: 5900,
  240: 8900,
};
const FRAME_EXTRA_RSD = {
  black: 0,
  white: 0,
  oak: 1600,
  walnut: 1900,
};
const FRAME_LABELS = {
  black: 'Mat crni drveni ram',
  white: 'Mat beli drveni ram',
  oak: 'Prirodni hrast (pravo drvo)',
  walnut: 'Tamni orah (pravo drvo)',
};
const PAIR_DISCOUNT_RSD = 2000;
const GIFT_BOX_EXTRA_RSD = 900;
const PRIORITY_48H_EXTRA_RSD = 1500;
const FREE_SHIPPING_THRESHOLD_RSD = 9500;
const STANDARD_SHIPPING_RSD = 550;
const RSD_PER_EUR = 117;

export function getFrameLabel(frameId) {
  const key = String(frameId || 'black').toLowerCase();
  return FRAME_LABELS[key] || FRAME_LABELS.black;
}

export function isDodoConfigured() {
  const hasKey = Boolean(process.env.DODO_PAYMENTS_API_KEY);
  const hasPwywProduct = Boolean(process.env.DODO_PRODUCT_ID);
  const hasFixedProducts = Boolean(process.env.DODO_PRODUCT_ID_S && process.env.DODO_PRODUCT_ID_M);
  return hasKey && (hasPwywProduct || hasFixedProducts);
}

export function computeServerTotals(items = [], addons = {}) {
  const safeItems = Array.isArray(items) ? items : [];
  let baseSubtotalRsd = 0;
  const countsBySize = {};

  for (const it of safeItems) {
    const mm = Number(it?.printSizeMm) === 180 ? 180 : 240;
    const frameKey = String(it?.frameId || 'black').toLowerCase();
    const frameExtra = Object.prototype.hasOwnProperty.call(FRAME_EXTRA_RSD, frameKey)
      ? FRAME_EXTRA_RSD[frameKey]
      : 0;
    baseSubtotalRsd += SIZE_PRICES_RSD[mm] + frameExtra;
    countsBySize[mm] = (countsBySize[mm] || 0) + 1;
  }

  const pairCount = Math.floor(safeItems.length / 2);
  const pairDiscountRsd = pairCount * PAIR_DISCOUNT_RSD;
  const giftBoxRsd = safeItems.length > 0 && addons?.giftBox ? GIFT_BOX_EXTRA_RSD : 0;
  const priorityRsd = safeItems.length > 0 && addons?.priority48h ? PRIORITY_48H_EXTRA_RSD : 0;

  const subtotalRsd = Math.max(0, baseSubtotalRsd - pairDiscountRsd + giftBoxRsd + priorityRsd);
  const shippingRsd =
    subtotalRsd > 0 && safeItems.length < 2 && subtotalRsd < FREE_SHIPPING_THRESHOLD_RSD
      ? STANDARD_SHIPPING_RSD
      : 0;
  const totalRsd = subtotalRsd + shippingRsd;
  const totalEur = Math.max(10, Math.round((totalRsd / RSD_PER_EUR) * 100) / 100);

  return {
    baseSubtotalRsd,
    pairDiscountRsd,
    giftBoxRsd,
    priorityRsd,
    subtotalRsd,
    shippingRsd,
    totalRsd,
    totalEur,
    countsBySize,
  };
}

function appendQueryParam(urlStr, key, val) {
  if (!urlStr) return '';
  try {
    const u = new URL(urlStr);
    u.searchParams.set(key, val);
    return u.toString();
  } catch {
    const sep = urlStr.includes('?') ? '&' : '?';
    return `${urlStr}${sep}${encodeURIComponent(key)}=${encodeURIComponent(val)}`;
  }
}

export async function createDodoCheckoutSession({
  items = [],
  addons = {},
  customer = {},
  shipping = {},
  returnUrl = '',
}) {
  const orderRef = `MAK-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

  const { subtotalRsd, shippingRsd, totalRsd, totalEur, countsBySize } = computeServerTotals(items, addons);

  const itemsSummary = items
    .map(
      (it, idx) =>
        `${idx + 1}. ${String(it.locationTitle || 'Lokacija').slice(0, 40)} (${
          Number(it.printSizeMm) === 180 ? 18 : 24
        }cm, ${getFrameLabel(it.frameId)})${it.note ? ` [${String(it.note).slice(0, 80)}]` : ''}`
    )
    .join(' | ')
    .slice(0, 490);

  if (!isDodoConfigured()) {
    return {
      ok: true,
      mode: 'demo_reservation',
      orderRef,
      checkoutUrl: null,
      subtotalRsd,
      shippingRsd,
      totalRsd,
      totalEur,
      message:
        'DodoPayments API ključ još nije podešen na serveru - porudžbina je zabeležena kao rezervacija sa svim parametrima.',
    };
  }

  const env = process.env.DODO_PAYMENTS_ENVIRONMENT === 'live_mode' ? 'live_mode' : 'test_mode';
  const baseUrl = env === 'live_mode' ? 'https://live.dodopayments.com' : 'https://test.dodopayments.com';
  const apiKey = process.env.DODO_PAYMENTS_API_KEY;
  const pwywProductId = process.env.DODO_PRODUCT_ID;
  const prodS = process.env.DODO_PRODUCT_ID_S;
  const prodM = process.env.DODO_PRODUCT_ID_M;

  let productCart;
  if (!pwywProductId && prodS && prodM) {
    productCart = [];
    if (countsBySize[180] > 0) {
      productCart.push({ product_id: prodS, quantity: countsBySize[180] });
    }
    if (countsBySize[240] > 0) {
      productCart.push({ product_id: prodM, quantity: countsBySize[240] });
    }
  } else {
    productCart = [
      {
        product_id: pwywProductId,
        quantity: 1,
        amount: Math.max(100, Math.round(totalEur * 100)),
      },
    ];
  }

  const finalReturnUrl = returnUrl ? appendQueryParam(returnUrl, 'order_ref', orderRef) : undefined;
  const shippingAddr = [shipping.address, shipping.postalCode, shipping.city]
    .map((p) => String(p || '').trim())
    .filter(Boolean)
    .join(', ')
    .slice(0, 200);

  const response = await fetch(`${baseUrl}/checkouts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      product_cart: productCart,
      billing_currency: 'EUR',
      customer: {
        email: String(customer.email || '').trim(),
        name: String(customer.name || '').trim(),
      },
      billing_address: {
        country: 'RS',
        city: String(shipping.city || 'Beograd').trim(),
        street: String(shipping.address || 'MAKETA Studio').trim(),
        zipcode: String(shipping.postalCode || '11000').trim(),
        state: 'RS',
      },
      ...(finalReturnUrl ? { return_url: finalReturnUrl } : {}),
      metadata: {
        order_ref: orderRef,
        total_rsd: String(Math.round(totalRsd)),
        shipping_rsd: String(Math.round(shippingRsd)),
        phone: String(customer.phone || '').slice(0, 40),
        shipping_address: shippingAddr,
        summary: itemsSummary,
      },
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`DodoPayments greška (${response.status}): ${errText.slice(0, 240)}`);
  }

  const session = await response.json();
  return {
    ok: true,
    mode: env,
    orderRef,
    sessionId: session.session_id || session.id || null,
    checkoutUrl: session.checkout_url || null,
    subtotalRsd,
    shippingRsd,
    totalRsd,
    totalEur,
  };
}

/**
 * Verify Standard Webhooks HMAC-SHA256 signature sent by DodoPayments
 * Headers: webhook-id, webhook-timestamp, webhook-signature
 */
export function verifyDodoWebhookSignature(rawBody, headers = {}) {
  const secretRaw = process.env.DODO_PAYMENTS_WEBHOOK_SECRET || '';
  if (!secretRaw) {
    return { verified: false, skipped: true };
  }

  const webhookId = headers['webhook-id'] || headers['Webhook-Id'];
  const webhookTimestamp = headers['webhook-timestamp'] || headers['Webhook-Timestamp'];
  const webhookSignature = headers['webhook-signature'] || headers['Webhook-Signature'];

  if (!webhookId || !webhookTimestamp || !webhookSignature) {
    return { verified: false, reason: 'Nedostaju webhook potpis zaglavlja.' };
  }

  const tsNum = Number(webhookTimestamp);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > 300) {
    return { verified: false, reason: 'Webhook timestamp je istekao ili nije validan.' };
  }

  const secretBase64 = secretRaw.startsWith('whsec_') ? secretRaw.slice(6) : secretRaw;
  const keyBytes = Buffer.from(secretBase64, 'base64');
  const signedPayload = `${webhookId}.${webhookTimestamp}.${rawBody}`;
  const expectedSig = crypto.createHmac('sha256', keyBytes).update(signedPayload).digest('base64');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  const candidates = String(webhookSignature)
    .split(/\s+/)
    .map((part) => part.trim())
    .filter((part) => part.startsWith('v1,'))
    .map((part) => part.slice(3));

  const matched = candidates.some((cand) => {
    const candBuf = Buffer.from(cand, 'utf8');
    if (candBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(candBuf, expectedBuf);
  });

  if (!matched) {
    return { verified: false, reason: 'Neispravan webhook potpis.' };
  }
  return { verified: true, skipped: false };
}
