import React, { useState } from 'react';
import { ArrowRight, ChevronDown, Sparkles } from 'lucide-react';
import {
  CURATED_LOCATIONS,
  FAQ_ITEMS,
  PAIR_DISCOUNT_RSD,
  SHOP_SIZES,
  WEEKLY_CAPACITY_TOTAL,
  WEEKLY_SLOTS_LEFT,
  formatRsd,
} from '../engine/shopConfig.js';
import NewsletterSignup from './NewsletterSignup.jsx';

export default function HomePage({ onNavigate, onSelectLocation }) {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div>
      {/* 1. Editorial Hero: Dream Outcome + Attraction Offer + Risk Reversal */}
      <section className="shop-hero">
        <div className="shop-container">
          <div className="shop-hero-grid">
            <div>
              <div className="shop-kicker">
                <span>
                  DOMAĆA RADIONICA U SRBIJI · OGRANIČENO NA {WEEKLY_CAPACITY_TOTAL} MAKETA NEDELJNO (PREOSTALO {WEEKLY_SLOTS_LEFT})
                </span>
              </div>
              <h1 className="shop-hero-h1">
                Ulica koju pamtiš, <em>uramljena u 3D reljefu.</em>
              </h1>
              <p className="shop-hero-lead">
                Izaberi mesto gde ste se upoznali, rodni kraj ili prvi zajednički stan. Za 30 sekundi dobijaš
                besplatan pregled iz 5 uglova, a unosom mejla otključavaš interaktivni 360° 3D pregled sa svih strana i
                animaciju gradnje. Ne plaćaš ništa unapred.
              </p>

              <div className="shop-hero-cta">
                <button className="sbtn sbtn-primary" onClick={() => onNavigate('/konfigurator')}>
                  Napravi besplatan 3D pregled
                  <ArrowRight size={15} />
                </button>
                <button
                  className="sbtn sbtn-outline"
                  onClick={() => document.getElementById('ponuda')?.scrollIntoView({ behavior: 'smooth' })}
                >
                  Pogledaj šta sve dobijaš
                </button>
              </div>

              <div className="shop-hero-specs">
                <div>
                  <div className="shop-spec-val">0 RSD unapred</div>
                  <div className="shop-spec-label">Plaćanje pouzećem kuriru</div>
                </div>
                <div>
                  <div className="shop-spec-val">Garancija</div>
                  <div className="shop-spec-label">Tačnost mape i bezbedna dostava</div>
                </div>
                <div>
                  <div className="shop-spec-val">3 gratis bonusa</div>
                  <div className="shop-spec-label">Posveta + 360° video + pakovanje</div>
                </div>
              </div>
            </div>

            <div className="shop-hero-frame">
              <img
                src="/renders/hero-pariz.jpg"
                alt="MAKETA: 3D maketa Pariza i Ajfelovog tornja"
              />
              <div className="shop-frame-caption">
                <span>PARIZ · AJFELOV TORANJ I SENA</span>
                <span>24 × 24 CM · DRVENI RAM</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Risk-Reversal & Value Strip */}
      <section className="shop-strip">
        <div className="shop-container">
          <div className="shop-strip-grid">
            <div className="shop-strip-item">
              <div className="shop-strip-title">0 RSD unapred</div>
              <div className="shop-strip-desc">
                Bez kartice i bez kapare. Plaćaš gotovinom kuriru tek kad otvoriš vrata i preuzmeš paket.
              </div>
            </div>
            <div className="shop-strip-item">
              <div className="shop-strip-title">Garancija tačnosti mape i bezbedne dostave</div>
              <div className="shop-strip-desc">
                Ako maketa ne odgovara izabranoj mapi ili stigne oštećena, pravimo novu o našem trošku ili vraćamo 100% novca.
              </div>
            </div>
            <div className="shop-strip-item">
              <div className="shop-strip-title">2 lokacije: -{formatRsd(PAIR_DISCOUNT_RSD)}</div>
              <div className="shop-strip-desc">
                Ubaci dve lokacije u korpu (na primer gde ste se upoznali i gde živite) i dostava je besplatna.
              </div>
            </div>
            <div className="shop-strip-item">
              <div className="shop-strip-title">Ručna izrada za 3 do 5 dana</div>
              <div className="shop-strip-desc">
                Svaku mapu pregledamo pre štampe i javljamo se na Viber ili WhatsApp pre nego što krene izrada.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2b. Grand Slam Value Stack & Guarantee */}
      <section className="shop-section value-stack-section" id="ponuda">
        <div className="shop-container">
          <div className="shop-section-head">
            <div>
              <div className="shop-kicker">MAKETA POKLON PAKET</div>
              <h2 className="shop-h2">U cenu makete ulaze i 3 dodatka gratis.</h2>
            </div>
            <p className="shop-sub">
              Većina poklona završi u fioci za nedelju dana. Zbog ovoga svaki gost u stanu zastane i pita:{' '}
              <em>„Gde si ovo našao?”</em>
            </p>
          </div>

          <div className="value-stack-grid">
            <div className="spec-box value-stack-card">
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 8 }}>
                SVE ŠTO STIŽE U KUTIJI
              </div>
              <h3 className="serif" style={{ fontSize: 28, margin: '0 0 18px' }}>
                Kompletan poklon spreman za zid
              </h3>

              <div className="value-bonus-row">
                <div>
                  <strong>Uramljena 3D maketa bilo koje lokacije na svetu</strong>
                  <div className="value-bonus-sub">Mat bela 0.4 mm PLA maketa · ručno izrađen drveni ram · plava papirna reka</div>
                </div>
                <div className="mono value-bonus-val">od {formatRsd(SHOP_SIZES[0].baseRsd)}</div>
              </div>

              <div className="value-bonus-row">
                <div>
                  <strong>GRATIS 1: Kartica sa koordinatama i tvojom posvetom</strong>
                  <div className="value-bonus-sub">Ime lokacije, tačne koordinate i poruka po tvom izboru</div>
                </div>
                <div className="mono value-bonus-price">
                  <span className="value-strike">800 RSD</span>
                  <span className="value-free">GRATIS</span>
                </div>
              </div>

              <div className="value-bonus-row">
                <div>
                  <strong>GRATIS 2: 360° video gradnje tvoje ulice</strong>
                  <div className="value-bonus-sub">Šaljemo ti ga na Viber ili WhatsApp dok paket putuje do tebe</div>
                </div>
                <div className="mono value-bonus-price">
                  <span className="value-strike">1.000 RSD</span>
                  <span className="value-free">GRATIS</span>
                </div>
              </div>

              <div className="value-bonus-row" style={{ borderBottom: 'none' }}>
                <div>
                  <strong>GRATIS 3: Ručna provera, zaštitna kutija i tipl za zid</strong>
                  <div className="value-bonus-sub">Svaki most i zgradu proveravamo ručno, sve stiže spremno za kačenje</div>
                </div>
                <div className="mono value-bonus-price">
                  <span className="value-strike">900 RSD</span>
                  <span className="value-free">GRATIS</span>
                </div>
              </div>

              <div className="value-stack-foot">
                <span>Ukupna vrednost dodataka: <s>2.700 RSD</s></span>
                <strong className="value-free">Tvoja doplata: 0 RSD</strong>
              </div>
            </div>

            <div className="value-stack-side">
              <div className="guarantee-box">
                <div className="mono" style={{ fontSize: 11, color: '#246642', marginBottom: 8 }}>
                  100% GARANCIJA BEZ RIZIKA
                </div>
                <h3 className="serif" style={{ fontSize: 27, margin: '0 0 10px' }}>
                  Garancija tačnosti mape i bezbedne dostave
                </h3>
                <p style={{ fontSize: 14, lineHeight: 1.65, color: 'var(--shop-ink-soft)', margin: '0 0 14px' }}>
                  Ako maketa uživo ne odgovara izabranoj mapi i 3D pregledu ili stigne oštećena u transportu,
                  javi nam se u roku od 48 sati. Pravimo novu o našem trošku ili vraćamo 100% iznosa.
                </p>
                <div className="mono" style={{ fontSize: 11.5, color: '#246642', fontWeight: 600 }}>
                  ✓ 0 RSD unapred · Plaćanje tek pri preuzimanju
                </div>
              </div>

              <div className="pair-promo-box">
                <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 6 }}>
                  NAJPOPULARNIJI IZBOR · PRIČA U PARU
                </div>
                <h3 className="serif" style={{ fontSize: 26, margin: '0 0 8px' }}>
                  2 lokacije: -{formatRsd(PAIR_DISCOUNT_RSD)} i besplatna dostava
                </h3>
                <p style={{ fontSize: 13.5, lineHeight: 1.6, color: 'var(--shop-ink-soft)', margin: '0 0 16px' }}>
                  Spoji <strong>„gde smo se upoznali”</strong> i <strong>„gde sada živimo”</strong>, ili rodni grad i
                  grad gde radiš. Popust se automatski uključuje u korpi.
                </p>
                <button className="sbtn sbtn-primary shop-mobile-full" onClick={() => onNavigate('/konfigurator')}>
                  Napravi besplatan 3D pregled
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2c. 3 Starving Crowds */}
      <section className="shop-section">
        <div className="shop-container">
          <div className="shop-section-head">
            <div>
              <div className="shop-kicker">ZA KOGA JE MAKETA</div>
              <h2 className="shop-h2">Tri prilike kada običan poklon nije dovoljan</h2>
            </div>
          </div>

          <div className="crowd-grid">
            <div className="crowd-card">
              <div className="mono crowd-num">01 · GODIŠNJICE I USELJENJA</div>
              <h3 className="serif crowd-title">Mesto gde je počela vaša priča</h3>
              <p className="crowd-desc">
                Prvi sastanak, veridba ili novi stan. Poklon koji ne završava u fioci, nego ostaje na zidu godinama.
              </p>
              <button className="sbtn sbtn-outline sbtn-sm" onClick={() => onNavigate('/konfigurator')}>
                Pronađi vašu ulicu →
              </button>
            </div>

            <div className="crowd-card">
              <div className="mono crowd-num">02 · RODNI KRAJ I DIJASPORA</div>
              <h3 className="serif crowd-title">Parče Srbije na tvom zidu</h3>
              <p className="crowd-desc">
                Za ljude koji žive u inostranstvu ili drugom gradu: rodno selo, kraj ili reka u preciznom reljefu.
              </p>
              <button className="sbtn sbtn-outline sbtn-sm" onClick={() => onNavigate('/konfigurator')}>
                Pronađi rodni grad →
              </button>
            </div>

            <div className="crowd-card">
              <div className="mono crowd-num">03 · INVESTITORI, AGENCIJE I ARHITEKTE</div>
              <h3 className="serif crowd-title">Poklon kupcu uz ključeve stana</h3>
              <p className="crowd-desc">
                Uramljena maketa vaše zgrade ili bloka sa logotipom firme, uz popust na serije od 5 i više komada.
              </p>
              <button className="sbtn sbtn-outline sbtn-sm" onClick={() => onNavigate('/investitori')}>
                Zatraži B2B ponudu →
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Curated 7 Showcase Cities */}
      <section className="shop-section" id="kolekcija">
        <div className="shop-container">
          <div className="shop-section-head">
            <div>
              <div className="shop-kicker">ODABRANE LOKACIJE · 07 IZDANJA</div>
              <h2 className="shop-h2">Proverene kompozicije spremne za prilagođavanje</h2>
            </div>
            <p className="shop-sub">
              Svaka lokacija ispod je ručno testirana i podešena za optimalan odnos ulica, zgrada i reka. Klikni da je
              otvoriš u konfiguratoru ili odaberi bilo koju drugu tačku na svetu.
            </p>
          </div>

          <div className="curated-grid">
            {CURATED_LOCATIONS.map((loc, idx) => (
              <article key={loc.id} className={`curated-card ${idx === 0 ? 'featured' : ''}`}>
                <div className="curated-img-wrap">
                  <img src={loc.renderImage} alt={`${loc.city}: ${loc.name}`} loading="lazy" />
                  <span className="curated-tag">{loc.tag}</span>
                </div>
                <div className="curated-body">
                  <h3 className="curated-title">
                    {loc.city}: {loc.name}
                  </h3>
                  <p className="curated-desc">{loc.description}</p>
                  <div className="curated-foot">
                    <span className="curated-price">Od {formatRsd(SHOP_SIZES[0].baseRsd)}</span>
                    <button className="sbtn sbtn-outline sbtn-sm" onClick={() => onSelectLocation(loc)}>
                      Otvori u konfiguratoru →
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Streamlined Process & Two Formats */}
      <section className="shop-section" id="detalji">
        <div className="shop-container">
          <div className="shop-section-head">
            <div>
              <div className="shop-kicker">JEDNOSTAVAN PROCES · DVA FORMATA</div>
              <h2 className="shop-h2">Od tvoje lokacije do gotovog rama</h2>
            </div>
          </div>

          <div className="compare-grid">
            <div className="compare-card">
              <img src="/renders/beograd-hram.jpg" alt="Izbor lokacije i formata" className="compare-img" />
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 6 }}>
                01 · IZABERI MESTO
              </div>
              <h3 className="serif" style={{ fontSize: 26, margin: '0 0 8px' }}>
                Bilo koji grad ili adresa
              </h3>
              <p className="shop-sub" style={{ fontSize: 13.5 }}>
                Pronađi svoju ulicu, kvart ili omiljeni grad na mapi i izaberi format 18 × 18 cm ili 24 × 24 cm.
              </p>
            </div>

            <div className="compare-card">
              <img src="/renders/pariz-ajfel.jpg" alt="5 uglova i besplatan 360° 3D pregled" className="compare-img" />
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 6 }}>
                02 · 5 UGLOVA + 360° 3D
              </div>
              <h3 className="serif" style={{ fontSize: 26, margin: '0 0 8px' }}>
                Vidi svaki detalj pre poručivanja
              </h3>
              <p className="shop-sub" style={{ fontSize: 13.5 }}>
                Odmah besplatno vidiš 5 studijskih slika. Unosom mejla otključavaš interaktivni 360° 3D pregled sa
                svih strana i animaciju gradnje, uz polje za napomenu našem timu.
              </p>
            </div>

            <div className="compare-card">
              <img src="/renders/hero-pariz.jpg" alt="Ručna izrada u Srbiji" className="compare-img" />
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 6 }}>
                03 · RUČNA IZRADA U SRBIJI
              </div>
              <h3 className="serif" style={{ fontSize: 26, margin: '0 0 8px' }}>
                Gotov ram na tvojoj adresi
              </h3>
              <p className="shop-sub" style={{ fontSize: 13.5 }}>
                Mat bela maketa iz jednog komada, svetloplavi papir za reke i ručno izrađen drveni ram spreman za zid ili sto.
              </p>
            </div>
          </div>

          <div className="spec-table-grid" style={{ marginTop: 32 }}>
            <div className="spec-box">
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 8 }}>
                DOSTUPNI FORMATI
              </div>
              <h3 className="serif" style={{ fontSize: 28, margin: '0 0 18px' }}>
                Manji ili veći format
              </h3>
              {SHOP_SIZES.map((s) => (
                <div className="spec-row" key={s.mm}>
                  <div>
                    <strong>
                      {s.code} · {s.label}
                    </strong>
                    <div style={{ fontSize: 12, color: 'var(--shop-muted)', marginTop: 2 }}>{s.tileNote}</div>
                  </div>
                  <div className="spec-row-price">
                    <div className="mono" style={{ fontWeight: 600 }}>
                      {formatRsd(s.baseRsd)}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--shop-muted)' }}>{s.leadDays}</div>
                  </div>
                </div>
              ))}
              <div className="custom-size-note">
                <span>Treba ti veća i detaljnija maketa (preko 25 × 25 cm)?</span>
                <button type="button" className="custom-size-link" onClick={() => onNavigate('/kontakt')}>
                  Pošalji custom upit →
                </button>
              </div>
            </div>

            <div className="spec-box" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <img
                  src="/renders/compare-04mm.jpg"
                  alt="Mat bela 0.4 mm PLA maketa u drvenom ramu"
                  style={{ width: '100%', maxHeight: 200, objectFit: 'cover', display: 'block', border: '1px solid var(--shop-line)', marginBottom: 14 }}
                />
                <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--shop-ink-soft)', margin: '0 0 10px' }}>
                  Mat bela maketa, svetloplava papirna podloga za reke i ručno izrađen drveni ram (mat crni uključen; prirodni hrast ili tamni orah uz doplatu).
                </p>
                <p style={{ fontSize: 12.5, lineHeight: 1.55, color: 'var(--shop-muted)', margin: '0 0 16px' }}>
                  Iskrena napomena o izradi: reljef se štampa diznom od 0.4 mm u mat belom PLA filamentu sa suptilnom teksturom slojeva, a svaki drveni ram se ručno sklapa i brusi u Srbiji. Zbog toga je svaki komad autentičan i nikada nije sjajna livena plastika.
                </p>
              </div>
              <div>
                <button className="sbtn sbtn-primary shop-mobile-full" onClick={() => onNavigate('/konfigurator')}>
                  <Sparkles size={14} />
                  Otvori konfigurator
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Newsletter Signup Band */}
      <NewsletterSignup variant="section" source="homepage" />

      {/* 5b. Concise B2B Banner for Real Estate Developers */}
      <section className="inv-home-band">
        <div className="shop-container">
          <div className="inv-home-card">
            <div className="inv-home-copy">
              <div className="mono inv-home-kicker">
                ZA INVESTITORE, AGENCIJE I PRODAJNE SALONE
              </div>
              <h2 className="serif inv-home-h2">
                3D makete kvartova u izgradnji i VIP pokloni uz ključeve stana
              </h2>
              <p className="inv-home-desc">
                Serije od 20 do 500+ uramljenih maketa sa vašim logotipom ili modularne salonske makete
                (50 × 50 do 100 × 100 cm) sa istaknutim budućim objektima u zlatnoj boji.
              </p>
            </div>
            <div className="inv-home-actions">
              <button
                type="button"
                className="sbtn inv-home-cta"
                onClick={() => onNavigate('/investitori')}
              >
                Pogledaj ponudu za investitore
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FAQ Accordion */}
      <section className="shop-section" id="faq" style={{ borderBottom: 'none' }}>
        <div className="shop-container">
          <div className="shop-section-head">
            <div>
              <div className="shop-kicker">PITANJA I ODGOVORI</div>
              <h2 className="shop-h2">Sve što kupci pitaju pre poručivanja</h2>
            </div>
          </div>

          <div className="faq-list">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div className="faq-item" key={item.q}>
                  <button className="faq-q" onClick={() => setOpenFaq(isOpen ? -1 : idx)}>
                    <span>{item.q}</span>
                    <ChevronDown
                      size={18}
                      style={{
                        flexShrink: 0,
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s ease',
                      }}
                    />
                  </button>
                  {isOpen && <div className="faq-a">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
