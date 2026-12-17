// Commerce configuration, RSD pricing, auto-tuned printing parameters & 7 flagship showcase cities

export const CURATED_LOCATIONS = [
  {
    id: 'beograd-kalemegdan',
    city: 'Beograd',
    name: 'Kalemegdan & Ušće Save u Dunav',
    title: 'BEOGRAD',
    subtitle: 'SRBIJA · KALEMEGDAN & UŠĆE',
    lat: 44.8215,
    lon: 20.4515,
    sizeMeters: 850,
    defaultPalette: 'alpineClassic',
    defaultStyle: 'studioColor',
    tag: 'Najpopularnije u Srbiji',
    description: 'Spoj dve reke sa spuštenim koritom za plavi papir, reljefna greda tvrđave i beogradski blokovi starog grada.',
    renderImage: '/renders/beograd-kalemegdan.png',
  },
  {
    id: 'beograd-hram',
    city: 'Beograd',
    name: 'Hram Svetog Save & Vračar',
    title: 'BEOGRAD',
    subtitle: 'VRAČAR · HRAM SV. SAVE',
    lat: 44.79805,
    lon: 20.4692,
    sizeMeters: 620,
    defaultPalette: 'alpineClassic',
    defaultStyle: 'studioColor',
    tag: 'Arhitektonski fokus',
    description: 'Centralna kupola Vračara sa parkovskim stazama, drvoredima i pravilnom geometrijom okolnih ulica.',
    renderImage: '/renders/beograd-hram.png',
  },
  {
    id: 'novi-sad',
    city: 'Novi Sad',
    name: 'Trg Slobode & Katedrala',
    title: 'NOVI SAD',
    subtitle: 'VOJVODINA · CENTAR',
    lat: 45.2553,
    lon: 19.8453,
    sizeMeters: 680,
    defaultPalette: 'mediterranean',
    defaultStyle: 'studioColor',
    tag: 'Krovovi od terakote',
    description: 'Prepoznatljivi zvonik katedrale imena Marijinog i toplina panonskih krovova starog jezgra.',
    renderImage: '/renders/novi-sad.png',
  },
  {
    id: 'pariz-ajfel',
    city: 'Pariz',
    name: 'Ajfelov toranj & Sena',
    title: 'PARIS',
    subtitle: 'FRANCE · TOUR EIFFEL',
    lat: 48.85826,
    lon: 2.29451,
    sizeMeters: 820,
    defaultPalette: 'parisBotanical',
    defaultStyle: 'studioColor',
    tag: 'HD 0.2 mm favorit',
    description: 'Detaljna rešetka Ajfelovog tornja, Marsova polja sa gustim krošnjama i most Pont d’Iéna preko Sene.',
    renderImage: '/renders/pariz-ajfel.png',
  },
  {
    id: 'milano-duomo',
    city: 'Milano',
    name: 'Duomo di Milano & Galleria',
    title: 'MILANO',
    subtitle: 'ITALIA · PIAZZA DEL DUOMO',
    lat: 45.4642,
    lon: 9.1915,
    sizeMeters: 650,
    defaultPalette: 'alpineClassic',
    defaultStyle: 'studioColor',
    tag: 'Gotička čipka',
    description: 'Precizno poravnata katedrala Duomo di Milano u srcu istorijskog milanskog trga.',
    renderImage: '/renders/milano-duomo.png',
  },
  {
    id: 'rim-koloseum',
    city: 'Rim',
    name: 'Koloseum & Rimski Forum',
    title: 'ROMA',
    subtitle: 'ITALIA · COLOSSEO',
    lat: 41.8902,
    lon: 12.4922,
    sizeMeters: 750,
    defaultPalette: 'mediterranean',
    defaultStyle: 'studioColor',
    tag: 'Mediteranska paleta',
    description: 'Antički amfiteatar okružen toplim rimskim blokovima i mediteranskim borovima.',
    renderImage: '/renders/rim-koloseum.png',
  },
  {
    id: 'kotor',
    city: 'Kotor',
    name: 'Stari Grad & Boka Kotorska',
    title: 'KOTOR',
    subtitle: 'JADRAN · BOKA KOTORSKA',
    lat: 42.4247,
    lon: 18.7712,
    sizeMeters: 700,
    defaultPalette: 'mediterranean',
    defaultStyle: 'studioColor',
    tag: 'More i zidine',
    description: 'Srednjovekovni kameni blokovi pod strmim liticama Lovćena i mirno plavetnilo zaliva.',
    renderImage: '/renders/kotor.png',
  },
];

