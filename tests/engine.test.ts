import { describe, it, expect } from 'vitest';
import * as E from '../src/engine';
import { GOOD_IDS, PORTS, HOLD_LEVELS, START_CASH, START_DEBT, GOALS, FREIGHTERS, ENGINE_DAYS, type PortId, type GoodId } from '../src/data';

describe('markets', () => {
  it('buying pushes the price up and selling pushes it down', () => {
    const s = E.newGame('classic', 42);
    const before = E.buyPrice(s, 'melon');
    s.cash = 1e6; s.hold = 5;
    expect(E.buy(s, 'melon', 120)).toBe(true);
    expect(E.buyPrice(s, 'melon')).toBeGreaterThan(before);
    const sellBefore = E.sellPrice(s, 'melon');
    E.sell(s, 'melon', 120);
    expect(E.sellPrice(s, 'melon')).toBeLessThan(sellBefore);
  });

  it('a normal order barely moves the price, and prices hold still within a day', () => {
    for (let seed = 1; seed < 20; seed++) {
      const s = E.newGame('classic', seed);
      const others = () => PORTS.filter(p => p.id !== s.port).map(p => JSON.stringify(E.knownPrices(s, p.id).sell)).join('|');
      const before0 = others();
      const g = 'crystal', before = E.buyPrice(s, g);
      s.cash = 1e6; E.buy(s, g, 20);
      expect(E.buyPrice(s, g) / before).toBeLessThan(1.08);
      expect(others()).toBe(before0); // trading here never changes other ports' posted prices
    }
  });

  it('buying then selling straight back loses money (no free loops)', () => {
    for (let seed = 1; seed < 30; seed++) {
      const s = E.newGame('classic', seed);
      for (const g of GOOD_IDS) {
        const n = Math.min(5, E.maxBuy(s, g));
        if (!n) continue;
        const cash = s.cash;
        E.buy(s, g, n); E.sell(s, g, n);
        expect(s.cash).toBeLessThan(cash);
      }
    }
  });

  it('quotes match what a trade actually costs', () => {
    const s = E.newGame('classic', 7);
    const q = E.quoteBuy(s, 'ice', 10), cash = s.cash;
    E.buy(s, 'ice', 10);
    expect(cash - s.cash).toBe(q);
  });

  it('maxBuy respects cash and hold space', () => {
    const s = E.newGame('classic', 3);
    const n = E.maxBuy(s, 'gum');
    expect(n).toBe(HOLD_LEVELS[0]);
    expect(E.buy(s, 'gum', n + 1)).toBe(false);
    const m = E.maxBuy(s, 'maps');
    expect(E.quoteBuy(s, 'maps', m)).toBeLessThanOrEqual(START_CASH);
    expect(E.quoteBuy(s, 'maps', m + 1)).toBeGreaterThan(START_CASH);
  });

  it('own pressure fades over a few days', () => {
    const s = E.newGame('classic', 9);
    E.buy(s, 'gum', 20);
    const p = s.pressure.nova.gum;
    for (let i = 0; i < 5; i++) E.advanceDay(s);
    expect(Math.abs(s.pressure.nova.gum)).toBeLessThan(p * 0.1);
  });

  it('prices stay in a sane range over a marathon', () => {
    const s = E.newGame('marathon', 11);
    for (let d = 0; d < 49; d++) {
      E.advanceDay(s);
      for (const p of E.worldPorts(s)) for (const { id: g } of E.worldGoods(s)) {
        const r = E.refPrice(s, p.id, g);
        expect(r).toBeGreaterThan(0);
        expect(Number.isFinite(r)).toBe(true);
      }
    }
  });

  it('events show up in the news and change prices', () => {
    const s = E.newGame('classic', 5);
    s.events = [{ id: 99, kind: 'shortage', good: 'ice', port: 'nova', mult: 2.5, start: s.day, end: s.day + 2, text: 'x' }];
    const withEvent = E.refPrice(s, 'nova', 'ice');
    s.events = [];
    expect(withEvent / E.refPrice(s, 'nova', 'ice')).toBeCloseTo(2.5);
    for (let i = 0; i < 10; i++) E.advanceDay(s);
    expect(E.news(s).length).toBeGreaterThan(0);
  });
});

