import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { fetchMapData, searchLocations } from './mapService.js';
import { getMapTilerKey, hasMapTilerKey } from './maptilerService.js';
import {
  getSmtpConfig,
  sendB2bInquiryEmail,
  sendModelEmail,
  sendOrderNotificationEmail,
} from './emailService.js';
import {
  listSubscribers,
  removeSubscriber,
  subscribeEmail,
  subscribersToCsv,
} from './newsletterService.js';
import {
  computeServerTotals,
  createDodoCheckoutSession,
  isDodoConfigured,
  verifyDodoWebhookSignature,
} from './dodoService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const IS_VERCEL = Boolean(process.env.VERCEL);
const EXPORTS_DIR = IS_VERCEL ? '/tmp/exports' : path.join(ROOT_DIR, 'exports');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

await fs.mkdir(EXPORTS_DIR, { recursive: true }).catch(() => {});

const app = express();
app.use(cors());
app.use(
  express.json({
    limit: '5mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf.toString('utf8');
    },
  })
);
if (!IS_VERCEL) {
  app.use('/exports', express.static(EXPORTS_DIR));
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 60 * 1024 * 1024, // up to 60MB STL + render
  },
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

function getStudioPassword() {
  return (process.env.STUDIO_PASSWORD || 'Nikola123').trim();
}

function sha256Digest(val) {
  return crypto.createHash('sha256').update(String(val || '')).digest();
}

function signStudioToken(expiresAt) {
  return crypto
    .createHmac('sha256', getStudioPassword())
    .update(`maketa-studio-v1:${expiresAt}`)
    .digest('hex');
}

function createStudioToken() {
  const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const sig = signStudioToken(expiresAt);
  return `${expiresAt}.${sig}`;
}

