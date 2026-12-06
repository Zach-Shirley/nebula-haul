// Static game data: goods, ports, upgrades and run modes. Everything here is fictional.

export type GoodId = 'gum' | 'melon' | 'ice' | 'noodle' | 'parts' | 'crystal' | 'maps' | 'cores' | 'relics';
export type PortId = 'nova' | 'moss' | 'cinder' | 'frost' | 'glitter' | 'rust' | 'halo' | 'zap';

export interface Good {
  id: GoodId;
  name: string;
  emoji: string;
  base: number;   // typical price of one freight crate
  depth: number;  // how many crates it takes to push the price up noticeably
  bulk?: boolean; // food and ice: can ride in a hired Bulk Freighter
}

export const GOODS: Good[] = [
  { id: 'gum', name: 'Meteor Gum', emoji: '🍬', base: 120, depth: 260, bulk: true },
  { id: 'melon', name: 'Moon Melons', emoji: '🍈', base: 300, depth: 220, bulk: true },
  { id: 'ice', name: 'Comet Ice', emoji: '🧊', base: 550, depth: 180, bulk: true },
  { id: 'noodle', name: 'Space Noodles', emoji: '🍜', base: 900, depth: 150, bulk: true },
  { id: 'parts', name: 'Robot Parts', emoji: '⚙️', base: 1800, depth: 40 },
  { id: 'crystal', name: 'Glow Crystals', emoji: '💎', base: 4200, depth: 26 },
  { id: 'maps', name: 'Star Maps', emoji: '🗺️', base: 9500, depth: 16 },
  { id: 'cores', name: 'Fusion Cores', emoji: '⚛️', base: 20000, depth: 10 },
  { id: 'relics', name: 'Alien Relics', emoji: '🗿', base: 45000, depth: 7 },
];
export const GOOD_IDS = GOODS.map(g => g.id);
export const GOOD: Record<GoodId, Good> = Object.fromEntries(GOODS.map(g => [g.id, g])) as Record<GoodId, Good>;

export interface Port {
  id: PortId;
  name: string;
  blurb: string;
  x: number; // map position, 0..100
  y: number;
  danger: number;      // 0..1, chance flavour for trips touching this port
  volatility: number;  // how wild daily price swings are
  shipyard: boolean;
  bank: boolean;
  colors: [string, string, string]; // planet light, mid, dark
  ring: boolean;
  mult: Record<GoodId, number>; // < 1 makes it here (cheap), > 1 wants it (pricey)
}

export const PORTS: Port[] = [
  {
    id: 'nova', name: 'Nova Dock', blurb: 'The big friendly station in the middle of everything. Fair prices, a shipyard and a bank.',
    x: 50, y: 50, danger: 0.04, volatility: 0.06, shipyard: true, bank: true,
    colors: ['#9fe7ff', '#3a7bd5', '#0b1e4a'], ring: true,
    mult: { gum: 1.0, melon: 1.05, ice: 0.95, noodle: 1.0, parts: 1.05, crystal: 1.0, maps: 0.9, cores: 1.0, relics: 1.05 },
  },
  {
    id: 'moss', name: 'Mossmoon', blurb: 'A fuzzy green farm moon. Melons everywhere, noodle farms on every hill. Robots break down a lot here.',
    x: 18, y: 24, danger: 0.08, volatility: 0.07, shipyard: false, bank: true,
    colors: ['#c8ff9e', '#4caf50', '#123d1c'], ring: false,
    mult: { gum: 1.0, melon: 0.45, ice: 1.25, noodle: 0.6, parts: 1.75, crystal: 1.25, maps: 1.0, cores: 1.3, relics: 1.0 },
  },
  {
    id: 'cinder', name: 'Cinder Forge', blurb: 'A volcano planet full of robot factories. Hot, loud and always thirsty for ice.',
    x: 82, y: 20, danger: 0.12, volatility: 0.08, shipyard: true, bank: true,
    colors: ['#ffcf7a', '#ff5a36', '#4a0f0a'], ring: false,
    mult: { gum: 0.6, melon: 1.4, ice: 1.9, noodle: 1.15, parts: 0.5, crystal: 0.9, maps: 1.1, cores: 0.68, relics: 1.1 },
  },
  {
    id: 'frost', name: 'Frostbite Ring', blurb: 'An icy ring city where the miners are cold, hungry and dream of hot noodles.',
    x: 84, y: 70, danger: 0.1, volatility: 0.07, shipyard: true, bank: true,
    colors: ['#f0fbff', '#8fd3ff', '#1b3a5c'], ring: true,
    mult: { gum: 1.5, melon: 1.1, ice: 0.45, noodle: 1.85, parts: 1.2, crystal: 1.05, maps: 0.75, cores: 1.38, relics: 0.95 },
  },
  {
    id: 'glitter', name: 'Glitter Reef', blurb: 'A sparkly crystal reef with fancy shops. Rich folks here will pay a lot for fresh melons.',
    x: 16, y: 76, danger: 0.14, volatility: 0.08, shipyard: false, bank: true,
    colors: ['#ffd1ff', '#c04dff', '#2a0b4a'], ring: false,
    mult: { gum: 1.6, melon: 1.85, ice: 1.0, noodle: 0.95, parts: 1.0, crystal: 0.5, maps: 1.2, cores: 1.1, relics: 1.42 },
  },
  {
    id: 'rust', name: 'Rustbucket Rift', blurb: 'A wobbly junkyard market at the edge of the map. Wild prices, cheap star maps, and lots of pirates.',
    x: 52, y: 94, danger: 0.3, volatility: 0.14, shipyard: false, bank: false,
    colors: ['#ffe0a3', '#b8763a', '#2e1a0c'], ring: true,
    mult: { gum: 1.2, melon: 1.2, ice: 1.1, noodle: 1.35, parts: 1.4, crystal: 1.4, maps: 0.62, cores: 1.15, relics: 0.62 },
  },
  {
    id: 'halo', name: 'Halo Gardens', blurb: 'A floating sky-resort wrapped in a golden ring. Fancy tourists love crystals, and the ice mines underneath are cheap.',
    x: 50, y: 4, danger: 0.06, volatility: 0.06, shipyard: false, bank: true,
    colors: ['#fff6d6', '#f5b942', '#5a3a08'], ring: true,
    mult: { gum: 1.4, melon: 1.0, ice: 0.55, noodle: 1.3, parts: 1.1, crystal: 1.75, maps: 1.15, cores: 1.2, relics: 1.38 },
  },
  {
    id: 'zap', name: 'Zapton Relay', blurb: 'A buzzing tech relay full of robot builders and map nerds. Cheap maps and gum, hungry for melons.',
    x: 94, y: 45, danger: 0.16, volatility: 0.1, shipyard: true, bank: true,
    colors: ['#d8fff4', '#2ee6b0', '#063d33'], ring: false,
    mult: { gum: 0.55, melon: 1.7, ice: 1.05, noodle: 1.0, parts: 1.6, crystal: 0.95, maps: 0.65, cores: 0.78, relics: 1.15 },
  },
];
export const PORT: Record<PortId, Port> = Object.fromEntries(PORTS.map(p => [p.id, p])) as Record<PortId, Port>;

