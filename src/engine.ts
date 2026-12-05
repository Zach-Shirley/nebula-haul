// Space Cargo Trader rules, kept apart from drawing. State is plain JSON so it can be saved and reloaded.
import {
  GOODS, GOOD, GOOD_IDS, PORTS, PORT, HOLD_LEVELS, HOLD_COSTS, ENGINE_LEVELS, ENGINE_COSTS, SHIELD_COSTS, SCANNER_COSTS, DECOY_COSTS, TURRET_COSTS, AFTERBURNER_COSTS, COMPUTER_COSTS,
  WAREHOUSE_COST, WAREHOUSE_SPACE, INTEREST, START_CASH, START_DEBT, MODES,
  type GoodId, type PortId, type ModeId,
} from './data';

export type Stock = Record<GoodId, number>;

export interface GameEvent {
  id: number;
  kind: 'shortage' | 'glut' | 'boom' | 'bust' | 'raid' | 'calm' | 'festival' | 'comet';
  good: GoodId | null; // null for raid/calm, which change pirate danger instead of prices
  port: PortId | null; // null = the whole galaxy
  mult: number;
  start: number;       // first day it applies
  end: number;         // last day it applies
  text: string;
}

export interface Contract {
  id: number;
  good: GoodId;
  qty: number;
  from: PortId;
  to: PortId;
  reward: number;
  due: number; // last day you can deliver
}

export interface Seen { day: number; buy: Stock; sell: Stock }

export type Encounter =
  | { kind: 'pirates'; strength: number }
  | { kind: 'storm' }
  | { kind: 'crate'; good: GoodId; qty: number; cash: number }
  | { kind: 'trader'; good: GoodId; qty: number; price: number }
  | { kind: 'derelict'; good: GoodId; qty: number; cash: number }
  | { kind: 'distress'; reward: number }
  | { kind: 'asteroids'; ore: number }
  | { kind: 'whale'; reward: number }
  | { kind: 'tollgate' };

export interface State {
  v: 1;
  mode: ModeId;
  seed: number;
  rng: number;
  day: number;
  maxDays: number;
  port: PortId;
  cash: number;
  debt: number;
  cargo: Stock;
  paid: Stock;          // average price paid per unit in the hold
  hold: number;         // upgrade levels
  engine: number;
  shields: number;
  scanner?: number;    // 0/1, optional so v1.0 saves still load
  decoys?: number;
  turret?: number;
  afterburner?: number;
  computer?: number;
  history?: number[];   // net worth at the start of each day, for the score chart
  visited?: PortId[];
  warehouses: Partial<Record<PortId, Stock>>;
  jitter: Record<PortId, Stock>;
  drift: Record<PortId, Stock>;    // log of slow random price drift
  pressure: Record<PortId, Stock>; // short-term push from your own trading
  prevRef: Record<PortId, Stock>;  // yesterday's reference price, for trend arrows
  events: GameEvent[];
  nextEventId: number;
  seen: Partial<Record<PortId, Seen>>;
  travel: { from: PortId; to: PortId; days: number } | null;
  encounter: Encounter | null;
  over: boolean;
  rescued?: boolean;
  stats: { trips: number; sold: number; profit: number; piratesBeaten: number; bestSale: number; helped?: number; salvaged?: number; delivered?: number };
  contracts?: Contract[];   // accepted jobs
  offers?: Partial<Record<PortId, { day: number; list: Contract[] }>>;
  nextContractId?: number;
  expired?: string[];       // jobs that ran out, shown once then cleared
}