function verifyStudioToken(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [expStr, sigHex] = parts;
  const expiresAt = Number(expStr);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;
  const expectedHex = signStudioToken(expiresAt);
  const sigBuf = Buffer.from(sigHex, 'utf8');
  const expBuf = Buffer.from(expectedHex, 'utf8');
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

app.post('/api/studio-auth', (req, res) => {
  const submitted = String(req.body?.password || '').trim();
  const expected = getStudioPassword();
  const ok = crypto.timingSafeEqual(sha256Digest(submitted), sha256Digest(expected));
  if (!ok) {
    return res.status(401).json({ ok: false, error: 'Pogrešna šifra.' });
  }
  return res.json({ ok: true, token: createStudioToken() });
});

function isStudioAuthorized(req) {
  const auth = String(req.headers.authorization || '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  return verifyStudioToken(token);
}

app.get('/api/studio-auth', (req, res) => {
  if (!isStudioAuthorized(req)) {
    return res.status(401).json({ authenticated: false });
  }
  return res.json({ authenticated: true });
});

const NEWSLETTER_WINDOW_MS = 10 * 60 * 1000;
const NEWSLETTER_MAX_PER_WINDOW = 10;
const newsletterRateMap = new Map();

function checkNewsletterRateLimit(ip) {
  const now = Date.now();
  if (newsletterRateMap.size > 500) {
    for (const [k, hits] of newsletterRateMap.entries()) {
      const fresh = hits.filter((t) => now - t < NEWSLETTER_WINDOW_MS);
      if (fresh.length === 0) newsletterRateMap.delete(k);
      else newsletterRateMap.set(k, fresh);
    }
  }
  const key = String(ip || 'unknown').split(',')[0].trim();
  const hits = (newsletterRateMap.get(key) || []).filter((t) => now - t < NEWSLETTER_WINDOW_MS);
  if (hits.length >= NEWSLETTER_MAX_PER_WINDOW) {
    return false;
  }
  hits.push(now);
  newsletterRateMap.set(key, hits);
  return true;
}

app.post('/api/newsletter/subscribe', async (req, res) => {
  try {
    // Silent honeypot for spam bots
    if (String(req.body?.website || '').trim()) {
      return res.json({
        ok: true,
        alreadySubscribed: false,
        message: 'Hvala na prijavi!',
      });
    }

    const clientIp = req.headers['x-forwarded-for'] || req.ip || 'unknown';
    if (!checkNewsletterRateLimit(clientIp)) {
      return res.status(429).json({
        ok: false,
        error: 'Previše pokušaja u kratkom roku. Pokušajte ponovo za par minuta.',
      });
    }

    const result = await subscribeEmail({
      email: req.body?.email,
      name: req.body?.name,
      source: req.body?.source,
    });

    return res.json({
      ok: true,
      alreadySubscribed: result.alreadySubscribed,
      message: result.alreadySubscribed
        ? 'Ovaj email je već prijavljen na MAKETA newsletter.'
        : 'Hvala! Uspešno si prijavljen na MAKETA newsletter.',
    });
  } catch (err) {
    const status = err?.statusCode === 400 ? 400 : 500;
    if (status === 500) {
      console.error('Newsletter subscribe error:', err);
    }
    return res.status(status).json({
      ok: false,
      error:
        status === 400
          ? err.message
          : 'Prijava trenutno nije uspela. Pokušajte ponovo za trenutak.',
    });
  }
});

app.get('/api/newsletter/subscribers', async (req, res) => {
  if (!isStudioAuthorized(req)) {
    return res.status(401).json({ ok: false, error: 'Potrebna je prijava u Pro Studio.' });
  }
  try {
    const data = await listSubscribers();
    return res.json(data);
  } catch (err) {
    console.error('Newsletter list error:', err);
    return res.status(500).json({ ok: false, error: 'Učitavanje liste nije uspelo.' });
  }
});

app.get('/api/newsletter/export.csv', async (req, res) => {
  if (!isStudioAuthorized(req)) {
    return res.status(401).json({ ok: false, error: 'Potrebna je prijava u Pro Studio.' });
  }
  try {
    const data = await listSubscribers();
    const csv = subscribersToCsv(data.subscribers);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="maketa-newsletter-${stamp}.csv"`);
    res.setHeader('Cache-Control', 'no-store');
    return res.send(csv);
  } catch (err) {
    console.error('Newsletter CSV export error:', err);
    return res.status(500).json({ ok: false, error: 'Izvoz CSV fajla nije uspeo.' });
  }
});

app.delete('/api/newsletter/subscribers', async (req, res) => {
  if (!isStudioAuthorized(req)) {
    return res.status(401).json({ ok: false, error: 'Potrebna je prijava u Pro Studio.' });
  }
  try {
    const email = req.body?.email || req.query?.email || '';
    const result = await removeSubscriber(email);
    return res.json(result);
  } catch (err) {
    const status = err?.statusCode === 400 ? 400 : 500;
    return res.status(status).json({
      ok: false,
      error: status === 400 ? err.message : 'Uklanjanje pretplatnika nije uspelo.',
    });
  }
});

app.get('/api/config/email-status', (_req, res) => {
  const cfg = getSmtpConfig();
  res.json({
    smtpConfigured: cfg.configured,
    host: cfg.configured ? cfg.host : null,
    from: cfg.from,
    mapTilerConfigured: hasMapTilerKey(),
    dodoConfigured: isDodoConfigured(),
  });
});

app.get('/api/config/shop-status', (_req, res) => {
  const mode = process.env.DODO_PAYMENTS_ENVIRONMENT === 'live_mode' ? 'live_mode' : 'test_mode';
  res.json({
    dodoConfigured: isDodoConfigured(),
    environment: mode,
    mode,
    hasWebhookSecret: Boolean(process.env.DODO_PAYMENTS_WEBHOOK_SECRET),
  });
});

app.post('/api/b2b-inquiry', async (req, res) => {
  try {
    if (String(req.body?.website || '').trim()) {
      return res.json({ ok: true, id: 'B2B-SPAM', message: 'Hvala! Upit je primljen.' });
    }
    const inquiryType = req.body?.inquiryType === 'large-custom' ? 'large-custom' : 'b2b';
    const packageType = String(req.body?.packageType || '').trim().slice(0, 120);
    const desiredSize = String(req.body?.desiredSize || packageType || '').trim().slice(0, 120);
    const name = String(req.body?.name || '').trim();
    const company = String(req.body?.company || '').trim();
    const email = String(req.body?.email || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const quantity = String(req.body?.quantity || '').trim();
    const projectName = String(req.body?.projectName || '').trim();
    const location = String(req.body?.location || '').trim();
    const cityOrProject = String(
      req.body?.cityOrProject || [projectName, location].filter(Boolean).join(' - ')
    ).trim();
    const message = String(req.body?.message || '').trim().slice(0, 1200);

    if (name.length < 2) {
      return res.status(400).json({ error: 'Unesite ime i prezime.' });
    }
    if (!email && phone.length < 6) {
      return res.status(400).json({ error: 'Unesite email ili broj telefona za kontakt.' });
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Unesite ispravnu email adresu.' });
    }

    const inquiryId = `B2B-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    console.log(
      'MAKETA INQUIRY:',
      JSON.stringify({
        id: inquiryId,
        inquiryType,
        packageType,
        desiredSize,
        name,
        company,
        email,
        phone,
        quantity,
        projectName,
        location,
        cityOrProject,
      })
    );

    let emailSent = false;
    try {
      const resMail = await sendB2bInquiryEmail({
        inquiryType,
        desiredSize,
        name,
        company,
        email,
        phone,
        quantity,
        cityOrProject,
        message,
      });
      emailSent = Boolean(resMail?.emailSent);
    } catch (err) {
      console.warn('B2B/custom inquiry email failed:', err.message);
    }

    return res.json({
      ok: true,
      id: inquiryId,
      emailSent,
      message:
        inquiryType === 'large-custom'
          ? 'Hvala! Upit za veliku custom maketu je primljen. Javljamo ti se u roku od 24 sata sa predlogom i cenom.'
          : 'Hvala! Javljamo se sa 3D predlogom i cenom u roku od 24 sata.',
    });
  } catch (err) {
    console.error('B2B inquiry error:', err);
    return res.status(500).json({ error: 'Slanje upita nije uspelo. Pokušajte ponovo.' });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const { items = [], customer = {}, shipping = {} } = req.body || {};
    const rawAddons = req.body?.addons || {};
    const addons = {
      giftBox: Boolean(rawAddons.giftBox),
      priority48h: Boolean(rawAddons.priority48h),
      dedicationText: String(rawAddons.dedicationText || '').trim().slice(0, 220),
    };
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Korpa je prazna.' });
    }
    const name = String(customer.name || '').trim();
    const email = String(customer.email || '').trim();
    const phone = String(customer.phone || '').trim();
    const city = String(shipping.city || '').trim();
    const address = String(shipping.address || '').trim();
    const postalCode = String(shipping.postalCode || '').trim();

    if (name.length < 2) {
      return res.status(400).json({ error: 'Unesite ime i prezime.' });
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Unesite ispravnu email adresu.' });
    }
    if (phone.length < 6) {
      return res.status(400).json({ error: 'Unesite broj telefona za kurira.' });
    }
    if (city.length < 2 || address.length < 3) {
      return res.status(400).json({ error: 'Unesite grad i adresu za dostavu.' });
    }

    const {
      baseSubtotalRsd,
      pairDiscountRsd,
      giftBoxRsd,
      priorityRsd,
      subtotalRsd,
      shippingRsd,
      totalRsd,
    } = computeServerTotals(items, addons);
    const orderRef = `MAK-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;
    const paymentMethod = 'Plaćanje pouzećem pri preuzimanju';

    console.log(
      'MAKETA ORDER RECEIVED:',
      JSON.stringify({
        orderRef,
        customer: { name, email, phone },
        shipping: { city, address, postalCode },
        addons,
        items: items.map((it) => ({
          locationTitle: it.locationTitle,
          lat: it.lat,
          lon: it.lon,
          sizeMeters: it.sizeMeters,
          printSizeMm: it.printSizeMm,
          frameId: it.frameId || 'black',
          dedication: it.dedication || '',
          note: it.note || '',
        })),
        baseSubtotalRsd,
        pairDiscountRsd,
        giftBoxRsd,
        priorityRsd,
        subtotalRsd,
        shippingRsd,
        totalRsd,
        paymentMethod,
      })
    );

    const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    const siteUrl = (process.env.SITE_URL || (host ? `${proto}://${host}` : 'https://reljef-3d-studio.vercel.app')).replace(/\/$/, '');
    const shouldSubscribe = Boolean(req.body?.newsletterOptIn || customer?.newsletterOptIn);

    const sideEffectTasks = [
      sendOrderNotificationEmail({
        orderRef,
        items,
        customer: { name, email, phone },
        shipping: { city, address, postalCode },
        addons,
        paymentMethod,
        baseSubtotalRsd,
        pairDiscountRsd,
        giftBoxRsd,
        priorityRsd,
        subtotalRsd,
        shippingRsd,
        totalRsd,
        siteUrl,
      }).catch((mailErr) => {
        console.warn('Order notification email failed:', mailErr.message);
        return { emailSent: false };
      }),
    ];

    if (shouldSubscribe && email) {
      sideEffectTasks.push(
        subscribeEmail({ email, name, source: 'checkout' }).catch((subErr) => {
          console.warn('Checkout newsletter opt-in failed:', subErr.message);
          return null;
        })
      );
    }

    let emailSent = false;
    const attachmentsCount = 0;
    let timeoutId;
    try {
      const timeoutPromise = new Promise((resolve) => {
        timeoutId = setTimeout(() => resolve({ timedOut: true }), 4500);
      });
      const outcome = await Promise.race([
        Promise.allSettled(sideEffectTasks).then((results) => ({ timedOut: false, results })),
        timeoutPromise,
      ]);
      if (outcome.timedOut) {
        console.warn(`Order ${orderRef} side effects exceeded 4500ms timeout; responding immediately.`);
      } else {
        const mailOutcome = outcome.results[0];
        if (mailOutcome?.status === 'fulfilled') {
          emailSent = Boolean(mailOutcome.value?.emailSent);
        }
      }
    } catch (sideErr) {
      console.warn('Order side effects failed:', sideErr.message);
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }

    res.json({
      ok: true,
      mode: 'cod_order',
      orderRef,
      paymentMethod,
      addons,
      baseSubtotalRsd,
      pairDiscountRsd,
      giftBoxRsd,
      priorityRsd,
      subtotalRsd,
      shippingRsd,
      totalRsd,
      emailSent,
      attachmentsCount,
    });
  } catch (err) {
    console.error('Order creation error:', err);
    res.status(500).json({ error: err.message || 'Slanje porudžbine nije uspelo.' });
  }
});

app.post('/api/checkout/dodo', async (req, res) => {
  try {
    const { items = [], customer = {}, shipping = {}, returnUrl = '' } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Korpa je prazna.' });
    }
    if (!customer.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(customer.email).trim())) {
      return res.status(400).json({ error: 'Unesite ispravnu email adresu.' });
    }
    if (!customer.name || String(customer.name).trim().length < 2) {
      return res.status(400).json({ error: 'Unesite ime i prezime.' });
    }
    const result = await createDodoCheckoutSession({
      items,
      customer,
      shipping,
      returnUrl,
    });
    res.json(result);
  } catch (err) {
    console.error('Dodo checkout error:', err);
    res.status(502).json({ error: err.message || 'Plaćanje nije moglo da se pokrene.' });
  }
});