export const SHOP_SIZES = [
  {
    mm: 180,
    code: 'S',
    label: '18 × 18 cm',
    tileNote: 'Štampa iz 1 komada',
    baseRsd: 5900,
    colorExtraRsd: 3200,
    hdExtraRsd: 1900,
    ledExtraRsd: 2200,
    leadDays: '3–4 radna dana',
    description: 'Kompaktna galerijska veličina za radni sto ili policu.',
  },
  {
    mm: 240,
    code: 'M',
    label: '24 × 24 cm',
    tileNote: 'Štampa iz 1 komada (bez šava)',
    badge: 'Najčešći izbor',
    baseRsd: 8900,
    colorExtraRsd: 4500,
    hdExtraRsd: 2600,
    ledExtraRsd: 2600,
    leadDays: '4–5 radnih dana',
    description: 'Maksimalan format bez spajanja pločica — idealan balans detalja i cene.',
  },
  {
    mm: 400,
    code: 'L',
    label: '40 × 40 cm',
    tileNote: 'Modularno 2×2 (4× 20 cm na ravnoj ploči)',
    baseRsd: 16900,
    colorExtraRsd: 7500,
    hdExtraRsd: 4200,
    ledExtraRsd: 3400,
    leadDays: '5–7 radnih dana',
    description: 'Veliki zidni reljef sa preciznim poravnanjem spojeva i čvrstom HDF poleđinom.',
  },
  {
    mm: 480,
    code: 'XL',
    label: '48 × 48 cm',
    tileNote: 'Modularno 2×2 (4× 24 cm na ravnoj ploči)',
    baseRsd: 22900,
    colorExtraRsd: 9800,
    hdExtraRsd: 5400,
    ledExtraRsd: 3900,
    leadDays: '6–8 radnih dana',
    description: 'Reprezentativni kolekcionarski format za dnevne sobe, studije i kancelarije.',
  },
];

export const DETAIL_TIERS = [
  {
    id: 'standard',
    name: 'Standard · 0.4 mm',
    nozzle: '0.4 mm · glatke fasade',
    description:
      'Minimalistički arhitektonski stil: čiste mase zgrada bez prozora, sitnih staza i ograda. Render 1:1 odgovara otisku 0.4 mm dizne.',
  },
  {
    id: 'hd',
    name: 'Arhitektonski HD · 0.2 mm',
    nozzle: '0.2 mm · mikro-detalji',
    description:
      'Fizički reljefni prozori na fasadama, krovni venci, pešačke staze, ograde mostova i mikro-krošnje (identično renderu).',
  },
];

export const SHOP_FRAMES = [
  { id: 'black', name: 'Mat Crni', note: 'Uključeno', extraRsd: 0, swatch: '#1b1a19' },
  { id: 'white', name: 'Mat Beli', note: 'Uključeno', extraRsd: 0, swatch: '#f4f2ed' },
  { id: 'oak', name: 'Prirodni Hrast', note: '+1.600 RSD', extraRsd: 1600, swatch: '#b68f63' },
  { id: 'walnut', name: 'Tamni Orah', note: '+1.900 RSD', extraRsd: 1900, swatch: '#5a3d2b' },
];

export const HIGHLIGHT_COLORS = [
  { id: 'gold', name: 'Brushed Gold', hex: '#d4a24c' },
  { id: 'terracotta', name: 'Terakota Crvena', hex: '#c44536' },
  { id: 'cobalt', name: 'Kraljevsko Plava', hex: '#2d5fa8' },
  { id: 'emerald', name: 'Smaragdno Zelena', hex: '#1f7a53' },
];

export const MONOCHROME_SWATCHES = [
  { id: 'matteWhite', name: 'Mat Slonovača (Preporuka za LED)', hex: '#f4f2ec' },
  { id: 'warmStone', name: 'Topli Krečnjak', hex: '#e5dfd3' },
  { id: 'sandstone', name: 'Peščar Terakota', hex: '#d9c5a9' },
  { id: 'charcoal', name: 'Mat Grafit', hex: '#282a2e' },
];

export const PLAQUE_EXTRA_RSD = 1400;
export const HIGHLIGHT_EXTRA_RSD = 1800;
export const FREE_SHIPPING_THRESHOLD_RSD = 10000;
export const STANDARD_SHIPPING_RSD = 550;
export const RSD_PER_EUR = 117;

