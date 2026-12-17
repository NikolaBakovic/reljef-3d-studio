import React, { useState } from 'react';
import { ArrowRight, ChevronDown, Sparkles } from 'lucide-react';
import { CURATED_LOCATIONS, FAQ_ITEMS, SHOP_SIZES, formatRsd } from '../engine/shopConfig.js';

export default function HomePage({ onNavigate, onSelectLocation }) {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div>
      {/* 1. Editorial Hero */}
      <section className="shop-hero">
        <div className="shop-container">
          <div className="shop-hero-grid">
            <div>
              <div className="shop-kicker">
                <span>DOMAĆI BREND · BEOGRADSKA RADIONICA</span>
              </div>
              <h1 className="shop-hero-h1">
                Grad koji nosiš u sebi, <em>izvajan u milimetar.</em>
              </h1>
              <p className="shop-hero-lead">
                Izaberi bilo koju tačku na planeti — od tvog kvarta u Beogradu do ulica Pariza i Rima. Generišemo 3
                studijska rendera tvoje lokacije, ručno proveravamo svaki krov i most pre 3D štampe, i šaljemo
                uramljen reljef pravo na tvoju adresu.
              </p>

              <div className="shop-hero-cta">
                <button className="sbtn sbtn-primary" onClick={() => onNavigate('/konfigurator')}>
                  Napravi svoj reljef
                  <ArrowRight size={15} />
                </button>
                <button
                  className="sbtn sbtn-outline"
                  onClick={() => document.getElementById('kolekcija')?.scrollIntoView({ behavior: 'smooth' })}
                >
                  Odabrani gradovi
                </button>
              </div>

              <div className="shop-hero-specs">
                <div>
                  <div className="shop-spec-val">0.2 mm HD</div>
                  <div className="shop-spec-label">Mikro-rezolucija fasada</div>
                </div>
                <div>
                  <div className="shop-spec-val">18 / 24 cm</div>
                  <div className="shop-spec-label">Dva formata iz jednog komada</div>
                </div>
                <div>
                  <div className="shop-spec-val">od {formatRsd(SHOP_SIZES[0].baseRsd)}</div>
                  <div className="shop-spec-label">Ručno uramljeno u Srbiji</div>
                </div>
              </div>
            </div>

            <div className="shop-hero-frame">
              <img
                src="/renders/hero-beograd.png"
                alt="RELJEF 3D reljefna mapa Beograda i Kalemegdana na stolu"
              />
              <div className="shop-frame-caption">
                <span>BEOGRAD · KALEMEGDAN & UŠĆE</span>
                <span>24 × 24 CM · 1 : 3.950</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Provenance Strip */}
      <section className="shop-strip">
        <div className="shop-container">
          <div className="shop-strip-grid">
            <div className="shop-strip-item">
              <div className="shop-strip-title">Domaća izrada u Beogradu</div>
              <div className="shop-strip-desc">
                Projektovanje, precizna mat PLA štampa i ručno uramljivanje bez posrednika.
              </div>
            </div>
            <div className="shop-strip-item">
              <div className="shop-strip-title">3 studijska pregleda pre kupovine</div>
              <div className="shop-strip-desc">
                Vidiš tačan render iz tri ugla i možeš napisati napomenu našem timu pre štampe.
              </div>
            </div>
            <div className="shop-strip-item">
              <div className="shop-strip-title">Reka od papira, ne od plastike</div>
              <div className="shop-strip-desc">
                Korito glatko spušteno do plavog galerijskog papira ispod reljefa — bez grubih slojeva.
              </div>
            </div>
            <div className="shop-strip-item">
              <div className="shop-strip-title">Isporuka za 3–7 dana</div>
              <div className="shop-strip-desc">
                Besplatna dostava brzom poštom širom Srbije za porudžbine preko 10.000 RSD.
              </div>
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
                  <img src={loc.renderImage} alt={`${loc.city} — ${loc.name}`} loading="lazy" />
                  <span className="curated-tag">{loc.tag}</span>
                </div>
                <div className="curated-body">
                  <div className="curated-meta">
                    {loc.lat.toFixed(4)}° N · {loc.lon.toFixed(4)}° E · {loc.sizeMeters} × {loc.sizeMeters} M
                  </div>
                  <h3 className="curated-title">
                    {loc.city} — {loc.name}
                  </h3>
                  <p className="curated-desc">{loc.description}</p>
                  <div className="curated-foot">
                    <span className="curated-price">Od {formatRsd(SHOP_SIZES[0].baseRsd)}</span>
                    <button className="sbtn sbtn-outline sbtn-sm" onClick={() => onSelectLocation(loc)}>
                      Prilagodi lokaciju →
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Monochrome vs Studio Color vs Sculptural Bottom LED */}
      <section className="shop-section" id="detalji">
        <div className="shop-container">
          <div className="shop-section-head">
            <div>
              <div className="shop-kicker">MONOHROMATSKI MAT RELJEF · TRI PRAVCA</div>
              <h2 className="shop-h2">Jednobojni minimalizam, istaknuta zgrada ili LED skulptura</h2>
            </div>
            <p className="shop-sub">
              Jednobojni mat PLA reljef sa spuštenim plavim koritom reke pruža najčistiji arhitektonski kontrast — a
              uz skrivenu LED traku u donjoj ivici rama postaje zidno svetlosno umetničko delo.
            </p>
          </div>

          <div className="compare-grid">
            <div className="compare-card">
              <img src="/renders/beograd-hram.png" alt="Jednobojni Mat PLA 3D Reljef" className="compare-img" />
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 6 }}>
                JEDNOBOJNI MAT PLA · PLAVI PAPIR
              </div>
              <h3 className="serif" style={{ fontSize: 26, margin: '0 0 8px' }}>
                Čiste mat nijanse sa senkama
              </h3>
              <p className="shop-sub" style={{ fontSize: 13.5 }}>
                Biraj između Mat Slonovače, Toplog Krečnjaka, Peščara Terakote ili Mat Grafita — štampano iz jednog
                komada sa svetloplavom podlogom za reke.
              </p>
              <ul className="compare-list">
                <li>• 4 pažljivo odabrana mat PLA filamenta</li>
                <li>• Prava spuštena reka sa plavim papirom u dnu rama</li>
                <li>• Štampa iz jednog komada bez spojeva i šavova</li>
              </ul>
            </div>

            <div className="compare-card">
              <img src="/renders/pariz-ajfel.png" alt="Arhitektonski HD 0.2mm detalj" className="compare-img" />
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 6 }}>
                ISTAKNI ZGRADU + 0.2 MM HD
              </div>
              <h3 className="serif" style={{ fontSize: 26, margin: '0 0 8px' }}>
                Jedna zgrada u tvojoj boji
              </h3>
              <p className="shop-sub" style={{ fontSize: 13.5 }}>
                Obeleži svoju zgradu, kancelariju ili mesto upoznavanja zlatnom, terakota, plavom ili smaragdnom
                nijansom direktno na mapi.
              </p>
              <ul className="compare-list">
                <li>• Automatsko usklađivanje prozora za svaku razmeru</li>
                <li>• Opcija 0.2 mm mikro-dizne za muzejsku oštrinu</li>
                <li>• Besplatno podešavanje napomenom našem timu</li>
              </ul>
            </div>

            <div className="compare-card dark">
              <img
                src="/renders/beograd-kalemegdan-led.png"
                alt="Jednobojni beli 3D reljef sa LED osvetljenjem odozdo"
                className="compare-img"
              />
              <div className="mono" style={{ fontSize: 11, color: '#e6b272', marginBottom: 6 }}>
                JEDNOBOJNI MAT + DONJI LED
              </div>
              <h3 className="serif" style={{ fontSize: 26, margin: '0 0 8px', color: '#f6f3ee' }}>
                Svetlo koje klizi odozdo
              </h3>
              <p className="shop-sub" style={{ fontSize: 13.5 }}>
                LED traka sakrivena u donjem rubu rama baca duge, oštre senke nagore — posebno dramatično na povoljnijem
                jednobojnom belom reljefu.
              </p>
              <ul className="compare-list">
                <li>• Savršen kontrast odozdo na jednobojnom modelu</li>
                <li>• USB-C kabl sa prigušivačem jačine (dimer)</li>
                <li>• Toplo bela 2700K, dnevna 4000K ili ćilibar</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Detail Tiers & Standardized Sizes */}
      <section className="shop-section">
        <div className="shop-container">
          <div className="shop-section-head">
            <div>
              <div className="shop-kicker">TEHNIČKA SPECIFIKACIJA · STANDARDIZOVANI FORMATI</div>
              <h2 className="shop-h2">Dva formata i dva nivoa štampe</h2>
            </div>
          </div>

          <div className="spec-table-grid">
            <div className="spec-box">
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 8 }}>
                DIMENZIJE RAMOVA
              </div>
              <h3 className="serif" style={{ fontSize: 28, margin: '0 0 18px' }}>
                Od radnog stola do glavnog zida
              </h3>
              {SHOP_SIZES.map((s) => (
                <div className="spec-row" key={s.mm}>
                  <div>
                    <strong>
                      {s.code} · {s.label}
                    </strong>
                    <div style={{ fontSize: 12, color: 'var(--shop-muted)', marginTop: 2 }}>{s.tileNote}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="mono" style={{ fontWeight: 600 }}>
                      {formatRsd(s.baseRsd)}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--shop-muted)' }}>{s.leadDays}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="spec-box">
              <div className="mono" style={{ fontSize: 11, color: 'var(--shop-terracotta)', marginBottom: 8 }}>
                1:1 REALNOST ŠTAMPE · DVA PROFILA DIZNE
              </div>
              <h3 className="serif" style={{ fontSize: 28, margin: '0 0 12px' }}>
                Render pokazuje tačno ono što štampač može fizički da izvede
              </h3>
              <p style={{ fontSize: 13.5, lineHeight: 1.55, color: 'var(--shop-ink-soft)', margin: '0 0 16px' }}>
                Kod <strong>0.4 mm</strong> dizne ne crtamo lažne prozore i tanke staze koji bi se na plastici istopili —
                render već unapred prikazuje čistu minimalističku formu. Kod <strong>0.2 mm HD</strong> dobijaš prave
                reljefne prozore, vence i staze.
              </p>

              <div className="option-grid-2" style={{ gap: 12, marginBottom: 16 }}>
                <div style={{ border: '1px solid var(--shop-line)', background: 'var(--shop-bg)' }}>
                  <img
                    src="/renders/compare-04mm.png"
                    alt="0.4 mm Standard štampa — čiste glatke fasade bez lažnih detalja"
                    style={{ width: '100%', aspectRatio: '4/3', objectFit: 'cover', display: 'block' }}
                  />
                  <div style={{ padding: '10px 12px' }}>
                    <div className="mono" style={{ fontSize: 11, fontWeight: 600 }}>
                      STANDARD · 0.4 MM (Uključeno)
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--shop-ink-soft)', marginTop: 3 }}>
                      Glatke fasade bez prozora, staza i ograda — čiste arhitektonske mase.
                    </div>
                  </div>
                </div>

                <div style={{ border: '1px solid var(--shop-ink)', background: '#fff' }}>
                  <img
                    src="/renders/compare-02mm.png"
                    alt="0.2 mm Arhitektonski HD — fizički prozori, venci i staze"
                    style={{ width: '100%', aspectRatio: '4/3', objectFit: 'cover', display: 'block' }}
                  />
                  <div style={{ padding: '10px 12px' }}>
                    <div className="mono" style={{ fontSize: 11, fontWeight: 600, color: 'var(--shop-terracotta)' }}>
                      ARHITEKTONSKI HD · 0.2 MM (+1.900 – 2.600 RSD)
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--shop-ink-soft)', marginTop: 3 }}>
                      Fizički prozori, krovni parapeti, staze, ograde mostova i mikro-krošnje.
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <button className="sbtn sbtn-primary" onClick={() => onNavigate('/konfigurator')}>
                  <Sparkles size={14} />
                  Otvori konfigurator i generiši 3 pregleda
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FAQ Accordion */}
      <section className="shop-section" id="faq" style={{ borderBottom: 'none' }}>
        <div className="shop-container">
          <div className="shop-section-head">
            <div>
              <div className="shop-kicker">PITANJA & ODGOVORI</div>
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