export const HOLD_LEVELS = [20, 35, 55, 80, 120];
export const HOLD_COSTS = [0, 25000, 90000, 250000, 600000];
/** Engines shorten trips in whole days. Row = engine level, column = the basic trip length (1 to 5 days). */
export const ENGINE_DAYS = [
  [1, 2, 3, 4, 5], // Basic
  [1, 2, 2, 3, 4], // Engines I: trips of 3+ days are a day shorter
  [1, 1, 2, 2, 3], // Engines II: 2-day trips take 1, 4-day trips take 2
  [1, 1, 1, 2, 2], // Engines III: about half
];
export const ENGINE_LEVELS = ENGINE_DAYS.map((_, i) => i);
export const ENGINE_COSTS = [0, 15000, 90000, 300000];
export const SHIELD_COSTS = [0, 20000, 80000, 220000];
export const SCANNER_COSTS = [0, 40000];  // the map forecasts arrival-day prices
export const DECOY_COSTS = [0, 50000];    // pirates find you far less often
export const TURRET_COSTS = [0, 70000];   // needs Shields I: better fights
export const AFTERBURNER_COSTS = [0, 90000]; // needs Engines II: better escapes and asteroid runs
export const COMPUTER_COSTS = [0, 80000]; // needs Trade Scanner: best-trade hints on the map
export const WAREHOUSE_COST = 20000;
export const WAREHOUSE_SPACE = 200;

/** Bulk Freighters you can hire: a tanker that trails your ship and carries food and ice only. */
export const FREIGHTERS = [
  { name: 'No freighter', cap: 0, perDay: 0 },
  { name: 'Small Freighter', cap: 100, perDay: 2000 },
  { name: 'Medium Freighter', cap: 250, perDay: 4500 },
  { name: 'Large Freighter', cap: 500, perDay: 8000 },
];

export const INTEREST = 0.02;       // per day on debt
export const START_CASH = 15000;
export const START_DEBT = 10000;
/** Every flat credit amount in the rules (rewards, fees, loot) is multiplied by this: crates are freight-sized. */
export const MONEY = 10;

export type ModeId = 'quick' | 'classic' | 'marathon' | 'daily';
export const MODES: Record<ModeId, { name: string; days: number; blurb: string }> = {
  quick: { name: 'Quick Haul', days: 15, blurb: '15 days. A fast run.' },
  classic: { name: 'Classic', days: 30, blurb: '30 days. The full trip.' },
  marathon: { name: 'Marathon', days: 50, blurb: '50 days. Build an empire.' },
  daily: { name: 'Daily Run', days: 20, blurb: '20 days. Same galaxy for everyone today.' },
};

/** Net-worth targets for one, two and three stars in each run length. */
export const GOALS: Record<ModeId, [number, number, number]> = {
  quick: [100000, 300000, 700000],
  classic: [300000, 1200000, 3000000],
  marathon: [1000000, 5000000, 15000000],
  daily: [150000, 500000, 1200000],
};

/** Today's date (local) as a seed, so every Daily Run started today has the same prices, events and encounters. */
export function dailyKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function dailySeed(key = dailyKey()) {
  let h = 2166136261;
  for (const c of `space-cargo-${key}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h | 0;
}
export function starsFor(mode: ModeId, score: number) {
  return GOALS[mode].filter(g => score >= g).length;
}

export const RANKS: { min: number; title: string }[] = [
  { min: -Infinity, title: 'Lost in Space' },
  { min: 1, title: 'Space Rookie' },
  { min: 50000, title: 'Cargo Cadet' },
  { min: 200000, title: 'Star Trader' },
  { min: 600000, title: 'Cargo Captain' },
  { min: 1500000, title: 'Nebula Tycoon' },
  { min: 5000000, title: 'Galactic Mogul' },
  { min: 15000000, title: 'Galaxy Legend' },
];
export function rankFor(score: number): string {
  let t = RANKS[0].title;
  for (const r of RANKS) if (score >= r.min) t = r.title;
  return t;
}