export function calculateOrderPrice(cfg = {}) {
  const size = SHOP_SIZES.find((s) => s.mm === Number(cfg.printSizeMm)) || SHOP_SIZES[1];
  const baseRsd = size.baseRsd;
  const colorRsd = cfg.renderStyle === 'studioColor' ? size.colorExtraRsd : 0;
  const detailRsd = cfg.detailTier === 'hd' ? size.hdExtraRsd : 0;
  const frameObj = SHOP_FRAMES.find((f) => f.id === cfg.frameId) || SHOP_FRAMES[0];
  const frameRsd = frameObj.extraRsd || 0;
  const ledRsd = cfg.ledEnabled ? size.ledExtraRsd : 0;
  const plaqueRsd = cfg.includePlaque ? PLAQUE_EXTRA_RSD : 0;
  const highlightRsd = cfg.highlightEnabled && cfg.highlightBuilding ? HIGHLIGHT_EXTRA_RSD : 0;

  const subtotalRsd = baseRsd + colorRsd + detailRsd + frameRsd + ledRsd + plaqueRsd + highlightRsd;
  const totalEur = Math.max(10, Math.round((subtotalRsd / RSD_PER_EUR) * 100) / 100);

  const breakdown = [
    { label: `Reljef ${size.label} (Mat jednobojna osnova + ram)`, amountRsd: baseRsd },
  ];
  if (colorRsd > 0) breakdown.push({ label: 'Višebojna štampa (Studio Kolor paleta)', amountRsd: colorRsd });
  if (detailRsd > 0) breakdown.push({ label: 'Arhitektonski HD (0.2 mm mikro-detalji)', amountRsd: detailRsd });
  if (frameRsd > 0) breakdown.push({ label: `Drveni ram (${frameObj.name})`, amountRsd: frameRsd });
  if (ledRsd > 0) breakdown.push({ label: 'Ugrađeno LED osvetljenje odozdo + USB-C dimer', amountRsd: ledRsd });
  if (plaqueRsd > 0) breakdown.push({ label: 'Gravirana posveta i koordinate', amountRsd: plaqueRsd });
  if (highlightRsd > 0) breakdown.push({ label: 'Istaknuta odabrana zgrada u posebnoj boji', amountRsd: highlightRsd });

  return {
    size,
    baseRsd,
    colorRsd,
    detailRsd,
    frameRsd,
    ledRsd,
    plaqueRsd,
    highlightRsd,
    subtotalRsd,
    totalEur,
    breakdown,
  };
}

export function formatRsd(amount) {
  return `${Math.round(amount || 0).toLocaleString('sr-RS')} RSD`;
}

/**
 * Automatically tune architectural relief settings (window pitch/visibility, building height emphasis,
 * tree density, and min print thresholds) from real location density and physical size!
 */
export function computeOptimalSettings(mapData, { sizeMeters = 800, printSizeMm = 240, detailTier = 'hd' } = {}) {
  const innerMm = printSizeMm * 0.876;
  const mmPerMeter = innerMm / Math.max(sizeMeters, 200);
  const scaleDenominator = Math.round((sizeMeters * 1000) / innerMm);

  const buildings = mapData?.buildings || [];
  let maxHeightM = 12;
  let sumHeightM = 0;
  for (const b of buildings) {
    const h = Number(b.height) || 9;
    sumHeightM += h;
    if (h > maxHeightM) maxHeightM = h;
  }
  const avgHeightM = buildings.length > 0 ? sumHeightM / buildings.length : 10;

  const isHd = detailTier === 'hd';
  const nozzleMm = isHd ? 0.2 : 0.4;
  // Enable physical window grids ONLY in HD 0.2mm mode on closer city zooms where windows print cleanly instead of looking dotty
  const floorStepMm = 3.55 * mmPerMeter;
  const includeWindows = isHd && sizeMeters < 1250 && floorStepMm >= 0.62;

  const heightScale =
    maxHeightM >= 85
      ? sizeMeters >= 1400
        ? 0.96
        : 1.02
      : sizeMeters >= 1300
        ? 1.12
        : sizeMeters >= 850
          ? 1.08
          : 1.05;
  const terrainExaggeration = 0.65;

  const windowScale = mmPerMeter < 0.24 ? 1.25 : mmPerMeter < 0.34 ? 1.1 : 1.0;
  const windowDepthMm = isHd ? 0.24 : 0.14;
  const windowMinHeightM = avgHeightM < 8.5 ? 6.5 : 9.5;
  const treeDensity = isHd ? (buildings.length > 750 ? 0.9 : 1.08) : 0.72;

  return {
    nozzleMm,
    mmPerMeter: Number(mmPerMeter.toFixed(3)),
    scaleText: `1 : ${scaleDenominator.toLocaleString('sr-RS')}`,
    includeWindows,
    includeWindowsInStl: includeWindows,
    windowScale,
    windowDepthMm,
    windowMinHeightM,
    includeRoofDetails: isHd,
    enhanceRoofs: true,
    enhanceLandmarks: true,
    bridgeGuardrails: isHd,
    minBuildingAreaMm2: isHd ? 0.22 : 0.65,
    simpleTreeDomes: !isHd,
    heightScale,
    terrainExaggeration,
    treeDensity,
    treeScale: isHd ? 1.0 : 1.12,
    includeMainRoads: true,
    includeFootways: isHd && sizeMeters <= 1250,
    includeBridges: true,
    includeRailways: isHd,
    includePitches: true,
    includePitchLines: false,
    cutoutRivers: true,
    baseThicknessMm: 1.6,
    riverDepthMm: 1.6,
  };
}

