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
    defaultStyle: 'monochrome',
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
    defaultStyle: 'monochrome',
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
    defaultStyle: 'monochrome',
    tag: 'Staro jezgro',
    description: 'Prepoznatljivi zvonik katedrale imena Marijinog i čista geometrija ulica starog jezgra Novog Sada.',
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
    defaultStyle: 'monochrome',
    tag: 'Klasik kolekcije',
    description: 'Silueta Ajfelovog tornja, Marsova polja sa krošnjama i most Pont d’Iéna preko Sene.',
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
    defaultStyle: 'monochrome',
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
    defaultStyle: 'monochrome',
    tag: 'Antička arhitektura',
    description: 'Antički amfiteatar okružen karakterističnim rimskim blokovima i gradskim parkovima.',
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
    defaultStyle: 'monochrome',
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
    tileNote: 'Izrađeno iz jednog komada · crni ram uključen',
    baseRsd: 5900,
    colorExtraRsd: 0,
    hdExtraRsd: 0,
    ledExtraRsd: 0,
    leadDays: '3–4 radna dana',
    description: 'Kompaktna galerijska veličina za radni sto ili policu.',
  },
  {
    mm: 240,
    code: 'M',
    label: '24 × 24 cm',
    tileNote: 'Izrađeno iz jednog komada · crni ram uključen',
    badge: 'Najčešći izbor',
    baseRsd: 8900,
    colorExtraRsd: 0,
    hdExtraRsd: 0,
    ledExtraRsd: 0,
    leadDays: '4–5 radnih dana',
    description: 'Maksimalan format bez spajanja pločica — idealan balans detalja i cene.',
  },
];

export const DETAIL_TIERS = [
  {
    id: 'standard',
    name: 'Standard · 0.4 mm',
    nozzle: '0.4 mm · Mat beli PLA',
    description:
      'Minimalistički arhitektonski stil: čiste mase zgrada, ulica, mostova i parkova. Render 1:1 odgovara stvarnom otisku.',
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
  const colorRsd = 0;
  const detailRsd = 0;
  const frameRsd = 0;
  const ledRsd = 0;
  const plaqueRsd = 0;
  const highlightRsd = 0;

  const subtotalRsd = baseRsd;
  const totalEur = Math.max(10, Math.round((subtotalRsd / RSD_PER_EUR) * 100) / 100);

  const breakdown = [
    { label: `Maketa ${size.label} (Mat bela maketa · crni ram)`, amountRsd: baseRsd },
  ];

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
export function computeOptimalSettings(mapData, { sizeMeters = 800, printSizeMm = 240 } = {}) {
  const innerMm = printSizeMm;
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

  const nozzleMm = 0.4;
  const includeWindows = false;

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
  const windowDepthMm = 0.14;
  const windowMinHeightM = avgHeightM < 8.5 ? 6.5 : 9.5;
  const treeDensity = 0.72;

  return {
    nozzleMm,
    mmPerMeter: Number(mmPerMeter.toFixed(3)),
    scaleText: `1 : ${scaleDenominator.toLocaleString('sr-RS')}`,
    includeWindows,
    includeWindowsInStl: includeWindows,
    windowScale,
    windowDepthMm,
    windowMinHeightM,
    includeRoofDetails: false,
    enhanceRoofs: true,
    enhanceLandmarks: true,
    bridgeGuardrails: false,
    minBuildingAreaMm2: 0.65,
    simpleTreeDomes: true,
    heightScale,
    terrainExaggeration,
    treeDensity,
    treeScale: 1.12,
    includeMainRoads: true,
    includeFootways: true,
    includeBridges: true,
    includeRailways: true,
    includePiers: false,
    includePlatforms: false,
    includePools: false,
    includeSilos: false,
    includePitches: true,
    includePitchLines: false,
    cutoutRivers: true,
    baseThicknessMm: 1.6,
    riverDepthMm: 1.6,
  };
}

export const FAQ_ITEMS = [
  {
    q: 'Šta dobijam u pregledu pre poručivanja?',
    a: 'Za svaku lokaciju koju izabereš dobijaš 5 studijskih slika iz različitih uglova i 360° animaciju gradnje, plus polje za napomenu našem timu pre izrade.',
  },
  {
    q: 'Šta ako želim izmenu na modelu pre izrade?',
    a: 'Ispod pregleda postoji polje „Napomena za naš tim“. Svaku porudžbinu u našoj beogradskoj radionici lično pregledamo pre izrade i po potrebi korigujemo kadar, most ili detalj.',
  },
  {
    q: 'Koja je razlika između formata 18 × 18 cm i 24 × 24 cm?',
    a: 'Oba formata dolaze u mat beloj boji, sa plavom papirnom podlogom za reke i crnim ramom. Format 18 × 18 cm je idealan za radni sto ili policu, dok 24 × 24 cm ima oko 78% veću površinu i snažniji utisak na zidu.',
  },
  {
    q: 'Koliko traje izrada i isporuka u Srbiji?',
    a: 'Ručna izrada u MAKETA radionici u Beogradu traje 3 do 5 radnih dana, a dostava brzom poštom širom Srbije stiže za 1–2 dana. Za porudžbine preko 10.000 RSD dostava je besplatna.',
  },
  {
    q: 'Kako funkcioniše plaćanje karticom?',
    a: 'Nakon potvrde u korpi otvara se bezbedna DodoPayments stranica gde plaćaš Visa, Mastercard ili Apple Pay / Google Pay karticama.',
  },
];