// ---------- RNG (mulberry32, state kept in the save) ----------
export function rand(s: State): number {
  let t = (s.rng = (s.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (s: State, a: number, b: number) => a + Math.floor(rand(s) * (b - a + 1));
const pick = <T>(s: State, arr: T[]): T => arr[Math.floor(rand(s) * arr.length)];
function gauss(s: State): number {
  const u = Math.max(1e-9, rand(s)), v = rand(s);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const emptyStock = (): Stock => Object.fromEntries(GOOD_IDS.map(g => [g, 0])) as Stock;
const perPort = (f: () => Stock) => Object.fromEntries(PORTS.map(p => [p.id, f()])) as Record<PortId, Stock>;

// ---------- Setup ----------
export function newGame(mode: ModeId, seed = (Math.random() * 2 ** 31) | 0): State {
  const s: State = {
    v: 1, mode, seed, rng: seed, day: 1, maxDays: MODES[mode].days, port: 'nova',
    cash: START_CASH, debt: START_DEBT, cargo: emptyStock(), paid: emptyStock(),
    hold: 0, engine: 0, shields: 0, warehouses: {},
    jitter: perPort(emptyStock), drift: perPort(emptyStock), pressure: perPort(emptyStock), prevRef: perPort(emptyStock),
    events: [], nextEventId: 1, seen: {}, travel: null, encounter: null, over: false,
    stats: { trips: 0, sold: 0, profit: 0, piratesBeaten: 0, bestSale: 0 },
  };
  for (const p of PORTS) for (const g of GOOD_IDS) {
    s.jitter[p.id][g] = 0.9 + rand(s) * 0.2;
    s.drift[p.id][g] = gauss(s) * 0.08;
  }
  for (const p of PORTS) for (const g of GOOD_IDS) s.prevRef[p.id][g] = refPrice(s, p.id, g);
  // Start with one rumour so the news feed has something to say on day 1.
  spawnEvent(s, 1);
  // Day-one price board: you start knowing every market, and it goes stale as days pass.
  for (const p of PORTS) record(s, p.id);
  s.history = [START_CASH - START_DEBT];
  s.visited = ['nova'];
  ensureOffers(s);
  return s;
}

/** Bring an older save up to date (new ports added in v1.1). */
export function migrate(s: State): State {
  queueMicrotask(() => { if (!s.travel && !s.over && !s.offers?.[s.port]) ensureOffers(s); });
  s.history ??= [];
  s.visited ??= [s.port];
  for (const p of PORTS) {
    if (s.jitter[p.id]) continue;
    s.jitter[p.id] = emptyStock(); s.drift[p.id] = emptyStock(); s.pressure[p.id] = emptyStock(); s.prevRef[p.id] = emptyStock();
    for (const g of GOOD_IDS) { s.jitter[p.id][g] = 0.9 + rand(s) * 0.2; s.drift[p.id][g] = gauss(s) * 0.08; }
    for (const g of GOOD_IDS) s.prevRef[p.id][g] = refPrice(s, p.id, g);
    record(s, p.id);
  }
  return s;
}

// ---------- Prices ----------
export function eventMult(s: State, port: PortId, g: GoodId, day = s.day): number {
  let m = 1;
  for (const e of s.events) if (e.good === g && (e.port === null || e.port === port) && day >= e.start && day <= e.end) m *= e.mult;
  return m;
}
/** The market price before your own buying and selling pushes it around. */
export function refPrice(s: State, port: PortId, g: GoodId): number {
  return GOOD[g].base * PORT[port].mult[g] * s.jitter[port][g] * Math.exp(s.drift[port][g]) * eventMult(s, port, g);
}
const unit = (s: State, port: PortId, g: GoodId, pressure: number) => refPrice(s, port, g) * Math.exp(0.35 * pressure);
const toBuy = (u: number) => Math.max(1, Math.ceil(u * 1.04));
const toSell = (u: number) => Math.max(1, Math.floor(u * 0.94));

export const buyPrice = (s: State, g: GoodId, port: PortId = s.port) => toBuy(unit(s, port, g, s.pressure[port][g]));
export const sellPrice = (s: State, g: GoodId, port: PortId = s.port) => toSell(unit(s, port, g, s.pressure[port][g]));

/** Total cost of buying n units here. Each unit nudges the price up a little. */
export function quoteBuy(s: State, g: GoodId, n: number, port: PortId = s.port): number {
  let p = s.pressure[port][g], total = 0;
  for (let i = 0; i < n; i++) { total += toBuy(unit(s, port, g, p)); p += 1 / GOOD[g].depth; }
  return total;
}
/** Money from selling n units here. Each unit nudges the price down a little. */
export function quoteSell(s: State, g: GoodId, n: number, port: PortId = s.port): number {
  let p = s.pressure[port][g], total = 0;
  for (let i = 0; i < n; i++) { total += toSell(unit(s, port, g, p)); p -= 1 / GOOD[g].depth; }
  return total;
}

export const holdCap = (s: State) => HOLD_LEVELS[s.hold];
export const holdUsed = (s: State) => GOOD_IDS.reduce((a, g) => a + s.cargo[g], 0);
export const holdFree = (s: State) => holdCap(s) - holdUsed(s);

export function maxBuy(s: State, g: GoodId): number {
  let n = 0, p = s.pressure[s.port][g], cost = 0;
  const free = holdFree(s);
  while (n < free) {
    const c = toBuy(unit(s, s.port, g, p));
    if (cost + c > s.cash) break;
    cost += c; n++; p += 1 / GOOD[g].depth;
  }
  return n;
}

export function buy(s: State, g: GoodId, n: number): boolean {
  n = Math.floor(n);
  if (n <= 0 || s.over || s.travel) return false;
  if (n > holdFree(s)) return false;
  const cost = quoteBuy(s, g, n);
  if (cost > s.cash) return false;
  s.cash -= cost;
  s.paid[g] = (s.paid[g] * s.cargo[g] + cost) / (s.cargo[g] + n);
  s.cargo[g] += n;
  s.pressure[s.port][g] = Math.min(3, s.pressure[s.port][g] + n / GOOD[g].depth);
  record(s);
  return true;
}

export function sell(s: State, g: GoodId, n: number): number {
  n = Math.floor(Math.min(n, s.cargo[g]));
  if (n <= 0 || s.over || s.travel) return 0;
  const got = quoteSell(s, g, n);
  s.cash += got;
  const profit = got - Math.round(s.paid[g] * n);
  s.stats.profit += profit;
  s.stats.sold += n;
  s.stats.bestSale = Math.max(s.stats.bestSale, profit);
  s.cargo[g] -= n;
  if (s.cargo[g] === 0) s.paid[g] = 0;
  s.pressure[s.port][g] = Math.max(-3, s.pressure[s.port][g] - n / GOOD[g].depth);
  record(s);
  return got;
}

/** Remember what the market looks like here, so the map can show it later. */
export function record(s: State, port: PortId = s.port) {
  const buyP = emptyStock(), sellP = emptyStock();
  for (const g of GOOD_IDS) { buyP[g] = buyPrice(s, g, port); sellP[g] = sellPrice(s, g, port); }
  s.seen[port] = { day: s.day, buy: buyP, sell: sellP };
}

/** -1, 0 or 1: did the market price move since yesterday? */
export function trend(s: State, g: GoodId, port: PortId = s.port): number {
  const now = refPrice(s, port, g), was = s.prevRef[port][g];
  if (!was) return 0;
  const r = now / was;
  return r > 1.04 ? 1 : r < 0.96 ? -1 : 0;
}

// ---------- Events and news ----------
const SHORT_TEXT: Record<GoodId, string> = {
  gum: 'Everyone at {p} lost their gum in a bubble-blowing contest. Meteor Gum is in demand!',
  melon: '{p} just discovered Moon Melon smoothies. Melon prices are soaring!',
  ice: 'Heat wave at {p}! Comet Ice is selling for crazy prices.',
  noodle: 'Noodle festival at {p}! They want every Space Noodle they can get.',
  parts: 'A robot dance-off at {p} broke half the robots. Robot Parts wanted!',
  crystal: 'Royal wedding at {p}. Glow Crystals are suddenly super pricey.',
  maps: 'Explorers at {p} are buying up every Star Map in sight.',
};
const GLUT_TEXT: Record<GoodId, string> = {
  gum: 'A gum factory exploded at {p} (nobody hurt, very sticky). Meteor Gum is dirt cheap.',
  melon: 'Giant melon harvest at {p}. Moon Melons on clearance!',
  ice: 'A comet crashed near {p}. Comet Ice is basically free.',
  noodle: '{p} has way too many noodles. Space Noodle fire sale!',
  parts: 'Robot factory at {p} went into overdrive. Robot Parts are cheap!',
  crystal: 'New crystal cave found at {p}. Glow Crystals are cheap for now.',
  maps: 'A map maker at {p} printed a million Star Maps by mistake. Cheap maps!',
};
const BOOM_TEXT: Record<GoodId, string> = {
  gum: 'Meteor Gum is the hottest snack in the galaxy right now!',
  melon: 'A famous space chef says Moon Melons are the best. Prices up everywhere!',
  ice: 'Galaxy-wide slushie craze! Comet Ice is up everywhere.',
  noodle: 'A Space Noodles video went viral. Noodle prices up everywhere!',
  parts: 'Robot pets are trending. Robot Parts up all over the galaxy!',
  crystal: 'Glow Crystals are the new fashion. Prices up everywhere!',
  maps: 'Treasure hunt season! Star Maps are worth more everywhere.',
};
const BUST_TEXT: Record<GoodId, string> = {
  gum: 'Scientists say Meteor Gum makes your teeth glow. Gum prices drop everywhere.',
  melon: 'Too many melons galaxy-wide. Moon Melon prices are falling.',
  ice: 'Cold snap across the galaxy. Nobody wants Comet Ice right now.',
  noodle: 'Everyone is on a noodle diet. Space Noodle prices down everywhere.',
  parts: 'Robots got a software update and stopped breaking. Robot Parts are down.',
  crystal: 'Fake crystals flood the markets. Glow Crystal prices are down.',
  maps: 'A free map app came out. Star Map prices drop everywhere.',
};

const FESTIVAL_TEXT = '{p} is throwing a big festival! People there want extra {g}.';
const COMET_TEXT = 'A comet shower is passing by! Comet Ice is easy to collect, so prices are low everywhere.';

const RAID_TEXT = [
  'The Rusty Spoons pirate gang is prowling near {p}. Fly carefully!',
  'Pirate sightings around {p}! Space lanes there are dangerous.',
  'Captain Crumbbeard was spotted near {p}. Guard your cargo!',
];
const CALM_TEXT = [
  'Space Patrol is guarding the lanes around {p}. Safe travels!',
  'A shiny new patrol fleet arrived at {p}. Pirates are hiding.',
];

export function spawnEvent(s: State, minLead = 0) {
  const active = s.events.filter(e => e.end >= s.day);
  if (active.length >= 4) return;
  const roll = rand(s);
  const kind: GameEvent['kind'] = roll < 0.34 ? 'shortage' : roll < 0.58 ? 'glut' : roll < 0.7 ? 'boom' : roll < 0.78 ? 'bust' : roll < 0.86 ? 'raid' : roll < 0.92 ? 'calm' : roll < 0.96 ? 'festival' : 'comet';
  const lane = kind === 'raid' || kind === 'calm';
  const good = lane ? null : kind === 'comet' ? 'ice' : pick(s, GOODS).id;
  const port = kind === 'boom' || kind === 'bust' || kind === 'comet' ? null : pick(s, lane ? PORTS.filter(p => p.id !== 'rust') : PORTS).id;
  if (active.some(e => e.good === good && e.port === port)) return;
  const mult = kind === 'shortage' ? 2 + rand(s) * 0.7 : kind === 'glut' ? 0.38 + rand(s) * 0.15 : kind === 'boom' ? 1.45 + rand(s) * 0.25 : kind === 'bust' ? 0.6 + rand(s) * 0.1 : kind === 'festival' ? 1.5 + rand(s) * 0.3 : kind === 'comet' ? 0.55 + rand(s) * 0.15 : 1;
  const start = s.day + randInt(s, minLead, 2);
  const end = start + randInt(s, 2, 4);
  const tpl = lane
    ? pick(s, kind === 'raid' ? RAID_TEXT : CALM_TEXT)
    : kind === 'festival' ? FESTIVAL_TEXT.replace('{g}', GOOD[good!].name)
    : kind === 'comet' ? COMET_TEXT
    : { shortage: SHORT_TEXT, glut: GLUT_TEXT, boom: BOOM_TEXT, bust: BUST_TEXT }[kind as 'shortage'][good!];
  const text = tpl.replace('{p}', port ? PORT[port].name : '');
  s.events.push({ id: s.nextEventId++, kind, good, port, mult, start, end, text });
}

export interface NewsItem { text: string; status: 'rumor' | 'now' ; days: number; event: GameEvent }
export function news(s: State): NewsItem[] {
  return s.events
    .filter(e => e.end >= s.day)
    .map(e => e.start > s.day
      ? { text: e.text, status: 'rumor' as const, days: e.start - s.day, event: e }
      : { text: e.text, status: 'now' as const, days: e.end - s.day + 1, event: e })
    .sort((a, b) => (a.status === b.status ? a.days - b.days : a.status === 'now' ? -1 : 1));
}

// ---------- Time ----------
export function advanceDay(s: State) {
  for (const p of PORTS) for (const g of GOOD_IDS) s.prevRef[p.id][g] = refPrice(s, p.id, g);
  s.day++;
  if (s.debt > 0) s.debt = Math.ceil(s.debt * (1 + INTEREST));
  for (const p of PORTS) for (const g of GOOD_IDS) {
    s.pressure[p.id][g] *= 0.55;
    if (Math.abs(s.pressure[p.id][g]) < 0.01) s.pressure[p.id][g] = 0;
    s.drift[p.id][g] = s.drift[p.id][g] * 0.85 + gauss(s) * p.volatility;
    s.drift[p.id][g] = Math.max(-0.5, Math.min(0.5, s.drift[p.id][g]));
  }
  if (rand(s) < 0.5) spawnEvent(s, 1);
  if (rand(s) < 0.2) spawnEvent(s, 0);
  s.events = s.events.filter(e => e.end >= s.day - 1);
  expireContracts(s);
  (s.history ??= []).push(score(s).total);
}

export const daysLeft = (s: State) => s.maxDays - s.day;

export function distance(a: PortId, b: PortId) {
  const A = PORT[a], B = PORT[b];
  return Math.hypot(A.x - B.x, A.y - B.y);
}
export function travelDays(s: State, to: PortId, from: PortId = s.port): number {
  if (to === from) return 0;
  return Math.max(1, Math.round((distance(from, to) / 20) * ENGINE_LEVELS[s.engine]));
}
export function canTravel(s: State, to: PortId) {
  return !s.over && !s.travel && to !== s.port && travelDays(s, to) <= daysLeft(s);
}
/** Chance (0..1) that something happens on the way. */
/** Base pirate danger near a port, plus raids, minus patrols. */
export function portDanger(s: State, port: PortId, day = s.day): number {
  let d = PORT[port].danger;
  for (const e of s.events) {
    if (e.port !== port || day < e.start || day > e.end) continue;
    if (e.kind === 'raid') d += 0.25;
    if (e.kind === 'calm') d = 0;
  }
  return d;
}
export function tripRisk(s: State, to: PortId, from: PortId = s.port) {
  const d = travelDays(s, to, from);
  return Math.min(0.75, 0.1 + (portDanger(s, from) + portDanger(s, to)) * 0.8 + 0.04 * d);
}
export function dangerLabel(s: State, to: PortId): 'Low' | 'Medium' | 'High' {
  const pirates = (portDanger(s, s.port) + portDanger(s, to)) / 2 * ((s.decoys ?? 0) ? 0.5 : 1);
  return pirates >= 0.17 ? 'High' : pirates >= 0.1 ? 'Medium' : 'Low';
}

/** Leave port. Days pass, then maybe something happens on the way. Call arrive() once the encounter is settled. */
export function depart(s: State, to: PortId): Encounter | null {
  if (!canTravel(s, to)) return null;
  const days = travelDays(s, to);
  s.travel = { from: s.port, to, days };
  for (let i = 0; i < days; i++) advanceDay(s);
  s.encounter = rollEncounter(s, to);
  return s.encounter;
}

function rollEncounter(s: State, to: PortId): Encounter | null {
  const from = s.travel!.from;
  if (rand(s) >= tripRisk(s, to, from)) return null;
  const danger = (portDanger(s, from) + portDanger(s, to)) / 2;
  // Early grace: pirates are rarer in the first days, while the ship has no upgrades.
  const early = s.day <= 6 ? 0.5 : 1;
  const wPirate = (1.6 + danger * 12) * ((s.decoys ?? 0) ? 0.35 : 1) * early, wStorm = 1.4, wCrate = 1, wTrader = 0.9;
  const wDerelict = 0.9, wDistress = 0.6, wRocks = 0.9;
  const wWhale = 0.5, wToll = danger * 6;
  let r = rand(s) * (wPirate + wStorm + wCrate + wTrader + wDerelict + wDistress + wRocks + wWhale + wToll);
  const loaded = holdUsed(s) > 0 || s.cash > 200;
  if ((r -= wPirate) < 0) return loaded ? { kind: 'pirates', strength: Math.min(s.day <= 6 ? 2 : 4, 1 + Math.floor(rand(s) * 2 + danger * 6 + s.day / 25)) } : null;
  if ((r -= wStorm) < 0) return holdUsed(s) > 0 ? { kind: 'storm' } : null;
  if ((r -= wDerelict) < 0) {
    const g = pick(s, GOODS.slice(2)).id;
    return { kind: 'derelict', good: g, qty: Math.max(2, Math.round(randInt(s, 6, 14) * 90 / Math.max(90, GOOD[g].base))), cash: Math.round(randInt(s, 200, 600) * (1 + s.day / 15)) };
  }
  if ((r -= wDistress) < 0) return daysLeft(s) >= 1 ? { kind: 'distress', reward: Math.round(randInt(s, 350, 800) * (1 + s.day / 12)) } : null;
  if ((r -= wRocks) < 0) return { kind: 'asteroids', ore: Math.round(randInt(s, 200, 500) * (1 + s.day / 15)) };
  if ((r -= wWhale) < 0) return daysLeft(s) >= 1 ? { kind: 'whale', reward: Math.round(randInt(s, 250, 600) * (1 + s.day / 12)) } : null;
  if ((r -= wToll) < 0) return loaded ? { kind: 'tollgate' } : null;
  if ((r -= wCrate) < 0) {
    const g = pick(s, GOODS.slice(0, 6)).id;
    const qty = Math.min(holdFree(s), randInt(s, 3, 10) * (g === 'crystal' ? 1 : g === 'parts' ? 2 : 4));
    return { kind: 'crate', good: g, qty: Math.max(0, Math.round(qty / (g === 'crystal' ? 3 : 1))), cash: randInt(s, 60, 220) };
  }
  const g = pick(s, GOODS).id;
  const price = Math.max(1, Math.round(GOOD[g].base * (0.5 + rand(s) * 0.15)));
  const qty = Math.max(1, Math.round(randInt(s, 4, 12) * (90 / Math.max(90, GOOD[g].base)) * 3));
  return { kind: 'trader', good: g, qty: Math.min(qty, 40), price };
}

export interface Choice { id: string; label: string; detail: string; odds?: number; disabled?: boolean }

export function encounterChoices(s: State): Choice[] {
  const e = s.encounter;
  if (!e) return [];
  switch (e.kind) {
    case 'pirates': {
      const flee = fleeOdds(s, e.strength), fight = fightOdds(s, e.strength);
      const hasCargo = holdUsed(s) > 0;
      return [
        { id: 'pay', label: 'Pay them off', detail: hasCargo ? 'Hand over about a third of your cargo. Safe.' : `Hand over ${payCash(s)} credits. Safe.` },
        { id: 'flee', label: 'Hit the boosters', detail: 'Escape cleanly, or lose almost half your cargo. Engines help.', odds: flee },
        { id: 'fight', label: 'Fight back', detail: 'Win loot, or lose half your cargo and pay for repairs. Shields help.', odds: fight },
      ];
    }
    case 'storm': {
      const lossPct = Math.round(stormLoss(s) * 100);
      return [
        { id: 'push', label: 'Push through', detail: `Each crate has a ${lossPct}% chance to fly away. Shields help.` },
        { id: 'around', label: 'Go around', detail: 'Safe, but it costs 1 extra day.', disabled: daysLeft(s) < 1 },
      ];
    }
    case 'crate':
      return [{ id: 'grab', label: 'Grab it!', detail: e.qty > 0 ? `${e.qty} ${GOOD[e.good].name} + ${e.cash} credits` : `${e.cash} credits (no room for the cargo)` }];
    case 'trader': {
      const n = Math.min(e.qty, holdFree(s), Math.floor(s.cash / e.price));
      return [
        { id: 'deal', label: n > 0 ? `Buy ${n} for ${n * e.price}` : 'Buy', detail: n > 0 ? `${e.price} each (normally about ${GOOD[e.good].base}).${n < e.qty ? ` That's all you can ${holdFree(s) < e.qty ? 'fit' : 'afford'}.` : ''}` : holdFree(s) <= 0 ? 'Your hold is full, so there is no room for it.' : `Not enough credits (${e.price} each).`, disabled: n <= 0 },
        { id: 'pass', label: 'No thanks', detail: 'Keep flying.' },
      ];
    }
    case 'derelict':
      return [
        { id: 'board', label: 'Board it', detail: `${holdFree(s) > 0 ? `Maybe ${Math.min(e.qty, holdFree(s))} ${GOOD[e.good].name} and credits inside` : 'Credits inside (your hold is too full for cargo)'}. Something might still be living in there…`, odds: boardOdds(s) },
        { id: 'salvage', label: 'Salvage the hull', detail: 'Strip some scrap from the outside. Small but safe.' },
        { id: 'leave', label: 'Leave it', detail: 'Creepy. Keep flying.' },
      ];
    case 'distress':
      return [
        { id: 'help', label: 'Tow them to safety', detail: `Costs 1 extra day. They promise a ${e.reward} credit reward.`, disabled: daysLeft(s) < 1 },
        { id: 'ignore', label: 'Fly on', detail: 'Someone else will help… probably.' },
      ];
    case 'whale':
      return [
        { id: 'follow', label: 'Follow the whale', detail: `Costs 1 extra day. It leads you to a glittering nebula worth about ${e.reward} credits.`, disabled: daysLeft(s) < 1 },
        { id: 'wave', label: 'Wave and fly on', detail: 'Watch it glide away. Nothing lost.' },
      ];
    case 'tollgate':
      return [
        { id: 'pay', label: 'Pay the toll', detail: `${tollCash(s)} credits (all you have if you are short). Safe.` },
        { id: 'sneak', label: 'Sneak past', detail: 'Slip through, or get fined and lose some cargo. Engines help.', odds: sneakOdds(s) },
        { id: 'around', label: 'Take the long way', detail: 'Safe and free, but it costs 1 extra day.', disabled: daysLeft(s) < 1 },
      ];
    case 'asteroids': {
      const lossPct = Math.round(rockLoss(s) * 100);
      return [
        { id: 'thread', label: 'Thread the needle', detail: `Grab glowing ore worth about ${e.ore} credits. If you clip a rock, lose ${lossPct}% of your cargo. Engines help.`, odds: rockOdds(s) },
        { id: 'around', label: 'Fly around', detail: 'Safe, but it costs 1 extra day.', disabled: daysLeft(s) < 1 },
      ];
    }
  }
}

export const fleeOdds = (s: State, str: number) => clamp(0.32 + 0.17 * s.engine + 0.2 * level(s, 'afterburner') - 0.06 * (str - 1), 0.1, 0.92);
export const fightOdds = (s: State, str: number) => clamp(0.27 + 0.2 * s.shields + 0.22 * level(s, 'turret') - 0.07 * (str - 1), 0.15, 0.92);
export const boardOdds = (s: State) => clamp(0.6 + 0.08 * s.shields + 0.15 * level(s, 'scanner'), 0.1, 0.92);
export const rockOdds = (s: State) => clamp(0.45 + 0.13 * s.engine + 0.18 * level(s, 'afterburner'), 0.1, 0.95);
const rockLoss = (s: State) => holdUsed(s) ? 0.2 : 0;
export const stormLoss = (s: State) => Math.max(0.03, 0.28 - 0.08 * s.shields);
export const sneakOdds = (s: State) => clamp(0.4 + 0.12 * s.engine + 0.2 * level(s, 'afterburner'), 0.1, 0.9);
const tollCash = (s: State) => Math.min(s.cash, Math.max(40, Math.round(s.cash * 0.1)));
const payCash = (s: State) => Math.max(50, Math.round(s.cash * 0.2));
function clamp(v: number, a: number, b: number) { return Math.max(a, Math.min(b, v)); }

function loseCargo(s: State, frac: number): string[] {
  const lost: string[] = [];
  for (const g of GOOD_IDS) {
    const n = Math.ceil(s.cargo[g] * frac - 1e-9);
    if (n > 0 && s.cargo[g] > 0) { s.cargo[g] -= n; lost.push(`${n} ${GOOD[g].name}`); if (!s.cargo[g]) s.paid[g] = 0; }
  }
  return lost;
}
function addCargo(s: State, g: GoodId, n: number, price: number) {
  if (n <= 0) return;
  s.paid[g] = (s.paid[g] * s.cargo[g] + price * n) / (s.cargo[g] + n);
  s.cargo[g] += n;
}

export interface Outcome { good: boolean; title: string; text: string }

export function resolveEncounter(s: State, choice: string): Outcome {
  const e = s.encounter;
  if (!e) return { good: true, title: 'Clear skies', text: '' };
  const c = encounterChoices(s).find(x => x.id === choice);
  if (!c || c.disabled) return { good: false, title: '', text: 'You cannot do that.' };
  let out: Outcome;
  switch (e.kind) {
    case 'pirates': {
      if (choice === 'pay') {
        if (holdUsed(s) > 0) {
          const lost = loseCargo(s, 0.33);
          out = { good: false, title: 'Paid off', text: `The pirates grab ${lost.join(', ')} and wave goodbye.` };
        } else {
          const p = Math.min(s.cash, payCash(s));
          s.cash -= p;
          out = { good: false, title: 'Paid off', text: `You hand over ${p} credits. The pirates zoom away.` };
        }
      } else if (choice === 'flee') {
        if (rand(s) < fleeOdds(s, e.strength)) out = { good: true, title: 'Got away!', text: 'Your boosters roar and the pirates eat your space dust.' };
        else {
          const lost = loseCargo(s, 0.45);
          if (!lost.length) { const p = Math.min(s.cash, payCash(s)); s.cash -= p; lost.push(`${p} credits`); }
          out = { good: false, title: 'Caught!', text: `They catch up and take ${lost.join(', ')}.` };
        }
      } else {
        if (rand(s) < fightOdds(s, e.strength)) {
          const loot = Math.round(randInt(s, 150, 420) * (1 + s.day / 12) * (0.8 + e.strength * 0.25));
          s.cash += loot;
          s.stats.piratesBeaten++;
          out = { good: true, title: 'Victory!', text: `The pirates flee and drop ${loot} credits of loot.` };
        } else {
          const lost = loseCargo(s, 0.5);
          const fee = Math.min(s.cash, Math.round(s.cash * 0.15));
          s.cash -= fee;
          out = { good: false, title: 'Defeated', text: `They take ${lost.length ? lost.join(', ') : 'nothing'}, and repairs cost ${fee} credits.` };
        }
      }
      break;
    }
    case 'storm': {
      if (choice === 'around') {
        advanceDay(s);
        if (s.travel) s.travel.days++;
        out = { good: true, title: 'Safe detour', text: 'You fly the long way round. It costs a day, but every crate is safe.' };
      } else {
        const p = stormLoss(s), lost: string[] = [];
        for (const g of GOOD_IDS) {
          let n = 0;
          for (let i = 0; i < s.cargo[g]; i++) if (rand(s) < p) n++;
          if (n) { s.cargo[g] -= n; lost.push(`${n} ${GOOD[g].name}`); if (!s.cargo[g]) s.paid[g] = 0; }
        }
        out = lost.length
          ? { good: false, title: 'Bumpy ride', text: `The storm knocks loose ${lost.join(', ')}.` }
          : { good: true, title: 'Not a scratch!', text: 'You ride the storm out without losing a single crate.' };
      }
      break;
    }
    case 'crate': {
      const n = Math.min(e.qty, holdFree(s));
      addCargo(s, e.good, n, 0);
      s.cash += e.cash;
      out = { good: true, title: 'Lucky find!', text: n > 0 ? `You pull in ${n} ${GOOD[e.good].name} and ${e.cash} credits.` : `You grab ${e.cash} credits.` };
      break;
    }
    case 'trader': {
      if (choice === 'deal') {
        const n = Math.min(e.qty, holdFree(s), Math.floor(s.cash / e.price));
        s.cash -= n * e.price;
        addCargo(s, e.good, n, e.price);
        out = { good: true, title: 'Deal!', text: `You load ${n} ${GOOD[e.good].name} for ${n * e.price} credits.` };
      } else out = { good: true, title: 'No deal', text: 'The trader shrugs and drifts off.' };
      break;
    }
    case 'derelict': {
      if (choice === 'board') {
        if (rand(s) < boardOdds(s)) {
          const n = Math.min(e.qty, holdFree(s));
          addCargo(s, e.good, n, 0);
          s.cash += e.cash;
          s.stats.salvaged = (s.stats.salvaged ?? 0) + 1;
          out = { good: true, title: 'Treasure!', text: `The old ship is full of loot: ${n ? `${n} ${GOOD[e.good].name} and ` : ''}${e.cash} credits.` };
        } else {
          const fee = Math.min(s.cash, Math.round(120 + s.cash * 0.08));
          s.cash -= fee;
          out = { good: false, title: 'Space slugs!', text: `A nest of slimy space slugs chews through your wiring. Repairs cost ${fee} credits.` };
        }
      } else if (choice === 'salvage') {
        const c = Math.round(e.cash * 0.3);
        s.cash += c;
        out = { good: true, title: 'Scrap collected', text: `You pull off some shiny panels and sell them for ${c} credits.` };
      } else out = { good: true, title: 'Spooky', text: 'You leave the derelict drifting in the dark.' };
      break;
    }
    case 'distress': {
      if (choice === 'help') {
        advanceDay(s);
        if (s.travel) s.travel.days++;
        s.cash += e.reward;
        s.stats.helped = (s.stats.helped ?? 0) + 1;
        out = { good: true, title: 'Hero of the lanes!', text: `You tow the stranded space taxi home. The grateful passengers pay you ${e.reward} credits.` };
      } else out = { good: true, title: 'Flying on', text: 'You hope somebody else picks them up.' };
      break;
    }
    case 'whale': {
      if (choice === 'follow') {
        advanceDay(s);
        if (s.travel) s.travel.days++;
        s.cash += e.reward;
        out = { good: true, title: 'Whale song!', text: `The space whale sings you to a shimmering nebula. You gather ${e.reward} credits of stardust.` };
      } else out = { good: true, title: 'Bye, whale!', text: 'The big friendly whale blows a bubble and drifts off.' };
      break;
    }
    case 'tollgate': {
      if (choice === 'pay') {
        const p = tollCash(s);
        s.cash -= p;
        out = { good: true, title: 'Gate opens', text: `You pay ${p} credits. The gate robot says "Have a nice flight!"` };
      } else if (choice === 'sneak') {
        if (rand(s) < sneakOdds(s)) out = { good: true, title: 'Sneaky!', text: 'You zip under the gate before it can blink.' };
        else {
          const lost = loseCargo(s, 0.25);
          const fine = Math.min(s.cash, tollCash(s));
          s.cash -= fine;
          out = { good: false, title: 'Busted!', text: `Alarms ring. The gate takes ${lost.length ? lost.join(', ') + ' and ' : ''}a ${fine} credit fine.` };
        }
      } else {
        advanceDay(s);
        if (s.travel) s.travel.days++;
        out = { good: true, title: 'The long way', text: 'You skirt around the gate. One day later, free and clear.' };
      }
      break;
    }
    case 'asteroids': {
      if (choice === 'thread') {
        if (rand(s) < rockOdds(s)) {
          s.cash += e.ore;
          out = { good: true, title: 'Nailed it!', text: `You zip between the rocks and scoop up ore worth ${e.ore} credits.` };
        } else {
          const lost = loseCargo(s, rockLoss(s));
          out = { good: false, title: 'Bonk!', text: lost.length ? `A rock clips your hold and ${lost.join(', ')} spill into space.` : 'You clip a rock, but your empty hold had nothing to lose.' };
        }
      } else {
        advanceDay(s);
        if (s.travel) s.travel.days++;
        out = { good: true, title: 'The long way', text: 'You fly around the field. One day later, safe and sound.' };
      }
      break;
    }
  }
  s.encounter = null;
  return out;
}

export function arrive(s: State) {
  if (!s.travel || s.encounter) return;
  s.port = s.travel.to;
  s.travel = null;
  s.stats.trips++;
  if (!(s.visited ??= []).includes(s.port)) s.visited.push(s.port);
  record(s);
  ensureOffers(s);
}

export function wait(s: State): boolean {
  if (s.over || s.travel || daysLeft(s) < 1) return false;
  advanceDay(s);
  record(s);
  ensureOffers(s);
  return true;
}

// ---------- Delivery contracts ----------
export const MAX_CONTRACTS = 3;

/** Each port posts two fresh jobs a day. Generated on arrival and after waiting, from the run's seeded RNG. */
export function ensureOffers(s: State) {
  s.offers ??= {};
  const cur = s.offers[s.port];
  if (cur && cur.day === s.day) return;
  const list: Contract[] = [];
  for (let tries = 0; tries < 8 && list.length < 2; tries++) {
    const to = pick(s, PORTS.filter(p => p.id !== s.port)).id;
    const g = pick(s, GOODS).id;
    const days = travelDays(s, to);
    const due = s.day + days * 2 + 2;
    if (due > s.maxDays || list.some(c => c.to === to && c.good === g)) continue;
    const budget = 900 * (1 + s.day / 8) * (0.7 + rand(s) * 0.6);
    const qty = Math.max(2, Math.min(Math.round(holdCap(s) * 0.7), Math.round(budget / GOOD[g].base)));
    const value = GOOD[g].base * PORT[to].mult[g] * qty;
    const reward = Math.round((value * 1.22 + 120 * days) / 10) * 10;
    list.push({ id: (s.nextContractId = (s.nextContractId ?? 1) + 1), good: g, qty, from: s.port, to, reward, due });
  }
  s.offers[s.port] = { day: s.day, list };
}
export const offersHere = (s: State) => {
  const o = s.offers?.[s.port];
  return o && o.day === s.day ? o.list : [];
};
export function acceptContract(s: State, id: number): boolean {
  const list = offersHere(s), c = list.find(x => x.id === id);
  if (!c || (s.contracts?.length ?? 0) >= MAX_CONTRACTS || s.travel || s.over) return false;
  (s.contracts ??= []).push(c);
  list.splice(list.indexOf(c), 1);
  return true;
}
export const canDeliver = (s: State, c: Contract) => !s.travel && c.to === s.port && s.cargo[c.good] >= c.qty && s.day <= c.due;
export function deliver(s: State, id: number): number {
  const c = s.contracts?.find(x => x.id === id);
  if (!c || !canDeliver(s, c)) return 0;
  s.cargo[c.good] -= c.qty;
  if (!s.cargo[c.good]) s.paid[c.good] = 0;
  s.cash += c.reward;
  s.stats.delivered = (s.stats.delivered ?? 0) + 1;
  s.contracts = s.contracts!.filter(x => x !== c);
  return c.reward;
}
export function abandonContract(s: State, id: number) {
  s.contracts = (s.contracts ?? []).filter(x => x.id !== id);
}
function expireContracts(s: State) {
  if (!s.contracts?.length) return;
  const late = s.contracts.filter(c => s.day > c.due);
  if (!late.length) return;
  s.contracts = s.contracts.filter(c => s.day <= c.due);
  (s.expired ??= []).push(...late.map(c => `${c.qty} ${GOOD[c.good].name} to ${PORT[c.to].name}`));
}

// ---------- Shipyard ----------
export type UpgradeId = 'hold' | 'engine' | 'shields' | 'scanner' | 'decoys' | 'turret' | 'afterburner' | 'computer';
const UP_COSTS: Record<UpgradeId, number[]> = {
  hold: HOLD_COSTS, engine: ENGINE_COSTS, shields: SHIELD_COSTS, scanner: SCANNER_COSTS, decoys: DECOY_COSTS,
  turret: TURRET_COSTS, afterburner: AFTERBURNER_COSTS, computer: COMPUTER_COSTS,
};
/** The upgrade tree: some modules need another upgrade first. */
export const UP_NEEDS: Partial<Record<UpgradeId, [UpgradeId, number]>> = {
  turret: ['shields', 1], decoys: ['shields', 1], afterburner: ['engine', 2], computer: ['scanner', 1],
};
export function upgradeLocked(s: State, u: UpgradeId): [UpgradeId, number] | null {
  const need = UP_NEEDS[u];
  return need && level(s, need[0]) < need[1] ? need : null;
}
export const level = (s: State, u: UpgradeId) => s[u] ?? 0;
export function upgradeCost(s: State, u: UpgradeId): number | null {
  const lvl = level(s, u), costs = UP_COSTS[u];
  return lvl + 1 < costs.length ? costs[lvl + 1] : null;
}
export function upgradeMax(u: UpgradeId) { return UP_COSTS[u].length - 1; }
/** What you know about a port's prices: live with a scanner, otherwise the last time you saw it. */
export function knownPrices(s: State, port: PortId): Seen | undefined {
  if (level(s, 'scanner')) {
    const buyP = emptyStock(), sellP = emptyStock();
    for (const g of GOOD_IDS) { buyP[g] = buyPrice(s, g, port); sellP[g] = sellPrice(s, g, port); }
    return { day: s.day, buy: buyP, sell: sellP };
  }
  return s.seen[port];
}

/** Trade Computer: the best single haul to each port, using known prices. */
export function bestTrades(s: State): Partial<Record<PortId, { good: GoodId | null; profit: number }>> {
  const out: Partial<Record<PortId, { good: GoodId | null; profit: number }>> = {};
  for (const p of PORTS) {
    if (p.id === s.port) continue;
    const k = knownPrices(s, p.id);
    if (!k) continue;
    // Selling what you already carry there, compared with selling it here.
    let carry = 0;
    for (const g of GOOD_IDS) if (s.cargo[g]) carry += quoteSell(s, g, s.cargo[g], p.id) - quoteSell(s, g, s.cargo[g]);
    let best: { good: GoodId | null; profit: number } = { good: null, profit: carry };
    for (const g of GOOD_IDS) {
      const n = maxBuy(s, g);
      if (!n) continue;
      const gain = carry + quoteSell(s, g, n, p.id) - quoteBuy(s, g, n);
      if (gain > best.profit) best = { good: g, profit: gain };
    }
    out[p.id] = best;
  }
  return out;
}

export function upgrade(s: State, u: UpgradeId): boolean {
  const c = upgradeCost(s, u);
  if (c === null || c > s.cash || !PORT[s.port].shipyard || s.travel || upgradeLocked(s, u)) return false;
  s.cash -= c;
  s[u] = level(s, u) + 1;
  return true;
}

// ---------- Bank ----------
export function netWorth(s: State) {
  return s.cash + cargoValue(s) - s.debt;
}
export function cargoValue(s: State) {
  return GOOD_IDS.reduce((a, g) => a + quoteSell(s, g, s.cargo[g]), 0);
}
export function borrowLimit(s: State) {
  const room = 2500 + Math.floor((s.cash + cargoValue(s)) * 0.5) - s.debt;
  return Math.max(0, Math.floor(room / 100) * 100);
}
export function borrow(s: State, amt: number): boolean {
  amt = Math.floor(amt);
  if (amt <= 0 || amt > borrowLimit(s) || !PORT[s.port].bank || s.travel) return false;
  s.cash += amt; s.debt += amt;
  return true;
}
export function repay(s: State, amt: number): boolean {
  amt = Math.floor(Math.min(amt, s.debt, s.cash));
  if (amt <= 0 || !PORT[s.port].bank || s.travel) return false;
  s.cash -= amt; s.debt -= amt;
  return true;
}

/** No credits to buy even the cheapest good, nothing in the hold, nothing stored. */
export function isBroke(s: State): boolean {
  if (s.travel || s.over || holdUsed(s) > 0) return false;
  for (const p of PORTS) if (warehouseUsed(s, p.id) > 0) return false;
  const cheapest = Math.min(...GOOD_IDS.map(g => buyPrice(s, g)));
  return s.cash < cheapest && (borrowLimit(s) < cheapest || !PORT[s.port].bank);
}
/** One emergency tow per run: 500 credits, added to your debt. */
export function rescue(s: State): boolean {
  if (s.rescued || !isBroke(s)) return false;
  s.rescued = true; s.cash += 500; s.debt += 500;
  return true;
}

// ---------- Warehouses ----------
export const warehouseUsed = (s: State, p: PortId = s.port) => { const w = s.warehouses[p]; return w ? GOOD_IDS.reduce((a, g) => a + w[g], 0) : 0; };
export function buyWarehouse(s: State): boolean {
  if (s.warehouses[s.port] || s.cash < WAREHOUSE_COST || s.travel) return false;
  s.cash -= WAREHOUSE_COST;
  s.warehouses[s.port] = emptyStock();
  return true;
}
export function store(s: State, g: GoodId, n: number): boolean {
  const w = s.warehouses[s.port];
  n = Math.floor(Math.min(n, s.cargo[g], WAREHOUSE_SPACE - warehouseUsed(s)));
  if (!w || n <= 0 || s.travel) return false;
  w[g] += n; s.cargo[g] -= n;
  if (!s.cargo[g]) s.paid[g] = 0;
  return true;
}
export function take(s: State, g: GoodId, n: number): boolean {
  const w = s.warehouses[s.port];
  if (!w) return false;
  n = Math.floor(Math.min(n, w[g], holdFree(s)));
  if (n <= 0 || s.travel) return false;
  // Stored goods lose track of what you paid; they count as costing today's market price.
  addCargo(s, g, n, sellPrice(s, g));
  w[g] -= n;
  return true;
}

// ---------- End ----------
export interface Score { cash: number; cargo: number; stored: number; debt: number; total: number }
/** What the run is worth: cash, plus cargo and warehouse goods sold where they sit, minus debt. */
export function score(s: State): Score {
  const cargo = cargoValue(s);
  let stored = 0;
  for (const p of PORTS) {
    const w = s.warehouses[p.id];
    if (w) for (const g of GOOD_IDS) stored += quoteSell(s, g, w[g], p.id);
  }
  return { cash: s.cash, cargo, stored, debt: s.debt, total: s.cash + cargo + stored - s.debt };
}
export interface Badge { id: string; icon: string; name: string; desc: string; got: boolean }
export function badges(s: State): Badge[] {
  const lv = (u: UpgradeId) => level(s, u);
  const total = (['hold', 'engine', 'shields', 'scanner', 'decoys', 'turret', 'afterburner', 'computer'] as UpgradeId[]).reduce((a, u) => a + lv(u), 0);
  return [
    { id: 'debt', icon: '🎖️', name: 'Debt Free', desc: 'Finish with no debt', got: s.debt === 0 },
    { id: 'explorer', icon: '🧭', name: 'Explorer', desc: `Dock at all ${PORTS.length} ports`, got: (s.visited?.length ?? 0) >= PORTS.length },
    { id: 'hunter', icon: '☠️', name: 'Pirate Hunter', desc: 'Beat 2 pirate ships', got: s.stats.piratesBeaten >= 2 },
    { id: 'hero', icon: '🦸', name: 'Lane Hero', desc: 'Answer a distress call', got: (s.stats.helped ?? 0) >= 1 },
    { id: 'salvage', icon: '🛸', name: 'Salvager', desc: 'Loot a derelict ship', got: (s.stats.salvaged ?? 0) >= 1 },
    { id: 'deal', icon: '💰', name: 'Big Deal', desc: 'Make 5,000 profit in one sale', got: s.stats.bestSale >= 5000 },
    { id: 'builder', icon: '🛠️', name: 'Master Builder', desc: 'Install 8 upgrade levels', got: total >= 8 },
    { id: 'hold', icon: '📦', name: 'Mega Hold', desc: 'Max out the cargo hold', got: s.hold >= HOLD_LEVELS.length - 1 },
    { id: 'courier', icon: '📋', name: 'Star Courier', desc: 'Deliver 3 contracts', got: (s.stats.delivered ?? 0) >= 3 },
  ];
}

export function finish(s: State): Score {
  const sc = score(s);
  s.over = true;
  return sc;
}
