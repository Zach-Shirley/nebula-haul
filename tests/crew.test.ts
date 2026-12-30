import { describe, it, expect } from 'vitest';
import * as E from '../src/engine';
import { CREW, MATE, SEAT_TRIPS, applicants, type CrewId } from '../src/crew';
import { GOOD_IDS, PORTS, HOLD_LEVELS, INTEREST, type PortId } from '../src/data';

const withMate = (id: CrewId, mode: 'classic' | 'career' = 'classic', seed = 5) => { const s = E.newGame(mode, seed); s.crew = [id]; return s; };

describe('crew', () => {
  it('offers three different people for every seat, the same for everyone on one seed', () => {
    for (let seed = 1; seed < 300; seed++) {
      const hired: CrewId[] = [];
      for (let seat = 0; seat < 5; seat++) {
        const who = applicants(seed, hired);
        expect(new Set(who).size).toBe(3);
        expect(who.some(c => hired.includes(c))).toBe(false);
        expect(new Set(who.map(c => MATE[c].kind)).size).toBeGreaterThan(1);
        expect(applicants(seed, hired)).toEqual(who);
        hired.push(who[seed % 3]);
      }
      expect(hired.includes('gunner') && hired.includes('expirate')).toBe(false);
    }
    const seen = new Set<string>(); for (let seed = 1; seed < 400; seed++) for (const c of applicants(seed, ['cook', 'packer'])) seen.add(c);
    expect(seen.size).toBe(CREW.length - 2);
  });

  it('opens seats after set numbers of trips, and only takes someone on offer', () => {
    const s = E.newGame('classic', 9), offer = E.crewOffer(s);
    expect(offer.length).toBe(3);
    expect(E.hireMate(s, CREW.find(c => !offer.includes(c.id))!.id)).toBe(false);
    expect(E.hireMate(s, offer[0])).toBe(true);
    expect(E.crewOffer(s)).toEqual([]);
    expect(E.nextSeatIn(s)).toBe(SEAT_TRIPS[1]);
    s.stats.trips = SEAT_TRIPS[1];
    expect(E.crewOffer(s).length).toBe(3);
    s.stats.trips = 99;
    expect(E.seatsOpen(s)).toBe(3);
    s.mode = 'career';
    expect(E.seatsOpen(s)).toBe(5);
  });

  it('picking a mate never changes prices, news or trips for the rest of a Daily Run', () => {
    const a = E.newDaily('2026-12-29'), b = E.newDaily('2026-12-29');
    E.hireMate(a, E.crewOffer(a)[0]); E.hireMate(b, E.crewOffer(b)[1]);
    for (let d = 0; d < 12; d++) { E.advanceDay(a); E.advanceDay(b); }
    expect(a.rng).toBe(b.rng);
    expect(a.events).toEqual(b.events);
  });

  it('nobody makes buying and selling straight back pay', () => {
    for (const c of CREW) for (let seed = 1; seed < 12; seed++) {
      const s = withMate(c.id, 'classic', seed); s.cash = 1e7;
      for (let d = 0; d < 6; d++) E.advanceDay(s);
      for (const p of PORTS.filter(x => !x.frontier)) for (const g of GOOD_IDS.slice(0, 9)) {
        s.port = p.id;
        expect(E.sellPrice(s, g)).toBeLessThan(E.buyPrice(s, g));
      }
    }
  });

  it('each one does what the card says', () => {
    const plain = E.newGame('classic', 5);
    expect(E.sellPrice(withMate('cook'), 'melon') / E.sellPrice(plain, 'melon')).toBeCloseTo(1.1, 1);
    expect(E.sellPrice(withMate('cook'), 'parts')).toBe(E.sellPrice(plain, 'parts'));
    expect(E.holdCap(withMate('packer'))).toBe(HOLD_LEVELS[0] * 1.25);
    expect(E.upgradeCost(withMate('mechanic'), 'hold')).toBe(Math.round(E.upgradeCost(plain, 'hold')! * 0.7));
    const nav = withMate('navigator');
    nav.port = plain.port = 'moss';
    for (const p of PORTS.filter(x => !x.frontier && x.id !== 'moss')) { const d = E.travelDays(plain, p.id); expect(E.travelDays(nav, p.id)).toBe(d >= 3 ? d - 1 : d); }
    expect(E.stormLoss(nav)).toBe(0);
    const bank = withMate('banker'); const owed = bank.debt; E.advanceDay(bank); expect(bank.debt).toBe(owed);
    const loan = E.newGame('classic', 5); E.advanceDay(loan); expect(loan.debt).toBe(Math.ceil(owed * (1 + INTEREST)));
    expect(E.maxContracts(withMate('agent'))).toBe(E.maxContracts(plain) + 1);
    expect(E.fightOdds(withMate('gunner'), 1)).toBeCloseTo(E.fightOdds(plain, 1) + 0.3, 5);
    expect(E.newsMult(withMate('reporter'), 1.4)).toBeCloseTo(1.6, 5);
    expect(E.newsMult(withMate('reporter'), 0.6)).toBeCloseTo(0.4, 5);
  });

  it('a Job Finder raises the pay of jobs already on the board', () => {
    const s = E.newGame('classic', 5), before = E.offersHere(s).map(c => c.reward);
    s.seed = Array.from({ length: 200 }, (_, i) => i).find(i => applicants(i, []).includes('agent'))!;
    E.hireMate(s, 'agent');
    E.offersHere(s).forEach((c, i) => expect(c.reward / before[i]).toBeCloseTo(1.25, 1));
  });

  it('a Mail Carrier is paid at each port once in six days', () => {
    const s = withMate('postman');
    s.docked = { nova: s.day };
    const go = (to: PortId) => { const c = s.cash; s.travel = { from: s.port, to, days: 1 }; E.advanceDay(s); s.encounter = null; E.arrive(s); return s.cash - c; };
    expect(go('moss')).toBeGreaterThanOrEqual(3000);
    expect(go('nova')).toBe(0);
    expect(go('moss')).toBe(0);
    for (let i = 0; i < 6; i++) E.advanceDay(s);
    expect(go('nova')).toBeGreaterThanOrEqual(3000);
  });

  it('an Ex-Pirate turns pirates into friends, but not wanted captains', () => {
    const s = withMate('expirate'); s.cargo.melon = 20;
    s.travel = { from: 'nova', to: 'rust', days: 2 }; s.encounter = { kind: 'pirates', strength: 3 };
    expect(E.encounterChoices(s).map(c => c.id)).toEqual(['friends']);
    const cash = s.cash; expect(E.resolveEncounter(s, 'friends').good).toBe(true);
    expect(s.cash).toBeGreaterThan(cash); expect(s.cargo.melon).toBe(20);
    s.encounter = { kind: 'pirates', strength: 5, boss: 'Captain Rustfang' };
    expect(E.encounterChoices(s).length).toBe(3);
  });

  it('a run saved before crews loads and gets its open seats', () => {
    const s = E.newGame('classic', 4); s.stats.trips = 3;
    const old = JSON.parse(JSON.stringify(s)); delete old.crew; delete old.docked;
    const m = E.migrate(old);
    expect(E.sellPrice(m, 'gum')).toBe(E.sellPrice(s, 'gum'));
    expect(E.hireMate(m, E.crewOffer(m)[0])).toBe(true);
    expect(E.hireMate(m, E.crewOffer(m)[0])).toBe(true);
    expect(E.crewOffer(m)).toEqual([]);
  });
});
