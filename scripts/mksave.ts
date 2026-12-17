// Writes test saves for the browser walkthrough (not shipped).
import * as E from '../src/engine';
import { writeFileSync } from 'fs';
const c = E.newGame('career', 42);
c.cash = 3e6; c.debt = 0; E.gainRep(c, 300); c.notes = [];
for (let d = 0; d < 9; d++) E.advanceDay(c); c.notes = [];
c.bounty = { name: 'Mad Molly Vortex', port: 'moss', strength: 5, reward: 420000, rep: 23, due: c.day + 10 };
if (process.argv[3] === 'late') { E.gainRep(c, 5000); c.notes = []; c.events.push({ id: 990, kind: 'fair', port: 'ember', good: null, mult: 1.25, start: c.day, end: c.day + 3, text: 'The Frontier Trade Fair comes to Ember Gate! Merchants pay extra for everything, and charge extra too.' } as any, { id: 991, kind: 'convoy', port: 'vela', good: null, mult: 2, start: c.day, end: c.day + 3, text: 'The Haulers\' Guild runs an escorted convoy through Vela Outpost. Haulers on its routes earn double.' } as any); }
E.hireHauler(c, 0, E.bestRoutes(c, 0, 1)[0]);
c.lastSeen = Date.now() - 5 * 3.6e6;
const old: any = JSON.parse(JSON.stringify(E.newGame('classic', 9)));
for (const o of [old.cargo, old.paid, ...['jitter', 'drift', 'pressure', 'prevRef'].flatMap(k => Object.values(old[k]))]) for (const g of ['tea', 'silk', 'chips', 'pearls']) delete (o as any)[g];
old.day = 6;
// a station owner, back at Nova after 5 hours with one module built
const st = E.newGame('career', 43);
st.debt = 0; E.gainRep(st, 5000); st.notes = []; st.port = 'nova'; st.station = true; st.modules = { ring: 1 }; st.cash = 9e8; st.ship = 5;
for (let d = 0; d < 9; d++) E.advanceDay(st); st.notes = []; st.goals = E.GOALS_CAREER.slice(0, 26).map(g => g.id);
st.lastSeen = Date.now() - 5 * 3.6e6;
// mid-trip scenarios for the skipped paths: pirates, a storm, and being broke where no bank lends
const trip = (seed: number, enc: any, rngOff = 0) => {
  const t = E.newGame('career', seed); t.notes = []; t.cash = 8000; t.debt = 0;
  for (let d = 0; d < 9; d++) E.advanceDay(t); t.notes = [];
  t.cargo.gum = 30; t.paid.gum = 120; t.travel = { from: 'nova', to: 'moss', days: 2 }; t.encounter = enc; t.rng = (t.rng + rngOff) >>> 0;
  return t;
};
const broke = (again: boolean) => {
  const b = E.newGame('career', 61); b.notes = [];
  for (let d = 0; d < 40; d++) E.advanceDay(b); b.notes = [];
  b.port = 'rust'; b.cash = 0; b.debt = 3000; for (const g of Object.keys(b.cargo)) (b.cargo as any)[g] = 0;
  if (again) { b.rescued = true; b.rescuedDay = b.day - 3; }
  return b;
};
const paths = {
  pirates: [0, 1, 2, 3].map(k => trip(70 + k, { kind: 'pirates', strength: 2 }, k * 7919)),
  storm: [0, 1].map(k => trip(80 + k, { kind: 'storm' }, k * 104729)),
  broke: broke(false), brokeAgain: broke(true),
};
writeFileSync(process.argv[2], JSON.stringify({ career: c, old, station: st, paths }));
