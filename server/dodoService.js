// DodoPayments REST Checkout & Webhook integration for Reljef 3D Studio

export function isDodoConfigured() {
  return Boolean(process.env.DODO_PAYMENTS_API_KEY && process.env.DODO_PRODUCT_ID);
}

export async function createDodoCheckoutSession({
  items = [],
  customer = {},
  shipping = {},
  totalRsd = 0,
  totalEur = 0,
  returnUrl = '',
}) {
  const orderRef = `REL-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

  const itemsSummary = items
    .map(
      (it, idx) =>
        `${idx + 1}. ${it.locationTitle} (${it.printSizeMm / 10}cm, ${
          it.renderStyle === 'studioColor' ? it.colorPaletteId : it.filamentId
        }${it.detailTier === 'hd' ? ', HD 0.2mm' : ', Std 0.4mm'}${it.ledEnabled ? ', LED' : ''}${
          it.includePlaque ? `, Posveta: "${it.plaqueTitle || ''}"` : ''
        }${it.highlightBuilding ? ', Istaknuta zgrada' : ''})${it.note ? ` [Napomena: ${it.note}]` : ''}`
    )
    .join(' | ')
    .slice(0, 500);

  if (!isDodoConfigured()) {
    return {
      ok: true,
      mode: 'demo_reservation',
      orderRef,
      checkoutUrl: null,
      totalRsd,
      totalEur,
      message:
        'DodoPayments API ključ još nije dodat u .env — porudžbina je zabeležena u test režimu sa svim parametrima i napomenom.',
    };
  }

  const env = process.env.DODO_PAYMENTS_ENVIRONMENT === 'live_mode' ? 'live_mode' : 'test_mode';
  const baseUrl = env === 'live_mode' ? 'https://live.dodopayments.com' : 'https://test.dodopayments.com';
  const apiKey = process.env.DODO_PAYMENTS_API_KEY;
  const productId = process.env.DODO_PRODUCT_ID;

  // Use the live EUR unit amount converted to integer cents for one-time checkout items when product allows pay_what_you_want or fixed quantity
  const response = await fetch(`${baseUrl}/checkout/sessions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      product_cart: [
        {
          product_id: productId,
          quantity: 1,
          amount: Math.max(100, Math.round(totalEur * 100)),
        },
      ],
      customer: {
        email: customer.email,
        name: customer.name,
      },
      billing_address: {
        country: 'RS',
        city: shipping.city || 'Beograd',
        street: shipping.address || 'Studio Reljef',
        zipcode: shipping.postalCode || '11000',
        state: 'RS',
      },
      return_url: returnUrl,
      metadata: {
        order_ref: orderRef,
        total_rsd: String(Math.round(totalRsd)),
        phone: String(customer.phone || '').slice(0, 40),
        summary: itemsSummary,
      },
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`DodoPayments greška (${response.status}): ${errText.slice(0, 200)}`);
  }

  const session = await response.json();
  return {
    ok: true,
    mode: env,
    orderRef,
    sessionId: session.session_id,
    checkoutUrl: session.checkout_url,
    totalRsd,
    totalEur,
  };
}
