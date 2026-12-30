// Commerce configuration, RSD pricing, auto-tuned printing parameters & 8 flagship showcase cities

export const CURATED_LOCATIONS = [
  {
    id: 'beograd-kalemegdan',
    city: 'Beograd',
    name: 'Kalemegdan i ušće Save u Dunav',
    title: 'BEOGRAD',
    subtitle: 'SRBIJA · KALEMEGDAN I UŠĆE',
    lat: 44.8215,
    lon: 20.4515,
    sizeMeters: 850,
    defaultPalette: 'alpineClassic',
    defaultStyle: 'monochrome',
    tag: 'Najpopularnije u Srbiji',
    description: 'Spoj dve reke sa spuštenim koritom za plavi papir, reljefna greda tvrđave i beogradski blokovi starog grada.',
    renderImage: '/renders/beograd-kalemegdan.jpg',
  },
  {
    id: 'beograd-hram',
    city: 'Beograd',
    name: 'Hram Svetog Save i Vračar',
    title: 'BEOGRAD',
    subtitle: 'VRAČAR · HRAM SV. SAVE',
    lat: 44.79805,
    lon: 20.4692,
    sizeMeters: 620,
    defaultPalette: 'alpineClassic',
    defaultStyle: 'monochrome',
    tag: 'Arhitektonski fokus',
    description: 'Centralna kupola Vračara sa parkovskim stazama, drvoredima i pravilnom geometrijom okolnih ulica.',
    renderImage: '/renders/beograd-hram.jpg',
  },
  {
    id: 'novi-sad',
    city: 'Novi Sad',
    name: 'Trg slobode i Katedrala',
    title: 'NOVI SAD',
    subtitle: 'VOJVODINA · CENTAR',
    lat: 45.2553,
    lon: 19.8453,
    sizeMeters: 680,
    defaultPalette: 'mediterranean',
    defaultStyle: 'monochrome',
    tag: 'Staro jezgro',
    description: 'Prepoznatljivi zvonik Katedrale Imena Marijinog i čista geometrija ulica starog jezgra Novog Sada.',
    renderImage: '/renders/novi-sad.jpg',
  },
  {
    id: 'nis-tvrdjava',
    city: 'Niš',
    name: 'Niška tvrđava i Nišava',
    title: 'NIŠ',
    subtitle: 'SRBIJA · NIŠKA TVRĐAVA',
    lat: 43.3256,
    lon: 21.8954,
    sizeMeters: 800,
    defaultPalette: 'alpineClassic',
    defaultStyle: 'monochrome',
    tag: 'Tvrđava i reka',
    description: 'Zvezdasti bedemi Niške tvrđave, zelena oaza parka i tok Nišave uz sam centar grada.',
    renderImage: '/renders/nis-tvrdjava.jpg',
  },
  {
    id: 'pariz-ajfel',
    city: 'Pariz',
    name: 'Ajfelov toranj i Sena',
    title: 'PARIS',
    subtitle: 'FRANCE · TOUR EIFFEL',
    lat: 48.85826,
    lon: 2.29451,
    sizeMeters: 820,
    defaultPalette: 'parisBotanical',
    defaultStyle: 'monochrome',
    tag: 'Klasik kolekcije',
    description: 'Silueta Ajfelovog tornja, Marsova polja sa krošnjama i most Pont d’Iéna preko Sene.',
    renderImage: '/renders/pariz-ajfel.jpg',
  },
  {
    id: 'milano-duomo',
    city: 'Milano',
    name: 'Duomo di Milano i Galleria',
    title: 'MILANO',
    subtitle: 'ITALIA · PIAZZA DEL DUOMO',
    lat: 45.4642,
    lon: 9.1915,
    sizeMeters: 650,
    defaultPalette: 'alpineClassic',
    defaultStyle: 'monochrome',
    tag: 'Detalji katedrale',
    description: 'Precizno poravnata katedrala Duomo di Milano u srcu istorijskog milanskog trga.',
    renderImage: '/renders/milano-duomo.jpg',
  },
  {
    id: 'rim-koloseum',
    city: 'Rim',
    name: 'Koloseum i Rimski forum',
    title: 'ROMA',
    subtitle: 'ITALIA · COLOSSEO',
    lat: 41.8902,
    lon: 12.4922,
    sizeMeters: 750,
    defaultPalette: 'mediterranean',
    defaultStyle: 'monochrome',
    tag: 'Antička arhitektura',
    description: 'Antički amfiteatar okružen karakterističnim rimskim blokovima i gradskim parkovima.',
    renderImage: '/renders/rim-koloseum.jpg',
  },
  {
    id: 'njujork-menhetn',
    city: 'Njujork',
    name: 'Empire State i Midtown Menhetn',
    title: 'NEW YORK',
    subtitle: 'USA · MIDTOWN MANHATTAN',
    lat: 40.7485,
    lon: -73.9857,
    sizeMeters: 850,
    defaultPalette: 'alpineClassic',
    defaultStyle: 'monochrome',
    tag: 'Svetska metropola',
    description: 'Prepoznatljiva silueta Empire State Buildinga i gusto stepenasti soliteri u srcu Menhetna.',
    renderImage: '/renders/njujork-menhetn.jpg',
  },
];

