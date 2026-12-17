// Static game data: goods, ports, upgrades and run modes. Everything here is fictional.

export type GoodId = 'gum' | 'melon' | 'ice' | 'noodle' | 'parts' | 'crystal' | 'maps' | 'cores' | 'relics' | 'tea' | 'silk' | 'chips' | 'pearls';
export type PortId = 'nova' | 'moss' | 'cinder' | 'frost' | 'glitter' | 'rust' | 'halo' | 'zap' | 'ember' | 'vela' | 'spire' | 'brine';

export interface Good {
  id: GoodId;
  name: string;
  emoji: string;
  base: number;   // typical price of one freight crate
  depth: number;  // how many crates it takes to push the price up noticeably
  bulk?: boolean; // food and ice: can ride in a hired Bulk Freighter
  frontier?: boolean; // Career only: made out in the frontier systems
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
  // Career: frontier goods. Listed once your first frontier system is open.
  { id: 'tea', name: 'Plasma Tea', emoji: '🍵', base: 700, depth: 170, bulk: true, frontier: true },
  { id: 'silk', name: 'Star Silk', emoji: '🧵', base: 6500, depth: 22, frontier: true },
  { id: 'chips', name: 'Quantum Chips', emoji: '🔮', base: 14000, depth: 14, frontier: true },
  { id: 'pearls', name: 'Void Pearls', emoji: '🫧', base: 90000, depth: 5, frontier: true },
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
  frontier?: number; // Career only: the reputation tier that opens it
  side?: boolean;    // map: draw the name to the left of the planet
}

