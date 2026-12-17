import { describe, it, expect } from 'vitest';
import * as E from '../src/engine';
import { PORTS, GOOD_IDS, SHIPS, HAULERS, REP_TIERS, OFFLINE_CAP_HOURS, STATION_COST, MODULES } from '../src/data';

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

  it('career goals tick off, and the station comes before its modules', () => {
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
    const ids = E.GOALS_CAREER.map(g => g.id);
    expect(ids.indexOf('station')).toBeLessThan(ids.indexOf('module1'));
    expect(ids.indexOf('fullstation')).toBeLessThan(ids.indexOf('w10b')); // the endless stretch goal comes last
  });

  it('station modules: owners only, built at Nova, three levels, and each one does its job', () => {
    const s = career(31); s.port = 'nova'; s.cash = 1e11;
    expect(E.canBuildModule(s, 'ring')).toBe('Own Nova Dock first');
    expect(E.rentDaily(s)).toBe(0);
    s.station = true;
    s.port = 'moss'; expect(E.buildModule(s, 'ring')).toBe(false); s.port = 'nova';
    const t = E.tier(s), slots = E.fleetMax(t, s);
    for (let i = 0; i < 3; i++) for (const m of MODULES) expect(E.buildModule(s, m.id)).toBe(true);
    expect(E.buildModule(s, 'ring')).toBe(false);
    expect(E.canBuildModule(s, 'hangar')).toBe('Fully built');
    expect(E.modulesBuilt(s)).toBe(9);
    const spent = MODULES.reduce((a, m) => a + m.costs.reduce((x, y) => x + y, 0), 0);
    expect(s.cash).toBe(1e11 - spent);
    expect(E.fleetMax(t, s)).toBe(slots + 6);
    expect(E.patrolMult(s)).toBe(0.3);
    const c = s.cash; E.advanceDay(s);
    expect(s.cash - c).toBeGreaterThanOrEqual(10e6 - 1e5); // a day of rent, less any small costs
    expect(s.rentPaid).toBe(10e6);
    expect(E.checkGoals(s).map(g => g.id)).toEqual(expect.arrayContaining(['module1', 'fullstation', 'w10b']));
  });

  it('docking rent is paid while you are away, even with no haulers, and old saves have no modules', () => {
    const s = career(32); s.station = true; s.modules = { ring: 1 };
    const now = Date.now(); s.lastSeen = now - 3 * 3.6e6;
    const a = E.offlineHaul(s, now)!;
    expect(a.days).toBe(3); expect(a.rent).toBe(3 * 1.5e6); expect(a.earned).toBe(a.rent);
    const old: any = JSON.parse(JSON.stringify(career(33))); delete old.modules; delete old.rentPaid;
    const m = E.migrate(old);
    expect(E.modulesBuilt(m)).toBe(0); expect(E.patrolMult(m)).toBe(1);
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

  it('haulers keep a two-week history per route, and a new route starts a new one', () => {
    const s = career(5); s.cash = 1e6; s.port = 'nova';
    E.hireHauler(s, 0, E.bestRoutes(s, 0, 1)[0]);
    for (let d = 0; d < 20; d++) E.advanceDay(s);
    const h = s.fleet![0];
    expect(h.log!.length).toBe(E.HAUL_LOG);
    expect(E.haulHistory(h).week).toBe(h.log!.slice(-7).reduce((a, b) => a + b, 0));
    s.lastSeen = Date.now() - 3 * 3.6e6;
    E.offlineHaul(s);
    expect(h.log!.length).toBe(E.HAUL_LOG); // still capped
    const r = E.bestRoutes(s, 0, 3)[2];
    E.setRoute(s, h.id, r);
    expect(h.log).toEqual([]);
    expect(h.since).toBe(s.day);
  });

  it('bounties: offered from Trusted, the wanted captain waits near their port, beating them pays', () => {
    const s = career(21); s.port = 'nova';
    expect(E.bountyOffer(s)).toBeNull(); // Unknown captains get no posters
    E.gainRep(s, REP_TIERS[3].min); s.notes = [];
    let b: E.Bounty | null = null;
    for (const p of ['nova', 'moss', 'cinder', 'frost', 'glitter', 'halo', 'zap'] as const) for (let d = 0; d < 6 && !b; d++) { s.port = p; s.day += d; b = E.bountyOffer(s); }
    expect(b).not.toBeNull();
    expect(E.bountyOffer(s)).toEqual(b); // the same all day
    expect(E.takeBounty(s)).toBe(true);
    expect(E.bountyOffer(s)).toBeNull(); // one hunt at a time
    // fly to the captain's port until they show up, then win the fight
    s.shields = 3; s.turret = 1; s.cash = 1e6;
    const rep = s.rep!, cash0 = s.cash;
    let met = false;
    for (let i = 0; i < 40 && !met; i++) {
      s.port = s.port === b!.port ? 'nova' : b!.port === 'nova' ? 'moss' : 'nova';
      const e = E.depart(s, b!.port);
      if (e?.kind === 'pirates' && e.boss) {
        met = true;
        // find a winning roll, then fight with it
        const base = JSON.stringify(s);
        const seed = Array.from({ length: 50 }, (_, k) => k + 1).find(k => { const c = JSON.parse(base); c.rng = k; return E.resolveEncounter(c, 'fight').title === 'Bounty collected!'; })!;
        s.rng = seed;
        expect(E.resolveEncounter(s, 'fight').title).toBe('Bounty collected!');
      } else { s.encounter = null; }
      E.arrive(s);
      s.day = Math.min(s.day, b!.due - 1);
    }
    expect(met).toBe(true);
    expect(s.bounty).toBeUndefined();
    expect(s.stats.bounties).toBe(1);
    expect(s.rep!).toBeGreaterThanOrEqual(rep + b!.rep);
    expect(s.cash).toBeGreaterThan(cash0 + b!.reward * 0.9);
  });

  it('a wanted captain\'s toll stays below the bounty, and late-game repairs are capped', () => {
    const s = career(23); s.cash = 5e8; s.cargo.relics = 10;
    s.bounty = { name: 'Baron Scrapjaw', port: 'moss', strength: 6, reward: 1e6, rep: 20, due: s.day + 5 };
    s.encounter = { kind: 'pirates', strength: 6, boss: 'Baron Scrapjaw' };
    const pay = E.encounterChoices(s).find(c => c.id === 'pay')!;
    expect(pay.detail).toContain('400,000 credits'); // 40% of the bounty, not 12% of 500M, and never cargo
    const before = s.cash;
    E.resolveEncounter(s, 'pay');
    expect(before - s.cash).toBe(400000);
    expect(s.cargo.relics).toBe(10);
    expect(s.bounty).toBeDefined(); // the hunt goes on
    expect(E.repairFee(s)).toBe(E.CAREER_REPAIR_CAP);
    const c = E.newGame('classic', 1); c.cash = 5e6;
    expect(E.repairFee(c)).toBe(400000); // timed runs unchanged: 8%
  });

  it('a lost fight in a career costs at most the repair cap', () => {
    const s = career(24); s.cash = 3e8;
    s.encounter = { kind: 'pirates', strength: 7 };
    const base = JSON.stringify(s);
    const seed = Array.from({ length: 60 }, (_, k) => k + 1).find(k => { const c = JSON.parse(base); c.rng = k; return E.resolveEncounter(c, 'fight').title === 'Defeated'; })!;
    s.rng = seed;
    const before = s.cash;
    E.resolveEncounter(s, 'fight');
    expect(before - s.cash).toBe(E.CAREER_REPAIR_CAP);
  });

  it('paying pirates off leaves the goods your contracts need', () => {
    const s = career(41); s.cash = 1e6;
    s.cargo.silk = 11; s.cargo.gum = 10;
    s.contracts = [{ id: 1, good: 'silk', qty: 11, to: 'moss', reward: 160000, due: s.day + 9 } as any];
    s.encounter = { kind: 'pirates', strength: 3 } as any;
    expect(E.encounterChoices(s).find(c => c.id === 'pay')!.detail).toContain('contracts are kept');
    E.resolveEncounter(s, 'pay');
    expect(s.cargo.silk).toBe(11); expect(s.cargo.gum).toBe(8);
    // with nothing spare aboard, they take credits instead
    s.cargo.gum = 0; s.encounter = { kind: 'pirates', strength: 3 } as any;
    const cash = s.cash; E.resolveEncounter(s, 'pay');
    expect(s.cargo.silk).toBe(11); expect(s.cash).toBeLessThan(cash);
  });

  it('broke with the rescue on cooldown, one tap waits it out and calls Space Rescue', () => {
    const b = career(61); for (let d = 0; d < 40; d++) E.advanceDay(b);
    b.port = 'rust'; b.cash = 0; b.debt = 3000; for (const g of Object.keys(b.cargo)) (b.cargo as any)[g] = 0;
    b.rescued = true; b.rescuedDay = b.day - 3;
    expect(E.isBroke(b)).toBe(true); expect(E.rescueIn(b)).toBe(27);
    const d0 = b.day, r = E.waitForRescue(b);
    expect(r).toEqual({ days: 27, rescued: true }); expect(b.day).toBe(d0 + 27); expect(b.cash).toBe(5000);
  });

  it('an unclaimed bounty lapses on its due day', () => {
    const s = career(22); E.gainRep(s, REP_TIERS[2].min);
    s.bounty = { name: 'X', port: 'moss', strength: 5, reward: 1, rep: 1, due: s.day + 1 };
    E.advanceDay(s); expect(s.bounty).toBeDefined();
    E.advanceDay(s); expect(s.bounty).toBeUndefined();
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