export const FAQ_ITEMS = [
  {
    q: 'Zašto u konfiguratoru dobijam 3 studijske slike umesto slobodnog 3D modela?',
    a: 'Fizički 3D reljef posmatrate sa zida ili stola iz ključnih uglova — pod kontrolisanim svetlom koje ističe dubinu ulica i senke. Tri pažljivo kadrirana studijska rendera (3/4 pogled, makro detalj i prikaz na zidu/sa LED-om) realnije pokazuju kako će gotov ram izgledati u vašem prostoru i štite samu geometriju dok naš tim ne pripremi fajl za štampu.',
  },
  {
    q: 'Šta ako mi se na pregledu neki detalj, reka ili zgrada ne dopadne?',
    a: 'Ispod generisanih pregleda postoji polje „Napomena za majstora“. Svaku porudžbinu u našoj beogradskoj radionici lično pregleda arhitekta-operater pre nego što krene 3D štampa — po potrebi ručno korigujemo visinu objekta, naglasimo određenu zgradu, dodamo most ili vam pošaljemo korigovani pregled na potvrdu.',
  },
  {
    q: 'Koja je razlika između Standard (0.4 mm) i Arhitektonski HD (0.2 mm) štampe?',
    a: 'Standardna 0.4 mm dizna je odlična za šire urbane celine i jednobojne reljefe gde fokus ide na opštu siluetu grada. Arhitektonski HD koristi 0.2 mm mikro-diznu i slojeve od samo 0.08 mm: prozorski otvori, rešetke tornjeva (npr. Ajfelov toranj), krovne terase i ograde mostova izlaze gotovo glatko kao liveni porcelan.',
  },
  {
    q: 'Kako se spajaju veliki modeli od 40 × 40 cm i 48 × 48 cm?',
    a: 'Pošto je radna površina naših profesionalnih štampača do 25.6 cm, veći modeli se štampaju kao 4 precizno uklopljene pločice (2×2) sa skrivenim sistemom poravnanja u bazi i lepe na jednu jedinstvenu čvrstu HDF ploču unutar rama. Liniju reza uvek usmeravamo duž ulice ili reke tako da spoj bude praktično neprimetan.',
  },
  {
    q: 'Kako funkcioniše LED osvetljenje i zašto jednobojni beli modeli izgledaju posebno dobro?',
    a: 'U donju unutrašnju ivicu rama ugrađujemo skriveni aluminijumski LED kanal sa difuzorom i USB-C kablom sa prigušivačem (dimerom). Svetlo klizi pod niskim uglom od dna nagore preko svake zgrade i baca duge dramatične senke — na jednobojnoj mat beloj slonovači taj efekat stvara izgled prave zidne skulpture.',
  },
  {
    q: 'Mogu li da obeležim svoju zgradu, stan ili mesto venčanja posebnom bojom?',
    a: 'Da. U konfiguratoru uključite opciju „Istakni jednu zgradu u boji“, izaberite nijansu (npr. Brushed Gold ili Terakota Crvena) i kliknite direktno na taj objekat na mapi. Ta zgrada će biti jasno izdvojena i na vašim pregledima i na samom fizičkom modelu.',
  },
  {
    q: 'Gde se izrađuju reljefi i koliko traje isporuka u Srbiji?',
    a: 'Svaki RELJEF model se projektuje, 3D štampa mat arhitektonskim PLA filamentima, ručno čisti, kombinuje sa podlogom za reku i uramljuje u našoj radionici u Beogradu. Izrada traje 3 do 8 radnih dana u zavisnosti od formata i nivoa detalja, a dostava brzom poštom širom Srbije stiže za 1–2 dana u zaštitnom pakovanju.',
  },
  {
    q: 'Kako funkcioniše plaćanje karticom preko DodoPayments-a?',
    a: 'Nakon potvrde u korpi otvara se bezbedna DodoPayments stranica gde plaćate Visa, Mastercard ili Apple Pay / Google Pay karticama. Odmah dobijate broj porudžbine, a po obradi u radionici i potvrdu pre puštanja u štampu.',
  },
];