describe('money', () => {
  it('debt grows 2% a day and can be repaid at a bank', () => {
    const s = E.newGame('classic', 1);
    expect(s.debt).toBe(START_DEBT);
    E.advanceDay(s);
    expect(s.debt).toBe(10200);
    expect(E.repay(s, 10200)).toBe(true);
    expect(s.debt).toBe(0);
  });

  it('borrowing is capped', () => {
    const s = E.newGame('classic', 1);
    const lim = E.borrowLimit(s);
    expect(lim).toBeGreaterThan(0);
    expect(E.borrow(s, lim + 100)).toBe(false);
    expect(E.borrow(s, lim)).toBe(true);
    expect(E.borrowLimit(s)).toBeLessThan(lim);
  });

  it('no bank at Rustbucket Rift', () => {
    const s = E.newGame('classic', 1);
    s.port = 'rust';
    expect(E.borrow(s, 100)).toBe(false);
  });

  it('upgrades cost money and need a shipyard', () => {
    const s = E.newGame('classic', 1);
    s.cash = 100000;
    expect(E.upgrade(s, 'hold')).toBe(true);
    expect(E.holdCap(s)).toBe(HOLD_LEVELS[1]);
    s.port = 'moss';
    expect(E.upgrade(s, 'engine')).toBe(false);
    s.port = 'cinder';
    expect(E.upgrade(s, 'engine')).toBe(true);
    const d = E.travelDays({ ...s, engine: 0 } as E.State, 'glitter');
    expect(E.travelDays(s, 'glitter')).toBeLessThanOrEqual(d);
  });

  it('warehouses store and return goods', () => {
    const s = E.newGame('classic', 1);
    s.cash = 100000;
    E.buy(s, 'gum', 10);
    expect(E.buyWarehouse(s)).toBe(true);
    expect(E.store(s, 'gum', 10)).toBe(true);
    expect(s.cargo.gum).toBe(0);
    expect(E.score(s).stored).toBeGreaterThan(0);
    expect(E.take(s, 'gum', 4)).toBe(true);
    expect(s.cargo.gum).toBe(4);
  });

  it('a broke player can call one rescue', () => {
    const s = E.newGame('classic', 6);
    s.port = 'rust';
    s.cash = 3;
    expect(E.isBroke(s)).toBe(true);
    expect(E.rescue(s)).toBe(true);
    expect(s.cash).toBe(5003);
    s.cash = 3;
    expect(E.rescue(s)).toBe(false);
  });

  it('score is cash plus goods minus debt', () => {
    const s = E.newGame('classic', 2);
    const sc = E.score(s);
    expect(sc.total).toBe(START_CASH - START_DEBT);
  });
});

