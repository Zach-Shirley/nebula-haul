import { describe, it, expect } from 'vitest';
import * as E from '../src/engine';
import { GOOD_IDS, type PortId } from '../src/data';

/** A state whose board offers the wanted extra, docked with nothing aboard. */
function withExtra(id: E.Extra['id'], mode: 'classic' | 'career' = 'classic') {
  for (let seed = 1; seed < 3000; seed++) {
    const s = E.newGame(mode, seed), t = s.board!.list.find(x => x.extra?.id === id);
    if (t) return { s, to: t.to, x: t.extra! };
  }
  throw new Error(`no ${id}`);
}
const clear = (s: E.State) => { while (s.encounter) E.resolveEncounter(s, E.encounterChoices(s).filter(c => !c.disabled).slice(-1)[0].id); };

describe('trips on offer', () => {
  it('three different ports you can reach, the first plain and the others with something extra', () => {
    for (let seed = 1; seed < 200; seed++) {
      const s = E.newGame('classic', seed), l = s.board!.list;
      expect(l).toHaveLength(3);
      expect(new Set(l.map(t => t.to)).size).toBe(3);
      expect(l.every(t => E.canTravel(s, t.to))).toBe(true);
      expect(l[0].extra).toBeUndefined();
      expect(l[1].extra && l[2].extra && l[1].extra.id !== l[2].extra.id).toBe(true);
    }
  });
  it('uses none of the run\'s random numbers, so a Daily Run stays the same for everyone', () => {
    const s = E.newGame('classic', 4), rng = s.rng, list = s.board!.list;
    s.board = undefined; E.ensureBoard(s);
    expect(s.rng).toBe(rng);
    expect(s.board!.list).toEqual(list);
  });
  it('is good for one day at one port, and an old save gets one', () => {
    const s = E.newGame('classic', 4), { to } = s.board!.list[1];
    expect(E.extraTo(s, to)).toBeTruthy();
    s.day++;
    expect(E.extraTo(s, to)).toBeUndefined();
    delete s.board;
    E.migrate(s);
    expect(s.board!.day).toBe(s.day);
  });
  it('a passenger pays what the card says on landing', () => {
    const { s, to, x } = withExtra('passenger'), t = structuredClone(s);
    t.board = undefined;
    for (const a of [s, t]) { E.depart(a, to); a.encounter = null; E.arrive(a); }
    expect(s.cash - t.cash).toBe(x.value);
  });
  it('a buyer pays for the crates that arrive, never more than asked for', () => {
    const { s, to, x } = withExtra('buyer'), load = E.bestLoad(s, to);
    expect(load.good).toBe(x.good);
    E.buy(s, x.good!, x.qty!);
    E.depart(s, to); s.encounter = null; s.cargo[x.good!] = 1;
    const cash = s.cash; E.arrive(s);
    expect(s.cash - cash).toBe(x.value);
  });
  it('a wreck is always met, with the promised credits', () => {
    const { s, to, x } = withExtra('wreck');
    expect(E.depart(s, to)).toMatchObject({ kind: 'derelict', cash: x.value });
  });
  it('a tail wind takes a day off that trip only', () => {
    const { s, to } = withExtra('wind'), d = E.travelDays(s, to);
    const plain = { ...s, board: undefined };
    expect(E.travelDays(plain, to)).toBe(d + 1);
  });
  it('a voucher takes 40% off one upgrade, until you leave', () => {
    const s = E.newGame('classic', 1); s.port = 'cinder' as PortId; s.cash = 1e6;
    const full = E.upgradeCost(s, 'engine')!;
    s.voucher = s.port;
    expect(E.upgradeCost(s, 'engine')).toBe(Math.round(full * 0.6));
    expect(E.upgrade(s, 'engine')).toBe(true);
    expect(s.voucher).toBeUndefined();
    s.voucher = s.port; E.depart(s, 'nova' as PortId);
    expect(s.voucher).toBeUndefined();
  });
  it('sell all leaves contract goods alone', () => {
    const s = E.newGame('classic', 8); s.cash = 1e6;
    E.buy(s, 'melon', 10); E.buy(s, 'ice', 5);
    s.contracts = [{ id: 99, good: 'melon', qty: 4, from: 'nova', to: 'cinder', reward: 1, due: 9 } as E.Contract];
    E.sellAll(s);
    expect(GOOD_IDS.filter(g => s.cargo[g])).toEqual(E.canSellHere(s, 'melon') ? ['melon'] : []);
    expect(s.cargo.melon).toBe(4);
  });
  it('a board in every mode, all the way through a run', () => {
    for (const mode of ['quick', 'career'] as const) {
      const s = E.newGame(mode, 77);
      for (let i = 0; i < 30 && E.daysLeft(s) > 0; i++) {
        E.sellAll(s);
        const on = s.board?.list ?? [], t = on[i % 3] ?? on[0]; // none when no port is close enough for the last days
        if (!t) { E.wait(s); continue; }
        const load = E.bestLoad(s, t.to);
        if (load.good) expect(E.buy(s, load.good, load.n)).toBe(true);
        E.depart(s, t.to); clear(s); E.arrive(s);
        expect(s.port).toBe(t.to);
        expect(Number.isFinite(s.cash)).toBe(true);
      }
    }
  });
});
