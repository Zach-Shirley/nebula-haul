// Writes test saves for the browser walkthrough (not shipped).
import * as E from '../src/engine';
import { writeFileSync } from 'fs';
const c = E.newGame('career', 42);
c.cash = 3e6; c.debt = 0; E.gainRep(c, 300); c.notes = [];
E.hireHauler(c, 0, E.bestRoutes(c, 0, 1)[0]);
c.lastSeen = Date.now() - 5 * 3.6e6;
const old: any = JSON.parse(JSON.stringify(E.newGame('classic', 9)));
for (const o of [old.cargo, old.paid, ...['jitter', 'drift', 'pressure', 'prevRef'].flatMap(k => Object.values(old[k]))]) for (const g of ['tea', 'silk', 'chips', 'pearls']) delete (o as any)[g];
old.day = 6;
writeFileSync(process.argv[2], JSON.stringify({ career: c, old }));