describe('v1.1 additions', () => {
  it('raids raise danger and patrols clear it', () => {
    const s = E.newGame('classic', 8);
    s.events = [];
    const base = E.portDanger(s, 'moss');
    s.events.push({ id: 1, kind: 'raid', good: null, port: 'moss', mult: 1, start: s.day, end: s.day + 2, text: 'x' });
    expect(E.portDanger(s, 'moss')).toBeCloseTo(base + 0.25);
    s.events = [{ id: 2, kind: 'calm', good: null, port: 'moss', mult: 1, start: s.day, end: s.day + 2, text: 'x' }];
    expect(E.portDanger(s, 'moss')).toBe(0);
    expect(E.refPrice(s, 'moss', 'melon')).toBeGreaterThan(0);
  });

  it('every port posts today’s prices; the scanner forecasts arrival day; one-time buys', () => {
    const s = E.newGame('classic', 9);
    s.cash = 5e6;
    for (let i = 0; i < 6; i++) E.advanceDay(s);
    expect(E.knownPrices(s, 'halo').day).toBe(s.day);
    expect(E.knownPrices(s, 'halo').sell.ice).toBe(E.sellPrice(s, 'ice', 'halo'));
    expect(E.upgrade(s, 'scanner')).toBe(true);
    expect(E.knownPrices(s, 'halo').day).toBe(s.day + E.travelDays(s, 'halo'));
    s.events.push({ id: 999, kind: 'shortage', good: 'ice', port: 'halo', mult: 1.6, start: s.day + E.travelDays(s, 'halo'), end: s.day + 9, text: '' });
    expect(E.knownPrices(s, 'halo').sell.ice).toBeGreaterThan(E.sellPrice(s, 'ice', 'halo') * 1.5);
    expect(E.upgrade(s, 'scanner')).toBe(false);
    expect(E.upgrade(s, 'decoys')).toBe(false); // needs Shields I
    E.upgrade(s, 'shields');
    expect(E.upgrade(s, 'decoys')).toBe(true);
    expect(E.upgradeCost(s, 'decoys')).toBeNull();
  });

  it('decoys make pirates rarer', () => {
    const count = (decoys: number) => {
      let n = 0;
      for (let seed = 1; seed < 500; seed++) {
        const s = E.newGame('classic', seed);
        s.decoys = decoys; s.events = [];
        E.buy(s, 'ice', 10);
        if (E.depart(s, 'rust')?.kind === 'pirates') n++;
      }
      return n;
    };
    expect(count(1)).toBeLessThan(count(0) * 0.6);
  });

  it('old saves without the new ports are migrated', () => {
    const s = E.newGame('classic', 10) as E.State;
    for (const k of ['jitter', 'drift', 'pressure', 'prevRef'] as const) { delete (s[k] as Record<string, unknown>).halo; delete (s[k] as Record<string, unknown>).zap; }
    delete s.seen.halo;
    E.migrate(s);
    expect(E.buyPrice(s, 'ice', 'halo')).toBeGreaterThan(0);
    expect(s.seen.halo).toBeTruthy();
    E.advanceDay(s);
    expect(Number.isFinite(E.refPrice(s, 'zap', 'maps'))).toBe(true);
  });
});

describe('v1.2 additions', () => {
  it('the upgrade tree locks modules behind base upgrades', () => {
    const s = E.newGame('classic', 12);
    s.cash = 5e6;
    expect(E.upgradeLocked(s, 'turret')).toEqual(['shields', 1]);
    expect(E.upgrade(s, 'turret')).toBe(false);
    E.upgrade(s, 'shields');
    expect(E.upgrade(s, 'turret')).toBe(true);
    expect(E.upgrade(s, 'afterburner')).toBe(false);
    E.upgrade(s, 'engine'); E.upgrade(s, 'engine');
    expect(E.upgrade(s, 'afterburner')).toBe(true);
    expect(E.upgrade(s, 'computer')).toBe(false);
    E.upgrade(s, 'scanner');
    expect(E.upgrade(s, 'computer')).toBe(true);
    expect(E.fightOdds(s, 2)).toBeGreaterThan(E.fightOdds({ ...s, turret: 0 } as E.State, 2));
  });

  it('trade computer finds a profitable haul from Mossmoon', () => {
    const s = E.newGame('classic', 13);
    s.port = 'moss'; s.scanner = 1; s.computer = 1; s.events = [];
    const t = E.bestTrades(s);
    expect(Object.keys(t).length).toBe(7);
    const best = Math.max(...Object.values(t).map(v => v!.profit));
    expect(best).toBeGreaterThan(0);
  });

  it('history, visits and badges are tracked', () => {
    const s = E.newGame('quick', 14);
    E.depart(s, 'moss');
    while (s.encounter) E.resolveEncounter(s, E.encounterChoices(s).filter(c => !c.disabled).slice(-1)[0].id);
    E.arrive(s);
    expect(s.visited).toContain('moss');
    expect(s.history!.length).toBe(s.day);
    const b = E.badges(s);
    expect(b.length).toBe(9);
    expect(b.find(x => x.id === 'explorer')!.got).toBe(false);
  });
});

describe('early grace', () => {
  it('pirates are rarer and weaker in the first days', () => {
    let early = 0, late = 0, maxStr = 0;
    for (let seed = 1; seed < 600; seed++) {
      for (const day of [1, 12]) {
        const s = E.newGame('classic', seed);
        s.day = day; s.events = [];
        E.buy(s, 'ice', 10);
        const enc = E.depart(s, 'rust');
        if (enc?.kind === 'pirates') { if (day === 1) { early++; maxStr = Math.max(maxStr, enc.strength); } else late++; }
      }
    }
    expect(early).toBeLessThan(late * 0.75);
    expect(maxStr).toBeLessThanOrEqual(2);
  });
});

