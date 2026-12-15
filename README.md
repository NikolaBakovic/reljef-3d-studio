# Lichtbild 3D Studio

Web aplikacija inspirisana [Lichtbild](https://www.lichtbild.com/) studiom — izaberi bilo koje mesto na svetu na interaktivnoj mapi, generiši detaljan 3D arhitektonski reljef sa realnim zgradama, kućama, ulicama, mostovima sa stubovima, drvećem i nadmorskom visinom terena, napravi HD lifestyle studio render (na hrastovom stolu uz šolju kafe, svesku i sukulente ili na zidu) i pošalji **vodonepropusni Binary `.stl` fajl spreman za 3D štampu** na mejl.

## Pokretanje lokalno

```bash
npm install
cp .env.example .env   # unesi svoj MAPTILER_API_KEY (i opciono SMTP podatke)
npm run dev
```

- Frontend (dev): `http://localhost:5173`
- Produkcijski build sa jednog porta (`3001`):
  ```bash
  npm run build
  npm start
  ```

---

## Deljenje sa kolegom (GitHub + Javni link za testiranje)

### 1. Objavljivanje na GitHub i davanje dozvole kolegi da edituje
Ovaj folder već ima inicijalizovan čist Git repozitorijum (`.env` je automatski zaštićen u `.gitignore` da tvoji API ključevi ne odu na GitHub):

1. Napravi novi repozitorijum na https://github.com/new (npr. `lichtbild-3d-studio`, **Private** ili Public — bez dodavanja README/gitignore).
2. Poveži i pošalji kod:
   ```bash
   git remote add origin https://github.com/TVOJE_IME/lichtbild-3d-studio.git
   git push -u origin main
   ```
3. Na GitHub stranici repozitorijuma otvori **Settings → Collaborators → Add people** i unesi kolegino GitHub korisničko ime ili email. Kolega sada može da uradi `git clone`, edituje kod i radi `git push`.

### 2. Deploy na Vercel (Najbrži javni link + automatski preview za svaku izmenu kolege)
Projekat ima podešen `vercel.json` i serverless ulaz `api/index.js` (uz automatsku `gzip` kompresiju STL fajla pri slanju na mejl):

1. Otvori https://vercel.com/new i uvezi svoj GitHub repozitorijum (`lichtbild-3d-studio`).
2. U **Environment Variables** dodaj `MAPTILER_API_KEY` (i po želji `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`).
3. Klikni **Deploy** — dobijaš javni `https://....vercel.app` link, a svaki naredni `git push` tvoj ili kolegin automatski pravi novi deploy!

Alternativno preko terminala (CLI je već instaliran):
```bash
vercel login
vercel --prod
```

*(Napomena za Vercel: Vercel serverless ima limit od 4.5 MB po HTTP upload zahtevu; aplikacija automatski kompresuje STL sa `gzip` (~3–4× manji), a za veoma velike fajlove iznad tog limita uvek radi direktno preuzimanje `.stl` fajla na računar ili isključivanje 3D prozora u STL-u pre slanja.)*

### 3. Alternativa bez 4.5 MB limita (Render.com — 1 klik preko `render.yaml`)
Da kolega ima **stalan javni URL** (`https://lichtbild-3d-studio.onrender.com`) za testiranje u svakom trenutku (i kada tvoj računar nije upaljen):

1. Otvori https://dashboard.render.com/ → **New + → Blueprint** (ili **Web Service**).
2. Poveži svoj GitHub repozitorijum (`lichtbild-3d-studio`). Render će automatski pročitati `render.yaml`.
3. U polju **Environment Variables** unesi svoj `MAPTILER_API_KEY` (i po želji `SMTP_*` podatke).
4. Klikni **Apply / Deploy** — za 2 minuta dobijaš javni HTTPS link!

*(Napomena: na Render Free planu server se uspava posle 15 min neaktivnosti i budi se za ~20-30s pri prvom otvaranju. Svaki `git push` tvoj ili kolegin automatski ažurira javni link.)*

### 4. Trenutni privremeni javni link sa tvog računara (`npm run share`)
Ako želiš da mu pošalješ link odmah sa svog računara bez deploy-a (dok ti je pokrenut `npm start` na portu `3001`):
```bash
npm run share
```
Komanda ispisuje javni `https://....loca.lt` link koji možeš odmah da mu pošalješ (prvi put traži IP adresu tvog računara kao zaštitu ili klik na dugme za nastavak).
