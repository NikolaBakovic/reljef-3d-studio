import React from 'react';
import { ArrowLeft, CheckCircle2, Mail, MapPin, ShieldCheck, Truck } from 'lucide-react';
import { formatRsd } from '../engine/shopConfig.js';

export function AboutPage({ onNavigate }) {
  return (
    <div className="shop-container" style={{ padding: '56px 32px 84px', maxWidth: 920 }}>
      <button className="sbtn sbtn-outline sbtn-sm" onClick={() => onNavigate('/')} style={{ marginBottom: 28 }}>
        <ArrowLeft size={14} /> Nazad na početnu
      </button>
      <div className="shop-kicker">DOMAĆA RADIONICA · SRBIJA</div>
      <h1 className="shop-hero-h1" style={{ fontSize: 52, marginBottom: 20 }}>
        Arhitektonska preciznost, izrađena u Srbiji.
      </h1>
      <p style={{ fontSize: 16.5, lineHeight: 1.75, color: 'var(--shop-ink-soft)', marginBottom: 28 }}>
        <strong>MAKETA</strong> nastala je u Srbiji sa jednostavnom idejom: da uspomene na gradove, krajeve i
        konkretne ulice ne ostanu samo ravne mape na ekranu, već opipljive prostorne skulpture od mat
        arhitektonskog materijala i drveta.
      </p>
      <div className="spec-table-grid" style={{ marginTop: 28 }}>
        <div className="spec-box">
          <h3 className="serif" style={{ fontSize: 26, margin: '0 0 10px' }}>
            Ručna provera svake mape
          </h3>
          <p style={{ fontSize: 14, lineHeight: 1.65, color: 'var(--shop-ink-soft)', margin: 0 }}>
            Za razliku od potpuno automatizovanih servisa iz inostranstva, svaki model pre izrade pregleda naš tim.
            Proveravamo krovove, visine reka, proporcije i svaku vašu napomenu.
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
    <div className="shop-container" style={{ padding: '56px 32px 84px', maxWidth: 920 }}>
      <button className="sbtn sbtn-outline sbtn-sm" onClick={() => onNavigate('/')} style={{ marginBottom: 28 }}>
        <ArrowLeft size={14} /> Nazad na početnu
      </button>
      <div className="shop-kicker">LOGISTIKA · DOSTAVA ŠIROM SRBIJE</div>
      <h1 className="shop-hero-h1" style={{ fontSize: 50, marginBottom: 24 }}>
        Izrada, pakovanje i isporuka
      </h1>
      <div className="spec-box" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', gap: 14 }}>
          <Truck size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Rok izrade i slanja</strong>
            <p style={{ fontSize: 14, lineHeight: 1.65, color: 'var(--shop-ink-soft)', margin: '4px 0 0' }}>
              Svi modeli (18 × 18 cm i 24 × 24 cm) izrađuju se za 3–5 radnih dana u našoj radionici u Srbiji.
              Porudžbinu plaćate pouzećem — gotovinom kuriru prilikom preuzimanja paketa.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 14 }}>
          <ShieldCheck size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Troškovi dostave i zaštitno pakovanje</strong>
            <p style={{ fontSize: 14, lineHeight: 1.65, color: 'var(--shop-ink-soft)', margin: '4px 0 0' }}>
              Za sve porudžbine iznad 10.000 RSD dostava u Srbiji je besplatna. Za manje porudžbine poštarina iznosi 550
              RSD. Svaki ram je upakovan u višeslojnu penastu zaštitu i dvoslojnu kartonsku kutiju.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TermsPage({ onNavigate }) {
  return (
    <div className="shop-container" style={{ padding: '56px 32px 84px', maxWidth: 920 }}>
      <button className="sbtn sbtn-outline sbtn-sm" onClick={() => onNavigate('/')} style={{ marginBottom: 28 }}>
        <ArrowLeft size={14} /> Nazad na početnu
      </button>
      <div className="shop-kicker">PRAVILA & PRIVATNOST</div>
      <h1 className="shop-hero-h1" style={{ fontSize: 50, marginBottom: 24 }}>
        Uslovi korišćenja i garancija kvaliteta
      </h1>
      <div className="spec-box" style={{ fontSize: 14.5, lineHeight: 1.75, color: 'var(--shop-ink-soft)' }}>
        <p style={{ marginTop: 0 }}>
          <strong>1. Izrada po porudžbini:</strong> Svaka maketa se proizvodi po izabranoj lokaciji, dimenziji i opciji
          kupca. Pre početka štampe uvažavamo napomene unete u konfiguratoru.
        </p>
        <p>
          <strong>2. Oštećenje u transportu:</strong> Ukoliko pošiljka stigne oštećena, pošaljite fotografiju na
          studio@maketa.rs u roku od 48 sati — o našem trošku štampamo i šaljemo zamenski komad.
        </p>
        <p style={{ marginBottom: 0 }}>
          <strong>3. Način plaćanja:</strong> Porudžbine se plaćaju pouzećem (gotovinom kuriru prilikom preuzimanja
          pošiljke). Sve cene su iskazane u dinarima (RSD) bez skrivenih troškova.
        </p>
      </div>
    </div>
  );
}