export const SHOP_SIZES = [
  {
    mm: 180,
    code: 'S',
    label: '18 × 18 cm',
    tileNote: 'Izrađeno iz jednog komada · mat crni 3D ram uključen',
    baseRsd: 5900,
    colorExtraRsd: 0,
    hdExtraRsd: 0,
    ledExtraRsd: 0,
    leadDays: '3 do 4 radna dana',
    description: 'Kompaktna galerijska veličina za radni sto ili policu.',
  },
  {
    mm: 240,
    code: 'M',
    label: '24 × 24 cm',
    tileNote: 'Izrađeno iz jednog komada · mat crni 3D ram uključen',
    badge: 'Najčešći izbor',
    baseRsd: 8900,
    colorExtraRsd: 0,
    hdExtraRsd: 0,
    ledExtraRsd: 0,
    leadDays: '4 do 5 radnih dana',
    description: 'Najveći format iz jednog komada, pravi odnos detalja i cene.',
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
  { id: 'black', name: 'Mat crni 3D štampani ram', shortName: 'Mat crni', note: 'Uključeno', extraRsd: 0, swatch: '#1b1a19' },
];

export function getFrameById() {
  return SHOP_FRAMES[0];
}

export const HIGHLIGHT_COLORS = [
  { id: 'gold', name: 'Brušeno zlato', hex: '#d4a24c' },
  { id: 'terracotta', name: 'Terakota crvena', hex: '#c44536' },
  { id: 'cobalt', name: 'Kraljevsko plava', hex: '#2d5fa8' },
  { id: 'emerald', name: 'Smaragdno zelena', hex: '#1f7a53' },
];

export const MONOCHROME_SWATCHES = [
  { id: 'matteWhite', name: 'Mat slonovača', hex: '#f4f2ec' },
  { id: 'warmStone', name: 'Topli krečnjak', hex: '#e5dfd3' },
  { id: 'sandstone', name: 'Peščar terakota', hex: '#d9c5a9' },
  { id: 'charcoal', name: 'Mat grafit', hex: '#282a2e' },
];

export const PLAQUE_EXTRA_RSD = 1400;
export const HIGHLIGHT_EXTRA_RSD = 1800;
export const PAIR_DISCOUNT_RSD = 2000;
export const GIFT_BOX_EXTRA_RSD = 900;
export const PRIORITY_48H_EXTRA_RSD = 1500;
export const WEEKLY_CAPACITY_TOTAL = 20;
export const WEEKLY_SLOTS_LEFT = 7;
export const FREE_SHIPPING_THRESHOLD_RSD = 9500;
export const STANDARD_SHIPPING_RSD = 550;
export const RSD_PER_EUR = 117;

export function calculateCartTotals(items = [], addons = {}) {
  const safeItems = Array.isArray(items) ? items : [];
  let baseSubtotalRsd = 0;
  for (const it of safeItems) {
    const mm = Number(it?.printSizeMm) === 180 ? 180 : 240;
    const size = SHOP_SIZES.find((s) => s.mm === mm) || SHOP_SIZES[1];
    const frame = getFrameById(it?.frameId);
    baseSubtotalRsd += size.baseRsd + (frame.extraRsd || 0);
  }
  const pairCount = Math.floor(safeItems.length / 2);
  const pairDiscountRsd = pairCount * PAIR_DISCOUNT_RSD;
  const giftBoxRsd = safeItems.length > 0 && addons?.giftBox ? GIFT_BOX_EXTRA_RSD : 0;
  const priorityRsd = safeItems.length > 0 && addons?.priority48h ? PRIORITY_48H_EXTRA_RSD : 0;
  const subtotalRsd = Math.max(0, baseSubtotalRsd - pairDiscountRsd + giftBoxRsd + priorityRsd);
  const shippingRsd =
    subtotalRsd === 0 || safeItems.length >= 2 || subtotalRsd >= FREE_SHIPPING_THRESHOLD_RSD
      ? 0
      : STANDARD_SHIPPING_RSD;
  const totalRsd = subtotalRsd + shippingRsd;

  return {
    baseSubtotalRsd,
    pairDiscountRsd,
    giftBoxRsd,
    priorityRsd,
    subtotalRsd,
    shippingRsd,
    totalRsd,
  };
}

export function calculateOrderPrice(cfg = {}) {
  const size = SHOP_SIZES.find((s) => s.mm === Number(cfg.printSizeMm)) || SHOP_SIZES[1];
  const frame = getFrameById(cfg.frameId);
  const baseRsd = size.baseRsd;
  const colorRsd = 0;
  const detailRsd = 0;
  const frameRsd = frame.extraRsd || 0;
  const ledRsd = 0;
  const plaqueRsd = 0;
  const highlightRsd = 0;

  const subtotalRsd = baseRsd + frameRsd;
  const totalEur = Math.max(10, Math.round((subtotalRsd / RSD_PER_EUR) * 100) / 100);

  const breakdown = [
    { label: `Maketa ${size.label} (Mat bela maketa · ${frame.name})`, amountRsd: baseRsd },
  ];
  if (frameRsd > 0) {
    breakdown.push({ label: frame.name, amountRsd: frameRsd });
  }

  return {
    size,
    frame,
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
    q: 'Kako funkcioniše besplatan 3D pregled i 360° prikaz?',
    a: 'Izabereš ulicu ili grad na mapi i za oko 30 sekundi dobijaš 5 studijskih slika potpuno besplatno. Ako želiš da okreneš maketu za 360° sa svih strana i pogledaš animaciju gradnje sloj po sloj, uneseš mejl adresu bez ikakve obaveze kupovine i prikaz se odmah otključava.',
  },
  {
    q: 'Da li plaćam išta unapred?',
    a: 'Ne, 0 RSD unapred. Porudžbinu plaćaš pouzećem, gotovinom kuriru tek kad paket stigne na tvoju adresu. Pre nego što pustimo štampu, javljamo ti se na Viber ili WhatsApp da potvrdimo detalje i adresu.',
  },
  {
    q: 'Kako funkcioniše Garancija tačnosti mape i bezbedne dostave?',
    a: 'Ako maketa uživo ne odgovara izabranoj mapi i 3D pregledu ili stigne oštećena u transportu, javi nam se u roku od 48 sati. Pravimo zamenski komad o našem trošku ili vraćamo 100% iznosa.',
  },
  {
    q: 'Kako radi popust „Priča u paru” (-2.000 RSD)?',
    a: 'Kad ubaciš bilo koje 2 lokacije u korpu (na primer gde ste se upoznali i gde sada živite, ili rodni grad i grad gde radiš), automatski dobijaš -2.000 RSD popusta i besplatnu dostavu širom Srbije.',
  },
  {
    q: 'Šta dobijam gratis uz svaku maketu?',
    a: 'Uz uramljenu 3D maketu sa plavom papirnom rekom dobijaš i 3 dodatka gratis: štampanu karticu sa tačnim koordinatama i tvojom posvetom, 360° video gradnje tvoje ulice na Viber ili WhatsApp, kao i ručnu proveru modela, zaštitno pakovanje i tipl za zid.',
  },
  {
    q: 'Koja je razlika između formata 18 × 18 cm i 24 × 24 cm?',
    a: 'Oba formata su mat bela 0.4 mm PLA maketa iz jednog komada, sa plavom papirnom podlogom za reke i mat crnim 3D štampanim ramom uključenim u cenu. Format 18 × 18 cm (5.900 RSD) lepo stoji na stolu ili polici, dok 24 × 24 cm (8.900 RSD) ima 78% veću površinu i jači utisak na zidu.',
  },
  {
    q: 'Radite li veće serije za firme, investitore i arhitekte (B2B)?',
    a: 'Da. Za agencije za nekretnine, investitore novogradnje, arhitektonske biroe i hotele pravimo makete zgrada ili blokova kao poklon kupcima uz ključeve stana, sa popustom na količinu. Pošalji upit na stranici Kontakt.',
  },
];
