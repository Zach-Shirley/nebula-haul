// Career arc simulation: a smart trader against a random one, same rules, same upgrades policy.
// Run: npx vite-node scripts/arc.ts [seeds] [days]
import * as E from '../src/engine';
import { SHIPS, HAULERS, PORT, GOOD, REP_TIERS, MODULES, type PortId, type GoodId } from '../src/data';

type Brain = 'smart' | 'random';
const pickR = <T>(s: E.State, a: T[]) => a[Math.floor(E.rand(s) * a.length)];

function settle(s: E.State, brain: Brain) {
  while (s.encounter) {
    const ch = E.encounterChoices(s).filter(c => !c.disabled);
    let id = ch[0].id;
    if (brain === 'smart') {
      const e = s.encounter;
      if (e.kind === 'pirates') id = (ch.find(c => c.id === 'fight')!.odds! > 0.6 ? 'fight' : ch.find(c => c.id === 'flee')!.odds! > 0.7 ? 'flee' : 'pay');
      else if (e.kind === 'storm') id = E.stormLoss(s) > 0.15 && ch.some(c => c.id === 'around') ? 'around' : 'push';
      else if (e.kind === 'derelict') id = E.boardOdds(s) > 0.65 ? 'board' : 'salvage';
      else if (e.kind === 'asteroids') id = E.rockOdds(s) > 0.6 ? 'thread' : 'around';
      else id = ch[0].id;
    } else id = pickR(s, ch).id;
    E.resolveEncounter(s, id);
  }
  E.arrive(s);
}

function manage(s: E.State, brain: Brain) {
  // pay down debt, buy ships, engines, shields, haulers: the same policy for both brains
  if (s.debt > 0 && s.cash > s.debt * 1.5) E.repay(s, s.debt);
  for (let i = SHIPS.length - 1; i > (s.ship ?? 0); i--) if (!E.canBuyShip(s, i) && E.shipPrice(s, i) * 1.6 < s.cash) { E.buyShip(s, i); break; }
  for (const u of ['engine', 'shields', 'scanner'] as const) { const c = E.upgradeCost(s, u); if (c !== null && c * 4 < s.cash) E.upgrade(s, u); }
  for (let type = HAULERS.length - 1; type >= 0; type--) {
    if (E.canHire(s, type) || HAULERS[type].cost * 2.5 > s.cash) continue;
    const routes = E.bestRoutes(s, type, 20);
    if (!routes.length) continue;
    const r = brain === 'smart' ? routes[0] : pickR(s, routes.slice(-Math.min(routes.length, 20)));
    E.hireHauler(s, type, brain === 'smart' ? r : { from: pickR(s, E.openPorts(s)).id, to: pickR(s, E.openPorts(s)).id, good: pickR(s, E.tradeGoods(s)).id });
  }
  if (brain === 'smart' && s.day % 7 === 0) for (const h of s.fleet ?? []) { const r = E.bestRoutes(s, h.type, 1)[0]; if (r) E.setRoute(s, h.id, r); }
  if (s.port === 'nova') { E.buyStation(s); for (const m of [...MODULES].sort((a, b) => (E.moduleCost(s, a.id) ?? Infinity) - (E.moduleCost(s, b.id) ?? Infinity))) { const c = E.moduleCost(s, m.id); if (c != null && c * 1.5 < s.cash) E.buildModule(s, m.id); } }
  const b = E.bountyOffer(s); if (b && E.fightOdds(s, b.strength) > 0.6) E.takeBounty(s);
}

