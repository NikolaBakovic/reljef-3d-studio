import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, Copy, Layers, Mail, MapPin, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { formatRsd } from '../engine/shopConfig.js';

export function AboutPage({ onNavigate }) {
  return (
    <div className="shop-container info-page-shell">
      <button className="sbtn sbtn-outline sbtn-sm" onClick={() => onNavigate('/')} style={{ marginBottom: 24 }}>
        <ArrowLeft size={14} /> Nazad na početnu
      </button>
      <div className="shop-kicker">DOMAĆA RADIONICA · SRBIJA</div>
      <h1 className="shop-hero-h1 info-page-h1">
        Pravimo makete ulica i gradova, ručno u Srbiji.
      </h1>
      <p style={{ fontSize: 16.5, lineHeight: 1.75, color: 'var(--shop-ink-soft)', marginBottom: 28 }}>
        <strong>MAKETA</strong> je nastala u Srbiji sa prostom idejom: da mesta koja voliš ne ostanu samo ravne mape
        na ekranu, nego pravi 3D reljef od mat materijala i rama koji možeš da okačiš na zid ili držiš na polici.
      </p>
      <div className="spec-table-grid" style={{ marginTop: 28 }}>
        <div className="spec-box">
          <h3 className="serif" style={{ fontSize: 26, margin: '0 0 10px' }}>
            Ručna provera svake mape
          </h3>
          <p style={{ fontSize: 14, lineHeight: 1.65, color: 'var(--shop-ink-soft)', margin: 0 }}>
            Za razliku od potpuno automatizovanih servisa iz inostranstva, svaki model pre izrade pregleda naš tim.
            Proveravamo krovove, visine reka, proporcije i svaku tvoju napomenu.
          </p>
        </div>
        <div className="spec-box">
          <h3 className="serif" style={{ fontSize: 26, margin: '0 0 10px' }}>
            Prirodni materijali i finiš
          </h3>
          <p style={{ fontSize: 14, lineHeight: 1.65, color: 'var(--shop-ink-soft)', margin: 0 }}>
            Štampamo isključivo mat biljnim PLA filamentima bez neprijatnog plastičnog sjaja. Korita reka se glatko
            spuštaju do umetnutog galerijskog papira, a ramovi dolaze spremni za kačenje na zid ili postavljanje na sto.
          </p>
        </div>
      </div>
    </div>
  );
}

export function ShippingPage({ onNavigate }) {
  return (
    <div className="shop-container info-page-shell">
      <button className="sbtn sbtn-outline sbtn-sm" onClick={() => onNavigate('/')} style={{ marginBottom: 24 }}>
        <ArrowLeft size={14} /> Nazad na početnu
      </button>
      <div className="shop-kicker">LOGISTIKA · DOSTAVA ŠIROM SRBIJE</div>
      <h1 className="shop-hero-h1 info-page-h1">
        Izrada, pakovanje i isporuka
      </h1>
      <div className="spec-box" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', gap: 14 }}>
          <Truck size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Rok izrade i slanja</strong>
            <p style={{ fontSize: 14, lineHeight: 1.65, color: 'var(--shop-ink-soft)', margin: '4px 0 0' }}>
              Svi modeli (18 × 18 cm i 24 × 24 cm) izrađuju se za 3 do 5 radnih dana u našoj radionici u Srbiji.
              Porudžbinu plaćaš pouzećem, gotovinom kuriru kad preuzmeš paket.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 14 }}>
          <ShieldCheck size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Troškovi dostave i zaštitno pakovanje</strong>
            <p style={{ fontSize: 14, lineHeight: 1.65, color: 'var(--shop-ink-soft)', margin: '4px 0 0' }}>
              Dostava u Srbiji je besplatna za 2 ili više maketa (kao i za porudžbine iznad 9.500 RSD). Za jednu
              maketu poštarina iznosi 550 RSD. Svaki ram pakujemo u višeslojnu penastu zaštitu i dvoslojnu kartonsku
              kutiju.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TermsPage({ onNavigate }) {
  return (
    <div className="shop-container info-page-shell">
      <button className="sbtn sbtn-outline sbtn-sm" onClick={() => onNavigate('/')} style={{ marginBottom: 24 }}>
        <ArrowLeft size={14} /> Nazad na početnu
      </button>
      <div className="shop-kicker">PRAVILA I GARANCIJA</div>
      <h1 className="shop-hero-h1 info-page-h1">
        Uslovi korišćenja i Garancija tačnosti mape i bezbedne dostave
      </h1>
      <div className="spec-box" style={{ fontSize: 14.5, lineHeight: 1.75, color: 'var(--shop-ink-soft)' }}>
        <p style={{ marginTop: 0 }}>
          <strong>1. Izrada po porudžbini:</strong> Svaka maketa se pravi po tvojoj izabranoj lokaciji, dimenziji i
          napomeni iz konfiguratora. Pre nego što pustimo štampu, javljamo ti se da potvrdimo detalje i adresu.
        </p>
        <p>
          <strong>2. Garancija tačnosti mape i bezbedne dostave:</strong> Ako maketa uživo ne odgovara izabranoj mapi i
          3D pregledu ili stigne oštećena u transportu, pošalji nam fotografiju na nikolabakovic30@gmail.com u roku od
          48 sati. O našem trošku pravimo i šaljemo zamenski komad ili vraćamo 100% iznosa.
        </p>
        <p style={{ marginBottom: 0 }}>
          <strong>3. Način plaćanja:</strong> Ne plaćaš ništa unapred. Porudžbine se plaćaju pouzećem, gotovinom kuriru
          prilikom preuzimanja pošiljke. Sve cene su u dinarima (RSD).
        </p>
      </div>
    </div>
  );
}