export const PORTS: Port[] = [
  {
    id: 'nova', name: 'Nova Dock', blurb: 'The big friendly station in the middle of everything. Fair prices, a shipyard and a bank.',
    x: 50, y: 50, danger: 0.04, volatility: 0.06, shipyard: true, bank: true,
    colors: ['#9fe7ff', '#3a7bd5', '#0b1e4a'], ring: true,
    mult: { gum: 1.0, melon: 1.05, ice: 0.95, noodle: 1.0, parts: 1.05, crystal: 1.0, maps: 0.9, cores: 1.0, relics: 1.05, tea: 1.1, silk: 1.15, chips: 1.2, pearls: 1.15 },
  },
  {
    id: 'moss', name: 'Mossmoon', blurb: 'A fuzzy green farm moon. Melons everywhere, noodle farms on every hill. Robots break down a lot here.',
    x: 18, y: 24, danger: 0.08, volatility: 0.07, shipyard: false, bank: true,
    colors: ['#c8ff9e', '#4caf50', '#123d1c'], ring: false,
    mult: { gum: 1.0, melon: 0.45, ice: 1.25, noodle: 0.6, parts: 1.75, crystal: 1.25, maps: 1.0, cores: 1.3, relics: 1.0, tea: 1.3, silk: 1.2, chips: 1.45, pearls: 1.1 },
  },
  {
    id: 'cinder', name: 'Cinder Forge', blurb: 'A volcano planet full of robot factories. Hot, loud and always thirsty for ice.',
    x: 82, y: 20, danger: 0.12, volatility: 0.08, shipyard: true, bank: true,
    colors: ['#ffcf7a', '#ff5a36', '#4a0f0a'], ring: false,
    mult: { gum: 0.6, melon: 1.4, ice: 1.9, noodle: 1.15, parts: 0.5, crystal: 0.9, maps: 1.1, cores: 0.68, relics: 1.1, tea: 1.45, silk: 1.1, chips: 1.6, pearls: 1.2 },
  },
  {
    id: 'frost', name: 'Frostbite Ring', blurb: 'An icy ring city where the miners are cold, hungry and dream of hot noodles.',
    x: 84, y: 70, danger: 0.1, volatility: 0.07, shipyard: true, bank: true,
    colors: ['#f0fbff', '#8fd3ff', '#1b3a5c'], ring: true,
    mult: { gum: 1.5, melon: 1.1, ice: 0.45, noodle: 1.85, parts: 1.2, crystal: 1.05, maps: 0.75, cores: 1.38, relics: 0.95, tea: 1.7, silk: 1.3, chips: 1.25, pearls: 1.3 },
  },
  {
    id: 'glitter', name: 'Glitter Reef', blurb: 'A sparkly crystal reef with fancy shops. Rich folks here will pay a lot for fresh melons.',
    x: 16, y: 76, danger: 0.14, volatility: 0.08, shipyard: false, bank: true,
    colors: ['#ffd1ff', '#c04dff', '#2a0b4a'], ring: false,
    mult: { gum: 1.6, melon: 1.85, ice: 1.0, noodle: 0.95, parts: 1.0, crystal: 0.5, maps: 1.2, cores: 1.1, relics: 1.2, tea: 1.2, silk: 1.75, chips: 1.15, pearls: 1.6 },
  },
  {
    id: 'rust', name: 'Rustbucket Rift', blurb: 'A wobbly junkyard market at the edge of the map. Wild prices, cheap star maps, and lots of pirates.',
    x: 52, y: 94, danger: 0.3, volatility: 0.14, shipyard: false, bank: false,
    colors: ['#ffe0a3', '#b8763a', '#2e1a0c'], ring: true,
    mult: { gum: 1.2, melon: 1.2, ice: 1.1, noodle: 1.35, parts: 1.4, crystal: 1.0, maps: 0.62, cores: 1.15, relics: 0.62, tea: 1.25, silk: 1.3, chips: 1.35, pearls: 1.45 },
  },
  {
    id: 'halo', name: 'Halo Gardens', blurb: 'A floating sky-resort wrapped in a golden ring. Fancy tourists love crystals, and the ice mines underneath are cheap.',
    x: 50, y: 4, danger: 0.06, volatility: 0.06, shipyard: false, bank: true,
    colors: ['#fff6d6', '#f5b942', '#5a3a08'], ring: true,
    mult: { gum: 1.4, melon: 1.0, ice: 0.55, noodle: 1.3, parts: 1.1, crystal: 1.75, maps: 1.15, cores: 1.2, relics: 1.45, tea: 1.5, silk: 1.6, chips: 1.1, pearls: 1.7 },
  },
  {
    id: 'zap', name: 'Zapton Relay', blurb: 'A buzzing tech relay full of robot builders and map nerds. Cheap maps and gum, hungry for melons.',
    x: 94, y: 45, danger: 0.16, volatility: 0.1, shipyard: true, bank: true,
    colors: ['#d8fff4', '#2ee6b0', '#063d33'], ring: false,
    mult: { gum: 0.55, melon: 1.7, ice: 1.05, noodle: 1.0, parts: 1.6, crystal: 0.95, maps: 0.65, cores: 0.78, relics: 1.15, tea: 1.15, silk: 1.05, chips: 1.7, pearls: 1.25 },
  },
];
/** Career only: four frontier systems that open as your reputation grows. */
PORTS.push(
  {
    id: 'ember', name: 'Ember Gate', blurb: 'A refinery ring around a red giant. Plasma Tea brews in its heat vents, and it burns through Robot Parts.', frontier: 1,
    x: 98, y: 6, danger: 0.12, volatility: 0.09, shipyard: true, bank: true,
    colors: ['#ffd9b0', '#e2553a', '#3d0d10'], ring: true,
    mult: { gum: 1.2, melon: 1.3, ice: 1.55, noodle: 1.4, parts: 1.8, crystal: 1.1, maps: 1.0, cores: 0.85, relics: 1.2, tea: 0.42, silk: 1.25, chips: 1.3, pearls: 1.2 },
  },
  {
    id: 'vela', name: 'Vela Outpost', blurb: 'A lonely frontier town where spider-farmers spin Star Silk. Hungry for melons and noodles.', frontier: 2,
    x: 3, y: 50, danger: 0.2, volatility: 0.11, shipyard: false, bank: true,
    colors: ['#e9d8ff', '#8a63ff', '#1c0f45'], ring: false,
    mult: { gum: 1.3, melon: 1.9, ice: 1.2, noodle: 1.9, parts: 1.3, crystal: 1.25, maps: 1.4, cores: 1.3, relics: 1.0, tea: 1.6, silk: 0.45, chips: 1.4, pearls: 1.15 },
  },
  {
    id: 'spire', name: 'Quasar Spire', blurb: 'A needle-thin lab tower beside a quasar. It prints Quantum Chips and pays a fortune for Alien Relics.', frontier: 3,
    x: 27, y: 9, danger: 0.14, volatility: 0.1, shipyard: true, bank: true,
    colors: ['#d6fbff', '#38c6ff', '#062a4a'], ring: false,
    mult: { gum: 1.1, melon: 1.2, ice: 1.1, noodle: 1.25, parts: 1.2, crystal: 1.55, maps: 1.5, cores: 1.25, relics: 1.7, tea: 1.35, silk: 1.5, chips: 0.45, pearls: 1.3 },
  },
  {
    id: 'brine', name: 'Brine Deep', blurb: 'A storm-wrapped ocean moon where divers bring up Void Pearls. Rich, wild and full of pirates.', frontier: 4,
    x: 28, y: 99, side: true, danger: 0.28, volatility: 0.15, shipyard: false, bank: false,
    colors: ['#c9fff1', '#1f9e8f', '#04261f'], ring: true,
    mult: { gum: 1.4, melon: 1.5, ice: 1.0, noodle: 1.6, parts: 1.5, crystal: 1.4, maps: 1.3, cores: 1.5, relics: 1.3, tea: 1.5, silk: 1.6, chips: 1.6, pearls: 0.5 },
  },
);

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

