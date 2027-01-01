// Space Cargo Trader rules, kept apart from drawing. State is plain JSON so it can be saved and reloaded.
import {
  GOODS, GOOD, GOOD_IDS, PORTS, PORT, HOLD_LEVELS, HOLD_COSTS, ENGINE_DAYS, ENGINE_COSTS, SHIELD_COSTS, SCANNER_COSTS, DECOY_COSTS, TURRET_COSTS, AFTERBURNER_COSTS, COMPUTER_COSTS,
  WAREHOUSE_COST, WAREHOUSE_SPACE, INTEREST, START_CASH, START_DEBT, MODES, FREIGHTERS, MONEY,
  REP_TIERS, repTier, SHIPS, HAULERS, OFFLINE_CAP_HOURS, STATION_COST, MODULES, dailyKey, dailySeed, type ModuleId,
  type GoodId, type PortId, type ModeId, type Port, type Good,
} from './data';
import { MATE, SALE_BONUS, POST_DAYS, SEAT_TRIPS, seatCount, applicants, type CrewId } from './crew';

export type Stock = Record<GoodId, number>;

export interface GameEvent {
  id: number;
  kind: 'shortage' | 'glut' | 'boom' | 'bust' | 'raid' | 'calm' | 'soldout' | 'nobuy' | 'blockade' | 'fair' | 'convoy';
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
  | { kind: 'pirates'; strength: number; boss?: string }
  | { kind: 'storm' }
  | { kind: 'crate'; good: GoodId; qty: number; cash: number }
  | { kind: 'trader'; good: GoodId; qty: number; price: number }
  | { kind: 'derelict'; good: GoodId; qty: number; cash: number }
  | { kind: 'distress'; reward: number }
  | { kind: 'whale'; reward: number }
  | { kind: 'asteroids'; ore: number };

export interface State {
  v: 2;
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
  freighter?: number;   // hired Bulk Freighter size, 0 = none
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
  travel: { from: PortId; to: PortId; days: number; extra?: Extra } | null;
  encounter: Encounter | null;
  over: boolean;
  rescued?: boolean;
  stats: { trips: number; sold: number; profit: number; piratesBeaten: number; bestSale: number; helped?: number; salvaged?: number; delivered?: number; bounties?: number };
  contracts?: Contract[];   // accepted jobs
  offers?: Partial<Record<PortId, { day: number; list: Contract[] }>>;
  nextContractId?: number;
  expired?: string[];       // jobs that ran out, shown once then cleared
  notes?: string[];         // other one-off warnings for the screen, e.g. a fee that went on your loan
  dailyKey?: string;        // Daily Run: the day it was started, so finishing after midnight still counts for that day
  board?: { port: PortId; day: number; list: { to: PortId; extra?: Extra }[] }; // the trips on offer here today
  voucher?: PortId;         // a shipyard that owes you a cheap upgrade while you stay docked
  crew?: CrewId[];          // who has joined, in order
  docked?: Partial<Record<PortId, number>>; // the day you last left or reached each port, for the Mail Carrier
  // ----- Career only -----
  rep?: number;             // reputation points
  ship?: number;            // index into SHIPS
  fleet?: Hauler[];         // hired haulers running routes on their own
  goals?: string[];         // career goals reached
  lastSeen?: number;        // real time (ms) the career was last saved, for hauling while away
  rescuedDay?: number;      // a career can be rescued again after 30 days
  station?: boolean;        // bought Nova Dock
  modules?: Partial<Record<ModuleId, number>>; // station modules built, by level
  rentPaid?: number;        // all the rent the Docking Ring has earned
  haulLog?: number;         // what the fleet earned yesterday
  bounty?: Bounty;          // the wanted pirate captain you are hunting
}

/** Something extra for flying to one port today. `value` is credits, or credits a crate for a buyer. */
export interface Extra { id: 'passenger' | 'buyer' | 'wreck' | 'voucher' | 'wind'; value: number; good?: GoodId; qty?: number }

export interface Bounty { name: string; port: PortId; strength: number; reward: number; rep: number; due: number }

export interface Hauler { id: number; type: number; from: PortId; to: PortId; good: GoodId; earned: number; log?: number[]; since?: number }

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

// ---------- Crew ----------
export const hasMate = (s: State, id: CrewId) => !!s.crew?.includes(id);
/** Seats open as you finish trips: one before the first launch, then more. */
export const seatsOpen = (s: State) => SEAT_TRIPS.slice(0, seatCount(isCareer(s))).filter(t => s.stats.trips >= t).length;
/** Trips until the next seat opens, or null when they are all open. */
export const nextSeatIn = (s: State) => { const n = SEAT_TRIPS.slice(0, seatCount(isCareer(s)))[seatsOpen(s)]; return n === undefined ? null : n - s.stats.trips; };
/** Who wants to join right now, if a seat is free. */
export const crewOffer = (s: State): CrewId[] => s.over || s.travel || daysLeft(s) < 2 || (s.crew?.length ?? 0) >= seatsOpen(s) ? [] : applicants(s.seed, s.crew ?? []);
export function hireMate(s: State, id: CrewId): boolean {
  if (!crewOffer(s).includes(id)) return false;
  (s.crew ??= []).push(id);
  if (id === 'agent') for (const c of [...(s.contracts ?? []), ...Object.values(s.offers ?? {}).flatMap(o => o!.list)]) c.reward = agentPay(c.reward);
  if (id === 'postman') s.docked = { ...s.docked, [s.port]: s.day };
  record(s);
  return true;
}
const agentPay = (n: number) => Math.round(n * 1.25 / 100) * 100;
const saleMult = (s: State, g: GoodId) => s.crew?.some(c => MATE[c].goods?.includes(g)) ? 1 + SALE_BONUS : 1;
/** The mate who makes this good sell for more, if you have one. */
export const sellerOf = (s: State, g: GoodId) => s.crew?.find(c => MATE[c].goods?.includes(g)) ?? null;
export const interestRate = (s: State) => hasMate(s, 'banker') ? 0 : INTEREST;
/** What the Mail Carrier earns for docking at a port on a given day: more as you get richer. */
export function mailPay(s: State, port: PortId, day = s.day): number {
  if (!hasMate(s, 'postman') || port === s.port || day - (s.docked?.[port] ?? -99) < POST_DAYS) return 0;
  return Math.max(3000, Math.round(score(s).total * 0.05 / 100) * 100);
}

const emptyStock = (): Stock => Object.fromEntries(GOOD_IDS.map(g => [g, 0])) as Stock;

// ---------- Which ports and goods exist in this game ----------
export const isCareer = (s: State) => s.mode === 'career';
const CORE_PORTS = PORTS.filter(p => !p.frontier), CORE_GOODS = GOODS.filter(g => !g.frontier);
/** Ports whose markets run in this game: every port in a Career, the original eight in a timed run. */
export const worldPorts = (s: State): Port[] => isCareer(s) ? PORTS : CORE_PORTS;
export const worldGoods = (s: State): Good[] => isCareer(s) ? GOODS : CORE_GOODS;
/** A frontier system opens at its reputation tier. */
export const isOpen = (s: State, p: PortId) => !PORT[p].frontier || (isCareer(s) && tier(s) >= PORT[p].frontier!);
/** Ports you can see on the map and fly to. */
export const openPorts = (s: State): Port[] => worldPorts(s).filter(p => isOpen(s, p.id));
/** Frontier goods join the markets once your first frontier system is open. */
export const tradeGoods = (s: State): Good[] => isCareer(s) && tier(s) >= 1 ? GOODS : CORE_GOODS;
export const tradable = (s: State, g: GoodId) => !GOOD[g].frontier || (isCareer(s) && tier(s) >= 1);
export const tier = (s: State) => repTier(s.rep ?? 0);
const perPort = (f: () => Stock) => Object.fromEntries(PORTS.map(p => [p.id, f()])) as Record<PortId, Stock>;

// ---------- Setup ----------
export function newGame(mode: ModeId, seed = (Math.random() * 2 ** 31) | 0): State {
  const s: State = {
    v: 2, mode, seed, rng: seed, day: 1, maxDays: MODES[mode].days, port: 'nova',
    cash: START_CASH, debt: START_DEBT, cargo: emptyStock(), paid: emptyStock(),
    hold: 0, engine: 0, shields: 0, warehouses: {},
    jitter: perPort(emptyStock), drift: perPort(emptyStock), pressure: perPort(emptyStock), prevRef: perPort(emptyStock),
    events: [], nextEventId: 1, seen: {}, travel: null, encounter: null, over: false,
    stats: { trips: 0, sold: 0, profit: 0, piratesBeaten: 0, bestSale: 0 },
  };
  if (mode === 'career') Object.assign(s, { rep: 0, ship: 0, fleet: [], goals: [], lastSeen: Date.now(), haulLog: 0 });
  for (const p of worldPorts(s)) for (const g of worldGoods(s)) {
    s.jitter[p.id][g.id] = 0.9 + rand(s) * 0.2;
    s.drift[p.id][g.id] = gauss(s) * 0.04;
  }
  for (const p of worldPorts(s)) for (const g of worldGoods(s)) s.prevRef[p.id][g.id] = refPrice(s, p.id, g.id);
  // Start with one rumour so the news feed has something to say on day 1.
  spawnEvent(s, 1);
  // Day-one price board: you start knowing every market, and it goes stale as days pass.
  for (const p of worldPorts(s)) record(s, p.id);
  s.history = [START_CASH - START_DEBT];
  s.visited = ['nova'];
  ensureOffers(s);
  ensureBoard(s);
  return s;
}

/** A Daily Run remembers the day it was started. */
export function newDaily(key = dailyKey()): State {
  return Object.assign(newGame('daily', dailySeed(key)), { dailyKey: key });
}
/** The day a Daily Run counts for. Saves from before the day was kept use today. */
export const dailyKeyOf = (s: State) => (s.mode === 'daily' ? s.dailyKey ?? dailyKey() : undefined);

/** Bring an older save up to date (new ports added in v1.1). */
export function migrate(s: State): State {
  queueMicrotask(() => { if (!s.travel && !s.over && !s.offers?.[s.port]) ensureOffers(s); });
  if (!s.travel && !s.over) ensureBoard(s);
  s.history ??= [];
  s.visited ??= [s.port];
  // v2.0 added goods: every stock gets the new keys (at zero)
  const fill = (x: Stock | undefined) => { if (x) for (const g of GOOD_IDS) x[g] ??= 0; };
  fill(s.cargo); fill(s.paid);
  for (const w of Object.values(s.warehouses)) fill(w);
  for (const k of ['jitter', 'drift', 'pressure', 'prevRef'] as const) for (const p of Object.values(s[k])) fill(p);
  for (const seen of Object.values(s.seen)) { fill(seen?.buy); fill(seen?.sell); }
  for (const p of worldPorts(s)) {
    if (s.jitter[p.id]) continue;
    s.jitter[p.id] = emptyStock(); s.drift[p.id] = emptyStock(); s.pressure[p.id] = emptyStock(); s.prevRef[p.id] = emptyStock();
    for (const g of worldGoods(s)) { s.jitter[p.id][g.id] = 0.9 + rand(s) * 0.2; s.drift[p.id][g.id] = gauss(s) * 0.04; }
    for (const g of worldGoods(s)) s.prevRef[p.id][g.id] = refPrice(s, p.id, g.id);
    record(s, p.id);
  }
  return s;
}

// ---------- Prices ----------
/** A Reporter makes the news move prices half as much again. */
export const newsMult = (s: State, m: number) => hasMate(s, 'reporter') ? Math.max(0.25, 1 + (m - 1) * 1.5) : m;
export function eventMult(s: State, port: PortId, g: GoodId, day = s.day): number {
  let m = 1;
  for (const e of s.events) {
    if (day < e.start || day > e.end) continue;
    if (e.good === g && (e.port === null || e.port === port)) m *= newsMult(s, e.mult);
    // a blockaded port cannot ship out what it makes, so it is scarce everywhere else
    else if (e.kind === 'blockade' && e.port !== port && PORT[e.port!].mult[g] < 0.7) m *= newsMult(s, e.mult);
    // a trade fair: every good at that port trades higher
    else if (e.kind === 'fair' && e.port === port) m *= newsMult(s, e.mult);
  }
  return m;
}
/** The market price before your own buying and selling pushes it around. */
export function refPrice(s: State, port: PortId, g: GoodId): number {
  return GOOD[g].base * PORT[port].mult[g] * s.jitter[port][g] * Math.exp(s.drift[port][g]) * eventMult(s, port, g);
}
/** A sold-out market will not sell you that good today; a market with no buyers will not buy it. */
export const activeEvent = (s: State, port: PortId, g: GoodId, kind: GameEvent['kind'], day = s.day) =>
  s.events.find(e => e.kind === kind && e.good === g && e.port === port && day >= e.start && day <= e.end);
export const canBuyHere = (s: State, g: GoodId, port: PortId = s.port) => tradable(s, g) && !activeEvent(s, port, g, 'soldout');
export const canSellHere = (s: State, g: GoodId, port: PortId = s.port) => tradable(s, g) && !activeEvent(s, port, g, 'nobuy');
/** Career: a blockaded port cannot be reached until the blockade lifts. */
export const blockade = (s: State, port: PortId, day = s.day) => s.events.find(e => e.kind === 'blockade' && e.port === port && day >= e.start && day <= e.end);
/** How much your own trading moves a price: gentle, so a normal order barely changes it. */
export const IMPACT = 0.1, DEPTH_MULT = 2;
const unit = (s: State, port: PortId, g: GoodId, pressure: number) => refPrice(s, port, g) * Math.exp(IMPACT * pressure);
const step = (g: GoodId) => 1 / (GOOD[g].depth * DEPTH_MULT);
const toBuy = (u: number) => Math.max(1, Math.ceil(u * 1.04));
const toSell = (u: number, bonus = 1) => Math.max(1, Math.floor(u * 0.94 * bonus));

export const buyPrice = (s: State, g: GoodId, port: PortId = s.port) => toBuy(unit(s, port, g, s.pressure[port][g]));
export const sellPrice = (s: State, g: GoodId, port: PortId = s.port) => toSell(unit(s, port, g, s.pressure[port][g]), saleMult(s, g));

/** Total cost of buying n units here. Each unit nudges the price up a little. */
export function quoteBuy(s: State, g: GoodId, n: number, port: PortId = s.port): number {
  let p = s.pressure[port][g], total = 0;
  for (let i = 0; i < n; i++) { total += toBuy(unit(s, port, g, p)); p += step(g); }
  return total;
}
/** Money from selling n units here. Each unit nudges the price down a little. */
export function quoteSell(s: State, g: GoodId, n: number, port: PortId = s.port): number {
  let p = s.pressure[port][g], total = 0;
  const bonus = saleMult(s, g);
  for (let i = 0; i < n; i++) { total += toSell(unit(s, port, g, p), bonus); p -= step(g); }
  return total;
}

/** How many crates a hold of this size takes, with a Packer aboard or not. */
export const packed = (s: State, hold: number) => hasMate(s, 'packer') ? Math.round(hold * 1.25) : hold;
export const holdCap = (s: State) => packed(s, isCareer(s) ? SHIPS[s.ship ?? 0].hold : HOLD_LEVELS[s.hold]);
/** Engine and shield tiers, counting a Career hull's own speed and armor. */
export const engineLvl = (s: State) => Math.max(0, Math.min(3, s.engine + (isCareer(s) ? SHIPS[s.ship ?? 0].speed : 0)));
export const shieldLvl = (s: State) => s.shields + (isCareer(s) ? SHIPS[s.ship ?? 0].armor : 0);
export const freighterCap = (s: State) => FREIGHTERS[s.freighter ?? 0].cap;
export const isBulk = (g: GoodId) => !!GOOD[g].bulk;
/** Crates riding in the freighter (food and ice only, as many as fit). */
export const freighterUsed = (s: State) => Math.min(freighterCap(s), GOOD_IDS.reduce((a, g) => a + (isBulk(g) ? s.cargo[g] : 0), 0));
/** Crates in your own ship's hold. */
export const holdUsed = (s: State) => GOOD_IDS.reduce((a, g) => a + s.cargo[g], 0) - freighterUsed(s);
/** Free space for a good: food and ice can also use the freighter. Without a good, your own hold only. */
export const holdFree = (s: State, g?: GoodId) => holdCap(s) - holdUsed(s) + (g && isBulk(g) ? freighterCap(s) - freighterUsed(s) : 0);
export const totalCargo = (s: State) => GOOD_IDS.reduce((a, g) => a + s.cargo[g], 0);

export function maxBuy(s: State, g: GoodId): number {
  if (!canBuyHere(s, g)) return 0;
  let n = 0, p = s.pressure[s.port][g], cost = 0;
  const free = holdFree(s, g);
  while (n < free) {
    const c = toBuy(unit(s, s.port, g, p));
    if (cost + c > s.cash) break;
    cost += c; n++; p += step(g);
  }
  return n;
}

export function buy(s: State, g: GoodId, n: number): boolean {
  n = Math.floor(n);
  if (n <= 0 || s.over || s.travel || !canBuyHere(s, g)) return false;
  if (n > holdFree(s, g)) return false;
  const cost = quoteBuy(s, g, n);
  if (cost > s.cash) return false;
  s.cash -= cost;
  s.paid[g] = (s.paid[g] * s.cargo[g] + cost) / (s.cargo[g] + n);
  s.cargo[g] += n;
  s.pressure[s.port][g] = Math.min(3, s.pressure[s.port][g] + n * step(g));
  record(s);
  return true;
}

export function sell(s: State, g: GoodId, n: number): number {
  n = Math.floor(Math.min(n, s.cargo[g]));
  if (n <= 0 || s.over || s.travel || !canSellHere(s, g)) return 0;
  const got = quoteSell(s, g, n);
  s.cash += got;
  const profit = got - Math.round(s.paid[g] * n);
  s.stats.profit += profit;
  s.stats.sold += n;
  s.stats.bestSale = Math.max(s.stats.bestSale, profit);
  if (profit > 0) gainRep(s, Math.min(6, 1 + Math.floor(Math.log10(Math.max(1, profit / 5000))))); // bigger deals, bigger name
  s.cargo[g] -= n;
  if (s.cargo[g] === 0) s.paid[g] = 0;
  s.pressure[s.port][g] = Math.max(-3, s.pressure[s.port][g] - n * step(g));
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
  cores: 'The big power plant at {p} went dark. They need Fusion Cores now!',
  relics: 'A space museum is opening at {p}. Collectors want Alien Relics!',
  tea: 'A tea ceremony craze at {p}! Plasma Tea is in demand.',
  silk: 'Fashion week at {p}! Star Silk is selling for a fortune.',
  chips: 'The computers at {p} melted. They need Quantum Chips!',
  pearls: 'A royal crown at {p} needs Void Pearls. Collectors are paying anything.',
};
const GLUT_TEXT: Record<GoodId, string> = {
  gum: 'A gum factory exploded at {p} (nobody hurt, very sticky). Meteor Gum is dirt cheap.',
  melon: 'Giant melon harvest at {p}. Moon Melons on clearance!',
  ice: 'A comet crashed near {p}. Comet Ice is basically free.',
  noodle: '{p} has way too many noodles. Space Noodle fire sale!',
  parts: 'Robot factory at {p} went into overdrive. Robot Parts are cheap!',
  crystal: 'New crystal cave found at {p}. Glow Crystals are cheap for now.',
  maps: 'A map maker at {p} printed a million Star Maps by mistake. Cheap maps!',
  cores: 'The forges at {p} made too many Fusion Cores. Cheap power for everyone!',
  relics: 'Diggers at {p} found a whole buried alien city. Relics are cheap there!',
  tea: '{p} brewed way too much Plasma Tea. Cheap tea for all!',
  silk: 'The silk spiders at {p} had a busy month. Star Silk is cheap.',
  chips: 'A chip printer at {p} got stuck on repeat. Quantum Chips are cheap!',
  pearls: 'Divers at {p} found a giant pearl bed. Void Pearls are cheap there.',
};
const BOOM_TEXT: Record<GoodId, string> = {
  gum: 'Meteor Gum is the hottest snack in the galaxy right now!',
  melon: 'A famous space chef says Moon Melons are the best. Prices up everywhere!',
  ice: 'Galaxy-wide slushie craze! Comet Ice is up everywhere.',
  noodle: 'A Space Noodles video went viral. Noodle prices up everywhere!',
  parts: 'Robot pets are trending. Robot Parts up all over the galaxy!',
  crystal: 'Glow Crystals are the new fashion. Prices up everywhere!',
  maps: 'Treasure hunt season! Star Maps are worth more everywhere.',
  cores: 'Everyone is building hover-cars. Fusion Cores are up galaxy-wide!',
  relics: 'A hit movie about alien explorers! Alien Relics are worth more everywhere.',
  tea: 'Plasma Tea is the galaxy\'s new favourite drink!',
  silk: 'Everyone wants Star Silk scarves. Prices up everywhere!',
  chips: 'A new robot brain needs Quantum Chips. Prices up galaxy-wide!',
  pearls: 'Void Pearls are the must-have jewel this season!',
};
const BUST_TEXT: Record<GoodId, string> = {
  gum: 'Scientists say Meteor Gum makes your teeth glow. Gum prices drop everywhere.',
  melon: 'Too many melons galaxy-wide. Moon Melon prices are falling.',
  ice: 'Cold snap across the galaxy. Nobody wants Comet Ice right now.',
  noodle: 'Everyone is on a noodle diet. Space Noodle prices down everywhere.',
  parts: 'Robots got a software update and stopped breaking. Robot Parts are down.',
  crystal: 'Fake crystals flood the markets. Glow Crystal prices are down.',
  maps: 'A free map app came out. Star Map prices drop everywhere.',
  cores: 'Solar sails are in fashion. Fusion Core prices dip everywhere.',
  relics: 'Experts say lots of relics are fakes. Relic prices wobble down.',
  tea: 'Doctors say too much Plasma Tea makes you glow. Tea prices dip.',
  silk: 'Synthetic silk floods the market. Star Silk prices drop.',
  chips: 'Quantum Chips got cheaper to make. Prices fall everywhere.',
  pearls: 'Fake Void Pearls are everywhere. Pearl prices wobble down.',
};

const SOLDOUT_TEXT = [
  'Sold out! Traders at {p} have no {g} left to sell, but they will pay extra for yours.',
  'Shelves are empty at {p}: nobody there is selling {g} today. Bring some and name your price.',
];
const NOBUY_TEXT = [
  'Warehouses at {p} are stuffed with {g}. Nobody there is buying any right now.',
  '{p} has a {g} ban this week (long story). You cannot sell it there.',
];
const RAID_TEXT = [
  'The Rusty Spoons pirate gang is prowling near {p}. Fly carefully!',
  'Pirate sightings around {p}! Space lanes there are dangerous.',
  'Captain Crumbbeard was spotted near {p}. Guard your cargo!',
];
const BLOCKADE_TEXT = [
  'Blockade! A pirate armada has sealed off {p}. No ships in or out, and what it makes is scarce everywhere.',
  'The Guild of Grumpy Tollkeepers has blockaded {p}. Nobody can dock there for a few days.',
];
const CALM_TEXT = [
  'Space Patrol is guarding the lanes around {p}. Safe travels!',
  'A shiny new patrol fleet arrived at {p}. Pirates are hiding.',
];

export function spawnEvent(s: State, minLead = 0) {
  const active = s.events.filter(e => e.end >= s.day);
  if (active.length >= 4) return;
  if (isCareer(s) && spawnFrontier(s, active, minLead)) return;
  const roll = rand(s);
  const kind: GameEvent['kind'] = isCareer(s) && tier(s) >= 1 && rand(s) < 0.1 ? 'blockade' : roll < 0.26 ? 'shortage' : roll < 0.46 ? 'glut' : roll < 0.57 ? 'boom' : roll < 0.65 ? 'bust' : roll < 0.75 ? 'soldout' : roll < 0.84 ? 'nobuy' : roll < 0.94 ? 'raid' : 'calm';
  const lane = kind === 'raid' || kind === 'calm' || kind === 'blockade';
  const good = lane ? null : pick(s, tradeGoods(s)).id;
  const ports = openPorts(s);
  const port = kind === 'boom' || kind === 'bust' ? null : pick(s, kind === 'blockade' ? ports.filter(p => p.id !== 'nova' && p.id !== s.port) : lane ? ports.filter(p => p.id !== 'rust') : ports).id;
  if (kind === 'blockade' && active.some(e => e.kind === 'blockade')) return;
  if (active.some(e => e.good === good && e.port === port)) return;
  const mult = kind === 'blockade' ? 1.35 : kind === 'soldout' ? 1.4 + rand(s) * 0.2 : kind === 'nobuy' ? 0.6 + rand(s) * 0.1 : kind === 'shortage' ? 1.5 + rand(s) * 0.3 : kind === 'glut' ? 0.58 + rand(s) * 0.12 : kind === 'boom' ? 1.25 + rand(s) * 0.15 : kind === 'bust' ? 0.74 + rand(s) * 0.08 : 1;
  const start = s.day + randInt(s, minLead, 2);
  const end = start + randInt(s, 2, 4);
  const tpl = lane
    ? pick(s, kind === 'raid' ? RAID_TEXT : kind === 'blockade' ? BLOCKADE_TEXT : CALM_TEXT)
    : kind === 'soldout' || kind === 'nobuy' ? pick(s, kind === 'soldout' ? SOLDOUT_TEXT : NOBUY_TEXT)
    : { shortage: SHORT_TEXT, glut: GLUT_TEXT, boom: BOOM_TEXT, bust: BUST_TEXT }[kind as 'shortage'][good!];
  const text = tpl.replace('{p}', port ? PORT[port].name : '').replace('{g}', good ? GOOD[good].name : '');
  s.events.push({ id: s.nextEventId++, kind, good, port, mult, start, end, text });
}

const FAIR_TEXT = [
  'The Frontier Trade Fair comes to {p}! Merchants pay extra for everything, and charge extra too.',
  'Founders\' Day at {p}: the whole station is shopping. Every price is up.',
  'A rich prospector threw a party at {p}. Everyone is buying everything!',
];
const CONVOY_TEXT = [
  'The Haulers\' Guild runs an escorted convoy through {p}. Haulers on its routes earn double.',
  'Free docking and an escort at {p} this week: hauler routes there pay twice as much.',
];
/** Career frontier events: trade fairs and guild convoys at open frontier ports. */
function spawnFrontier(s: State, active: GameEvent[], minLead: number): boolean {
  const front = openPorts(s).filter(p => p.frontier);
  if (!front.length || rand(s) > 0.22) return false;
  const kind: GameEvent['kind'] = rand(s) < 0.6 ? 'fair' : 'convoy';
  const port = pick(s, front).id;
  if (active.some(e => e.kind === kind) || active.some(e => e.port === port && (e.kind === 'blockade' || e.kind === 'fair' || e.kind === 'convoy'))) return false;
  const start = s.day + randInt(s, minLead, 2), end = start + randInt(s, 2, 4);
  const mult = kind === 'fair' ? 1.2 + rand(s) * 0.1 : 2;
  const text = pick(s, kind === 'fair' ? FAIR_TEXT : CONVOY_TEXT).replace('{p}', PORT[port].name);
  s.events.push({ id: s.nextEventId++, kind, good: null, port, mult, start, end, text });
  return true;
}

/** What a news item means for trading, in a few words: '💎 Glow Crystals at Halo Gardens: sell +60%, can't buy'. */
export function eventEffect(e: GameEvent, s?: State): string {
  const mult = s && e.kind !== 'convoy' ? newsMult(s, e.mult) : e.mult;
  const where = e.port ? PORT[e.port].name : 'every port';
  if (e.kind === 'raid') return `☠️ More pirates on trips to or from ${where}`;
  if (e.kind === 'calm') return `🛡️ No pirates around ${where}`;
  if (e.kind === 'fair') return `🎪 Every good at ${where} +${Math.round((mult - 1) * 100)}%: sell there`;
  if (e.kind === 'convoy') return `🚚 Hauler routes to or from ${where} earn ×${e.mult}`;
  if (e.kind === 'blockade') { const made = GOODS.filter(g => PORT[e.port!].mult[g.id] < 0.7).map(g => g.emoji).join(''); return `🚫 Can't fly to ${where} · its ${made} +${Math.round((mult - 1) * 100)}% elsewhere`; }
  const g = GOOD[e.good!], pct = Math.round((mult - 1) * 100);
  const move = `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`;
  if (e.kind === 'soldout') return `${g.emoji} ${g.name} at ${where}: can't buy · sells ${move}`;
  if (e.kind === 'nobuy') return `${g.emoji} ${g.name} at ${where}: can't sell there`;
  return `${g.emoji} ${g.name} at ${where}: prices ${move}`;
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
  for (const p of worldPorts(s)) for (const g of worldGoods(s)) s.prevRef[p.id][g.id] = refPrice(s, p.id, g.id);
  s.day++;
  // A Career has no last day, so Bort caps the daily interest (a runaway loan would never be paid back)
  if (s.debt > 0) s.debt += isCareer(s) ? Math.min(CAREER_INTEREST_CAP, Math.ceil(s.debt * interestRate(s))) : Math.ceil(s.debt * interestRate(s));
  payFreighter(s);
  for (const p of worldPorts(s)) for (const { id: g } of worldGoods(s)) {
    s.pressure[p.id][g] *= 0.55;
    if (Math.abs(s.pressure[p.id][g]) < 0.01) s.pressure[p.id][g] = 0;
    s.drift[p.id][g] = s.drift[p.id][g] * 0.8 + gauss(s) * p.volatility * 0.45;
    s.drift[p.id][g] = Math.max(-0.2, Math.min(0.2, s.drift[p.id][g]));
  }
  if (isCareer(s)) { s.haulLog = runFleet(s, 1); payRent(s, 1); expireBounty(s); }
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
/** The basic trip length with standard engines, 1 to 5 days. */
export const baseDays = (from: PortId, to: PortId) => Math.max(1, Math.round(distance(from, to) / 20));
export function travelDays(s: State, to: PortId, from: PortId = s.port): number {
  if (to === from) return 0;
  const days = ENGINE_DAYS[engineLvl(s)][Math.min(5, baseDays(from, to)) - 1];
  const sail = days >= 3 && hasMate(s, 'navigator') ? days - 1 : days;
  return from === s.port && sail > 1 && extraTo(s, to)?.id === 'wind' ? sail - 1 : sail;
}
export function canTravel(s: State, to: PortId) {
  return !s.over && !s.travel && to !== s.port && travelDays(s, to) <= daysLeft(s) && isOpen(s, to) && !blockade(s, to);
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
  return Math.min(0.6, 0.08 + (portDanger(s, from) + portDanger(s, to)) * 0.6 + 0.03 * d);
}
export function dangerLabel(s: State, to: PortId): 'Low' | 'Medium' | 'High' {
  const pirates = (portDanger(s, s.port) + portDanger(s, to)) / 2 * ((s.decoys ?? 0) ? 0.5 : 1);
  return pirates >= 0.17 ? 'High' : pirates >= 0.1 ? 'Medium' : 'Low';
}

/** Fees and interest that pile up during a trip, so the map can show the real cost of going. */
export function tripCosts(s: State, to: PortId) {
  const days = travelDays(s, to);
  const fee = FREIGHTERS[s.freighter ?? 0].perDay * days;
  const interest = isCareer(s) ? Math.min(CAREER_INTEREST_CAP * days, Math.round(s.debt * (Math.pow(1 + interestRate(s), days) - 1))) : Math.round(s.debt * (Math.pow(1 + interestRate(s), days) - 1));
  return { days, fee, interest };
}

/** Leave port. Days pass, then maybe something happens on the way. Call arrive() once the encounter is settled. */
export function depart(s: State, to: PortId): Encounter | null {
  if (!canTravel(s, to)) return null;
  const days = travelDays(s, to), extra = extraTo(s, to);
  s.travel = { from: s.port, to, days, ...(extra ? { extra } : {}) };
  s.voucher = undefined;
  for (let i = 0; i < days; i++) advanceDay(s);
  s.encounter = rollEncounter(s, to);
  return s.encounter;
}

/** A cash reward that keeps up with you: it grows with the day and with what you are worth. */
function purse(s: State, lo: number, hi: number): number {
  return Math.round(randInt(s, lo, hi) * MONEY * Math.max(1 + s.day / 12, score(s).total / 100000) / 100) * 100;
}
const num = (n: number) => Math.round(n).toLocaleString('en-US');

function rollEncounter(s: State, to: PortId): Encounter | null {
  const from = s.travel!.from;
  // the wanted captain lurks on the lanes around their port
  const b = s.bounty;
  if (b && s.day <= b.due && (b.port === from || b.port === to) && rand(s) < 0.55) return { kind: 'pirates', strength: b.strength, boss: b.name };
  const x = s.travel!.extra;
  if (x?.id === 'wreck') return { kind: 'derelict', good: x.good!, qty: x.qty!, cash: x.value };
  if (rand(s) >= tripRisk(s, to, from)) return null;
  const danger = (portDanger(s, from) + portDanger(s, to)) / 2;
  // Early grace: pirates are rarer in the first days, while the ship has no upgrades.
  const early = s.day <= 6 ? 0.5 : 1;
  const wPirate = (1.1 + danger * 8 + (s.freighter ?? 0) * 0.35) * ((s.decoys ?? 0) ? 0.35 : 1) * early * patrolMult(s), wStorm = 1.4, wCrate = 1, wTrader = 0.9;
  const wDerelict = 0.9, wDistress = 0.6, wRocks = 0.9, wWhale = 0.4;
  let r = rand(s) * (wPirate + wStorm + wCrate + wTrader + wDerelict + wDistress + wRocks + wWhale);
  const loaded = totalCargo(s) > 0 || s.cash > 200 * MONEY;
  if ((r -= wPirate) < 0) return loaded ? { kind: 'pirates', strength: Math.min(s.day <= 6 ? 2 : 4, 1 + Math.floor(rand(s) * 2 + danger * 6 + s.day / 25)) } : null;
  if ((r -= wStorm) < 0) return totalCargo(s) > 0 ? { kind: 'storm' } : null;
  if ((r -= wDerelict) < 0) {
    const g = pick(s, GOODS.slice(2, 7)).id;
    return { kind: 'derelict', good: g, qty: Math.max(2, Math.round(randInt(s, 6, 14) * 900 / Math.max(900, GOOD[g].base))), cash: purse(s, 200, 600) };
  }
  if ((r -= wDistress) < 0) return daysLeft(s) >= 1 ? { kind: 'distress', reward: purse(s, 350, 800) } : null;
  if ((r -= wWhale) < 0) return daysLeft(s) >= 1 ? { kind: 'whale', reward: purse(s, 300, 900) } : null;
  if ((r -= wRocks) < 0) return { kind: 'asteroids', ore: purse(s, 200, 500) };
  if ((r -= wCrate) < 0) {
    const g = pick(s, GOODS.slice(0, 6)).id;
    const qty = Math.min(holdFree(s, g), randInt(s, 3, 10) * (g === 'crystal' ? 1 : g === 'parts' ? 2 : 4));
    return { kind: 'crate', good: g, qty: Math.max(0, Math.round(qty / (g === 'crystal' ? 3 : 1))), cash: randInt(s, 60, 220) * MONEY };
  }
  const g = pick(s, tradeGoods(s)).id;
  const price = Math.max(1, Math.round(GOOD[g].base * (0.5 + rand(s) * 0.15)));
  const qty = Math.max(1, Math.round(randInt(s, 4, 12) * (900 / Math.max(900, GOOD[g].base)) * 3));
  return { kind: 'trader', good: g, qty: Math.min(qty, 40), price };
}

export interface Choice { id: string; label: string; detail: string; odds?: number; disabled?: boolean }

export function encounterChoices(s: State): Choice[] {
  const e = s.encounter;
  if (!e) return [];
  switch (e.kind) {
    case 'pirates': {
      const flee = fleeOdds(s, e.strength), fight = fightOdds(s, e.strength);
      const hasCargo = spareCargo(s) > 0 && !e.boss;
      if (hasMate(s, 'expirate') && !e.boss) return [{ id: 'friends', label: 'Say hello', detail: `Your Ex-Pirate used to fly with them. They let you pass and share about ${num(friendLoot(s))} credits of loot.` }];
      return [
        { id: 'pay', label: 'Pay them off', detail: hasCargo ? `Hand over a fifth of your cargo. Safe.${spareCargo(s) < totalCargo(s) ? ' Goods for your contracts are kept.' : ''}` : `Hand over ${num(Math.min(s.cash, payCash(s)))} credits. Safe.${e.boss ? ' The hunt goes on.' : ''}` },
        { id: 'flee', label: 'Hit the boosters', detail: 'Escape cleanly, or lose about a third of your cargo. Engines help.', odds: flee },
        { id: 'fight', label: 'Fight back', detail: `Win loot${e.boss ? ' and the bounty' : ''}, or lose about a third of your cargo and pay about ${num(repairFee(s))} for repairs. Shields help.`, odds: fight },
      ];
    }
    case 'storm': {
      const lossPct = Math.round(stormLoss(s) * 100);
      return [
        { id: 'push', label: 'Push through', detail: lossPct ? `Each crate has a ${lossPct}% chance to fly away. Shields help.` : 'Your Navigator knows the calm spots. No crates lost.' },
        { id: 'around', label: 'Go around', detail: 'Safe, but it costs 1 extra day.', disabled: daysLeft(s) < 1 },
      ];
    }
    case 'crate':
      return [{ id: 'grab', label: 'Grab it!', detail: e.qty > 0 ? `${e.qty} ${GOOD[e.good].name} + ${num(e.cash)} credits` : `${num(e.cash)} credits (no room for the cargo)` }];
    case 'trader': {
      const n = Math.min(e.qty, holdFree(s, e.good), Math.floor(s.cash / e.price));
      return [
        { id: 'deal', label: n > 0 ? `Buy ${n} for ${num(n * e.price)}` : 'Buy', detail: n > 0 ? `${num(e.price)} each (normally about ${num(GOOD[e.good].base)}).${n < e.qty ? ` That's all you can ${holdFree(s, e.good) < e.qty ? 'fit' : 'afford'}.` : ''}` : holdFree(s, e.good) <= 0 ? 'Your hold is full, so there is no room for it.' : `Not enough credits (${num(e.price)} each).`, disabled: n <= 0 },
        { id: 'pass', label: 'No thanks', detail: 'Keep flying.' },
      ];
    }
    case 'derelict':
      return [
        { id: 'board', label: 'Board it', detail: `${holdFree(s, e.good) > 0 ? `Maybe ${Math.min(e.qty, holdFree(s, e.good))} ${GOOD[e.good].name} and credits inside` : 'Credits inside (your hold is too full for cargo)'}. Something might still be living in there…`, odds: boardOdds(s) },
        { id: 'salvage', label: 'Salvage the hull', detail: 'Strip some scrap from the outside. Small but safe.' },
        { id: 'leave', label: 'Leave it', detail: 'Creepy. Keep flying.' },
      ];
    case 'distress':
      return [
        { id: 'help', label: 'Tow them to safety', detail: `Costs 1 extra day. They promise a ${num(e.reward)} credit reward.`, disabled: daysLeft(s) < 1 },
        { id: 'ignore', label: 'Fly on', detail: 'Someone else will help… probably.' },
      ];
    case 'whale':
      return [
        { id: 'follow', label: 'Follow the whale', detail: `Costs 1 extra day. It leads you to stardust worth ${num(e.reward)} credits.`, disabled: daysLeft(s) < 1 },
        { id: 'wave', label: 'Wave and fly on', detail: 'Watch it glide away. Nothing lost.' },
      ];
    case 'asteroids': {
      const lossPct = Math.round(rockLoss(s) * 100);
      return [
        { id: 'thread', label: 'Thread the needle', detail: `Grab glowing ore worth about ${num(e.ore)} credits. If you clip a rock, lose ${lossPct}% of your cargo. Engines help.`, odds: rockOdds(s) },
        { id: 'around', label: 'Fly around', detail: 'Safe, but it costs 1 extra day.', disabled: daysLeft(s) < 1 },
      ];
    }
  }
}

const friendLoot = (s: State) => Math.round(280 * MONEY * Math.max(1 + s.day / 12, score(s).total / 100000) / 100) * 100;
export const fleeOdds = (s: State, str: number) => clamp(0.32 + 0.17 * engineLvl(s) + 0.2 * level(s, 'afterburner') - 0.06 * (str - 1), 0.1, 0.92);
export const fightOdds = (s: State, str: number) => clamp(0.27 + 0.2 * shieldLvl(s) + 0.22 * level(s, 'turret') + (hasMate(s, 'gunner') ? 0.3 : 0) - 0.07 * (str - 1), 0.15, 0.92);
export const boardOdds = (s: State) => clamp(0.6 + 0.08 * shieldLvl(s) + 0.15 * level(s, 'scanner'), 0.1, 0.92);
export const rockOdds = (s: State) => clamp(0.45 + 0.13 * engineLvl(s) + 0.18 * level(s, 'afterburner'), 0.1, 0.95);
const rockLoss = (s: State) => totalCargo(s) ? 0.2 : 0;
export const stormLoss = (s: State) => hasMate(s, 'navigator') ? 0 : Math.max(0.03, 0.28 - 0.08 * shieldLvl(s));
const payCash = (s: State) => {
  const base = Math.max(50 * MONEY, Math.round(s.cash * 0.12)), e = s.encounter;
  // a wanted captain takes a toll, never more than 40% of the bounty on their head
  return e?.kind === 'pirates' && e.boss && s.bounty?.name === e.boss ? Math.min(base, Math.round(s.bounty.reward * BOSS_TOLL)) : base;
};
export const BOSS_TOLL = 0.4, CAREER_REPAIR_CAP = 120000;
/** Repairs after a lost fight: 8% of your credits, capped in a Career so a late-game loss stings but never ruins you. */
export const repairFee = (s: State) => Math.min(s.cash, Math.round(s.cash * 0.08), isCareer(s) ? CAREER_REPAIR_CAP : Infinity);
function clamp(v: number, a: number, b: number) { return Math.max(a, Math.min(b, v)); }

/** Lose a share of the whole cargo. Part-crates carry over from good to good (cheapest first), so a small,
 *  expensive load is not rounded up into losing far more than the share. */
/** Crates of a good your accepted contracts still need (kept safe when you pay pirates off). */
export const jobCargo = (s: State, g: GoodId) => Math.min(s.cargo[g], (s.contracts ?? []).filter(c => c.good === g).reduce((a, c) => a + c.qty, 0));
export const spareCargo = (s: State) => GOOD_IDS.reduce((a, g) => a + s.cargo[g] - jobCargo(s, g), 0);
export function loseCargo(s: State, frac: number, keepJobs = false): string[] {
  const lost: string[] = [];
  let carry = 0;
  for (const g of GOOD_IDS) {
    const free = s.cargo[g] - (keepJobs ? jobCargo(s, g) : 0);
    carry += free * frac;
    const n = Math.min(free, Math.floor(carry + 1e-9));
    if (n <= 0) continue;
    carry -= n;
    s.cargo[g] -= n; lost.push(`${n} ${GOOD[g].name}`);
    if (!s.cargo[g]) s.paid[g] = 0;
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
      if (choice === 'friends') {
        const loot = friendLoot(s);
        s.cash += loot;
        out = { good: true, title: 'Old friends!', text: `They wave you through and toss over ${num(loot)} credits of loot.` };
      } else if (choice === 'pay') {
        if (spareCargo(s) > 0 && !e.boss) {
          const lost = loseCargo(s, 0.2, true); // they leave the goods your contracts need
          if (!lost.length) { const p = Math.min(s.cash, payCash(s)); s.cash -= p; lost.push(`${num(p)} credits`); }
          out = { good: false, title: 'Paid off', text: `The pirates grab ${lost.join(', ')} and wave goodbye.` };
        } else {
          const p = Math.min(s.cash, payCash(s));
          s.cash -= p;
          out = { good: false, title: 'Paid off', text: `You hand over ${num(p)} credits. The pirates zoom away.` };
        }
      } else if (choice === 'flee') {
        if (rand(s) < fleeOdds(s, e.strength)) out = { good: true, title: 'Got away!', text: 'Your boosters roar and the pirates eat your space dust.' };
        else {
          const lost = loseCargo(s, 0.3);
          if (!lost.length) { const p = Math.min(s.cash, payCash(s)); s.cash -= p; lost.push(`${num(p)} credits`); }
          out = { good: false, title: 'Caught!', text: `They catch up and take ${lost.join(', ')}.` };
        }
      } else {
        if (rand(s) < fightOdds(s, e.strength)) {
          const loot = Math.round(purse(s, 150, 420) * (0.8 + e.strength * 0.25) * (hasMate(s, 'gunner') ? 2 : 1));
          s.cash += loot;
          s.stats.piratesBeaten++;
          gainRep(s, 3);
          out = { good: true, title: 'Victory!', text: `The pirates flee and drop ${num(loot)} credits of loot.` };
          if (e.boss && s.bounty?.name === e.boss) {
            const b = s.bounty;
            s.cash += b.reward; gainRep(s, b.rep);
            s.stats.bounties = (s.stats.bounties ?? 0) + 1;
            s.bounty = undefined;
            out = { good: true, title: 'Bounty collected!', text: `${b.name} surrenders! The Patrol pays the ${num(b.reward)} credit bounty, plus ${num(loot)} credits of loot, and every port hears about it (+${b.rep} reputation).` };
          }
        } else {
          const lost = loseCargo(s, 0.35);
          const fee = repairFee(s);
          s.cash -= fee;
          out = { good: false, title: 'Defeated', text: `They take ${lost.length ? lost.join(', ') : 'nothing'}, and repairs cost ${num(fee)} credits.` };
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
      const n = Math.min(e.qty, holdFree(s, e.good));
      addCargo(s, e.good, n, 0);
      s.cash += e.cash;
      out = { good: true, title: 'Lucky find!', text: n > 0 ? `You pull in ${n} ${GOOD[e.good].name} and ${num(e.cash)} credits.` : `You grab ${num(e.cash)} credits.` };
      break;
    }
    case 'trader': {
      if (choice === 'deal') {
        const n = Math.min(e.qty, holdFree(s, e.good), Math.floor(s.cash / e.price));
        s.cash -= n * e.price;
        addCargo(s, e.good, n, e.price);
        out = { good: true, title: 'Deal!', text: `You load ${n} ${GOOD[e.good].name} for ${num(n * e.price)} credits.` };
      } else out = { good: true, title: 'No deal', text: 'The trader shrugs and drifts off.' };
      break;
    }
    case 'derelict': {
      if (choice === 'board') {
        if (rand(s) < boardOdds(s)) {
          const n = Math.min(e.qty, holdFree(s, e.good));
          addCargo(s, e.good, n, 0);
          s.cash += e.cash;
          s.stats.salvaged = (s.stats.salvaged ?? 0) + 1;
          out = { good: true, title: 'Treasure!', text: `The old ship is full of loot: ${n ? `${n} ${GOOD[e.good].name} and ` : ''}${num(e.cash)} credits.` };
        } else {
          const fee = Math.min(s.cash, Math.round(120 * MONEY + s.cash * 0.08));
          s.cash -= fee;
          out = { good: false, title: 'Space slugs!', text: `A nest of slimy space slugs chews through your wiring. Repairs cost ${num(fee)} credits.` };
        }
      } else if (choice === 'salvage') {
        const c = Math.round(e.cash * 0.3);
        s.cash += c;
        out = { good: true, title: 'Scrap collected', text: `You pull off some shiny panels and sell them for ${num(c)} credits.` };
      } else out = { good: true, title: 'Spooky', text: 'You leave the derelict drifting in the dark.' };
      break;
    }
    case 'distress': {
      if (choice === 'help') {
        advanceDay(s);
        if (s.travel) s.travel.days++;
        s.cash += e.reward;
        s.stats.helped = (s.stats.helped ?? 0) + 1;
        gainRep(s, 5);
        out = { good: true, title: 'Hero of the lanes!', text: `You tow the stranded space taxi home. The grateful passengers pay you ${num(e.reward)} credits.` };
      } else out = { good: true, title: 'Flying on', text: 'You hope somebody else picks them up.' };
      break;
    }
    case 'whale': {
      if (choice === 'follow') {
        advanceDay(s);
        if (s.travel) s.travel.days++;
        s.cash += e.reward;
        out = { good: true, title: 'Whale song!', text: `The space whale sings you to a shimmering nebula. You scoop up stardust worth ${num(e.reward)} credits.` };
      } else out = { good: true, title: 'Bye, whale!', text: 'The big friendly whale blows a bubble and drifts off.' };
      break;
    }
    case 'asteroids': {
      if (choice === 'thread') {
        if (rand(s) < rockOdds(s)) {
          s.cash += e.ore;
          out = { good: true, title: 'Nailed it!', text: `You zip between the rocks and scoop up ore worth ${num(e.ore)} credits.` };
        } else {
          const lost = loseCargo(s, rockLoss(s));
          out = { good: false, title: 'Bonk!', text: lost.length ? `A rock clips your hold and ${lost.join(', ')} spill into space.` : 'You clip a rock, but no crates fall out. Lucky!' };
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
  const mail = mailPay(s, s.travel.to), x = s.travel.extra;
  if (hasMate(s, 'postman')) s.docked = { ...s.docked, [s.travel.from]: s.day, [s.travel.to]: s.day };
  s.port = s.travel.to;
  s.travel = null;
  s.stats.trips++;
  if (mail) { s.cash += mail; (s.notes ??= []).push(`📮 Mail delivered: +${num(mail)}`); }
  if (!(s.visited ??= []).includes(s.port)) s.visited.push(s.port);
  if (x?.id === 'passenger') { s.cash += x.value; (s.notes ??= []).push(`⭐ Your passenger pays <b>+${num(x.value)}</b>`); }
  if (x?.id === 'buyer') {
    const n = Math.min(x.qty!, s.cargo[x.good!] - jobCargo(s, x.good!));
    if (n > 0) { s.cash += n * x.value; (s.notes ??= []).push(`⭐ ${GOOD[x.good!].emoji} The buyer adds <b>+${num(n * x.value)}</b> for your ${n} crates. Now sell them!`); }
  }
  if (x?.id === 'voucher') { s.voucher = s.port; (s.notes ??= []).push('⭐ 🎟️ One upgrade here is <b>40% off</b> until you leave'); }
  record(s);
  ensureOffers(s);
  ensureBoard(s);
}

export function wait(s: State): boolean {
  if (s.over || s.travel || daysLeft(s) < 1) return false;
  advanceDay(s);
  record(s);
  ensureOffers(s);
  ensureBoard(s);
  return true;
}

// ---------- Delivery contracts ----------
export const MAX_CONTRACTS = 4;
export const CAREER_INTEREST_CAP = 2000;
/** A Career captain with a name can carry more jobs: one more slot every two reputation tiers. */
export const maxContracts = (s: State) => MAX_CONTRACTS + (isCareer(s) ? Math.floor(tier(s) / 2) : 0) + (hasMate(s, 'agent') ? 1 : 0);

/** Each port posts up to three fresh jobs a day. Generated on arrival and after waiting, from the run's seeded RNG. */
export function ensureOffers(s: State) {
  s.offers ??= {};
  const cur = s.offers[s.port];
  if (cur && cur.day === s.day) return;
  const list: Contract[] = [];
  // Jobs grow with you: the budget follows your net worth, and food and ice jobs can be bulk orders
  // bigger than your own hold (that's what a hired freighter is for).
  const worth = Math.max(0, score(s).total);
  for (let tries = 0; tries < 12 && list.length < 3; tries++) {
    const to = pick(s, openPorts(s).filter(p => p.id !== s.port)).id;
    const g = pick(s, tradeGoods(s)).id;
    const days = travelDays(s, to);
    const due = s.day + days * 2 + 2;
    if (due > s.maxDays || list.some(c => c.to === to && c.good === g)) continue;
    const budget = Math.max(9000 * (1 + s.day / 8), worth * 0.3) * (0.6 + rand(s) * 0.8);
    const room = Math.round((holdCap(s) + (isBulk(g) ? Math.max(freighterCap(s), 250) : 0)) * 0.8);
    const qty = Math.max(2, Math.min(room, Math.round(budget / GOOD[g].base)));
    if (qty * GOOD[g].base > Math.max(worth, 15000) * 3) continue; // no relic jobs for a brand-new captain
    // Paid like selling at a port that really wants it (or better, if this one does), plus a bit for the trip.
    const value = GOOD[g].base * Math.max(PORT[to].mult[g], 1.3) * qty;
    const reward = Math.round((value * 1.15 * (1 + 0.08 * tier(s)) + 120 * MONEY * days) / 100) * 100; // a good name gets better pay
    list.push({ id: (s.nextContractId = (s.nextContractId ?? 1) + 1), good: g, qty, from: s.port, to, reward: hasMate(s, 'agent') ? agentPay(reward) : reward, due });
  }
  s.offers[s.port] = { day: s.day, list };
}
export const offersHere = (s: State) => {
  const o = s.offers?.[s.port];
  return o && o.day === s.day ? o.list : [];
};
export function acceptContract(s: State, id: number): boolean {
  const list = offersHere(s), c = list.find(x => x.id === id);
  if (!c || (s.contracts?.length ?? 0) >= maxContracts(s) || s.travel || s.over) return false;
  (s.contracts ??= []).push(c);
  list.splice(list.indexOf(c), 1);
  return true;
}
/** You can deliver from your hold, your freighter, or your warehouse at that port. */
export const deliverable = (s: State, c: Contract) => s.cargo[c.good] + (c.to === s.port ? s.warehouses[s.port]?.[c.good] ?? 0 : 0);
export const canDeliver = (s: State, c: Contract) => !s.travel && c.to === s.port && deliverable(s, c) >= c.qty && s.day <= c.due;
export function deliver(s: State, id: number): number {
  const c = s.contracts?.find(x => x.id === id);
  if (!c || !canDeliver(s, c)) return 0;
  const fromHold = Math.min(s.cargo[c.good], c.qty);
  s.cargo[c.good] -= fromHold;
  if (fromHold < c.qty) s.warehouses[s.port]![c.good] -= c.qty - fromHold;
  if (!s.cargo[c.good]) s.paid[c.good] = 0;
  s.cash += c.reward;
  s.stats.delivered = (s.stats.delivered ?? 0) + 1;
  gainRep(s, 6 + 2 * tier(s));
  s.contracts = s.contracts!.filter(x => x !== c);
  return c.reward;
}
export function abandonContract(s: State, id: number) {
  if (s.contracts?.some(x => x.id === id)) gainRep(s, -2);
  s.contracts = (s.contracts ?? []).filter(x => x.id !== id);
}
function expireContracts(s: State) {
  if (!s.contracts?.length) return;
  const late = s.contracts.filter(c => s.day > c.due);
  if (!late.length) return;
  s.contracts = s.contracts.filter(c => s.day <= c.due);
  gainRep(s, -4 * late.length);
  (s.expired ??= []).push(...late.map(c => `${c.qty} ${GOOD[c.good].name} to ${PORT[c.to].name}`));
}

// ---------- Trips on offer ----------
// Each day a port puts up three trips: the best plain haul, and two others that pay less for the cargo but come with
// something extra. What an extra is worth is set so the best haul wins only about half the time.
export const VOUCHER_OFF = 0.4;
export const extraTo = (s: State, to: PortId): Extra | undefined =>
  s.board && s.board.port === s.port && s.board.day === s.day ? s.board.list.find(t => t.to === to)?.extra : undefined;

export interface Load { good: GoodId | null; n: number; cost: number; profit: number }
/** The best single load from here to a port, at the prices you know. */
export function bestLoad(s: State, to: PortId): Load {
  let best: Load = { good: null, n: 0, cost: 0, profit: 0 };
  const day = s.day + travelDays(s, to), scan = !!level(s, 'scanner'), x = extraTo(s, to);
  for (const { id: g } of tradeGoods(s)) {
    if (!canSellHere(s, g, to)) continue;
    const n = maxBuy(s, g);
    if (!n) continue;
    const cost = quoteBuy(s, g, n), bonus = x?.id === 'buyer' && x.good === g ? x.value * Math.min(n, x.qty!) : 0;
    const profit = Math.round(quoteSell(s, g, n, to) * (scan ? forecastRatio(s, to, g, day) : 1) + bonus - cost);
    if (profit > best.profit) best = { good: g, n, cost, profit };
  }
  return best;
}
/** What the cargo you already carry would make at a port, against what you paid. Contract goods don't count. */
export function carriedProfit(s: State, to: PortId): number {
  const day = s.day + travelDays(s, to), scan = !!level(s, 'scanner'), x = extraTo(s, to);
  let sum = 0;
  for (const g of GOOD_IDS) {
    const n = s.cargo[g] - jobCargo(s, g);
    if (n > 0 && canSellHere(s, g, to)) sum += quoteSell(s, g, n, to) * (scan ? forecastRatio(s, to, g, day) : 1) - s.paid[g] * n + (x?.id === 'buyer' && x.good === g ? x.value * Math.min(n, x.qty!) : 0);
  }
  return Math.round(sum);
}
/** Goods you could sell here right now, leaving contract goods alone. */
export const sellableHere = (s: State) => GOOD_IDS.map(g => ({ good: g, n: s.cargo[g] - jobCargo(s, g) })).filter(x => x.n > 0 && canSellHere(s, x.good));
/** Sells all of it at once. Returns what came in and the profit. */
export function sellAll(s: State): { got: number; profit: number } {
  const before = s.stats.profit;
  const got = sellableHere(s).reduce((a, x) => a + sell(s, x.good, x.n), 0);
  return { got, profit: s.stats.profit - before };
}

/** Puts up today's trips. Uses its own random numbers, so prices and news stay the same for everyone on a seed. */
export function ensureBoard(s: State) {
  if (s.board?.port === s.port && s.board.day === s.day) return;
  s.board = undefined;
  if (s.over || s.travel) return;
  // plan with the cargo sold, which is the usual first thing to do in port
  const t: State = structuredClone(s);
  sellAll(t);
  const trips = openPorts(t).filter(p => canTravel(t, p.id)).map(p => {
    const load = bestLoad(t, p.id), days = travelDays(t, p.id);
    return { to: p.id, days, load, perDay: load.profit / days };
  }).sort((a, b) => b.perDay - a.perDay);
  if (!trips.length) return;
  let r = (s.seed ^ Math.imul(s.day + 1, 0x9e3779b1) ^ Math.imul(PORTS.findIndex(p => p.id === s.port) + 1, 0x85ebca6b)) | 0;
  const rnd = () => { r = (r + 0x6d2b79f5) | 0; let x = Math.imul(r ^ (r >>> 15), r | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const top = trips[0], list: { to: PortId; extra?: Extra }[] = [{ to: top.to }];
  const rest = trips.slice(1), used = new Set<Extra['id']>();
  // a different good or a different length first, so the three don't look alike
  const unlike = rest.filter(x => x.load.good !== top.load.good || x.days !== top.days);
  while (list.length < 3 && rest.length) {
    const from = unlike.filter(x => rest.includes(x)), pool = from.length ? from : rest;
    const trip = pool[Math.floor(rnd() * Math.min(4, pool.length))];
    rest.splice(rest.indexOf(trip), 1);
    // enough to land somewhere between clearly worse and clearly better than the best haul, but never more than that haul
    const most = Math.max(4000, top.load.profit);
    const gap = Math.min(most, Math.max(most * 0.2, top.perDay * trip.days * (0.45 + rnd() * 0.75) - trip.load.profit));
    const round = (n: number) => { const k = n >= 1e5 ? 1000 : n >= 1e4 ? 100 : 50; return Math.max(k, Math.round(n / k) * k); };
    const can: Extra[] = [{ id: 'passenger', value: round(gap) }];
    if (trip.load.good) can.push({ id: 'buyer', good: trip.load.good, qty: trip.load.n, value: Math.max(1, Math.round(gap / trip.load.n)) });
    // the wreck pays half as much again, because boarding can fail
    can.push({ id: 'wreck', value: round(gap * 1.5), good: 'parts', qty: 2 });
    if (trip.days > 1 && top.perDay * (trip.days - 1) * 0.6 < trip.load.profit) can.push({ id: 'wind', value: 1 });
    if (PORT[trip.to].shipyard) {
      const saves = (['hold', 'engine', 'shields', 'turret', 'afterburner'] as UpgradeId[]).filter(u => !(u === 'hold' && isCareer(s)) && !upgradeLocked(t, u))
        .map(u => upgradeCost({ ...t, voucher: undefined }, u) ?? Infinity).filter(c => c * (1 - VOUCHER_OFF) < t.cash + trip.load.profit).map(c => c * VOUCHER_OFF);
      if (saves.some(v => v > gap * 0.5)) can.push({ id: 'voucher', value: VOUCHER_OFF });
    }
    const fresh = can.filter(x => !used.has(x.id)), extra = fresh[Math.floor(rnd() * fresh.length)];
    used.add(extra.id);
    list.push({ to: trip.to, extra });
  }
  s.board = { port: s.port, day: s.day, list };
}

// ---------- Bulk Freighter ----------
/** Hire (or swap to) a freighter at any port with a bank. It costs a daily fee, paid each morning. */
export function hireFreighter(s: State, lvl: number): boolean {
  if (s.travel || s.over || !PORT[s.port].bank || lvl < 0 || lvl >= FREIGHTERS.length || lvl === (s.freighter ?? 0)) return false;
  const old = s.freighter ?? 0;
  s.freighter = lvl;
  if (holdFree(s) < 0) { s.freighter = old; return false; } // the cargo it carries would not fit
  return true;
}
export const canDismiss = (s: State) => { const old = s.freighter ?? 0; s.freighter = 0; const ok = holdFree(s) >= 0; s.freighter = old; return ok; };
function payFreighter(s: State) {
  const fee = FREIGHTERS[s.freighter ?? 0].perDay;
  if (!fee) return;
  const fromCash = Math.min(s.cash, fee);
  s.cash -= fromCash;
  s.debt += fee - fromCash; // short on cash: the fee goes on your loan
  if (fee > fromCash) (s.notes ??= []).push(`🚛 Not enough credits for the freighter fee: ${(fee - fromCash).toLocaleString('en-US')} went on your loan.`);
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
/** Shipyard prices, with a Mechanic aboard or not. */
export const yardPrice = (s: State, c: number) => hasMate(s, 'mechanic') ? Math.round(c * 0.7) : c;
export function upgradeCost(s: State, u: UpgradeId): number | null {
  const lvl = level(s, u), costs = UP_COSTS[u];
  return lvl + 1 < costs.length ? Math.round(yardPrice(s, costs[lvl + 1]) * (s.voucher === s.port ? 1 - VOUCHER_OFF : 1)) : null;
}
export function upgradeMax(u: UpgradeId) { return UP_COSTS[u].length - 1; }
/** How a price will have moved by a future day, from the news that will be running then. */
export function forecastRatio(s: State, port: PortId, g: GoodId, day: number): number {
  return eventMult(s, port, g, day) / eventMult(s, port, g);
}
/** What you know about a port's prices. Every port posts today's prices on the galaxy board;
 *  a Trade Scanner works out what they will be on the day you arrive, from the news. */
export function knownPrices(s: State, port: PortId): Seen {
  const scan = !!level(s, 'scanner') && port !== s.port, day = scan ? s.day + travelDays(s, port) : s.day;
  const buyP = emptyStock(), sellP = emptyStock();
  for (const g of GOOD_IDS) {
    const f = scan ? forecastRatio(s, port, g, day) : 1;
    buyP[g] = Math.max(1, Math.round(buyPrice(s, g, port) * f)); sellP[g] = Math.max(1, Math.round(sellPrice(s, g, port) * f));
  }
  return { day, buy: buyP, sell: sellP };
}

/** Trade Computer: the best single haul to each port, using known prices. */
export function bestTrades(s: State): Partial<Record<PortId, { good: GoodId | null; profit: number }>> {
  const out: Partial<Record<PortId, { good: GoodId | null; profit: number }>> = {};
  for (const p of openPorts(s)) {
    if (p.id === s.port || blockade(s, p.id)) continue;
    // Selling what you already carry there, compared with selling it here.
    let carry = 0;
    const day = s.day + travelDays(s, p.id), f = (g: GoodId) => forecastRatio(s, p.id, g, day);
    for (const g of GOOD_IDS) if (s.cargo[g] && canSellHere(s, g, p.id)) carry += quoteSell(s, g, s.cargo[g], p.id) * f(g) - quoteSell(s, g, s.cargo[g]);
    let best: { good: GoodId | null; profit: number } = { good: null, profit: Math.round(carry) };
    for (const { id: g } of tradeGoods(s)) {
      const n = maxBuy(s, g);
      if (!n) continue;
      const gain = Math.round(carry + quoteSell(s, g, n, p.id) * f(g) - quoteBuy(s, g, n));
      if (gain > best.profit) best = { good: g, profit: gain };
    }
    out[p.id] = best;
  }
  return out;
}

export function upgrade(s: State, u: UpgradeId): boolean {
  const c = upgradeCost(s, u);
  if (c === null || c > s.cash || !PORT[s.port].shipyard || s.travel || upgradeLocked(s, u) || (u === 'hold' && isCareer(s))) return false;
  s.cash -= c;
  s.voucher = undefined;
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
  // Borrowed cash counts as half security too, so the most you can end up taking is twice the gap.
  const room = 2 * (25000 + (s.cash + cargoValue(s)) * 0.5 - s.debt);
  return Math.max(0, Math.floor(room / 1000) * 1000);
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
  if (s.travel || s.over || totalCargo(s) > 0) return false;
  for (const p of worldPorts(s)) if (warehouseUsed(s, p.id) > 0) return false;
  const cheapest = Math.min(...tradeGoods(s).map(g => buyPrice(s, g.id)));
  return s.cash < cheapest && (borrowLimit(s) < cheapest || !PORT[s.port].bank);
}
/** One emergency tow per run (in a Career, one every 30 days): 5,000 credits, added to your debt. */
export const canRescue = (s: State) => !s.rescued || (isCareer(s) && s.day - (s.rescuedDay ?? 0) >= 30);
/** Career: days until Space Rescue can come again. */
export const rescueIn = (s: State) => canRescue(s) ? 0 : 30 - (s.day - (s.rescuedDay ?? 0));
/** Career, broke with the rescue on cooldown: wait it out in one go (stops early if your haulers earn you out of it), then call the rescue. */
export function waitForRescue(s: State): { days: number; rescued: boolean } {
  let days = 0;
  while (isCareer(s) && isBroke(s) && !canRescue(s) && wait(s)) days++;
  return { days, rescued: rescue(s) };
}
export function rescue(s: State): boolean {
  if (!canRescue(s) || !isBroke(s)) return false;
  s.rescued = true; s.rescuedDay = s.day; s.cash += 500 * MONEY; s.debt += 500 * MONEY;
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
  n = Math.floor(Math.min(n, w[g], holdFree(s, g)));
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
  for (const p of worldPorts(s)) {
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
    { id: 'explorer', icon: '🧭', name: 'Explorer', desc: `Dock at all ${worldPorts(s).length} ports`, got: (s.visited?.length ?? 0) >= worldPorts(s).length },
    { id: 'hunter', icon: '☠️', name: 'Pirate Hunter', desc: 'Beat 2 pirate ships', got: s.stats.piratesBeaten >= 2 },
    { id: 'hero', icon: '🦸', name: 'Lane Hero', desc: 'Answer a distress call', got: (s.stats.helped ?? 0) >= 1 },
    { id: 'salvage', icon: '🛸', name: 'Salvager', desc: 'Loot a derelict ship', got: (s.stats.salvaged ?? 0) >= 1 },
    { id: 'deal', icon: '💰', name: 'Big Deal', desc: 'Make 100,000 profit in one sale', got: s.stats.bestSale >= 100000 },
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

// ---------- Career: reputation ----------
export function gainRep(s: State, n: number) {
  if (!isCareer(s)) return;
  const was = tier(s);
  s.rep = Math.max(0, (s.rep ?? 0) + n);
  const now = tier(s);
  if (now > was) {
    (s.notes ??= []).push(`⭐ Your reputation is now ${REP_TIERS[now].name}! ${unlockText(now)}`);
    // the frontier markets come alive: fill today's board
    for (const p of PORTS) if (p.frontier === now) record(s, p.id);
  }
}
/** What a reputation tier opens, in a few words. */
export function unlockText(t: number): string {
  const bits: string[] = [];
  for (const p of PORTS) if (p.frontier === t) bits.push(`${p.name} is open`);
  if (t === REP_TIERS.length - 1) bits.push('Nova Dock will sell you the station');
  if (t === 1) bits.push('frontier goods on sale');
  for (const sh of SHIPS) if (sh.rep === t && sh.cost) bits.push(`the ${sh.name} for sale`);
  bits.push(`${fleetMax(t)} hauler${fleetMax(t) > 1 ? 's' : ''} allowed`);
  if (t % 2 === 0) bits.push(`${MAX_CONTRACTS + t / 2} contract slots`);
  return bits.join(' · ') + '.';
}
export const repProgress = (s: State) => {
  const t = tier(s), lo = REP_TIERS[t].min, hi = REP_TIERS[t + 1]?.min;
  return { tier: t, name: REP_TIERS[t].name, next: hi ? REP_TIERS[t + 1].name : null, pct: hi ? (s.rep! - lo) / (hi - lo) : 1, toGo: hi ? hi - s.rep! : 0 };
};

// ---------- Career: ship classes ----------
/** Trade in your hull for half what it cost. */
export const tradeIn = (s: State) => Math.round(SHIPS[s.ship ?? 0].cost / 2);
export function shipPrice(s: State, i: number) { return yardPrice(s, SHIPS[i].cost) - tradeIn(s); }
export function canBuyShip(s: State, i: number): string | null {
  const sh = SHIPS[i];
  if (!isCareer(s) || i === (s.ship ?? 0)) return 'You fly this one.';
  if (tier(s) < sh.rep) return `Needs ${REP_TIERS[sh.rep].name} reputation`;
  if (!PORT[s.port].shipyard) return 'Needs a shipyard';
  if (shipPrice(s, i) > s.cash) return 'Not enough credits';
  if (holdUsed(s) > packed(s, sh.hold)) return 'Your cargo would not fit';
  return null;
}
export function buyShip(s: State, i: number): boolean {
  if (canBuyShip(s, i) || s.travel) return false;
  s.cash -= shipPrice(s, i);
  s.ship = i;
  return true;
}

// ---------- Career: haulers ----------
export const fleetMax = (t: number, s?: State) => Math.min(8, 1 + t) + (s ? hangarSlots(s) : 0);
/** A hauler buys at one port and sells at another, round and round. What one round trip earns, per day. */
export function routeDaily(s: State, type: number, from: PortId, to: PortId, g: GoodId): number {
  const h = HAULERS[type];
  if (blockade(s, from) || blockade(s, to) || !tradable(s, g) || !isBulk(g)) return -h.wage;
  const buyU = refPrice(s, from, g) * 1.04, sellU = refPrice(s, to, g) * 0.94;
  const days = 2 * baseDays(from, to); // haulers fly standard engines, there and back
  const convoy = s.events.find(e => e.kind === 'convoy' && (e.port === from || e.port === to) && s.day >= e.start && s.day <= e.end);
  return Math.round((sellU - buyU) * h.cap * 0.85 / days * (convoy?.mult ?? 1) - h.wage);
}
/** The best routes for a hauler of this type, from the ports and goods you know. */
export function bestRoutes(s: State, type: number, n = 5) {
  const out: { from: PortId; to: PortId; good: GoodId; daily: number }[] = [];
  const ports = openPorts(s);
  for (const a of ports) for (const b of ports) if (a !== b) for (const g of tradeGoods(s)) if (g.bulk) {
    const daily = routeDaily(s, type, a.id, b.id, g.id);
    if (daily > 0) out.push({ from: a.id, to: b.id, good: g.id, daily });
  }
  return out.sort((x, y) => y.daily - x.daily).slice(0, n);
}
export const haulerCost = (type: number) => HAULERS[type].cost;
export function canHire(s: State, type: number): string | null {
  if (!isCareer(s)) return 'Career only';
  if ((s.fleet?.length ?? 0) >= fleetMax(tier(s), s)) return `Your reputation allows ${fleetMax(tier(s), s)} hauler${fleetMax(tier(s), s) > 1 ? 's' : ''}`;
  if (type >= 1 && tier(s) < type * 2) return `Needs ${REP_TIERS[type * 2].name} reputation`;
  if (!PORT[s.port].bank) return 'Hire haulers at a port with a bank';
  if (HAULERS[type].cost > s.cash) return 'Not enough credits';
  return null;
}
export function hireHauler(s: State, type: number, route: { from: PortId; to: PortId; good: GoodId }): boolean {
  if (canHire(s, type) || s.travel) return false;
  s.cash -= HAULERS[type].cost;
  (s.fleet ??= []).push({ id: (s.nextContractId = (s.nextContractId ?? 1) + 1), type, ...route, earned: 0, log: [], since: s.day });
  return true;
}
export function setRoute(s: State, id: number, route: { from: PortId; to: PortId; good: GoodId }): boolean {
  const h = s.fleet?.find(x => x.id === id);
  if (!h || !isOpen(s, route.from) || !isOpen(s, route.to) || route.from === route.to) return false;
  Object.assign(h, route, { log: [], since: s.day }); // a new route starts a new history
  return true;
}
export function sellHauler(s: State, id: number): boolean {
  const h = s.fleet?.find(x => x.id === id);
  if (!h || s.travel) return false;
  s.cash += Math.round(HAULERS[h.type].cost / 2);
  s.fleet = s.fleet!.filter(x => x !== h);
  return true;
}
/** Pay out `days` of hauling at today's prices. Losses (blockades, a bad route) come out of cash, then the loan. */
export function runFleet(s: State, days: number): number {
  let total = 0;
  for (const h of s.fleet ?? []) {
    const day = routeDaily(s, h.type, h.from, h.to, h.good), d = day * days;
    h.earned += d; total += d;
    h.log = [...(h.log ?? []), ...Array(Math.min(days, HAUL_LOG)).fill(day)].slice(-HAUL_LOG);
  }
  s.cash += total;
  if (s.cash < 0) { s.debt -= s.cash; s.cash = 0; }
  return total;
}
/** Back after a while away: each real hour counts as a day of hauling, up to a cap. Game days do not pass. */
export function offlineHaul(s: State, now = Date.now()): { hours: number; days: number; earned: number; rent: number } | null {
  if (!isCareer(s) || !s.lastSeen) { s.lastSeen = now; return null; }
  const hours = Math.floor((now - s.lastSeen) / 3.6e6);
  if (hours < 1 || (!s.fleet?.length && !rentDaily(s))) { if (hours >= 1) s.lastSeen = now; return null; }
  const days = Math.min(OFFLINE_CAP_HOURS, hours);
  s.lastSeen = now;
  const hauled = runFleet(s, days), rent = payRent(s, days);
  return { hours, days, earned: hauled + rent, rent };
}

export const HAUL_LOG = 14;
/** A hauler's last days, newest last, and what its last 7 earned. */
export function haulHistory(h: Hauler) {
  const log = h.log ?? [], week = log.slice(-7).reduce((a, b) => a + b, 0);
  return { log, week, avg: log.length ? Math.round(log.reduce((a, b) => a + b, 0) / log.length) : 0 };
}

// ---------- Career: pirate bounties ----------
const CAPTAINS = ['Captain Rustfang', 'Mad Molly Vortex', 'Old One-Thruster', 'The Grinning Comet', 'Baron Scrapjaw', 'Nebula Nell', 'Admiral Gloom', 'Twin-Tail Tess', 'Skullbolt Kade', 'The Pickled Prince'];
/** The bounty posted at this bank today (Trusted reputation and up), or null. One hunt at a time. */
export function bountyOffer(s: State): Bounty | null {
  if (!isCareer(s) || tier(s) < 2 || s.bounty || !PORT[s.port].bank) return null;
  // the same offer all day at this port
  const h = [...`${s.port}${s.day}${s.seed}`].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  if (h % 3 === 0) return null;
  const ports = openPorts(s).filter(p => p.id !== s.port && p.id !== 'nova');
  const port = ports[h % ports.length].id, t = tier(s);
  const strength = Math.min(7, 4 + Math.floor(t / 2) + (h % 2));
  const reward = Math.round(Math.max(150000, score(s).total * 0.04) * (1 + (strength - 4) * 0.25) / 1000) * 1000;
  return { name: CAPTAINS[h % CAPTAINS.length], port, strength, reward, rep: 10 + 3 * t, due: s.day + 12 };
}
export function takeBounty(s: State): boolean {
  const b = bountyOffer(s);
  if (!b || s.travel) return false;
  s.bounty = b;
  return true;
}
export function dropBounty(s: State) { s.bounty = undefined; }
/** Bounties that run out simply lapse: the captain slips away. */
function expireBounty(s: State) {
  if (s.bounty && s.day > s.bounty.due) { (s.notes ??= []).push(`🎯 ${s.bounty.name} slipped away. The bounty has lapsed.`); s.bounty = undefined; }
}

// ---------- Career: goals ----------
export interface Goal { id: string; name: string; text: string; check: (s: State) => boolean }
const worthOf = (s: State) => score(s).total;
export const GOALS_CAREER: Goal[] = [
  { id: 'first', name: 'First Profit', text: 'Sell something for more than you paid', check: s => s.stats.profit > 0 },
  { id: 'w100k', name: 'Six Figures', text: 'Be worth 100,000', check: s => worthOf(s) >= 1e5 },
  { id: 'known', name: 'A Name in Port', text: 'Reach Known reputation', check: s => tier(s) >= 1 },
  { id: 'ember', name: 'Through the Gate', text: 'Dock at Ember Gate', check: s => !!s.visited?.includes('ember') },
  { id: 'courier', name: 'New Wings', text: 'Buy a new ship class', check: s => (s.ship ?? 0) >= 1 },
  { id: 'hauler1', name: 'Hired Help', text: 'Hire your first hauler', check: s => (s.fleet?.length ?? 0) >= 1 },
  { id: 'w1m', name: 'Millionaire', text: 'Be worth 1,000,000', check: s => worthOf(s) >= 1e6 },
  { id: 'jobs10', name: 'Reliable', text: 'Deliver 10 contracts', check: s => (s.stats.delivered ?? 0) >= 10 },
  { id: 'trusted', name: 'Trusted', text: 'Reach Trusted reputation', check: s => tier(s) >= 2 },
  { id: 'debtfree', name: 'Free and Clear', text: 'Pay off every credit of debt', check: s => s.debt === 0 && s.day > 1 },
  { id: 'trader', name: 'Cargo Ship', text: 'Fly a Trader or bigger', check: s => (s.ship ?? 0) >= 2 },
  { id: 'w10m', name: 'Ten Million', text: 'Be worth 10,000,000', check: s => worthOf(s) >= 1e7 },
  { id: 'fleet3', name: 'Small Fleet', text: 'Run 3 haulers', check: s => (s.fleet?.length ?? 0) >= 3 },
  { id: 'bounty1', name: 'Bounty Hunter', text: 'Collect a pirate bounty (bank bounty boards, from Trusted)', check: s => (s.stats.bounties ?? 0) >= 1 },
  { id: 'respected', name: 'Respected', text: 'Reach Respected reputation', check: s => tier(s) >= 3 },
  { id: 'spire', name: 'Chip Run', text: 'Dock at Quasar Spire', check: s => !!s.visited?.includes('spire') },
  { id: 'jobs40', name: 'Star Courier', text: 'Deliver 40 contracts', check: s => (s.stats.delivered ?? 0) >= 40 },
  { id: 'w100m', name: 'Hundred Million', text: 'Be worth 100,000,000', check: s => worthOf(s) >= 1e8 },
  { id: 'renowned', name: 'Renowned', text: 'Reach Renowned reputation', check: s => tier(s) >= 4 },
  { id: 'brine', name: 'Pearl Diver', text: 'Dock at Brine Deep', check: s => !!s.visited?.includes('brine') },
  { id: 'bounty5', name: 'Scourge of Pirates', text: 'Collect 5 pirate bounties', check: s => (s.stats.bounties ?? 0) >= 5 },
  { id: 'galleon', name: 'Flying Warehouse', text: 'Fly a Star Galleon or bigger', check: s => (s.ship ?? 0) >= 5 },
  { id: 'fleet6', name: 'Trade Fleet', text: 'Run 6 haulers', check: s => (s.fleet?.length ?? 0) >= 6 },
  { id: 'w1b', name: 'Billionaire', text: 'Be worth 1,000,000,000', check: s => worthOf(s) >= 1e9 },
  { id: 'legend', name: 'Legend', text: 'Reach Legend reputation', check: s => tier(s) >= 6 },
  { id: 'station', name: 'Station Owner', text: 'As a Legend, buy Nova Dock station for 2 billion', check: s => !!s.station },
  { id: 'module1', name: 'Builder', text: 'Build a station module (Nova bank)', check: s => modulesBuilt(s) >= 1 },
  { id: 'fullstation', name: 'Star Port', text: 'Build every station module to level 3', check: s => modulesBuilt(s) >= 9 },
  { id: 'rent1b', name: 'Landlord', text: 'Earn 1 billion in docking rent', check: s => (s.rentPaid ?? 0) >= 1e9 },
  { id: 'w10b', name: 'Ten Billion', text: 'Be worth 10,000,000,000', check: s => worthOf(s) >= 1e10 },
];
/** Goals reached since the last check. */
export function checkGoals(s: State): Goal[] {
  if (!isCareer(s)) return [];
  const done = (s.goals ??= []), fresh = GOALS_CAREER.filter(g => !done.includes(g.id) && g.check(s));
  done.push(...fresh.map(g => g.id));
  return fresh;
}
export const nextGoal = (s: State) => GOALS_CAREER.find(g => !(s.goals ?? []).includes(g.id)) ?? null;
export function buyStation(s: State): boolean {
  if (!isCareer(s) || s.station || s.port !== 'nova' || s.cash < STATION_COST || s.travel || tier(s) < REP_TIERS.length - 1) return false;
  s.cash -= STATION_COST; s.station = true;
  return true;
}
/** Station modules (after Nova Dock): level 0..3 of each. */
export const moduleLvl = (s: State, id: ModuleId) => s.modules?.[id] ?? 0;
const modVal = (s: State, id: ModuleId) => { const l = moduleLvl(s, id); return l ? MODULES.find(m => m.id === id)!.values[l - 1] : 0; };
export const rentDaily = (s: State) => isCareer(s) && s.station ? modVal(s, 'ring') : 0;
export const hangarSlots = (s: State) => isCareer(s) && s.station ? modVal(s, 'hangar') : 0;
export const patrolMult = (s: State) => (isCareer(s) && s.station && moduleLvl(s, 'patrol')) ? modVal(s, 'patrol') : 1;
export const moduleCost = (s: State, id: ModuleId) => MODULES.find(m => m.id === id)!.costs[moduleLvl(s, id)] ?? null;
export function canBuildModule(s: State, id: ModuleId): string | null {
  if (!isCareer(s) || !s.station) return 'Own Nova Dock first';
  const c = moduleCost(s, id);
  if (c == null) return 'Fully built';
  if (s.port !== 'nova' || s.travel) return 'Build at Nova Dock';
  if (s.cash < c) return 'Not enough credits';
  return null;
}
export function buildModule(s: State, id: ModuleId): boolean {
  if (canBuildModule(s, id)) return false;
  s.cash -= moduleCost(s, id)!;
  (s.modules ??= {})[id] = moduleLvl(s, id) + 1;
  return true;
}
export const modulesBuilt = (s: State) => MODULES.reduce((n, m) => n + moduleLvl(s, m.id), 0);
function payRent(s: State, days: number): number {
  const r = rentDaily(s) * days;
  if (r) { s.cash += r; s.rentPaid = (s.rentPaid ?? 0) + r; }
  return r;
}