export function play(seed: number, brain: Brain, maxDays: number) {
  const s = E.newGame('career', seed);
  const reached: Record<string, number> = {}, trips: Record<string, number> = {}, tiers: number[] = [];
  E.borrow(s, E.borrowLimit(s));
  while (s.day < maxDays && E.modulesBuilt(s) < 9) {
    if (E.isBroke(s)) { if (!E.rescue(s)) { E.wait(s); continue; } }
    // sell what we carry
    for (const c of [...(s.contracts ?? [])]) if (E.canDeliver(s, c)) E.deliver(s, c.id);
    const keep = (g: GoodId) => (s.contracts ?? []).filter(c => c.good === g).reduce((a, c) => a + c.qty, 0);
    for (const { id: g } of E.tradeGoods(s)) if (s.cargo[g] > keep(g) && E.canSellHere(s, g)) E.sell(s, g, s.cargo[g] - keep(g));
    manage(s, brain);
    let to: PortId, good: GoodId | null = null;
    if (brain === 'smart') {
      const best = Object.entries(E.bestTrades(s)).sort((a, b) => b[1]!.profit - a[1]!.profit)[0];
      to = best[0] as PortId; good = best[1]!.good;
      // take jobs worth doing: cheap to fill here, due in time; if one pays well, fly there instead
      for (const o of [...E.offersHere(s)]) if ((s.contracts?.length ?? 0) < E.maxContracts(s) && E.canBuyHere(s, o.good) && E.quoteBuy(s, o.good, o.qty) < Math.min(o.reward * 0.7, s.cash * 0.6) && o.qty <= E.holdFree(s, o.good)) { E.acceptContract(s, o.id); E.buy(s, o.good, o.qty); }
      const job = (s.contracts ?? []).filter(c => E.canTravel(s, c.to)).sort((a, b) => a.due - b.due)[0];
      if (job && (job.due - s.day <= E.travelDays(s, job.to) + 1 || job.reward > (E.bestTrades(s)[to]?.profit ?? 0))) { to = job.to; good = E.bestTrades(s)[to]?.good ?? null; }
      for (const c of s.contracts ?? []) if (c.to === to && s.cargo[c.good] < c.qty) { const n = Math.min(c.qty - s.cargo[c.good], E.maxBuy(s, c.good)); if (n > 0) E.buy(s, c.good, n); }
      if (good) E.buy(s, good, E.maxBuy(s, good));
    } else {
      const ports = E.openPorts(s).filter(p => E.canTravel(s, p.id));
      to = pickR(s, ports).id;
      const affordable = E.tradeGoods(s).filter(g => E.maxBuy(s, g.id) > 0);
      if (affordable.length) { good = pickR(s, affordable).id; E.buy(s, good, E.maxBuy(s, good)); }
    }
    if (!E.canTravel(s, to)) { E.wait(s); continue; }
    E.depart(s, to); settle(s, brain);
    for (const g of E.checkGoals(s)) { reached[g.id] = s.day; trips[g.id] = s.stats.trips; }
    tiers[E.tier(s)] ??= s.day;
  }
  return { s, reached, trips, tiers, worth: E.score(s).total };
}

if (process.argv[2] === '0') process.exit; const seeds = +(process.argv[2] ?? 6), days = +(process.argv[3] ?? 500);
const med = (a: number[]) => { const b = a.filter(x => x !== undefined).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : NaN; };
for (const brain of ['smart', 'random'] as Brain[]) {
  const runs = Array.from({ length: seeds }, (_, i) => play(1000 + i * 17, brain, days));
  const at = (d: number) => med(runs.map(r => r.s.history![d - 1] ?? r.s.history!.at(-1)!));
  console.log(`\n${brain}: worth at day 30 ${Math.round(at(30)).toLocaleString()} · 100 ${Math.round(at(100)).toLocaleString()} · 200 ${Math.round(at(200)).toLocaleString()} · end ${Math.round(med(runs.map(r => r.worth))).toLocaleString()} (days ${med(runs.map(r => r.s.day))})`);
  console.log('  reputation tier reached (median day):', REP_TIERS.map((t, i) => `${t.name} ${med(runs.map(r => r.tiers[i]))}`).join(' · '));
  console.log('  goals reached (median day, n of', seeds + '):', E.GOALS_CAREER.map(g => { const ds = runs.map(r => r.reached[g.id]).filter(x => x !== undefined); return `${g.id} ${ds.length ? med(ds) : '-'}${ds.length < seeds ? `(${ds.length})` : ''}`; }).join(' · '));
  console.log('  trips at goal (median):', ['w1m', 'trusted', 'bounty1', 'w10m', 'respected', 'w100m', 'renowned', 'w1b', 'legend', 'station', 'module1', 'w10b', 'fullstation'].map(id => `${id} ${med(runs.map(r => r.trips[id]))}`).join(' · '));
  console.log('  fleet', med(runs.map(r => r.s.fleet!.length)), 'ship', med(runs.map(r => r.s.ship!)), 'delivered', med(runs.map(r => r.s.stats.delivered ?? 0)), 'haulLog/day', med(runs.map(r => r.s.haulLog ?? 0)));
}
