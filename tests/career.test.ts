import { describe, it, expect } from 'vitest';
import * as E from '../src/engine';
import { PORTS, GOOD_IDS, SHIPS, HAULERS, REP_TIERS, OFFLINE_CAP_HOURS, STATION_COST } from '../src/data';

const career = (seed = 7) => E.newGame('career', seed);

describe('career mode', () => {
  it('timed runs keep the original eight ports and nine goods, untouched by the frontier', () => {
    const s = E.newGame('classic', 3);
    expect(E.worldPorts(s).length).toBe(8);
    expect(E.tradeGoods(s).length).toBe(9);
    expect(E.canBuyHere(s, 'pearls')).toBe(false);
    expect(E.buy(s, 'pearls', 1)).toBe(false);
    expect(E.canTravel(s, 'ember')).toBe(false);
  });

  it('the same seed gives the same classic prices as before frontier ports existed', () => {
    // classic RNG only walks core ports and goods: two games from one seed match exactly
    const a = E.newGame('classic', 99), b = E.newGame('classic', 99);
    for (let d = 0; d < 10; d++) { E.advanceDay(a); E.advanceDay(b); }
    expect(E.buyPrice(a, 'parts')).toBe(E.buyPrice(b, 'parts'));
  });

  it('a career starts in a shuttle with frontier ports locked', () => {
    const s = career();
    expect(s.maxDays).toBeGreaterThan(10000);
    expect(E.holdCap(s)).toBe(SHIPS[0].hold);
    expect(E.openPorts(s).length).toBe(8);
    expect(E.canTravel(s, 'ember')).toBe(false);
    expect(E.tradable(s, 'tea')).toBe(false);
  });

  it('reputation tiers open frontier ports, goods and ships', () => {
    const s = career();
    E.gainRep(s, REP_TIERS[1].min);
    expect(E.tier(s)).toBe(1);
    expect(E.isOpen(s, 'ember')).toBe(true);
    expect(E.isOpen(s, 'vela')).toBe(false);
    expect(E.tradable(s, 'tea')).toBe(true);
    expect(E.refPrice(s, 'ember', 'tea')).toBeGreaterThan(0);
    expect(s.notes?.some(n => n.includes('Ember Gate'))).toBe(true);
    E.gainRep(s, 1e6);
    expect(E.openPorts(s).length).toBe(PORTS.length);
  });

  it('profitable sales and contracts raise reputation; expired contracts lower it', () => {
    const s = career(11);
    s.cash = 1e6;
    E.buy(s, 'gum', 10);
    s.paid.gum = 1; // pretend we bought cheap
    E.sell(s, 'gum', 10);
    expect(s.rep).toBeGreaterThan(0);
    const before = s.rep!;
    s.contracts = [{ id: 1, to: 'moss', good: 'parts', qty: 1, reward: 100, due: s.day - 1, from: 'nova' } as E.Contract];
    E.advanceDay(s);
    expect(s.rep!).toBeLessThan(before);
  });

  it('a timed run never gains reputation', () => {
    const s = E.newGame('classic', 2);
    E.gainRep(s, 500);
    expect(s.rep).toBeUndefined();
  });

  it('ships are bought with a trade-in, need the tier and must fit your cargo', () => {
    const s = career();
    s.port = 'nova'; s.cash = 5e6;
    expect(E.canBuyShip(s, 1)).toMatch(/Known/);
    E.gainRep(s, REP_TIERS[2].min);
    expect(E.buyShip(s, 1)).toBe(true);
    expect(E.holdCap(s)).toBe(SHIPS[1].hold);
    const cash = s.cash;
    expect(E.buyShip(s, 2)).toBe(true);
    expect(cash - s.cash).toBe(SHIPS[2].cost - SHIPS[1].cost / 2);
    // engines count the hull's speed
    E.buyShip(s, 1);
    expect(E.engineLvl(s)).toBe(s.engine + SHIPS[1].speed);
  });

  it('the hold upgrade is not sold in a career (the hull sets the hold)', () => {
    const s = career(); s.port = 'nova'; s.cash = 1e7;
    expect(E.upgrade(s, 'hold')).toBe(false);
  });

  it('haulers earn every day and are limited by reputation', () => {
    const s = career(5);
    s.cash = 1e6; s.port = 'nova';
    const r = E.bestRoutes(s, 0, 1)[0];
    expect(r).toBeDefined();
    expect(E.hireHauler(s, 0, r)).toBe(true);
    expect(E.canHire(s, 0)).toMatch(/allows 1/);
    const cash = s.cash;
    E.advanceDay(s);
    expect(s.haulLog).not.toBe(0);
    expect(s.fleet![0].earned).toBe(s.haulLog);
    expect(Math.abs(s.cash - cash - s.haulLog!)).toBeLessThan(cash * 0.02 + 1); // interest aside
  });

  it('hauling while away is capped and only happens with a fleet', () => {
    const s = career(5);
    s.cash = 1e6; s.port = 'nova'; s.debt = 0;
    const now = Date.now();
    s.lastSeen = now - 30 * 3.6e6;
    expect(E.offlineHaul(s, now)).toBeNull(); // no fleet yet
    E.hireHauler(s, 0, E.bestRoutes(s, 0, 1)[0]);
    s.lastSeen = now - 30 * 3.6e6;
    const day = s.day, before = s.cash;
    const a = E.offlineHaul(s, now)!;
    expect(a.hours).toBe(30);
    expect(a.days).toBe(OFFLINE_CAP_HOURS);
    expect(s.cash - before).toBe(a.earned);
    expect(a.earned).toBe(E.routeDaily(s, 0, s.fleet![0].from, s.fleet![0].to, s.fleet![0].good) * OFFLINE_CAP_HOURS);
    expect(s.day).toBe(day); // game time does not pass
    expect(E.offlineHaul(s, now + 1000)).toBeNull(); // just came back
  });

  it('a blockade closes a port and earns its haulers nothing but wages', () => {
    const s = career(8);
    E.gainRep(s, 1e6);
    s.events.push({ kind: 'blockade', port: 'moss', good: null, mult: 1.35, start: s.day, end: s.day + 3, text: '' } as E.GameEvent);
    expect(E.canTravel(s, 'moss')).toBe(false);
    expect(E.routeDaily(s, 0, 'moss', 'nova', 'gum')).toBe(-HAULERS[0].wage);
    expect(E.bestTrades(s).moss).toBeUndefined();
  });

  it('contracts pay more and slots grow with reputation', () => {
    const s = career();
    expect(E.maxContracts(s)).toBe(4);
    E.gainRep(s, REP_TIERS[4].min);
    expect(E.maxContracts(s)).toBe(6);
  });

  it('career goals tick off and the station is the last one', () => {
    const s = career();
    expect(E.nextGoal(s)?.id).toBe('first');
    s.stats.profit = 1;
    expect(E.checkGoals(s).map(g => g.id)).toContain('first');
    expect(E.checkGoals(s)).toEqual([]);
    s.port = 'nova'; s.cash = STATION_COST;
    expect(E.buyStation(s)).toBe(false); // only a Legend may buy it
    E.gainRep(s, REP_TIERS[REP_TIERS.length - 1].min);
    expect(E.buyStation(s)).toBe(true);
    expect(E.checkGoals(s).map(g => g.id)).toContain('station');
    expect(E.GOALS_CAREER.length).toBeGreaterThanOrEqual(20);
  });

  it('career debt interest is capped per day', () => {
    const s = career(); s.debt = 1e8;
    E.advanceDay(s);
    expect(s.debt).toBe(1e8 + E.CAREER_INTEREST_CAP);
  });

  it('a career can be rescued again after 30 days', () => {
    const s = career();
    s.rescued = true; s.rescuedDay = s.day;
    expect(E.canRescue(s)).toBe(false);
    s.day += 30;
    expect(E.canRescue(s)).toBe(true);
  });

  it('frontier events: a trade fair lifts every price at its port, a convoy doubles hauler margins', () => {
    const s = career(3);
    E.gainRep(s, REP_TIERS[2].min);
    const before = E.refPrice(s, 'ember', 'gum'), other = E.refPrice(s, 'nova', 'gum');
    s.events.push({ id: 900, kind: 'fair', port: 'ember', good: null, mult: 1.25, start: s.day, end: s.day + 2, text: '' } as E.GameEvent);
    expect(E.refPrice(s, 'ember', 'gum')).toBeCloseTo(before * 1.25, 5);
    expect(E.refPrice(s, 'nova', 'gum')).toBeCloseTo(other, 5);
    const r = E.bestRoutes(s, 0, 1)[0], base = E.routeDaily(s, 0, r.from, r.to, r.good);
    s.events.push({ id: 901, kind: 'convoy', port: r.to, good: null, mult: 2, start: s.day, end: s.day + 2, text: '' } as E.GameEvent);
    expect(E.routeDaily(s, 0, r.from, r.to, r.good) + 400).toBeCloseTo(2 * (base + 400), -1);
  });

  it('frontier events only appear once a frontier port is open, and only in a career', () => {
    const seen: E.GameEvent[] = [];
    const kinds = (s: E.State) => { const k = new Set<string>(); for (let d = 0; d < 300; d++) { E.advanceDay(s); for (const e of s.events) { k.add(e.kind); seen.push(e); } } return k; };
    const c = career(12); E.gainRep(c, REP_TIERS[3].min);
    const k = kinds(c);
    expect(k.has('fair') && k.has('convoy')).toBe(true);
    for (const e of seen) if (e.kind === 'fair' || e.kind === 'convoy') expect(PORTS.find(p => p.id === e.port)!.frontier).toBeTruthy();
    const m = E.newGame('marathon', 12); m.maxDays = 400;
    const km = kinds(m);
    expect(km.has('fair') || km.has('convoy') || km.has('blockade')).toBe(false);
  });

  it('an old v2 save without the new goods still loads and trades', () => {
    const s: any = JSON.parse(JSON.stringify(E.newGame('classic', 4)));
    const strip = (o: any) => { for (const g of ['tea', 'silk', 'chips', 'pearls']) delete o[g]; };
    strip(s.cargo); strip(s.paid);
    for (const k of ['jitter', 'drift', 'pressure', 'prevRef']) for (const p of Object.values(s[k])) strip(p);
    const m = E.migrate(s);
    for (const g of GOOD_IDS) expect(m.cargo[g]).toBe(0);
    expect(E.buy(m, 'parts', 1)).toBe(true);
    E.advanceDay(m);
    expect(E.score(m).total).toBeGreaterThan(-1e9);
  });
});
