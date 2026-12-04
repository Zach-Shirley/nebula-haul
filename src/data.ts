// Static game data: goods, ports, upgrades and run modes. Everything here is fictional.

export type GoodId = 'gum' | 'melon' | 'ice' | 'noodle' | 'parts' | 'crystal' | 'maps';
export type PortId = 'nova' | 'moss' | 'cinder' | 'frost' | 'glitter' | 'rust' | 'halo' | 'zap';

export interface Good {
  id: GoodId;
  name: string;
  emoji: string;
  base: number;   // typical price
  depth: number;  // how many units it takes to push the price up noticeably
}

export const GOODS: Good[] = [
  { id: 'gum', name: 'Meteor Gum', emoji: '🍬', base: 12, depth: 90 },
  { id: 'melon', name: 'Moon Melons', emoji: '🍈', base: 30, depth: 70 },
  { id: 'ice', name: 'Comet Ice', emoji: '🧊', base: 55, depth: 55 },
  { id: 'noodle', name: 'Space Noodles', emoji: '🍜', base: 90, depth: 45 },
  { id: 'parts', name: 'Robot Parts', emoji: '⚙️', base: 180, depth: 30 },
  { id: 'crystal', name: 'Glow Crystals', emoji: '💎', base: 420, depth: 18 },
  { id: 'maps', name: 'Star Maps', emoji: '🗺️', base: 950, depth: 10 },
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
    mult: { gum: 1.0, melon: 1.05, ice: 0.95, noodle: 1.0, parts: 1.05, crystal: 1.0, maps: 0.9 },
  },
  {
    id: 'moss', name: 'Mossmoon', blurb: 'A fuzzy green farm moon. Melons everywhere, noodle farms on every hill. Robots break down a lot here.',
    x: 18, y: 24, danger: 0.08, volatility: 0.07, shipyard: false, bank: true,
    colors: ['#c8ff9e', '#4caf50', '#123d1c'], ring: false,
    mult: { gum: 1.0, melon: 0.45, ice: 1.25, noodle: 0.6, parts: 1.75, crystal: 1.25, maps: 1.0 },
  },
  {
    id: 'cinder', name: 'Cinder Forge', blurb: 'A volcano planet full of robot factories. Hot, loud and always thirsty for ice.',
    x: 82, y: 20, danger: 0.12, volatility: 0.08, shipyard: true, bank: true,
    colors: ['#ffcf7a', '#ff5a36', '#4a0f0a'], ring: false,
    mult: { gum: 0.6, melon: 1.4, ice: 1.9, noodle: 1.15, parts: 0.5, crystal: 0.9, maps: 1.1 },
  },
  {
    id: 'frost', name: 'Frostbite Ring', blurb: 'An icy ring city where the miners are cold, hungry and dream of hot noodles.',
    x: 84, y: 70, danger: 0.1, volatility: 0.07, shipyard: true, bank: true,
    colors: ['#f0fbff', '#8fd3ff', '#1b3a5c'], ring: true,
    mult: { gum: 1.5, melon: 1.1, ice: 0.45, noodle: 1.85, parts: 1.2, crystal: 1.05, maps: 0.75 },
  },
  {
    id: 'glitter', name: 'Glitter Reef', blurb: 'A sparkly crystal reef with fancy shops. Rich folks here will pay a lot for fresh melons.',
    x: 16, y: 76, danger: 0.14, volatility: 0.08, shipyard: false, bank: true,
    colors: ['#ffd1ff', '#c04dff', '#2a0b4a'], ring: false,
    mult: { gum: 1.6, melon: 1.85, ice: 1.0, noodle: 0.95, parts: 1.0, crystal: 0.5, maps: 1.3 },
  },
  {
    id: 'rust', name: 'Rustbucket Rift', blurb: 'A wobbly junkyard market at the edge of the map. Wild prices, cheap star maps, and lots of pirates.',
    x: 52, y: 94, danger: 0.3, volatility: 0.14, shipyard: false, bank: false,
    colors: ['#ffe0a3', '#b8763a', '#2e1a0c'], ring: true,
    mult: { gum: 1.2, melon: 1.2, ice: 1.1, noodle: 1.35, parts: 1.4, crystal: 1.4, maps: 0.5 },
  },
  {
    id: 'halo', name: 'Halo Gardens', blurb: 'A floating sky-resort wrapped in a golden ring. Fancy tourists love crystals, and the ice mines underneath are cheap.',
    x: 50, y: 4, danger: 0.06, volatility: 0.06, shipyard: false, bank: true,
    colors: ['#fff6d6', '#f5b942', '#5a3a08'], ring: true,
    mult: { gum: 1.4, melon: 1.0, ice: 0.55, noodle: 1.3, parts: 1.1, crystal: 1.75, maps: 1.15 },
  },
  {
    id: 'zap', name: 'Zapton Relay', blurb: 'A buzzing tech relay full of robot builders and map nerds. Cheap maps and gum, hungry for melons.',
    x: 94, y: 45, danger: 0.16, volatility: 0.1, shipyard: true, bank: true,
    colors: ['#d8fff4', '#2ee6b0', '#063d33'], ring: false,
    mult: { gum: 0.55, melon: 1.7, ice: 1.05, noodle: 1.0, parts: 1.6, crystal: 0.95, maps: 0.65 },
  },
];
export const PORT: Record<PortId, Port> = Object.fromEntries(PORTS.map(p => [p.id, p])) as Record<PortId, Port>;