export type ModeId = 'quick' | 'classic' | 'marathon' | 'daily' | 'career';
export const MODES: Record<ModeId, { name: string; days: number; blurb: string }> = {
  quick: { name: 'Quick Haul', days: 15, blurb: '15 days. A fast run.' },
  classic: { name: 'Classic', days: 30, blurb: '30 days. The full trip.' },
  marathon: { name: 'Marathon', days: 50, blurb: '50 days. Build an empire.' },
  daily: { name: 'Daily Run', days: 20, blurb: '20 days. Same galaxy for everyone today.' },
  career: { name: 'Career', days: 99999, blurb: 'No time limit. Build a trading empire, one goal at a time.' },
};
/** The timed runs, as on the title screen's list. */
export const RUN_MODES: ModeId[] = ['quick', 'classic', 'marathon', 'daily'];

/** Net-worth targets for one, two and three stars in each run length. */
export const GOALS: Record<ModeId, [number, number, number]> = {
  quick: [100000, 300000, 700000],
  classic: [300000, 1200000, 3000000],
  marathon: [1000000, 5000000, 15000000],
  daily: [150000, 500000, 1200000],
  career: [1e6, 1e8, 1e10], // not used for stars: Career has its own goals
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

// ---------- Career ----------
/** Reputation tiers. Each one opens something: a frontier system, a ship class, a hauler licence, a contract slot. */
export const REP_TIERS = [
  { min: 0, name: 'Unknown' },
  { min: 40, name: 'Known' },
  { min: 150, name: 'Trusted' },
  { min: 400, name: 'Respected' },
  { min: 900, name: 'Renowned' },
  { min: 1600, name: 'Famous' },
  { min: 2500, name: 'Legend' },
];
export function repTier(rep: number) { let t = 0; REP_TIERS.forEach((r, i) => { if (rep >= r.min) t = i; }); return t; }

/** Ship classes for sale in a Career shipyard. Your hull sets the hold; speed adds engine tiers; armor adds shield tiers. */
export interface ShipClass { id: string; name: string; hold: number; speed: number; armor: number; cost: number; rep: number; blurb: string }
export const SHIPS: ShipClass[] = [
  { id: 'shuttle', name: 'Shuttle', hold: 20, speed: 0, armor: 0, cost: 0, rep: 0, blurb: 'Where every captain starts.' },
  { id: 'courier', name: 'Courier', hold: 35, speed: 1, armor: 0, cost: 30000, rep: 1, blurb: 'Small and quick: trips a tier faster.' },
  { id: 'trader', name: 'Trader', hold: 70, speed: 0, armor: 0, cost: 160000, rep: 2, blurb: 'A proper cargo ship.' },
  { id: 'clipper', name: 'Clipper', hold: 120, speed: 1, armor: 1, cost: 650000, rep: 3, blurb: 'Fast, sturdy, roomy.' },
  { id: 'hauler', name: 'Heavy Hauler', hold: 300, speed: -1, armor: 1, cost: 2500000, rep: 4, blurb: 'Huge and slow.' },
  { id: 'galleon', name: 'Star Galleon', hold: 650, speed: 0, armor: 2, cost: 11000000, rep: 5, blurb: 'A flying warehouse with teeth.' },
  { id: 'leviathan', name: 'Leviathan', hold: 1500, speed: 1, armor: 3, cost: 60000000, rep: 6, blurb: 'The biggest ship in the galaxy.' },
];

/** Haulers you hire to run one bulk route (food, ice and tea) on their own. They earn every day, and while you are away (up to a cap). */
export const HAULERS = [
  { id: 'skiff', name: 'Hauler Skiff', cap: 60, cost: 60000, wage: 400 },
  { id: 'barge', name: 'Hauler Barge', cap: 250, cost: 450000, wage: 2500 },
  { id: 'titan', name: 'Hauler Titan', cap: 1000, cost: 4000000, wage: 14000 },
];
export const OFFLINE_CAP_HOURS = 12; // each real hour away counts as one day of hauling, up to this
export const STATION_COST = 2e9;   // buy Nova Dock itself (needs Legend)
/** After you own Nova Dock: modules you build onto it, three levels each. Bought from the Nova bank. */
export type ModuleId = 'ring' | 'hangar' | 'patrol';
export const MODULES: { id: ModuleId; icon: string; name: string; text: string; costs: number[]; values: number[] }[] = [
  { id: 'ring', icon: '💰', name: 'Docking Ring', text: 'Ships pay you rent to dock. Paid every day, and while you are away.', costs: [250e6, 750e6, 2e9], values: [1.5e6, 4e6, 10e6] },
  { id: 'hangar', icon: '🛠', name: 'Hangar Bay', text: 'Room for more haulers: +2 each level.', costs: [200e6, 600e6, 1.5e9], values: [2, 4, 6] },
  { id: 'patrol', icon: '🛡', name: 'Patrol Wing', text: 'Station patrols keep pirates off the lanes.', costs: [150e6, 400e6, 1e9], values: [0.7, 0.5, 0.3] },
];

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
