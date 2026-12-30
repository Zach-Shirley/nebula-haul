// The crew: who can join, and how each one changes the way you trade. Portraits are drawn in crewArt.ts.
import type { GoodId } from './data';

export type CrewId = 'cook' | 'robot' | 'jeweller' | 'navigator' | 'packer' | 'banker' | 'postman' | 'agent' | 'expirate' | 'gunner' | 'reporter' | 'mechanic';
export interface Mate {
  id: CrewId;
  name: string;
  perk: string;   // the exact effect
  careerPerk?: string; // the same, naming the frontier goods too
  plan: string;   // what to do with it
  kind: 'goods' | 'ship' | 'money' | 'space'; // an offer never shows three of one kind
  color: string;
  goods?: GoodId[]; // these sell for SALE_BONUS more, everywhere
}

/** Never more than this: shops pay 9.6% less than they charge, so 10% still can't be bought and sold back at a profit. */
export const SALE_BONUS = 0.1;
export const POST_DAYS = 6;

export const CREW: Mate[] = [
  { id: 'cook', name: 'Cook', kind: 'goods', color: '#ff8a5c', goods: ['gum', 'melon', 'noodle', 'tea'], perk: 'Gum, melons and noodles sell for 10% more.', careerPerk: 'Gum, melons, noodles and tea sell for 10% more.', plan: 'Fill up on cheap food.' },
  { id: 'robot', name: 'Robot Builder', kind: 'goods', color: '#7fb2ff', goods: ['parts', 'cores', 'chips'], perk: 'Robot Parts and Fusion Cores sell for 10% more.', careerPerk: 'Robot Parts, Fusion Cores and Quantum Chips sell for 10% more.', plan: 'Buy them at Cinder Forge.' },
  { id: 'jeweller', name: 'Jeweller', kind: 'goods', color: '#e58bff', goods: ['crystal', 'relics', 'silk', 'pearls'], perk: 'Glow Crystals and Alien Relics sell for 10% more.', careerPerk: 'Glow Crystals, Alien Relics, Star Silk and Void Pearls sell for 10% more.', plan: 'Carry fewer, pricier crates.' },
  { id: 'navigator', name: 'Navigator', kind: 'ship', color: '#4de1ff', perk: 'Trips of 3 days or more take a day less. Storms never cost you cargo.', plan: 'Fly to far ports.' },
  { id: 'packer', name: 'Packer', kind: 'ship', color: '#ffc861', perk: 'Your hold fits 25% more crates.', plan: 'Carry more of everything.' },
  { id: 'mechanic', name: 'Mechanic', kind: 'ship', color: '#9fe08a', perk: 'Everything at a shipyard costs 30% less.', plan: 'Upgrade early.' },
  { id: 'banker', name: 'Banker', kind: 'money', color: '#5fe0b0', perk: 'Your loan stops growing.', plan: 'Borrow a lot and buy big.' },
  { id: 'postman', name: 'Mail Carrier', kind: 'money', color: '#ff7d9c', perk: `Get paid at every port you haven't docked at for ${POST_DAYS} days.`, plan: 'Keep visiting different ports.' },
  { id: 'agent', name: 'Job Finder', kind: 'money', color: '#d9b38c', perk: 'Contracts pay 25% more, and you can hold one extra.', plan: 'Check the job board.' },
  { id: 'reporter', name: 'Reporter', kind: 'money', color: '#c9d4ff', perk: 'News moves prices half as much again, up and down.', plan: 'Chase the news.' },
  { id: 'expirate', name: 'Ex-Pirate', kind: 'space', color: '#b48bff', perk: 'Pirates are old friends. They let you pass and share their loot.', plan: 'Fly the dangerous lanes.' },
  { id: 'gunner', name: 'Gunner', kind: 'space', color: '#ff6b6b', perk: 'Win 30% more fights, and beaten pirates drop double loot.', plan: 'Pick fights.' },
];
export const MATE = Object.fromEntries(CREW.map(c => [c.id, c])) as Record<CrewId, Mate>;

/** Trips you must have finished before each seat opens. The first is filled before you leave; the last two are Career only. */
export const SEAT_TRIPS = [0, 2, 5, 15, 35];
export const seatCount = (career: boolean) => career ? 5 : 3;
/** Better once you know the game, so they aren't offered for the first seat. */
const LATER: CrewId[] = ['gunner', 'mechanic', 'reporter'];

/** The three who want the next seat. Worked out from the run's seed alone, so a Daily Run offers everyone the same people. */
export function applicants(seed: number, hired: CrewId[]): CrewId[] {
  const seat = hired.length;
  let h = (seed ^ Math.imul(seat + 1, 0x9e3779b1)) | 0;
  const next = () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), h | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const order = CREW.map(c => ({ c, r: next() })).sort((a, b) => a.r - b.r).map(x => x.c);
  const free = order.filter(c => !hired.includes(c.id)
    && !(seat === 0 && LATER.includes(c.id))
    && !(seat >= 3 && c.id === 'mechanic')            // little left to buy by then
    && !(c.id === 'gunner' && hired.includes('expirate')) && !(c.id === 'expirate' && hired.includes('gunner')));
  const out: Mate[] = [];
  for (const c of free) if (out.length < 3 && !out.some(o => o.kind === c.kind)) out.push(c);
  for (const c of free) if (out.length < 3 && !out.includes(c)) out.push(c);
  return out.map(c => c.id);
}