describe('daily run', () => {
  it('the same day gives the same galaxy, a different day a different one', async () => {
    const { dailySeed, MODES } = await import('../src/data');
    const a = E.newGame('daily', dailySeed('2026-12-04')), b = E.newGame('daily', dailySeed('2026-12-04')), c = E.newGame('daily', dailySeed('2026-12-05'));
    expect(a.maxDays).toBe(MODES.daily.days);
    expect(E.buyPrice(a, 'maps', 'rust')).toBe(E.buyPrice(b, 'maps', 'rust'));
    expect(a.events).toEqual(b.events);
    expect(JSON.stringify(a.jitter)).not.toBe(JSON.stringify(c.jitter));
  });
  it('a run finished after midnight counts for the day it started, and older saves still load', async () => {
    const { dailyKey, dailySeed } = await import('../src/data');
    const s = E.migrate(JSON.parse(JSON.stringify(E.newDaily('2026-12-04'))));
    expect(s.seed).toBe(dailySeed('2026-12-04'));
    E.finish(s);
    expect(E.dailyKeyOf(s)).toBe('2026-12-04');
    const old = E.migrate(JSON.parse(JSON.stringify(E.newGame('daily', 7))));
    expect(E.dailyKeyOf(old)).toBe(dailyKey());
    expect(E.dailyKeyOf(E.newGame('classic', 7))).toBeUndefined();
  });
});

describe('contracts', () => {
  it('ports post jobs; accept, deliver and get paid', () => {
    const s = E.newGame('classic', 21);
    const offers = E.offersHere(s);
    expect(offers.length).toBeGreaterThan(0);
    const c = offers[0];
    expect(c.due).toBeLessThanOrEqual(s.maxDays);
    expect(E.acceptContract(s, c.id)).toBe(true);
    expect(E.offersHere(s).find(x => x.id === c.id)).toBeUndefined();
    s.cash = 1e6; s.hold = 4;
    E.buy(s, c.good, c.qty);
    expect(E.deliver(s, c.id)).toBe(0); // wrong port
    s.port = c.to;
    const cash = s.cash;
    expect(E.deliver(s, c.id)).toBe(c.reward);
    expect(s.cash).toBe(cash + c.reward);
    expect(s.contracts!.length).toBe(0);
    expect(s.stats.delivered).toBe(1);
  });

  it('rewards beat the market, jobs expire and the cap is 4', () => {
    let better = 0, n = 0;
    for (let seed = 1; seed < 60; seed++) {
      const s = E.newGame('classic', seed);
      for (const c of E.offersHere(s)) { n++; if (c.reward > E.quoteSell(s, c.good, c.qty, c.to)) better++; }
    }
    expect(better / n).toBeGreaterThan(0.9);
    const s = E.newGame('classic', 5);
    s.contracts = [1, 2, 3, 4].map(i => ({ id: 100 + i, good: 'gum' as const, qty: 1, from: 'nova' as const, to: 'moss' as const, reward: 10, due: s.day + i }));
    expect(E.acceptContract(s, E.offersHere(s)[0].id)).toBe(false);
    E.advanceDay(s); E.advanceDay(s);
    expect(s.contracts!.length).toBe(3);
    expect(s.expired!.length).toBe(1);
  });
});

