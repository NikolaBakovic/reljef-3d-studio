import nodemailer from 'nodemailer';

let cachedEtherealAccount = null;

export function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true';
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM?.trim() || (user ? `MAKETA Studio <${user}>` : 'MAKETA Studio <nikolabakovic30@gmail.com>');

  const configured = Boolean(host && user && pass);
  return { configured, host, port, secure, user, pass, from };
}

async function createTransporter(customSmtp) {
  // Allow one-off runtime SMTP override from UI settings if provided
  if (customSmtp?.host && customSmtp?.user && customSmtp?.pass) {
    return {
      mode: 'custom-smtp',
      from: customSmtp.from || `MAKETA Studio <${customSmtp.user}>`,
      transporter: nodemailer.createTransport({
        host: customSmtp.host,
        port: Number(customSmtp.port || 587),
        secure: Boolean(customSmtp.secure),
        auth: {
          user: customSmtp.user,
          pass: customSmtp.pass,
        },
      }),
    };
  }

  const cfg = getSmtpConfig();
  if (cfg.configured) {
    return {
      mode: 'smtp',
      from: cfg.from,
      transporter: nodemailer.createTransport({
        host: cfg.host,
        port: cfg.port,
        secure: cfg.secure,
        auth: {
          user: cfg.user,
          pass: cfg.pass,
        },
      }),
    };
  }

  // Zero-config fallback: Ethereal real SMTP test inbox so the user can inspect the full email & STL attachment right away
  if (!cachedEtherealAccount) {
    cachedEtherealAccount = await nodemailer.createTestAccount();
  }
  return {
    mode: 'ethereal-preview',
    from: `MAKETA Studio <${cachedEtherealAccount.user}>`,
    transporter: nodemailer.createTransport({
      host: cachedEtherealAccount.smtp.host,
      port: cachedEtherealAccount.smtp.port,
      secure: cachedEtherealAccount.smtp.secure,
      auth: {
        user: cachedEtherealAccount.user,
        pass: cachedEtherealAccount.pass,
      },
    }),
  };
}

export function buildStudioOrderUrl(siteUrl = 'https://reljef-3d-studio.vercel.app', item = {}) {
  const base = String(siteUrl || 'https://reljef-3d-studio.vercel.app').replace(/\/$/, '');
  const lat = Number(item.lat);
  const lon = Number(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return `${base}/studio`;
  }
  const size = Math.round(Number(item.sizeMeters || 800));
  const bearing = Math.round(Number(item.bearingDeg || 0));
  const printSize = Number(item.printSizeMm) === 180 ? 180 : 240;
  const title = String(item.locationTitle || 'Maketa').trim();
  const params = new URLSearchParams({
    lat: lat.toFixed(5),
    lon: lon.toFixed(5),
    size: String(size),
    bearing: String(bearing),
    printSize: String(printSize),
    title,
    fromOrder: '1',
  });
  return `${base}/studio?${params.toString()}`;
}