app.post('/api/webhooks/dodo', (req, res) => {
  const rawBody = req.rawBody || JSON.stringify(req.body || {});
  const check = verifyDodoWebhookSignature(rawBody, req.headers);
  if (!check.verified && !check.skipped) {
    console.warn('Dodo webhook signature rejected:', check.reason);
    return res.status(400).json({ error: check.reason || 'Invalid webhook signature' });
  }
  const event = req.body || {};
  console.log('Dodo webhook event received:', {
    type: event.type || event.event_type || 'unknown',
    paymentId: event.data?.payment_id || null,
    orderRef: event.data?.metadata?.order_ref || null,
    status: event.data?.status || null,
    verified: check.verified,
  });
  res.json({ received: true, verified: check.verified });
});

// Safe server-side MapTiler 2D basemap tile proxy (keeps API key strictly on server)
app.get('/api/tiles/map/:z/:x/:y.png', async (req, res) => {
  const key = getMapTilerKey();
  if (!key) return res.status(404).end();
  const { z, x, y } = req.params;
  if (!/^\d+$/.test(z) || !/^\d+$/.test(x) || !/^\d+$/.test(y)) {
    return res.status(400).end();
  }
  try {
    const url = `https://api.maptiler.com/maps/streets-v2/256/${z}/${x}/${y}@2x.png?key=${encodeURIComponent(key)}`;
    const upstream = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!upstream.ok) return res.status(upstream.status).end();
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch {
    res.status(502).end();
  }
});