describe('travel', () => {
  it('trips take days and cannot run past the end', () => {
    const s = E.newGame('quick', 4);
    const d = E.travelDays(s, 'moss');
    E.depart(s, 'moss');
    if (s.encounter) E.resolveEncounter(s, E.encounterChoices(s).find(c => !c.disabled)!.id);
    E.arrive(s);
    expect(s.port).toBe('moss');
    expect(s.day).toBeGreaterThanOrEqual(1 + d);
    s.day = s.maxDays;
    expect(E.canTravel(s, 'nova')).toBe(false);
    expect(E.wait(s)).toBe(false);
  });

  it('every encounter choice resolves cleanly', () => {
    let seen = new Set<string>();
    for (let seed = 1; seed < 400; seed++) {
      const s = E.newGame('classic', seed);
      E.buy(s, 'ice', 10);
      const to = (['rust', 'glitter', 'cinder'] as PortId[])[seed % 3];
      const enc = E.depart(s, to);
      if (!enc) { E.arrive(s); continue; }
      seen.add(enc.kind);
      const choices = E.encounterChoices(s).filter(c => !c.disabled);
      const c = choices[seed % choices.length];
      const out = E.resolveEncounter(s, c.id);
      expect(out.text.length).toBeGreaterThan(0);
      expect(s.cash).toBeGreaterThanOrEqual(0);
      for (const g of GOOD_IDS) expect(s.cargo[g]).toBeGreaterThanOrEqual(0);
      expect(E.holdUsed(s)).toBeLessThanOrEqual(E.holdCap(s));
      E.arrive(s);
      expect(s.port).toBe(to);
    }
    expect([...seen].sort()).toEqual(['asteroids', 'crate', 'derelict', 'distress', 'pirates', 'storm', 'trader', 'whale']);
  });
});

// A simple greedy trader: buy what sells best somewhere else, using true prices.
function playBot(seed: number, mode: 'quick' | 'classic' = 'classic') {
  const s = E.newGame(mode, seed);
  while (!s.over) {
    for (const g of GOOD_IDS) if (s.cargo[g]) E.sell(s, g, s.cargo[g]);
    if (s.debt && s.cash > s.debt + 800) E.repay(s, s.debt);
    if (s.cash > 6000 && E.upgradeCost(s, 'hold') !== null && E.upgradeCost(s, 'hold')! < s.cash * 0.4) E.upgrade(s, 'hold');
    let best: { to: PortId; g: GoodId; gain: number } | null = null;
    for (const p of PORTS) {
      if (!E.canTravel(s, p.id)) continue;
      for (const g of GOOD_IDS) {
        const n = E.maxBuy(s, g);
        if (!n) continue;
        const gain = (E.quoteSell(s, g, n, p.id) - E.quoteBuy(s, g, n)) / E.travelDays(s, p.id);
        if (!best || gain > best.gain) best = { to: p.id, g, gain };
      }
    }
    if (!best || best.gain <= 0) { if (!E.wait(s)) break; continue; }
    E.buy(s, best.g, E.maxBuy(s, best.g));
    E.depart(s, best.to);
    if (s.encounter) {
      const ch = E.encounterChoices(s).filter(c => !c.disabled);
      E.resolveEncounter(s, (ch.find(c => c.id === 'grab' || c.id === 'pay' || c.id === 'around' || c.id === 'pass') ?? ch[0]).id);
    }
    E.arrive(s);
  }
  for (const g of GOOD_IDS) if (s.cargo[g]) E.sell(s, g, s.cargo[g]);
  return E.finish(s).total;
}

describe('balance', { timeout: 60000 }, () => {
  it('a sensible trader makes real money in a classic run', () => {
    const scores = Array.from({ length: 20 }, (_, i) => playBot(i + 1));
    scores.sort((a, b) => a - b);
    const median = scores[10];
    // eslint-disable-next-line no-console
    console.log('bot classic scores', scores.join(', '));
    expect(median).toBeGreaterThan(8000);
    expect(median).toBeLessThan(2_000_000);
  });

  it('a quick run is still winnable', () => {
    const scores = Array.from({ length: 20 }, (_, i) => playBot(i + 100, 'quick')).sort((a, b) => a - b);
    // eslint-disable-next-line no-console
    console.log('bot quick scores', scores.join(', '));
    expect(scores[10]).toBeGreaterThan(1500);
  });
});