export async function sendModelEmail({
  to,
  locationTitle,
  subtitle,
  coordinates,
  printSizeMm,
  scaleText,
  triangleCount,
  buildingCount,
  stlBuffer,
  stlFilename,
  threemfBuffer,
  threemfFilename,
  renderBuffer,
  renderFilename,
  customSmtp,
}) {
  const { mode, from, transporter } = await createTransporter(customSmtp);

  const safeTitle = locationTitle || '3D Model Mesta';
  const attachments = [];
  const fileRows = [];
  const includedNames = [];

  if (threemfBuffer && threemfBuffer.length > 0) {
    const fn = threemfFilename || 'model-bambu-a1.3mf';
    const mb = (threemfBuffer.length / (1024 * 1024)).toFixed(2);
    attachments.push({
      filename: fn,
      content: threemfBuffer,
      contentType: 'model/3mf',
    });
    fileRows.push(`
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;color:#736d64;">Bambu .3mf projekat</td>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;font-weight:600;text-align:right;">${escapeHtml(fn)} (${mb} MB)</td>
        </tr>`);
    includedNames.push(`Bambu .3mf (${fn})`);
  }

  if (stlBuffer && stlBuffer.length > 0) {
    const fn = stlFilename || 'model-print-ready.stl';
    const mb = (stlBuffer.length / (1024 * 1024)).toFixed(2);
    attachments.push({
      filename: fn,
      content: stlBuffer,
      contentType: 'model/stl',
    });
    fileRows.push(`
        <tr>
          <td style="padding:10px 14px;color:#736d64;">Binary .STL fajl</td>
          <td style="padding:10px 14px;font-weight:600;text-align:right;">${escapeHtml(fn)} (${mb} MB)</td>
        </tr>`);
    includedNames.push(`STL (${fn})`);
  }

  if (attachments.length === 0) {
    throw new Error('Nedostaje .3mf ili .stl fajl za slanje na mejl.');
  }

  let renderBlockHtml = '';
  if (renderBuffer && renderBuffer.length > 0) {
    attachments.push({
      filename: renderFilename || 'studio-render.png',
      content: renderBuffer,
      contentType: 'image/png',
      cid: 'studiorender@reljef3d',
    });
    renderBlockHtml = `
      <div style="margin:24px 0;text-align:center;">
        <img src="cid:studiorender@reljef3d" alt="Studio Render: ${escapeHtml(safeTitle)}" style="max-width:100%;border-radius:12px;border:1px solid #e5e2dc;box-shadow:0 12px 30px rgba(0,0,0,0.08);" />
      </div>
    `;
  }

  const formatSummary =
    threemfBuffer?.length && stlBuffer?.length
      ? 'Bambu Lab A1 .3mf projekat i vodonepropusni Binary .STL fajl'
      : threemfBuffer?.length
        ? 'Bambu Lab A1 .3mf projekat spreman za Slice'
        : 'vodonepropusni (watertight) Binary .STL fajl';

  const html = `
<!DOCTYPE html>
<html lang="sr">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background:#f4f2ee;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1d1b18;">
  <div style="max-width:640px;margin:32px auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e6e2da;box-shadow:0 16px 40px rgba(24,20,15,0.06);">
    <div style="background:#181715;color:#f7f5f0;padding:28px 32px;">
      <div style="font-size:11px;letter-spacing:0.24em;text-transform:uppercase;color:#c8b89a;margin-bottom:8px;">MAKETA · PRO STUDIO</div>
      <h1 style="margin:0;font-size:24px;font-weight:600;letter-spacing:-0.01em;">Tvoj 3D model je spreman za štampu</h1>
      <p style="margin:8px 0 0;color:#b8b2a7;font-size:14px;">${escapeHtml(safeTitle)}${subtitle ? ` · ${escapeHtml(subtitle)}` : ''}</p>
    </div>

    <div style="padding:28px 32px;">
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#35312c;">
        U prilogu ovog mejla nalazi se <strong>${formatSummary}</strong>${renderBuffer ? ', kao i studijski render modela' : ''}.
      </p>

      ${renderBlockHtml}

      <table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:13px;background:#faf8f4;border-radius:10px;overflow:hidden;">
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;color:#736d64;">Lokacija</td>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;font-weight:600;text-align:right;">${escapeHtml(safeTitle)}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;color:#736d64;">Koordinate</td>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;font-weight:600;text-align:right;">${escapeHtml(coordinates || 'nije uneto')}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;color:#736d64;">Dimenzije za štampu</td>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;font-weight:600;text-align:right;">${printSizeMm} × ${printSizeMm} mm</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;color:#736d64;">Razmera</td>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;font-weight:600;text-align:right;">${escapeHtml(scaleText || 'nije uneto')}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;color:#736d64;">Objekti / Trouglovi</td>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;font-weight:600;text-align:right;">${buildingCount || 0} zgrada · ${Number(triangleCount || 0).toLocaleString('sr-RS')} trouglova</td>
        </tr>
        ${fileRows.join('')}
      </table>

      <div style="background:#f5f2eb;border-left:3px solid #9e845c;padding:14px 16px;border-radius:0 8px 8px 0;margin-top:20px;">
        <div style="font-weight:600;font-size:13px;margin-bottom:6px;color:#1d1b18;">Preporučena podešavanja za 3D štampu & montažu u ram</div>
        <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.65;color:#4a453e;">
          <li><strong>Bambu .3mf:</strong> Otvori direktno u Bambu Studiju: podešavanja (Arachne, Lightning 15%, slojevi) su već upisana unutra.</li>
          <li><strong>Orijentacija:</strong> Ravno na podlozi (Z = 0 je poravnato, bez supporta osim za velike mostove/Geneks).</li>
          <li><strong>Filament:</strong> Jednobojni Matte PLA (Mat Bela, Slonovača, Siva ili Antracit).</li>
          <li><strong>Reka (papir ispod modela):</strong> Iseci svetloplavi papir (160–250 g) i postavi direktno iza 3D modela u ramu.</li>
        </ul>
      </div>
    </div>

    <div style="padding:16px 32px;background:#faf8f4;border-top:1px solid #ece8e0;font-size:12px;color:#8a8379;text-align:center;">
      Generisano pomoću MAKETA Pro Studio · Podaci mapa: © OpenStreetMap contributors
    </div>
  </div>
</body>
</html>
  `.trim();

  const info = await transporter.sendMail({
    from,
    to,
    subject: `Tvoj 3D model za štampu: ${safeTitle} (${printSizeMm}×${printSizeMm} mm)`,
    text: `Tvoj 3D model "${safeTitle}" (${printSizeMm}x${printSizeMm} mm) je spreman za 3D štampu! Priloženi fajlovi: ${includedNames.join(', ')}.`,
    html,
    attachments,
  });

  const previewUrl = mode === 'ethereal-preview' ? nodemailer.getTestMessageUrl(info) : null;

  return {
    mode,
    messageId: info.messageId,
    previewUrl,
  };
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const FRAME_LABELS = {
  black: 'Mat crni drveni ram',
  white: 'Mat beli drveni ram',
  oak: 'Prirodni hrast (pravo drvo)',
  walnut: 'Tamni orah (pravo drvo)',
};

function getFrameLabel(frameId) {
  const key = String(frameId || 'black').toLowerCase();
  return FRAME_LABELS[key] || FRAME_LABELS.black;
}

export function buildSerbianWhatsAppUrl(phone, text = '') {
  let digits = String(phone || '').replace(/\D/g, '');
  if (!digits || digits.length < 7) return null;
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = `381${digits.slice(1)}`;
  else if (!digits.startsWith('381') && digits.startsWith('6') && digits.length <= 10) {
    digits = `381${digits}`;
  }
  const msg = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${digits}${msg}`;
}

export async function sendOrderNotificationEmail({
  orderRef,
  items = [],
  customer = {},
  shipping = {},
  addons = {},
  paymentMethod = 'Plaćanje pouzećem pri preuzimanju',
  baseSubtotalRsd = 0,
  pairDiscountRsd = 0,
  giftBoxRsd = 0,
  priorityRsd = 0,
  subtotalRsd = 0,
  shippingRsd = 0,
  totalRsd = 0,
  siteUrl = 'https://reljef-3d-studio.vercel.app',
  attachments = [],
  attachmentNotes = [],
}) {
  const cfg = getSmtpConfig();
  if (!cfg.configured) {
    return { emailSent: false };
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    connectionTimeout: 4000,
    greetingTimeout: 4000,
    socketTimeout: 6000,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });

  const workshopTo = process.env.WORKSHOP_EMAIL?.trim() || cfg.user;
  const isPriority = Boolean(addons?.priority48h);
  const isGiftBox = Boolean(addons?.giftBox);
  const orderDedication = String(addons?.dedicationText || '').trim();
  const locationsSummary = items
    .map(
      (it) =>
        `${it.locationTitle || 'Maketa'} (${Number(it.printSizeMm) === 180 ? 18 : 24} cm, ${getFrameLabel(it.frameId)})`
    )
    .join(', ');

  const cityLine = [shipping.postalCode, shipping.city].filter(Boolean).join(' ');
  const waText = `Pozdrav ${customer.name || ''}! Primili smo tvoju MAKETA porudžbinu ${orderRef} (${locationsSummary}, ukupno ${Math.round(totalRsd).toLocaleString('sr-RS')} RSD pouzećem). Možeš li samo kratko da potvrdiš adresu: ${shipping.address}, ${cityLine}? Krećemo sa ručnom proverom modela pre štampe!`;
  const waUrl = buildSerbianWhatsAppUrl(customer.phone, waText);
  const telHref = customer.phone ? `tel:${String(customer.phone).replace(/[^\d+]/g, '')}` : null;

  const itemsRows = items
    .map((it, idx) => {
      const sizeCm = Number(it.printSizeMm) === 180 ? 18 : 24;
      const frameLabel = getFrameLabel(it.frameId);
      const coords =
        Number.isFinite(Number(it.lat)) && Number.isFinite(Number(it.lon))
          ? `${Number(it.lat).toFixed(5)}, ${Number(it.lon).toFixed(5)}`
          : 'nije uneto';
      const noteHtml = it.note
        ? `<div style="margin-top:4px;color:#9c2c23;font-size:12px;">Napomena: ${escapeHtml(it.note)}</div>`
        : '';
      const dedHtml = it.dedication
        ? `<div style="margin-top:3px;color:#5a4630;font-size:12px;"><strong>Posveta (gratis kartica):</strong> ${escapeHtml(it.dedication)}</div>`
        : '';
      const bearingNote =
        Number(it.bearingDeg) && Math.abs(Number(it.bearingDeg)) >= 0.5
          ? ` · Rotacija: ${Number(it.bearingDeg) > 0 ? '+' : ''}${Math.round(Number(it.bearingDeg))}°`
          : '';
      const studioUrl = buildStudioOrderUrl(siteUrl, it);
      return `
        <tr>
          <td style="padding:12px;border-bottom:1px solid #ece8e0;">
            <strong>${idx + 1}. ${escapeHtml(it.locationTitle || 'Lokacija')}</strong>
            <div style="font-size:12px;color:#6d665c;margin-top:2px;">${sizeCm} × ${sizeCm} cm · <strong>Ram: ${escapeHtml(frameLabel)}</strong> · Obuhvat: ${Number(it.sizeMeters || 800)} m${bearingNote} · Koordinate: ${coords}</div>
            ${dedHtml}
            ${noteHtml}
            <div style="margin-top:9px;">
              <a href="${escapeHtml(studioUrl)}" style="display:inline-block;background:#181715;color:#f7f5f0;text-decoration:none;font-size:12px;font-weight:600;padding:7px 12px;border-radius:4px;">Otvori u Pro Studiju (.3mf / .stl) →</a>
            </div>
          </td>
        </tr>`;
    })
    .join('');

  const priorityBannerHtml = isPriority
    ? `<div style="background:#b5382a;color:#ffffff;padding:10px 26px;font-size:12.5px;font-weight:700;letter-spacing:0.06em;">⚡ PRIORITETNA IZRADA 48h: OVA PORUDŽBINA IDE PRVA NA ŠTAMPAČ</div>`
    : '';

  const giftBoxHtml =
    isGiftBox || orderDedication
      ? `<div style="background:#fbf5e8;border:1px solid #e1cfa7;padding:11px 14px;margin:12px 0;font-size:13px;color:#4a3b20;">
          ${isGiftBox ? '<div><strong>🎁 Tvrda crna magnetna poklon kutija + ukrasna traka (+900 RSD)</strong></div>' : ''}
          ${orderDedication ? `<div style="margin-top:3px;"><strong>Posveta za gratis karticu:</strong> „${escapeHtml(orderDedication)}”</div>` : ''}
        </div>`
      : '';

  const quickActionsHtml =
    waUrl || telHref
      ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 16px;">
          ${
            waUrl
              ? `<a href="${escapeHtml(waUrl)}" style="display:inline-block;background:#1e7a48;color:#ffffff;text-decoration:none;font-size:12.5px;font-weight:700;padding:9px 14px;border-radius:4px;">Potvrdi na WhatsApp-u (1 klik) →</a>`
              : ''
          }
          ${
            telHref
              ? `<a href="${escapeHtml(telHref)}" style="display:inline-block;background:#f4f2ee;color:#181715;border:1px solid #d5cdc0;text-decoration:none;font-size:12.5px;font-weight:600;padding:9px 14px;border-radius:4px;">Pozovi kupca</a>`
              : ''
          }
        </div>`
      : '';

  const courierCopyText = [
    `IME: ${customer.name || ''}`,
    `ADRESA: ${shipping.address || ''}`,
    `MESTO: ${cityLine}`.trim(),
    `TEL: ${customer.phone || ''}`,
    `RAM: ${items.map((it) => getFrameLabel(it.frameId)).join(', ')}`,
    `OTKUP: ${Math.round(totalRsd)} RSD`,
    `REF: ${orderRef}${isPriority ? ' [HITNO 48h]' : ''}${isGiftBox ? ' [POKLON]' : ''}`,
  ].join('\n');

  const attachmentNotesHtml = `
      <div style="background:#f5f2eb;border-left:3px solid #9e845c;padding:10px 14px;margin:14px 0;font-size:12.5px;line-height:1.55;color:#4a453e;">
        Za preuzimanje .3mf ili .stl fajla klikni na dugme <strong>Otvori u Pro Studiju</strong> iznad.
      </div>`;

  const totalsLines = [
    baseSubtotalRsd > 0 ? `Makete: ${Math.round(baseSubtotalRsd).toLocaleString('sr-RS')} RSD` : null,
    pairDiscountRsd > 0 ? `Popust za par: -${Math.round(pairDiscountRsd).toLocaleString('sr-RS')} RSD` : null,
    giftBoxRsd > 0 ? `Poklon kutija: +${Math.round(giftBoxRsd).toLocaleString('sr-RS')} RSD` : null,
    priorityRsd > 0 ? `Prioritet 48h: +${Math.round(priorityRsd).toLocaleString('sr-RS')} RSD` : null,
    `Dostava: ${shippingRsd === 0 ? 'Besplatna' : `${Math.round(shippingRsd).toLocaleString('sr-RS')} RSD`}`,
  ]
    .filter(Boolean)
    .join(' · ');

  const workshopHtml = `
<!DOCTYPE html>
<html lang="sr">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:20px;background:#f4f2ee;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1d1b18;">
  <div style="max-width:620px;margin:0 auto;background:#fff;border:1px solid #e6e2da;">
    <div style="background:#181715;color:#f7f5f0;padding:22px 26px;">
      <div style="font-size:11px;letter-spacing:0.2em;color:#c8b89a;">MAKETA · NOVA PORUDŽBINA</div>
      <h1 style="margin:6px 0 0;font-size:22px;">${escapeHtml(orderRef)}: ${Math.round(totalRsd).toLocaleString('sr-RS')} RSD</h1>
    </div>
    ${priorityBannerHtml}
    <div style="padding:22px 26px;font-size:14px;line-height:1.6;">
      <p style="margin:0 0 8px;"><strong>Kupac:</strong> ${escapeHtml(customer.name)}<br/>
      <strong>Telefon:</strong> ${escapeHtml(customer.phone)}<br/>
      <strong>Email:</strong> ${escapeHtml(customer.email || 'nije unet')}<br/>
      <strong>Adresa:</strong> ${escapeHtml(shipping.address)}, ${escapeHtml(cityLine)}<br/>
      <strong>Plaćanje:</strong> ${escapeHtml(paymentMethod)}</p>
      ${quickActionsHtml}
      ${giftBoxHtml}
      <table style="width:100%;border-collapse:collapse;background:#faf8f4;border:1px solid #ece8e0;margin:14px 0;">
        ${itemsRows}
      </table>
      ${attachmentNotesHtml}
      <div style="background:#f8f7f4;border:1px dashed #c8c0b3;padding:10px 12px;margin:14px 0;font-family:Consolas,Menlo,monospace;font-size:11.5px;white-space:pre-line;color:#35312c;">
        <div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:10.5px;font-weight:700;color:#7a746b;margin-bottom:4px;letter-spacing:0.06em;">ZA KURIRA / POSTEXPRESS (KOPIRAJ):</div>${escapeHtml(courierCopyText)}
      </div>
      <p style="margin:12px 0 0;font-size:13px;color:#4a453e;">
        ${totalsLines}<br/>
        <strong>Ukupno za naplatu kuriru: ${Math.round(totalRsd).toLocaleString('sr-RS')} RSD</strong>
      </p>
    </div>
  </div>
</body>
</html>`.trim();

  const mailTasks = [
    transporter.sendMail({
      from: cfg.from,
      to: workshopTo,
      replyTo: customer.email || undefined,
      subject: `${isPriority ? '[HITNO 48h] ' : ''}Nova MAKETA porudžbina ${orderRef} (${Math.round(totalRsd).toLocaleString('sr-RS')} RSD)`,
      html: workshopHtml,
      ...(Array.isArray(attachments) && attachments.length > 0 ? { attachments } : {}),
    }),
  ];

  if (customer.email) {
    const customerHtml = `
<!DOCTYPE html>
<html lang="sr">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:20px;background:#f4f2ee;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1d1b18;">
  <div style="max-width:580px;margin:0 auto;background:#fff;border:1px solid #e6e2da;">
    <div style="background:#181715;color:#f7f5f0;padding:22px 26px;">
      <div style="font-size:11px;letter-spacing:0.2em;color:#c8b89a;">MAKETA</div>
      <h1 style="margin:6px 0 0;font-size:21px;">Hvala! Vaša porudžbina je primljena.</h1>
    </div>
    <div style="padding:22px 26px;font-size:14px;line-height:1.65;">
      <p style="margin:0 0 12px;">Broj porudžbine: <strong>${escapeHtml(orderRef)}</strong><br/>
      Iznos za plaćanje pouzećem: <strong>${Math.round(totalRsd).toLocaleString('sr-RS')} RSD</strong></p>
      <p style="margin:0 0 12px;">Naš tim pregleda vašu lokaciju i javlja vam se na Viber/WhatsApp u roku od 2 sata pre početka izrade. Plaćate tek gotovinom kuriru kad paket stigne u vaše ruke.</p>
      <p style="margin:0;color:#6d665c;font-size:12.5px;">MAKETA · Garancija tačnosti mape i bezbedne dostave · Ručna izrada u Srbiji · nikolabakovic30@gmail.com</p>
    </div>
  </div>
</body>
</html>`.trim();

    mailTasks.push(
      transporter.sendMail({
        from: cfg.from,
        to: customer.email,
        subject: `MAKETA: Potvrda porudžbine ${orderRef}`,
        html: customerHtml,
      })
    );
  }

  const results = await Promise.allSettled(mailTasks);
  const workshopResult = results[0];
  const customerResult = results[1];

  if (workshopResult.status === 'rejected') {
    console.warn('Workshop order email failed:', workshopResult.reason?.message || workshopResult.reason);
  }
  if (customerResult && customerResult.status === 'rejected') {
    console.warn('Customer confirmation email failed:', customerResult.reason?.message || customerResult.reason);
  }

  return { emailSent: workshopResult.status === 'fulfilled' };
}

export async function sendB2bInquiryEmail({
  inquiryType = 'b2b',
  desiredSize = '',
  name,
  company = '',
  email = '',
  phone = '',
  quantity = '',
  cityOrProject = '',
  message = '',
}) {
  const cfg = getSmtpConfig();
  if (!cfg.configured) {
    return { emailSent: false };
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    connectionTimeout: 4000,
    greetingTimeout: 4000,
    socketTimeout: 6000,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });

  const isLargeCustom = inquiryType === 'large-custom';
  const workshopTo = process.env.WORKSHOP_EMAIL?.trim() || cfg.user;
  const waMessage = isLargeCustom
    ? `Pozdrav ${name || ''}! Hvala na upitu za veću custom maketu (${cityOrProject || 'po izboru'}${desiredSize ? `, ${desiredSize}` : ''}). Hajde da se dogovorimo oko tačnog kadra, detalja i roka.`
    : `Pozdrav ${name || ''}! Hvala na B2B upitu za MAKETA arhitektonske makete (${cityOrProject || company || ''}). Kada vam odgovara da se čujemo oko detalja?`;
  const waUrl = buildSerbianWhatsAppUrl(phone, waMessage);

  const kicker = isLargeCustom
    ? 'MAKETA · VELIKA CUSTOM MAKETA (>25×25 CM)'
    : 'MAKETA · B2B UPIT';
  const heading = isLargeCustom
    ? `${name || 'Novi kupac'}${desiredSize ? ` (${desiredSize})` : ''}`
    : company || name || 'Novi B2B klijent';
  const subject = isLargeCustom
    ? `MAKETA velika custom maketa: ${name} (${desiredSize || 'po dogovoru'})`
    : `MAKETA B2B upit: ${company || name} (${quantity || 'serija'})`;

  const html = `
<!DOCTYPE html>
<html lang="sr">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:20px;background:#f4f2ee;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1d1b18;">
  <div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #e6e2da;">
    <div style="background:#181715;color:#f7f5f0;padding:20px 24px;">
      <div style="font-size:11px;letter-spacing:0.2em;color:#c8b89a;">${escapeHtml(kicker)}</div>
      <h1 style="margin:6px 0 0;font-size:20px;">${escapeHtml(heading)}</h1>
    </div>
    <div style="padding:20px 24px;font-size:14px;line-height:1.65;">
      <p style="margin:0 0 12px;">
        <strong>Kontakt:</strong> ${escapeHtml(name)}<br/>
        ${isLargeCustom ? `<strong>Željena dimenzija:</strong> ${escapeHtml(desiredSize || 'po dogovoru')}<br/>` : `<strong>Firma:</strong> ${escapeHtml(company || 'nije uneto')}<br/>`}
        <strong>Email:</strong> ${escapeHtml(email || 'nije uneto')}<br/>
        <strong>Telefon:</strong> ${escapeHtml(phone || 'nije uneto')}<br/>
        ${isLargeCustom ? '' : `<strong>Količina:</strong> ${escapeHtml(quantity || 'nije uneto')}<br/>`}
        <strong>Lokacija / Projekat:</strong> ${escapeHtml(cityOrProject || 'nije uneto')}
      </p>
      ${message ? `<div style="background:#faf8f4;border-left:3px solid #9e845c;padding:10px 14px;margin:12px 0;">${escapeHtml(message)}</div>` : ''}
      ${waUrl ? `<a href="${escapeHtml(waUrl)}" style="display:inline-block;background:#1e7a48;color:#fff;text-decoration:none;font-size:12.5px;font-weight:700;padding:9px 14px;border-radius:4px;">Odgovori na WhatsApp-u →</a>` : ''}
    </div>
  </div>
</body>
</html>`.trim();

  await transporter.sendMail({
    from: cfg.from,
    to: workshopTo,
    replyTo: email || undefined,
    subject,
    html,
  });

  return { emailSent: true };
}