export function ContactPage({ onNavigate }) {
  return (
    <div className="shop-container" style={{ padding: '56px 32px 84px', maxWidth: 920 }}>
      <button className="sbtn sbtn-outline sbtn-sm" onClick={() => onNavigate('/')} style={{ marginBottom: 28 }}>
        <ArrowLeft size={14} /> Nazad na početnu
      </button>
      <div className="shop-kicker">KONTAKT & KORPORATIVNI POKLONI</div>
      <h1 className="shop-hero-h1" style={{ fontSize: 50, marginBottom: 24 }}>
        Pišite našoj radionici
      </h1>
      <div className="spec-box" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Mail size={18} />
          <span className="mono">studio@maketa.rs</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <MapPin size={18} />
          <span>Srbija · Radno vreme radionice: Pon–Pet 09:00–17:00</span>
        </div>
        <p style={{ fontSize: 14, color: 'var(--shop-ink-soft)', lineHeight: 1.65, margin: '8px 0 0' }}>
          Radite arhitektonske makete za investitore, hotele ili korporativne poklone u većim serijama? Javite nam se za
          posebne dimenzije i korporativne serije.
        </p>
      </div>
    </div>
  );
}

export function OrderSuccessPage({ orderInfo, onNavigate }) {
  let savedOrder = null;
  try {
    savedOrder = JSON.parse(sessionStorage.getItem('maketa_last_order') || 'null');
  } catch {
    savedOrder = null;
  }
  const mergedOrder = orderInfo || savedOrder || {};
  const orderRef = mergedOrder.orderRef || 'MAK-POTVRDA';
  const totalRsd = Number(mergedOrder.totalRsd || 0);

  return (
    <div className="shop-container" style={{ padding: '72px 32px 96px', maxWidth: 760 }}>
      <div className="spec-box" style={{ borderColor: 'var(--shop-ink)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#246642', marginBottom: 14 }}>
          <CheckCircle2 size={24} />
          <span className="mono" style={{ fontSize: 12, letterSpacing: '0.1em' }}>
            PORUDŽBINA PRIMLJENA · POUZEĆEM
          </span>
        </div>
        <h1 className="serif" style={{ fontSize: 44, margin: '0 0 12px', lineHeight: 1.08 }}>
          Hvala! Vaša maketa ulazi u ručnu proveru.
        </h1>
        <p style={{ fontSize: 15, lineHeight: 1.7, color: 'var(--shop-ink-soft)', marginBottom: 22 }}>
          Broj porudžbine: <strong className="mono">{orderRef}</strong>
          {totalRsd > 0 && (
            <>
              <br />
              Iznos za plaćanje kuriru: <strong className="mono">{formatRsd(totalRsd)}</strong>
            </>
          )}
          <br />
          Plaćanje vršite kuriru tek prilikom preuzimanja paketa. Naš tim pregleda vašu lokaciju i napomenu i javlja
          se pre početka izrade.
        </p>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <button className="sbtn sbtn-primary" onClick={() => onNavigate('/')}>
            Nazad na prodavnicu
          </button>
          <button className="sbtn sbtn-outline" onClick={() => onNavigate('/konfigurator')}>
            Naruči još jednu maketu
          </button>
        </div>
      </div>
    </div>
  );
}