describe('fair for a new captain', () => {
  // Plays like a first-timer: borrow the max on day one, always fly the ⭐ best-per-crate trade the map shows,
  // pay off any pirates, sell everything on arrival.
  function naiveRun(seed: number) {
    const s = E.newGame('classic', seed);
    E.borrow(s, E.borrowLimit(s));
    let trips = 0, good = 0;
    while (!s.over && E.daysLeft(s) > 0) {
      let pick: { to: PortId; g: GoodId; gain: number } | null = null;
      for (const p of PORTS) {
        if (!E.canTravel(s, p.id)) continue;
        const k = E.knownPrices(s, p.id);
        for (const g of GOOD_IDS) {
          const gain = k.sell[g] - E.buyPrice(s, g);
          if (gain > 0 && E.maxBuy(s, g) > 0 && (!pick || gain * E.maxBuy(s, g) > pick.gain)) pick = { to: p.id, g, gain: gain * E.maxBuy(s, g) };
        }
      }
      if (!pick) { if (E.daysLeft(s) > 0) E.advanceDay(s); continue; }
      const worth = s.cash + E.quoteSell(s, pick.g, 0);
      E.buy(s, pick.g, E.maxBuy(s, pick.g));
      E.depart(s, pick.to);
      if (s.encounter) {
        const ch = E.encounterChoices(s).filter(c => !c.disabled);
        E.resolveEncounter(s, (ch.find(c => c.id === 'pay' || c.id === 'around' || c.id === 'pass' || c.id === 'grab') ?? ch[0]).id);
      }
      E.arrive(s);
      for (const g of GOOD_IDS) if (s.cargo[g]) E.sell(s, g, s.cargo[g]);
      trips++; if (s.cash > worth) good++;
    }
    return { trips, good, total: E.score(s).total };
  }
  it('most trips pay off and borrowing the max on day one ends well ahead', () => {
    let trips = 0, good = 0; const totals: number[] = [];
    for (let seed = 1; seed <= 40; seed++) { const r = naiveRun(seed); trips += r.trips; good += r.good; totals.push(r.total); }
    totals.sort((a, b) => a - b);
    console.log('naive', (good / trips).toFixed(2), 'profitable trips; scores', totals[0], totals[20], totals[39]);
    expect(good / trips).toBeGreaterThan(0.8);
    expect(totals[4]).toBeGreaterThan(START_CASH - START_DEBT); // even the 10th percentile beats doing nothing
    expect(totals[20]).toBeGreaterThan(GOALS.classic[0]);        // a typical run earns the first star
  }, 60000);
});

describe('v1.6 freight economy', () => {
  it('a freighter carries food and ice only, charges daily, and must fit your cargo to leave', () => {
    const s = E.newGame('classic', 3);
    s.cash = 1e6;
    expect(E.holdFree(s, 'melon')).toBe(20);
    expect(E.hireFreighter(s, 2)).toBe(true);
    expect(E.holdFree(s, 'melon')).toBe(20 + FREIGHTERS[2].cap);
    expect(E.holdFree(s, 'crystal')).toBe(20);
    expect(E.buy(s, 'melon', 200)).toBe(true);
    expect(E.holdUsed(s)).toBe(0);              // all in the freighter
    expect(E.freighterUsed(s)).toBe(200);
    expect(E.hireFreighter(s, 1)).toBe(false);  // 200 melons don't fit in a small one + 20 hold
    expect(E.canDismiss(s)).toBe(false);
    const cash = s.cash; E.advanceDay(s);
    expect(cash - s.cash).toBe(FREIGHTERS[2].perDay);
    E.sell(s, 'melon', 200);
    expect(E.hireFreighter(s, 0)).toBe(true);
  });

  it('sold-out markets will not sell; markets with no buyers will not buy', () => {
    const s = E.newGame('classic', 4);
    s.cash = 1e6;
    s.events.push({ id: 900, kind: 'soldout', good: 'crystal', port: s.port, mult: 1.5, start: s.day, end: s.day + 2, text: '' });
    expect(E.maxBuy(s, 'crystal')).toBe(0);
    expect(E.buy(s, 'crystal', 1)).toBe(false);
    E.buy(s, 'parts', 3);
    s.events.push({ id: 901, kind: 'nobuy', good: 'parts', port: s.port, mult: 0.6, start: s.day, end: s.day + 2, text: '' });
    expect(E.sell(s, 'parts', 3)).toBe(0);
    expect(E.eventEffect(s.events[s.events.length - 2])).toContain("can't buy");
  });

  it('contracts can be filled from your warehouse at the destination and grow with your worth', () => {
    const s = E.newGame('classic', 8);
    s.cash = 1e6;
    E.buyWarehouse(s); E.buy(s, 'gum', 10); E.store(s, 'gum', 10);
    s.contracts = [{ id: 77, good: 'gum', qty: 10, from: 'moss', to: s.port, reward: 5000, due: s.day + 3 }];
    expect(E.canDeliver(s, s.contracts[0])).toBe(true);
    expect(E.deliver(s, 77)).toBe(5000);
    expect(s.warehouses[s.port]!.gum).toBe(0);
    const poor = E.newGame('classic', 8), rich = E.newGame('classic', 8);
    rich.cash = 5e6; rich.offers = {}; E.ensureOffers(rich);
    const val = (x: E.State) => E.offersHere(x).reduce((a, c) => a + c.reward, 0);
    expect(val(rich)).toBeGreaterThan(val(poor) * 5);
  });

  it('bulk hauling with a freighter pays for itself on a good food route', () => {
    let wins = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const s = E.newGame('classic', seed);
      s.port = 'moss'; s.cash = 60000;
      E.hireFreighter(s, 2);
      const start = s.cash;
      E.buy(s, 'melon', E.maxBuy(s, 'melon'));
      E.depart(s, 'glitter');
      if (s.encounter) { const ch = E.encounterChoices(s).filter(c => !c.disabled); E.resolveEncounter(s, (ch.find(c => c.id === 'pay' || c.id === 'around' || c.id === 'pass' || c.id === 'grab') ?? ch[0]).id); }
      E.arrive(s);
      E.sell(s, 'melon', s.cargo.melon);
      if (s.cash - start > 30000) wins++;
    }
    expect(wins).toBeGreaterThan(24);
  });
});