app.get('/api/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) {
    return res.json({ results: [] });
  }
  try {
    const results = await searchLocations(q);
    res.json({ results });
  } catch (err) {
    console.error('Search error:', err);
    res.status(502).json({ error: 'Pretraga lokacije nije uspela. Pokušajte ponovo.' });
  }
});

function parseBoolParam(raw) {
  if (raw === true || raw === 1) return true;
  const s = String(raw || '').trim().toLowerCase();
  return s === '1' || s === 'true' || s === 'yes';
}

async function handleMapDataRequest(req, res, params) {
  const lat = Number(params.lat);
  const lon = Number(params.lon);
  const sizeMeters = Number(params.sizeMeters || 900);
  const mode = params.mode === 'mountain' ? 'mountain' : 'city';
  const rawBearing = Number(params.bearingDeg || 0);
  const bearingDeg = Number.isFinite(rawBearing)
    ? Math.max(-180, Math.min(180, rawBearing))
    : 0;
  const includeConstruction = parseBoolParam(
    params.includeConstruction ?? req.query?.includeConstruction
  );

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -85 || lat > 85 || lon < -180 || lon > 180) {
    return res.status(400).json({ error: 'Neispravne koordinate (lat/lon).' });
  }

  try {
    const data = await fetchMapData({ lat, lon, sizeMeters, mode, bearingDeg, includeConstruction });
    res.json(data);
  } catch (err) {
    console.error('Map data fetch error:', err);
    res.status(502).json({
      error: err.message || 'Nije moguće preuzeti OpenStreetMap podatke za ovu lokaciju.',
    });
  }
}

