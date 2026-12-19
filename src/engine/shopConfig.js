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
    tileNote: 'Štampa iz 1 komada · 0.4 mm Mat beli PLA',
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
    tileNote: 'Štampa iz 1 komada · 0.4 mm Mat beli PLA',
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
    { label: `Reljef ${size.label} (Mat beli PLA · crni ram · 0.4 mm)`, amountRsd: baseRsd },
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
    q: 'Zašto u konfiguratoru dobijam 3 studijske slike umesto slobodnog 3D modela?',
    a: 'Fizički 3D reljef posmatrate sa zida ili stola iz ključnih uglova — pod prirodnim svetlom koje ističe dubinu ulica i senke. Tri pažljivo kadrirana studijska rendera (3/4 pogled, makro detalj i prikaz u prostoru) realno pokazuju kako će gotov ram izgledati i štite samu geometriju dok naš tim ne pripremi fajl za štampu.',
  },
  {
    q: 'Šta ako mi se na pregledu neki detalj, reka ili zgrada ne dopadne?',
    a: 'Ispod generisanih pregleda postoji polje „Napomena za naš tim“. Svaku porudžbinu u našoj beogradskoj radionici lično pregledamo pre nego što krene 3D štampa — po potrebi ručno korigujemo kadar, visinu objekta ili most i pošaljemo vam potvrdu pre izrade.',
  },
  {
    q: 'Koja je razlika između manjeg (18 × 18 cm) i većeg (24 × 24 cm) modela?',
    a: 'Oba formata štampamo iz jednog komada na 0.4 mm dizni od mat belog PLA filamenta, u crnom galerijskom ramu sa svetloplavom papirnom podlogom za reke. Model od 24 × 24 cm ima oko 78% veću površinu, pa ulice, parkovi i objekti izlaze krupnije i još čitljivije na zidu.',
  },
  {
    q: 'U kojoj boji i ramu stiže gotov reljef?',
    a: 'Svi modeli iz standardne ponude dolaze u bezvremenskoj kombinaciji: jednobojni mat beli PLA reljef, spušteno korito reke sa svetloplavim galerijskim papirom i mat crni ram spreman za kačenje na zid ili postavljanje na policu.',
  },
  {
    q: 'Gde se izrađuju reljefi i koliko traje isporuka u Srbiji?',
    a: 'Svaki RELJEF model se projektuje, 3D štampa mat belim PLA filamentom, ručno čisti, kombinuje sa podlogom za reku i uramljuje u našoj radionici u Beogradu. Izrada traje 3 do 5 radnih dana, a dostava brzom poštom širom Srbije stiže za 1–2 dana u zaštitnom pakovanju.',
  },
  {
    q: 'Kako funkcioniše plaćanje karticom preko DodoPayments-a?',
    a: 'Nakon potvrde u korpi otvara se bezbedna DodoPayments stranica gde plaćate Visa, Mastercard ili Apple Pay / Google Pay karticama. Odmah dobijate broj porudžbine, a po obradi u radionici i potvrdu pre puštanja u štampu.',
  },
];