export function ContactPage({ onNavigate }) {
  const [inquiryType, setInquiryType] = useState('large-custom');
  const [form, setForm] = useState({
    name: '',
    company: '',
    email: '',
    phone: '',
    quantity: '5-15 komada',
    desiredSize: '36 × 36 cm (2×2 ploče)',
    cityOrProject: '',
    message: '',
    website: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const isLargeCustom = inquiryType === 'large-custom';

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setResult(null);
    if (!form.email.trim() && !form.phone.trim()) {
      setError(
        isLargeCustom
          ? 'Unesi bar mejl adresu ili broj telefona kako bismo mogli da ti se javimo.'
          : 'Unesite bar mejl adresu ili broj telefona kako bismo mogli da vam odgovorimo.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/b2b-inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          inquiryType,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.error || 'Slanje upita nije uspelo.');
      setResult(data.message || 'Hvala! Javljamo se u roku od 24 sata.');
      setForm({
        name: '',
        company: '',
        email: '',
        phone: '',
        quantity: '5-15 komada',
        desiredSize: '36 × 36 cm (2×2 ploče)',
        cityOrProject: '',
        message: '',
        website: '',
      });
    } catch (err) {
      setError(err.message || 'Slanje upita trenutno nije dostupno.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="shop-container info-page-shell">
      <button className="sbtn sbtn-outline sbtn-sm" onClick={() => onNavigate('/')} style={{ marginBottom: 24 }}>
        <ArrowLeft size={14} /> Nazad na početnu
      </button>
      <div className="shop-kicker">KONTAKT · VELIKI FORMATI I B2B SERIJE</div>
      <h1 className="shop-hero-h1 info-page-h1">
        Pišite našoj radionici
      </h1>

      <div className="spec-box" style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Mail size={18} style={{ flexShrink: 0 }} />
          <a href="mailto:nikolabakovic30@gmail.com" className="mono" style={{ color: 'var(--shop-ink)', textDecoration: 'underline' }}>
            nikolabakovic30@gmail.com
          </a>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <MapPin size={18} />
          <span>Srbija · Radno vreme radionice: Pon-Pet 09:00-17:00</span>
        </div>
      </div>

      <div className="spec-box b2b-form-card">
        <div className="contact-mode-tabs" role="tablist" aria-label="Tip upita">
          <button
            type="button"
            role="tab"
            aria-selected={isLargeCustom}
            className={`contact-mode-btn ${isLargeCustom ? 'active' : ''}`}
            onClick={() => {
              setInquiryType('large-custom');
              setError('');
              setResult(null);
            }}
          >
            Velika maketa (&gt;25 × 25 cm)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!isLargeCustom}
            className={`contact-mode-btn ${!isLargeCustom ? 'active' : ''}`}
            onClick={() => {
              setInquiryType('b2b');
              setError('');
              setResult(null);
            }}
          >
            Serije za firme (B2B)
          </button>
        </div>

        {isLargeCustom ? (
          <>
            <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 6 }}>
              VELIKI FORMATI PO MERI · VIŠE SPOJENIH PLOČA
            </div>
            <h2 className="serif" style={{ fontSize: 28, margin: '0 0 8px' }}>
              Detaljnija maketa veća od 25 × 25 cm
            </h2>
            <p style={{ fontSize: 14, color: 'var(--shop-ink-soft)', lineHeight: 1.6, margin: '0 0 18px' }}>
              Želiš veću zidnu maketu celog grada ili šireg kvarta (npr. 36 × 36 cm, 48 × 48 cm, 60 × 60 cm ili
              panoramu)? Takve makete izrađujemo spajanjem više precizno uklopljenih ploča, sa dodatnim nivoom detalja
              i po punom dogovoru oko dimenzije, rama i roka.
            </p>
          </>
        ) : (
          <>
            <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 6 }}>
              ZA INVESTITORE, AGENCIJE ZA NEKRETNINE I ARHITEKTE
            </div>
            <h2 className="serif" style={{ fontSize: 28, margin: '0 0 8px' }}>
              Zatražite besplatan 3D predlog vašeg projekta
            </h2>
            <p style={{ fontSize: 14, color: 'var(--shop-ink-soft)', lineHeight: 1.6, margin: '0 0 18px' }}>
              Upišite lokaciju zgrade ili hotela i okvirnu količinu, a mi vam šaljemo 3D render vašeg objekta i B2B cenu
              u roku od 24 sata.
            </p>
          </>
        )}

        <form onSubmit={handleSubmit} className="b2b-form">
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="newsletter-hp"
            value={form.website}
            onChange={(e) => setForm({ ...form, website: e.target.value })}
          />
          {isLargeCustom ? (
            <input
              className="shop-input"
              required
              placeholder="Ime i prezime *"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          ) : (
            <div className="newsletter-fields">
              <input
                className="shop-input"
                required
                placeholder="Ime i prezime *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <input
                className="shop-input"
                placeholder="Naziv firme / agencije"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
              />
            </div>
          )}
          <div className="newsletter-fields">
            <input
              className="shop-input"
              type="email"
              placeholder="Email adresa"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <input
              className="shop-input"
              type="tel"
              placeholder="Telefon / Viber / WhatsApp"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div className="newsletter-fields">
            <input
              className="shop-input"
              placeholder={isLargeCustom ? 'Lokacija / grad (šta želiš u kadru)' : 'Grad / adresa projekta'}
              value={form.cityOrProject}
              onChange={(e) => setForm({ ...form, cityOrProject: e.target.value })}
            />
            {isLargeCustom ? (
              <select
                className="shop-input"
                value={form.desiredSize}
                onChange={(e) => setForm({ ...form, desiredSize: e.target.value })}
              >
                <option value="36 × 36 cm (2×2 ploče)">36 × 36 cm (2×2 ploče)</option>
                <option value="48 × 48 cm (2×2 veće ploče)">48 × 48 cm (2×2 veće ploče)</option>
                <option value="60 × 60 cm (3×3 ploče)">60 × 60 cm (3×3 ploče)</option>
                <option value="Panorama (48 × 24 cm ili 72 × 36 cm)">Panorama (48 × 24 cm ili 72 × 36 cm)</option>
                <option value="Druga dimenzija po dogovoru">Druga dimenzija po dogovoru</option>
              </select>
            ) : (
              <select
                className="shop-input"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              >
                <option value="1-4 probna komada">1-4 probna komada</option>
                <option value="5-15 komada">5-15 komada (popust)</option>
                <option value="16-50 komada">16-50 komada (serija)</option>
                <option value="50+ komada">50+ komada (korporativno)</option>
              </select>
            )}
          </div>
          <textarea
            className="shop-input"
            rows={3}
            placeholder={
              isLargeCustom
                ? 'Napomena (detalji, boja rama, željena površina grada, rok...)'
                : 'Kratak opis ili rok isporuke (opciono)...'
            }
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
          />
          {error && <div className="newsletter-status error">{error}</div>}
          {result && <div className="newsletter-status success">{result}</div>}
          <button type="submit" className="sbtn sbtn-primary" disabled={submitting}>
            {submitting
              ? 'Šaljem upit...'
              : isLargeCustom
                ? 'Pošalji upit za veliku maketu'
                : 'Pošalji B2B upit'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function InvestitoriPage({ onNavigate }) {
  const [form, setForm] = useState({
    name: '',
    company: '',
    email: '',
    phone: '',
    projectName: '',
    location: '',
    packageType: 'vip-poklon',
    quantity: '20-50 komada',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const packages = [
    {
      id: 'vip-poklon',
      tag: '01 · VIP POKLON',
      title: 'VIP poklon za kupce stanova',
      spec: '20 do 500+ kom · 18×18 i 24×24 cm',
      desc: 'Uramljena 3D maketa novog kvarta u ručno izrađenom drvenom ramu sa vašim logotipom ili gravurom. Poklon koji kupci stanova odmah kače na zid i pokazuju svakom gostu.',
      bullets: [
        'Mat crni, prirodni hrast ili tamni orah ram',
        'Gravura naziva projekta i logotipa investitora',
        'Količinski rabati za serije od 20, 50, 100 i 250+ kom',
      ],
      defaultQty: '20-50 komada',
    },
    {
      id: 'salonska-maketa',
      tag: '02 · PRODAJNI SALON',
      title: 'Modularna salonska maketa',
      spec: '50×50 do 100×100 cm · više ploča',
      desc: 'Centralna zidna ili stolna maketa sastavljena od više precizno uklopljenih ploča. Buduće zgrade i faze gradnje ističemo u šampanj-zlatnoj boji, uz opciju diskretne LED trake.',
      bullets: [
        'Spojene modularne ploče za ceo blok ili kvart',
        'Objekti u izgradnji istaknuti u zlatnoj boji',
        'Opcija LED ambijentalne rasvete u drvenom ramu',
      ],
      defaultQty: '1 salonska maketa',
    },
    {
      id: 'besplatan-pregled',
      tag: '03 · BEZ RIZIKA',
      title: 'Besplatan 3D pregled i probni uzorak',
      spec: '0 RSD unapred · odgovor za 24 h',
      desc: 'Pošaljite lokaciju ili koordinate projekta i dobijate digitalni 3D prikaz kvarta u izgradnji pre bilo kakve uplate. Po dogovoru radimo i jedan fizički probni primerak za vaš salon.',
      bullets: [
        '3D pregled iz više uglova pre donošenja odluke',
        'Provera položaja objekata po vašem planu gradnje',
        'Mogućnost fizičkog uzorka pre puštanja serije',
      ],
      defaultQty: 'Probni uzorak / 3D pregled',
    },
  ];

  function selectPackage(pkg) {
    setForm((prev) => ({
      ...prev,
      packageType: pkg.id,
      quantity: pkg.defaultQty,
    }));
    setError('');
    setResult(null);
    document.getElementById('b2b-upit')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setResult(null);

    const name = form.name.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();

    if (name.length < 2) {
      setError('Unesite ime i prezime kontakt osobe.');
      return;
    }
    if (!email && phone.length < 6) {
      setError('Unesite email adresu ili broj telefona kako bismo mogli da vam se javimo.');
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Unesite ispravnu email adresu.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name,
        company: form.company.trim(),
        email,
        phone,
        projectName: form.projectName.trim(),
        location: form.location.trim(),
        packageType: form.packageType,
        quantity: form.quantity,
        message: form.message.trim(),
      };

      const res = await fetch('/api/b2b-inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || 'Slanje upita trenutno nije uspelo. Pokušajte ponovo.');
      }

      setResult(
        data.message ||
          'Hvala! Vaš upit je primljen. Javljamo se sa 3D predlogom i procenom cene u roku od 24 sata.'
      );
      setForm({
        name: '',
        company: '',
        email: '',
        phone: '',
        projectName: '',
        location: '',
        packageType: 'vip-poklon',
        quantity: '20-50 komada',
        message: '',
      });
    } catch (err) {
      setError(
        err?.message && !/fetch/i.test(err.message)
          ? err.message
          : 'Trenutno ne možemo da pošaljemo upit. Proverite vezu ili nam pišite direktno na nikolabakovic30@gmail.com.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="inv-page">
      <section className="inv-hero">
        <div className="shop-container">
          <button
            type="button"
            className="sbtn sbtn-outline sbtn-sm"
            onClick={() => onNavigate('/')}
            style={{ marginBottom: 24 }}
          >
            <ArrowLeft size={14} /> Nazad na početnu
          </button>

          <div className="inv-hero-grid">
            <div>
              <div className="shop-kicker">B2B · INVESTITORI, PRODAJNI SALONI I ARHITEKTE</div>
              <h1 className="shop-hero-h1 inv-hero-h1">
                3D makete kvartova u izgradnji za <em>investitore i prodajne salone</em>
              </h1>
              <p className="inv-hero-lead">
                Pretvorite svakog kupca stana u ambasadora vašeg projekta i pokažite budući kvart pre završetka
                radova. Umesto poklon-kese koju svi zaborave, kupci uz ključeve dobijaju uramljenu 3D maketu
                svog novog doma, dok vaš prodajni salon dobija centralni reljef koji prodaje priču na prvi pogled.
              </p>

              <div className="inv-hero-cta">
                <button
                  type="button"
                  className="sbtn sbtn-primary"
                  onClick={() =>
                    document.getElementById('b2b-upit')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                >
                  Zatražite besplatan 3D pregled
                  <ArrowRight size={15} />
                </button>
                <button
                  type="button"
                  className="sbtn sbtn-outline"
                  onClick={() => onNavigate('/konfigurator')}
                >
                  Pogledajte konfigurator
                </button>
              </div>
            </div>

            <div className="inv-hero-stats">
              <div className="inv-stat-card">
                <div className="mono inv-stat-val">20 do 500+ kom</div>
                <div className="inv-stat-label">Serije VIP poklona sa rabatom na količinu</div>
              </div>
              <div className="inv-stat-card">
                <div className="mono inv-stat-val">50×50 do 100×100 cm</div>
                <div className="inv-stat-label">Modularne salonske makete sa zlatnim akcentom</div>
              </div>
              <div className="inv-stat-card">
                <div className="mono inv-stat-val">0 RSD</div>
                <div className="inv-stat-label">Digitalni 3D predlog pre bilo kakve uplate</div>
              </div>
              <div className="inv-stat-note">
                Pokrivamo projekte u Beogradu, Novom Sadu, na Zlatiboru i širom Srbije.
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="shop-section">
        <div className="shop-container">
          <div className="shop-section-head">
            <div>
              <div className="shop-kicker">TRI B2B PAKETA</div>
              <h2 className="shop-h2">Rešenja po meri vašeg projekta</h2>
            </div>
            <p className="shop-sub">
              Sve makete izrađujemo u našoj radionici u Srbiji od mat belog PLA filamenta u ručno izrađenim
              drvenim ramovima.
            </p>
          </div>

          <div className="inv-packages-grid">
            {packages.map((pkg, idx) => (
              <article
                key={pkg.id}
                className={`inv-pkg-card ${idx === 1 ? 'highlight' : ''}`}
              >
                <div className="inv-pkg-head">
                  <div className="mono inv-pkg-tag">{pkg.tag}</div>
                  {idx === 0 ? (
                    <Building2 size={18} />
                  ) : idx === 1 ? (
                    <Layers size={18} />
                  ) : (
                    <Sparkles size={18} />
                  )}
                </div>
                <h3 className="serif inv-pkg-title">{pkg.title}</h3>
                <div className="mono inv-pkg-spec">{pkg.spec}</div>
                <p className="inv-pkg-desc">{pkg.desc}</p>
                <ul className="inv-pkg-list">
                  {pkg.bullets.map((b) => (
                    <li key={b}>• {b}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  className={`sbtn ${idx === 1 ? 'inv-btn-gold' : 'sbtn-outline'} sbtn-sm inv-pkg-btn`}
                  onClick={() => selectPackage(pkg)}
                >
                  Izaberi ovaj paket
                  <ArrowRight size={14} />
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="shop-section inv-process-section">
        <div className="shop-container">
          <div className="shop-section-head">
            <div>
              <div className="shop-kicker">KAKO RADIMO</div>
              <h2 className="shop-h2">Tri koraka od ideje do gotove makete</h2>
            </div>
            <button
              type="button"
              className="custom-size-link"
              onClick={() => onNavigate('/konfigurator')}
            >
              Ili isprobajte odmah u konfiguratoru →
            </button>
          </div>

          <div className="inv-steps-grid">
            <div className="inv-step-card">
              <div className="mono inv-step-num">01</div>
              <h3 className="serif inv-step-title">Lokacija i faze gradnje</h3>
              <p className="inv-step-desc">
                Pošaljite adresu, koordinate ili osnovu budućih objekata za vaš projekat u Beogradu, Novom Sadu,
                na Zlatiboru ili bilo gde u Srbiji.
              </p>
            </div>
            <div className="inv-step-card">
              <div className="mono inv-step-num">02</div>
              <h3 className="serif inv-step-title">Digitalni 3D pregled</h3>
              <p className="inv-step-desc">
                U roku od 24 do 48 sati pripremamo tačan 3D model kvarta sa postojećim okruženjem i fazama u
                izgradnji istaknutim u zlatnoj boji.
              </p>
            </div>
            <div className="inv-step-card">
              <div className="mono inv-step-num">03</div>
              <h3 className="serif inv-step-title">Proizvodnja i isporuka</h3>
              <p className="inv-step-desc">
                Nakon odobrenja kreće precizna 3D štampa, ručna montaža drvenih ramova, gravura i bezbedna
                isporuka direktno u vaš prodajni salon ili magacin.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="shop-section" id="b2b-upit" style={{ borderBottom: 'none' }}>
        <div className="shop-container">
          <div className="inv-form-layout">
            <div className="inv-form-aside">
              <div className="shop-kicker">UPIT ZA SARADNJU</div>
              <h2 className="serif inv-form-h2">Zatražite besplatan 3D predlog i ponudu</h2>
              <p className="inv-form-lead">
                Popunite osnovne podatke o projektu. Javljamo vam se na email ili telefon u roku od 24 sata sa
                predlogom kadra, rokovima izrade i transparentnom cenom po komadu.
              </p>
              <div className="inv-contact-list">
                <div className="inv-contact-row">
                  <Mail size={16} />
                  <a href="mailto:nikolabakovic30@gmail.com">nikolabakovic30@gmail.com</a>
                </div>
                <div className="inv-contact-row">
                  <MapPin size={16} />
                  <span>Beograd, Novi Sad, Zlatibor i cela Srbija</span>
                </div>
                <div className="inv-contact-row">
                  <ShieldCheck size={16} />
                  <span>0 RSD za digitalni 3D pregled projekta</span>
                </div>
              </div>
            </div>

            <div className="spec-box inv-form-card">
              <form onSubmit={handleSubmit} className="b2b-form" noValidate>
                <div className="newsletter-fields">
                  <input
                    className="shop-input"
                    required
                    placeholder="Ime i prezime *"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                  <input
                    className="shop-input"
                    placeholder="Kompanija / Investitor"
                    value={form.company}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                  />
                </div>
                <div className="newsletter-fields">
                  <input
                    className="shop-input"
                    type="email"
                    placeholder="Email adresa *"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                  <input
                    className="shop-input"
                    type="tel"
                    placeholder="Telefon / Viber / WhatsApp"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div className="newsletter-fields">
                  <input
                    className="shop-input"
                    placeholder="Naziv projekta (npr. West 65, Marina Dorćol)"
                    value={form.projectName}
                    onChange={(e) => setForm({ ...form, projectName: e.target.value })}
                  />
                  <input
                    className="shop-input"
                    placeholder="Lokacija / Grad / Koordinate"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                  />
                </div>
                <div className="newsletter-fields">
                  <select
                    className="shop-input"
                    aria-label="Tip B2B paketa"
                    value={form.packageType}
                    onChange={(e) => setForm({ ...form, packageType: e.target.value })}
                  >
                    <option value="vip-poklon">VIP poklon za kupce stanova (20-500+ kom)</option>
                    <option value="salonska-maketa">Modularna salonska maketa (50-100 cm)</option>
                    <option value="besplatan-pregled">Besplatan 3D pregled i probni uzorak</option>
                    <option value="kombinovano">Kombinovani paket (salon + VIP pokloni)</option>
                  </select>
                  <select
                    className="shop-input"
                    aria-label="Okvirna količina"
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  >
                    <option value="Probni uzorak / 3D pregled">Probni uzorak / 3D pregled</option>
                    <option value="1 salonska maketa">1 salonska maketa</option>
                    <option value="20-50 komada">20-50 komada</option>
                    <option value="50-100 komada">50-100 komada</option>
                    <option value="100-250 komada">100-250 komada</option>
                    <option value="250-500+ komada">250-500+ komada</option>
                  </select>
                </div>
                <textarea
                  className="shop-input"
                  rows={4}
                  placeholder="Kratko opišite projekat, rok useljenja, željenu vrstu drveta ili LED opciju..."
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                />
                {error && (
                  <div className="newsletter-status error" role="alert">
                    {error}
                  </div>
                )}
                {result && (
                  <div className="newsletter-status success" role="status">
                    <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
                    <span>{result}</span>
                  </div>
                )}
                <button
                  type="submit"
                  className="sbtn sbtn-primary"
                  style={{ width: '100%', minHeight: 48 }}
                  disabled={submitting}
                >
                  {submitting ? 'Šaljem upit...' : 'Pošalji B2B upit'}
                  <ArrowRight size={15} />
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export function OrderSuccessPage({ orderInfo, onNavigate }) {
  const [copied, setCopied] = useState(false);
  let savedOrder = null;
  try {
    savedOrder = JSON.parse(sessionStorage.getItem('maketa_last_order') || 'null');
  } catch {
    savedOrder = null;
  }
  const mergedOrder = orderInfo || savedOrder || {};
  const orderRef = mergedOrder.orderRef || 'MAK-POTVRDA';
  const totalRsd = Number(mergedOrder.totalRsd || 0);
  const pairDiscountRsd = Number(mergedOrder.pairDiscountRsd || 0);
  const isPriority = Boolean(mergedOrder.addons?.priority48h);

  return (
    <div className="shop-container info-page-shell" style={{ maxWidth: 760 }}>
      <div className="spec-box" style={{ borderColor: 'var(--shop-ink)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#246642', marginBottom: 14 }}>
          <CheckCircle2 size={24} style={{ flexShrink: 0 }} />
          <span className="mono" style={{ fontSize: 12, letterSpacing: '0.1em' }}>
            PORUDŽBINA PRIMLJENA · 0 RSD UNAPRED
          </span>
        </div>
        <h1 className="serif info-page-h1" style={{ marginBottom: 12 }}>
          Hvala! Tvoja maketa ulazi u ručnu proveru.
        </h1>
        <p style={{ fontSize: 15, lineHeight: 1.7, color: 'var(--shop-ink-soft)', marginBottom: 18 }}>
          Broj porudžbine: <strong className="mono">{orderRef}</strong>
          {totalRsd > 0 && (
            <>
              <br />
              Iznos za plaćanje kuriru: <strong className="mono">{formatRsd(totalRsd)}</strong>
            </>
          )}
          {pairDiscountRsd > 0 && (
            <>
              <br />
              <span style={{ color: '#1c5c3c', fontWeight: 600 }}>
                Ostvarena ušteda „Priča u paru”: -{formatRsd(pairDiscountRsd)}
              </span>
            </>
          )}
          {isPriority && (
            <>
              <br />
              <span style={{ color: 'var(--shop-terracotta)', fontWeight: 600 }}>
                ⚡ Prioritetna izrada 48 h je aktivirana.
              </span>
            </>
          )}
        </p>

        <div className="order-timeline">
          <div>
            <strong>1. Ručna provera i potvrda (u roku od 2 h)</strong>
            <div className="order-timeline-sub">Javljamo se na Viber/WhatsApp pre nego što pustimo štampu.</div>
          </div>
          <div>
            <strong>2. Ručna izrada u Srbiji ({isPriority ? '48 h prioritet' : '3 do 5 radnih dana'})</strong>
            <div className="order-timeline-sub">Štampa, plava papirna reka, uramljivanje i gratis kartica sa posvetom.</div>
          </div>
          <div>
            <strong>3. Dostava i plaćanje pouzećem</strong>
            <div className="order-timeline-sub">Plaćaš gotovinom kuriru tek kad paket stigne. Uz Garanciju tačnosti mape i bezbedne dostave.</div>
          </div>
        </div>

        <div className="info-action-row" style={{ marginTop: 20 }}>
          <button className="sbtn sbtn-primary" onClick={() => onNavigate('/')}>
            Nazad na prodavnicu
          </button>
          <button
            type="button"
            className="sbtn sbtn-outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(window.location.origin);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              } catch {
                // ignore
              }
            }}
          >
            <Copy size={14} />
            {copied ? 'Link kopiran!' : 'Podeli sa prijateljem'}
          </button>
        </div>
      </div>
    </div>
  );
}
