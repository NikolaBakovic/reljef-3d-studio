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
  renderBuffer,
  renderFilename,
  customSmtp,
}) {
  const { mode, from, transporter } = await createTransporter(customSmtp);

  const safeTitle = locationTitle || '3D Model Mesta';
  const stlSizeMb = (stlBuffer.length / (1024 * 1024)).toFixed(2);

  const attachments = [
    {
      filename: stlFilename,
      content: stlBuffer,
      contentType: 'model/stl',
    },
  ];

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
        <img src="cid:studiorender@reljef3d" alt="Studio Render — ${safeTitle}" style="max-width:100%;border-radius:12px;border:1px solid #e5e2dc;box-shadow:0 12px 30px rgba(0,0,0,0.08);" />
      </div>
    `;
  }

  const html = `
<!DOCTYPE html>
<html lang="sr">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background:#f4f2ee;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1d1b18;">
  <div style="max-width:640px;margin:32px auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e6e2da;box-shadow:0 16px 40px rgba(24,20,15,0.06);">
    <div style="background:#181715;color:#f7f5f0;padding:28px 32px;">
      <div style="font-size:11px;letter-spacing:0.24em;text-transform:uppercase;color:#c8b89a;margin-bottom:8px;">RELJEF 3D STUDIO</div>
      <h1 style="margin:0;font-size:24px;font-weight:600;letter-spacing:-0.01em;">Tvoj 3D model je spreman za štampu</h1>
      <p style="margin:8px 0 0;color:#b8b2a7;font-size:14px;">${safeTitle}${subtitle ? ` · ${subtitle}` : ''}</p>
    </div>

    <div style="padding:28px 32px;">
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#35312c;">
        U prilogu ovog mejla nalazi se tvoj <strong>vodonepropusni (watertight) Binary STL fajl</strong> spreman za 3D štampu${renderBuffer ? ', kao i studijski render modela' : ''}.
      </p>

      ${renderBlockHtml}

      <table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:13px;background:#faf8f4;border-radius:10px;overflow:hidden;">
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;color:#736d64;">Lokacija</td>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;font-weight:600;text-align:right;">${safeTitle}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;color:#736d64;">Koordinate</td>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;font-weight:600;text-align:right;">${coordinates || '—'}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;color:#736d64;">Dimenzije za štampu</td>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;font-weight:600;text-align:right;">${printSizeMm} × ${printSizeMm} mm</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;color:#736d64;">Razmera</td>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;font-weight:600;text-align:right;">${scaleText || '—'}</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;color:#736d64;">Objekti / Trouglovi</td>
          <td style="padding:10px 14px;border-bottom:1px solid #ece8e0;font-weight:600;text-align:right;">${buildingCount || 0} zgrada · ${Number(triangleCount || 0).toLocaleString('sr-RS')} trouglova</td>
        </tr>
        <tr>
          <td style="padding:10px 14px;color:#736d64;">STL fajl</td>
          <td style="padding:10px 14px;font-weight:600;text-align:right;">${stlFilename} (${stlSizeMb} MB)</td>
        </tr>
      </table>

      <div style="background:#f5f2eb;border-left:3px solid #9e845c;padding:14px 16px;border-radius:0 8px 8px 0;margin-top:20px;">
        <div style="font-weight:600;font-size:13px;margin-bottom:6px;color:#1d1b18;">Preporučena podešavanja za 3D štampu & montažu u ram</div>
        <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.65;color:#4a453e;">
          <li><strong>Orijentacija:</strong> Ravno na podlozi (Z = 0 je poravnato, nisu potrebni supporti).</li>
          <li><strong>Visina sloja (Layer height):</strong> 0.16 mm ili 0.12 mm · <strong>Infill:</strong> 15% Gyroid · <strong>Perimetri:</strong> 2–3.</li>
          <li><strong>Filament:</strong> Jednobojni Matte PLA (Mat Bela, Slonovača, Siva ili Antracit).</li>
          <li><strong>Reka (papir ispod modela):</strong> Reke i vodene površine su fizički izrezane u STL modelu — iseci svetloplavi papir (160–250 g) ili mlečni plavi pleksiglas na dimenziju rama i postavi direktno iza 3D modela.</li>
          <li><strong>LED pozadinsko osvetljenje (opciono):</strong> Zalepi 5V COB LED traku (2700K/4000K) po zadnjem unutrašnjem obodu rama za ambijentalni oreol na zidu i blago prosvetljavanje reke.</li>
        </ul>
      </div>
    </div>

    <div style="padding:16px 32px;background:#faf8f4;border-top:1px solid #ece8e0;font-size:12px;color:#8a8379;text-align:center;">
      Generisano pomoću Reljef 3D Studio · Podaci mapa: © OpenStreetMap contributors
    </div>
  </div>
</body>
</html>
  `.trim();

  const info = await transporter.sendMail({
    from,
    to,
    subject: `Tvoj 3D model za štampu: ${safeTitle} (${printSizeMm}×${printSizeMm} mm)`,
    text: `Tvoj 3D model "${safeTitle}" (${printSizeMm}x${printSizeMm} mm) je spreman za 3D štampu! STL fajl (${stlFilename}) je u prilogu.`,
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

export async function sendOrderNotificationEmail({
  orderRef,
  items = [],
  customer = {},
  shipping = {},
  paymentMethod = 'Plaćanje pouzećem pri preuzimanju',
  subtotalRsd = 0,
  shippingRsd = 0,
  totalRsd = 0,
}) {
  const cfg = getSmtpConfig();
  if (!cfg.configured) {
    return { emailSent: false };
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });

  const workshopTo = process.env.WORKSHOP_EMAIL?.trim() || cfg.user;
  const itemsRows = items
    .map((it, idx) => {
      const sizeCm = Number(it.printSizeMm) === 180 ? 18 : 24;
      const coords =
        Number.isFinite(Number(it.lat)) && Number.isFinite(Number(it.lon))
          ? `${Number(it.lat).toFixed(5)}, ${Number(it.lon).toFixed(5)}`
          : '—';
      const noteHtml = it.note
        ? `<div style="margin-top:4px;color:#9c2c23;font-size:12px;">Napomena: ${escapeHtml(it.note)}</div>`
        : '';
      const bearingNote =
        Number(it.bearingDeg) && Math.abs(Number(it.bearingDeg)) >= 0.5
          ? ` · Rotacija: ${Number(it.bearingDeg) > 0 ? '+' : ''}${Math.round(Number(it.bearingDeg))}°`
          : '';
      return `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #ece8e0;">
            <strong>${idx + 1}. ${escapeHtml(it.locationTitle || 'Lokacija')}</strong>
            <div style="font-size:12px;color:#6d665c;">${sizeCm} × ${sizeCm} cm · Obuhvat: ${Number(it.sizeMeters || 800)} m${bearingNote} · Koordinate: ${coords}</div>
            ${noteHtml}
          </td>
        </tr>`;
    })
    .join('');

  const workshopHtml = `
<!DOCTYPE html>
<html lang="sr">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:20px;background:#f4f2ee;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1d1b18;">
  <div style="max-width:620px;margin:0 auto;background:#fff;border:1px solid #e6e2da;">
    <div style="background:#181715;color:#f7f5f0;padding:22px 26px;">
      <div style="font-size:11px;letter-spacing:0.2em;color:#c8b89a;">MAKETA · NOVA PORUDŽBINA</div>
      <h1 style="margin:6px 0 0;font-size:22px;">${escapeHtml(orderRef)} — ${Math.round(totalRsd).toLocaleString('sr-RS')} RSD</h1>
    </div>
    <div style="padding:22px 26px;font-size:14px;line-height:1.6;">
      <p style="margin:0 0 12px;"><strong>Kupac:</strong> ${escapeHtml(customer.name)}<br/>
      <strong>Telefon:</strong> ${escapeHtml(customer.phone)}<br/>
      <strong>Email:</strong> ${escapeHtml(customer.email)}<br/>
      <strong>Adresa:</strong> ${escapeHtml(shipping.address)}, ${escapeHtml(shipping.postalCode)} ${escapeHtml(shipping.city)}<br/>
      <strong>Plaćanje:</strong> ${escapeHtml(paymentMethod)}</p>
      <table style="width:100%;border-collapse:collapse;background:#faf8f4;border:1px solid #ece8e0;margin:14px 0;">
        ${itemsRows}
      </table>
      <p style="margin:12px 0 0;font-size:13px;color:#4a453e;">
        Međuzbir: ${Math.round(subtotalRsd).toLocaleString('sr-RS')} RSD · Dostava: ${
          shippingRsd === 0 ? 'Besplatna' : `${Math.round(shippingRsd).toLocaleString('sr-RS')} RSD`
        }<br/>
        <strong>Ukupno za naplatu kuriru: ${Math.round(totalRsd).toLocaleString('sr-RS')} RSD</strong>
      </p>
    </div>
  </div>
</body>
</html>`.trim();

  await transporter.sendMail({
    from: cfg.from,
    to: workshopTo,
    replyTo: customer.email || undefined,
    subject: `Nova MAKETA porudžbina ${orderRef} (${Math.round(totalRsd).toLocaleString('sr-RS')} RSD)`,
    html: workshopHtml,
  });

  if (customer.email) {
    try {
      await transporter.sendMail({
        from: cfg.from,
        to: customer.email,
        subject: `MAKETA — Potvrda porudžbine ${orderRef}`,
        html: `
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
      <p style="margin:0 0 12px;">Naš tim pregleda vašu lokaciju i eventualnu napomenu i javlja se pre početka izrade. Plaćanje vršite gotovinom kuriru prilikom preuzimanja paketa.</p>
      <p style="margin:0;color:#6d665c;font-size:12.5px;">MAKETA · Ručna izrada u Srbiji · nikolabakovic30@gmail.com</p>
    </div>
  </div>
</body>
</html>`.trim(),
      });
    } catch (custErr) {
      console.warn('Customer confirmation email failed:', custErr.message);
    }
  }

  return { emailSent: true };
}