export const HOLD_LEVELS = [20, 35, 55, 80, 120];
export const HOLD_COSTS = [0, 1200, 3000, 7000, 15000];
export const ENGINE_LEVELS = [1, 0.8, 0.62, 0.5];
export const ENGINE_COSTS = [0, 2000, 5000, 11000];
export const SHIELD_COSTS = [0, 1500, 4000, 9000];
export const SCANNER_COSTS = [0, 3500];  // live prices for every port on the map
export const DECOY_COSTS = [0, 4000];    // pirates find you far less often
export const TURRET_COSTS = [0, 5000];   // needs Shields I: better fights
export const AFTERBURNER_COSTS = [0, 6000]; // needs Engines II: better escapes and asteroid runs
export const COMPUTER_COSTS = [0, 6000]; // needs Trade Scanner: best-trade hints on the map
export const WAREHOUSE_COST = 2500;
export const WAREHOUSE_SPACE = 60;

export const INTEREST = 0.03;       // per day on debt
export const START_CASH = 1500;
export const START_DEBT = 1000;

export type ModeId = 'quick' | 'classic' | 'marathon' | 'daily';
export const MODES: Record<ModeId, { name: string; days: number; blurb: string }> = {
  quick: { name: 'Quick Haul', days: 15, blurb: '15 days. A fast run.' },
  classic: { name: 'Classic', days: 30, blurb: '30 days. The full trip.' },
  marathon: { name: 'Marathon', days: 50, blurb: '50 days. Build an empire.' },
  daily: { name: 'Daily Run', days: 20, blurb: '20 days. Same galaxy for everyone today.' },
};

/** Net-worth targets for one, two and three stars in each run length. */
export const GOALS: Record<ModeId, [number, number, number]> = {
  quick: [8000, 20000, 40000],
  classic: [20000, 60000, 150000],
  marathon: [60000, 200000, 500000],
  daily: [12000, 30000, 60000],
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
  { min: 5000, title: 'Cargo Cadet' },
  { min: 15000, title: 'Star Trader' },
  { min: 40000, title: 'Cargo Captain' },
  { min: 100000, title: 'Nebula Tycoon' },
  { min: 250000, title: 'Galactic Mogul' },
];
export function rankFor(score: number): string {
  let t = RANKS[0].title;
  for (const r of RANKS) if (score >= r.min) t = r.title;
  return t;
}