describe('engines', () => {
  it('every engine level makes some trips whole days shorter and never longer', () => {
    for (let lvl = 1; lvl < ENGINE_DAYS.length; lvl++) {
      let shorter = 0;
      for (const a of PORTS) for (const b of PORTS) {
        if (a.id === b.id) continue;
        const s = { ...E.newGame('classic', 1), port: a.id };
        const before = E.travelDays({ ...s, engine: lvl - 1 } as E.State, b.id), after = E.travelDays({ ...s, engine: lvl } as E.State, b.id);
        expect(after).toBeLessThanOrEqual(before);
        if (after < before) shorter++;
      }
      expect(shorter).toBeGreaterThan(5);
    }
  });
});

describe('quality pass', () => {
  it('pirates never take more than the share they promise', () => {
    for (let n = 1; n <= 30; n++) for (const frac of [0.2, 0.3, 0.35]) {
      const s = E.newGame('classic', n);
      s.cargo.relics = n; s.cargo.maps = n % 4; s.cargo.gum = n % 7;
      const before = E.totalCargo(s);
      E.loseCargo(s, frac);
      expect(before - E.totalCargo(s)).toBeLessThanOrEqual(before * frac + 1e-6);
    }
  });

  it('paying pirates with one or two crates costs credits instead of a crate', () => {
    const s = E.newGame('classic', 2);
    s.cargo.relics = 1; s.cash = 50000;
    s.travel = { from: 'nova', to: 'rust', days: 2 };
    s.encounter = { kind: 'pirates', strength: 2 };
    E.resolveEncounter(s, 'pay');
    expect(s.cargo.relics).toBe(1);
    expect(s.cash).toBe(44000);
  });

  it('one tap borrows the most you can ever borrow', () => {
    const s = E.newGame('classic', 1);
    E.borrow(s, E.borrowLimit(s));
    expect(E.borrowLimit(s)).toBeLessThanOrEqual(1000);
  });

  it('space whale: following costs a day and pays, and is blocked on the last day', () => {
    const s = E.newGame('classic', 5), day = s.day, cash = s.cash;
    s.travel = { from: 'nova', to: 'rust', days: 2 };
    s.encounter = { kind: 'whale', reward: 4000 };
    E.resolveEncounter(s, 'follow');
    expect(s.cash).toBe(cash + 4000);
    expect(s.day).toBe(day + 1);
    s.day = s.maxDays; s.encounter = { kind: 'whale', reward: 4000 };
    expect(E.encounterChoices(s).find(c => c.id === 'follow')!.disabled).toBe(true);
    expect(E.resolveEncounter(s, 'wave').good).toBe(true);
  });
});