app.get('/api/map', (req, res) => handleMapDataRequest(req, res, req.query || {}));
app.post('/api/map-data', (req, res) => handleMapDataRequest(req, res, req.body || {}));

app.post(
  '/api/send-email',
  upload.fields([
    { name: 'stl', maxCount: 1 },
    { name: 'threemf', maxCount: 1 },
    { name: 'render', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const email = String(req.body?.email || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Unesite ispravnu email adresu.' });
      }

      const stlFile = req.files?.stl?.[0];
      const threemfFile = req.files?.threemf?.[0];
      const renderFile = req.files?.render?.[0];

      const hasStl = Boolean(stlFile?.buffer?.length);
      const hasThreemf = Boolean(threemfFile?.buffer?.length);

      if (!hasStl && !hasThreemf) {
        return res.status(400).json({ error: 'Nedostaje 3D fajl (.3mf ili .stl) za štampu.' });
      }

      const stlBuffer = hasStl
        ? req.body?.stlCompressed === 'gzip'
          ? zlib.gunzipSync(stlFile.buffer)
          : stlFile.buffer
        : null;
      const threemfBuffer = hasThreemf ? threemfFile.buffer : null;

      const locationTitle = String(req.body?.locationTitle || '3D Lokacija').trim();
      const subtitle = String(req.body?.subtitle || '').trim();
      const coordinates = String(req.body?.coordinates || '').trim();
      const printSizeMm = Number(req.body?.printSizeMm || 200);
      const scaleText = String(req.body?.scaleText || '').trim();
      const triangleCount = Number(req.body?.triangleCount || 0);
      const buildingCount = Number(req.body?.buildingCount || 0);

      let customSmtp = null;
      if (req.body?.customSmtp) {
        try {
          customSmtp = JSON.parse(req.body.customSmtp);
        } catch {
          customSmtp = null;
        }
      }

      const slug = locationTitle
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'model';

      const stamp = Date.now();
      const stlFilename = hasStl ? `${slug}-${printSizeMm}mm-print-ready.stl` : null;
      const threemfFilename = hasThreemf ? `${slug}-${printSizeMm}mm-bambu-a1.3mf` : null;
      const renderFilename = `${slug}-studio-render.png`;

      // Save local backup in exports/ when running on persistent local/VPS filesystem
      let savedStlUrl = null;
      let savedThreemfUrl = null;
      let savedRenderUrl = null;
      if (!IS_VERCEL) {
        try {
          if (stlBuffer) {
            const savedStlName = `${stamp}-${stlFilename}`;
            await fs.writeFile(path.join(EXPORTS_DIR, savedStlName), stlBuffer);
            savedStlUrl = `/exports/${savedStlName}`;
          }
          if (threemfBuffer) {
            const savedThreemfName = `${stamp}-${threemfFilename}`;
            await fs.writeFile(path.join(EXPORTS_DIR, savedThreemfName), threemfBuffer);
            savedThreemfUrl = `/exports/${savedThreemfName}`;
          }

          if (renderFile?.buffer?.length) {
            const savedRenderName = `${stamp}-${renderFilename}`;
            await fs.writeFile(path.join(EXPORTS_DIR, savedRenderName), renderFile.buffer);
            savedRenderUrl = `/exports/${savedRenderName}`;
          }
        } catch (fsErr) {
          console.warn('Could not persist local export backup:', fsErr.message);
        }
      }

      const delivery = await sendModelEmail({
        to: email,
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
        renderBuffer: renderFile?.buffer || null,
        renderFilename,
        customSmtp,
      });

      res.json({
        ok: true,
        mode: delivery.mode,
        messageId: delivery.messageId,
        previewUrl: delivery.previewUrl,
        savedStlUrl,
        savedThreemfUrl,
        savedRenderUrl,
        stlFilename,
        stlSizeBytes: stlBuffer ? stlBuffer.length : 0,
        threemfFilename,
        threemfSizeBytes: threemfBuffer ? threemfBuffer.length : 0,
      });
    } catch (err) {
      console.error('Send email error:', err);
      res.status(500).json({
        error: `Slanje mejla nije uspelo: ${err.message}`,
      });
    }
  }
);

if (!IS_VERCEL) {
  // Serve built production frontend if dist exists
  try {
    await fs.access(path.join(DIST_DIR, 'index.html'));
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } catch {
    // Dev mode: Vite serves frontend on :5173
  }

  const PORT = Number(process.env.PORT || 3001);
  app.listen(PORT, () => {
    const cfg = getSmtpConfig();
    console.log(`Reljef 3D Studio API running on http://localhost:${PORT}`);
    console.log(
      cfg.configured
        ? `Email delivery: REAL SMTP (${cfg.host})`
        : 'Email delivery: Ethereal Test Inbox (configure .env SMTP_* for real inbox delivery)'
    );
  });
}

export default app;
