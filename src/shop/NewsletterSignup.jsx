import React, { useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

export default function NewsletterSignup({ variant = 'section', source = 'homepage' }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(null); // { type: 'success' | 'already' | 'error', text }

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus(null);
    const trimmed = email.trim();
    if (!trimmed) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmed,
          name: variant === 'section' ? name.trim() : '',
          source,
          website,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || 'Prijava trenutno nije uspela.');
      }
      try {
        localStorage.setItem('maketa_360_unlocked_v1', '1');
        window.dispatchEvent(new Event('maketa-360-unlocked'));
      } catch {}
      setStatus({
        type: data.alreadySubscribed ? 'already' : 'success',
        text: data.message || 'Hvala! Prijavljen si na listu, a 360° 3D pregled ti je sada otključan.',
      });
      setEmail('');
      setName('');
    } catch (err) {
      setStatus({
        type: 'error',
        text: err.message || 'Prijava trenutno nije uspela. Pokušaj ponovo.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (variant === 'footer') {
    return (
      <div className="footer-newsletter">
        <div className="mono footer-newsletter-kicker">NOVI GRADOVI I POPUSTI</div>
        <p className="footer-newsletter-desc">Prvi saznaj kad ubacimo nove lokacije i akcije.</p>
        <form onSubmit={handleSubmit} className="footer-newsletter-form">
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="newsletter-hp"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
          <div className="footer-newsletter-row">
            <input
              type="email"
              required
              autoComplete="email"
              autoCapitalize="none"
              placeholder="tvoj@email.com"
              className="footer-newsletter-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
            />
            <button type="submit" className="footer-newsletter-btn" disabled={submitting}>
              {submitting ? '...' : 'Prijavi me'}
            </button>
          </div>
          {status && (
            <div className={`newsletter-status newsletter-status-footer ${status.type}`}>
              {status.text}
            </div>
          )}
        </form>
      </div>
    );
  }

  return (
    <section className="shop-section newsletter-section" id="newsletter">
      <div className="shop-container">
        <div className="newsletter-card">
          <div className="newsletter-copy">
            <div className="shop-kicker">NOVI GRADOVI I POPUSTI</div>
            <h2 className="shop-h2 newsletter-h2">
              Prvi saznaj kad ubacimo nove lokacije i akcije.
            </h2>
            <p className="shop-sub newsletter-desc">
              Javljamo se samo kad dodamo nove gradove, sezonske popuste ili ograničene serije iz naše radionice.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="newsletter-form">
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="newsletter-hp"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
            <div className="newsletter-fields">
              <input
                type="text"
                autoComplete="given-name"
                placeholder="Ime (opciono)"
                className="shop-input newsletter-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={submitting}
              />
              <input
                type="email"
                required
                autoComplete="email"
                autoCapitalize="none"
                placeholder="Email adresa *"
                className="shop-input newsletter-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
              />
            </div>
            <button type="submit" className="sbtn sbtn-primary newsletter-btn" disabled={submitting}>
              {submitting ? 'Prijavljujem...' : 'Prijavi me'}
              {!submitting && <ArrowRight size={15} />}
            </button>
            <div className="newsletter-note">
              Možeš da se odjaviš kad god želiš. Adrese čuvamo privatno i ne delimo ih ni sa kim.
            </div>
            {status && (
              <div className={`newsletter-status ${status.type}`} role="status">
                {status.type !== 'error' && <CheckCircle2 size={15} style={{ flexShrink: 0 }} />}
                <span>{status.text}</span>
              </div>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
