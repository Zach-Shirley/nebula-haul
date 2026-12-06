/**
 * The player's ship, drawn as inline SVG that shows every upgrade.
 * Side view, pointing right. Styles and animation live in visual.css (.shipart).
 *
 * Layout, stern to nose:  [freighter] ~tow beam~ [flame][engine block][cargo pods...][bridge]
 * The viewBox is fitted to the ship, and its size is exposed as the CSS variables
 * --ship-w / --ship-h so a container can scale ships by real length (see .shipart.grow).
 */

export interface ShipLook {
  hold: number; engine: number; shields: number; turret: number; decoys: number;
  afterburner: number; scanner: number; computer: number; freighter: number;
}

/** Kid-friendly captions for a "what's on my ship" legend. */
export const SHIP_PARTS: Record<keyof ShipLook, string> = {
  hold: 'Bigger hold = longer ship with more cargo pods',
  engine: 'Better engines = more nozzles and a hotter flame',
  shields: 'Shields = a glowing bubble that gets thicker',
  turret: 'Laser turret = the little cannon on top',
  decoys: 'Decoys = the balloons hanging underneath',
  afterburner: 'Afterburner = pink booster rings and a longer flame',
  scanner: 'Scanner = the radar dish above the bridge',
  computer: 'Trade computer = the glowing screen on the bridge',
  freighter: 'Freighter = the tanker towed behind on a light beam',
};

const CY = 44;          // centre line
const VH = 88;          // viewBox height (constant, so every ship shares one scale)
const POD = 18;         // length of one cargo pod slot
const BRIDGE = 52;      // length of the bridge / nose section
const ENG = 18;         // length of the engine block
const NOZ = 6;          // how far the nozzles stick out behind the block

interface EngineSpec { half: number; noz: number[]; r: number; len: number; stops: [string, string, string, string]; glow: string; }
const ENGINES: EngineSpec[] = [
  { half: 9, noz: [0], r: 6, len: 20, stops: ['#fffbe0', '#ffd166', '#ff8a3d', '#ff4f4f'], glow: '#ffb347' },
  { half: 11, noz: [-6, 6], r: 4.6, len: 25, stops: ['#ffffff', '#9af0ff', '#4de1ff', '#9b5cff'], glow: '#4de1ff' },
  { half: 13, noz: [-7, 7], r: 5.4, len: 31, stops: ['#ffffff', '#c9f8ff', '#4de1ff', '#4d7dff'], glow: '#7cf0ff' },
  { half: 15, noz: [-9.5, 0, 9.5], r: 4.3, len: 38, stops: ['#ffffff', '#ecd9ff', '#b98cff', '#ff4fd8'], glow: '#c9a4ff' },
];

interface FreighterSpec { tanks: number; r: number; }
const FREIGHTERS: (FreighterSpec | null)[] = [null, { tanks: 2, r: 8 }, { tanks: 3, r: 9.5 }, { tanks: 4, r: 11 }];

let artN = 0;
const lvl = (v: number | undefined, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
const n1 = (v: number) => +v.toFixed(1);

/** One flame: a soft teardrop from (x, y) trailing left, with a white-hot core. */
function flamePath(x: number, y: number, h: number, len: number) {
  return `M${n1(x)} ${n1(y - h)} C${n1(x - len * .35)} ${n1(y - h * 1.05)} ${n1(x - len * .7)} ${n1(y - h * .3)} ${n1(x - len)} ${n1(y)} C${n1(x - len * .7)} ${n1(y + h * .3)} ${n1(x - len * .35)} ${n1(y + h * 1.05)} ${n1(x)} ${n1(y + h)}Z`;
}

export function shipArt(look: ShipLook, opts: { cls?: string; flame?: boolean } = {}): string {
  const n = ++artN;
  const id = (k: string) => `sa${n}${k}`;
  const hold = lvl(look.hold, 5), engine = lvl(look.engine, 3), shields = lvl(look.shields, 3);
  const turret = lvl(look.turret, 1), decoys = lvl(look.decoys, 1), afterburner = lvl(look.afterburner, 1);
  const scanner = lvl(look.scanner, 1), computer = lvl(look.computer, 1), freighter = lvl(look.freighter, 3);
  const showFlame = opts.flame !== false;

  const e = ENGINES[engine];
  const fr = FREIGHTERS[freighter];
  const pods = hold + 1;
  const L = ENG + pods * POD + BRIDGE;
  const F = e.len + (afterburner ? 14 : 0);          // flame length
  const hy = Math.min(27, CY - e.half - 5);           // height of the fin tips / tow beam

  // ---- x layout (left to right) ----
  const PAD = 5;
  let frX = 0, frLen = 0;
  let S: number;                                      // stern: back face of the engine block
  if (fr) {
    frLen = 6 + fr.tanks * (fr.r * 2 + 1) + 12;
    frX = PAD + 9;                                    // room for the freighter's own little flame
    S = frX + frLen + F + NOZ + 8;
  } else {
    S = PAD + F + NOZ;
  }
  const B = S + ENG + pods * POD;                     // back of the bridge
  const nose = S + L;
  const W = n1(nose + (shields ? 15 : 6));
  const mid = (S + nose) / 2;

  const defs: string[] = [];
  const back: string[] = [];   // behind the hull
  const body: string[] = [];
  const front: string[] = [];  // over the hull

  defs.push(
    `<linearGradient id="${id('h')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f8ff"/><stop offset=".5" stop-color="#b3bde4"/><stop offset="1" stop-color="#4c5487"/></linearGradient>`,
    `<linearGradient id="${id('p')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a66b4"/><stop offset=".45" stop-color="#2b3270"/><stop offset="1" stop-color="#141840"/></linearGradient>`,
    `<linearGradient id="${id('m')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7f89bd"/><stop offset=".5" stop-color="#3d4478"/><stop offset="1" stop-color="#1b1f47"/></linearGradient>`,
    `<linearGradient id="${id('g')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9fbff"/><stop offset=".45" stop-color="#4de1ff"/><stop offset="1" stop-color="#2a6fd6"/></linearGradient>`,
    `<linearGradient id="${id('f')}" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="${e.stops[0]}"/><stop offset=".22" stop-color="${e.stops[1]}"/><stop offset=".55" stop-color="${e.stops[2]}"/><stop offset="1" stop-color="${e.stops[3]}" stop-opacity="0"/></linearGradient>`,
  );

  // ---- shields (back glow) ----
  const srx = L / 2 + 9, sry = 33;
  if (shields) {
    defs.push(`<radialGradient id="${id('s')}"><stop offset=".55" stop-color="#4de1ff" stop-opacity="0"/><stop offset=".9" stop-color="#4de1ff" stop-opacity="${[0, .14, .2, .26][shields]}"/><stop offset="1" stop-color="#9b5cff" stop-opacity="${[0, .22, .3, .4][shields]}"/></radialGradient>`);
    back.push(`<ellipse class="shield-fill" cx="${n1(mid)}" cy="${CY}" rx="${n1(srx)}" ry="${sry}" fill="url(#${id('s')})"/>`);
  }

  // ---- freighter + tow beam ----
  if (fr) {
    const r = fr.r, step = r * 2 + 1;
    const cabX = frX + 6 + fr.tanks * step, cabH = Math.max(6, r * .72);
    const mastX = cabX + 4.5;
    defs.push(
      `<radialGradient id="${id('ti')}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#9eeaff"/><stop offset="1" stop-color="#1c4f86"/></radialGradient>`,
      `<radialGradient id="${id('tf')}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff8d8"/><stop offset=".4" stop-color="#ffc857"/><stop offset="1" stop-color="#8a4313"/></radialGradient>`,
      `<linearGradient id="${id('ff')}" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#4de1ff"/><stop offset="1" stop-color="#9b5cff" stop-opacity="0"/></linearGradient>`,
    );
    // tow beam: soft halo, bright core, travelling dashes
    const bx1 = n1(mastX), bx2 = n1(S + 1);
    back.push(
      `<g class="tow"><path d="M${bx1} ${hy}H${bx2}" stroke="#4de1ff" stroke-width="5" stroke-linecap="round" opacity=".22"/>` +
      `<path d="M${bx1} ${hy}H${bx2}" stroke="#bff6ff" stroke-width="1.5" stroke-linecap="round"/>` +
      `<path class="tow-dash" d="M${bx1} ${hy}H${bx2}" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="1 9"/></g>`,
    );
    const g: string[] = [];
    if (showFlame) g.push(`<path class="flame" d="${flamePath(frX - 2, CY, 2.6, 8)}" fill="url(#${id('ff')})"/>`);
    // spine, tail thruster
    g.push(`<rect x="${n1(frX + 3)}" y="${CY - 2.5}" width="${n1(cabX - frX)}" height="5" rx="2.5" fill="#8d97c7"/>`);
    g.push(`<path d="M${n1(frX + 7)} ${CY - 5}H${n1(frX + 2)}L${n1(frX - 2)} ${CY - 3.4}V${CY + 3.4}L${n1(frX + 2)} ${CY + 5}H${n1(frX + 7)}Z" fill="url(#${id('m')})" stroke="#1b1f47" stroke-width=".6" stroke-linejoin="round"/>`);
    // mast + cab
    g.push(`<path d="M${n1(mastX)} ${n1(CY - cabH + 1)}V${hy}" stroke="#aab4dc" stroke-width="1.6" stroke-linecap="round"/>`);
    g.push(`<path d="M${n1(cabX - 1)} ${n1(CY - cabH)}H${n1(cabX + 4)}C${n1(cabX + 9)} ${n1(CY - cabH)} ${n1(cabX + 12)} ${n1(CY - cabH * .45)} ${n1(cabX + 12)} ${CY}C${n1(cabX + 12)} ${n1(CY + cabH * .45)} ${n1(cabX + 9)} ${n1(CY + cabH)} ${n1(cabX + 4)} ${n1(CY + cabH)}H${n1(cabX - 1)}Z" fill="url(#${id('h')})"/>`);
    g.push(`<rect x="${n1(cabX + 4)}" y="${n1(CY - cabH * .5)}" width="5" height="${n1(cabH * .5)}" rx="1.6" fill="url(#${id('g')})"/>`);
    // round tanks: ice, food, ice, food...
    for (let i = 0; i < fr.tanks; i++) {
      const cx = n1(frX + 6 + r + .5 + i * step);
      g.push(
        `<circle cx="${cx}" cy="${CY}" r="${r}" fill="url(#${id(i % 2 ? 'tf' : 'ti')})" stroke="${i % 2 ? '#ffe2a0' : '#d9fbff'}" stroke-opacity=".55" stroke-width=".7"/>` +
        `<ellipse cx="${cx}" cy="${CY}" rx="${n1(r * .3)}" ry="${n1(r - .4)}" fill="none" stroke="#0b1030" stroke-opacity=".35" stroke-width="1"/>` +
        `<ellipse cx="${n1(cx - r * .32)}" cy="${n1(CY - r * .42)}" rx="${n1(r * .34)}" ry="${n1(r * .2)}" fill="#fff" opacity=".7" transform="rotate(-28 ${n1(cx - r * .32)} ${n1(CY - r * .42)})"/>`,
      );
    }
    g.push(`<circle cx="${n1(mastX)}" cy="${hy}" r="3.4" fill="#4de1ff" opacity=".35"/><circle cx="${n1(mastX)}" cy="${hy}" r="1.9" fill="#eaffff"/>`);
    back.push(`<g class="freighter">${g.join('')}</g>`);
  }

  // ---- flames ----
  const mouth = S - NOZ;
  if (showFlame) {
    if (afterburner) {
      defs.push(`<linearGradient id="${id('a')}" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#ffd6f5" stop-opacity=".9"/><stop offset=".35" stop-color="#ff4fd8" stop-opacity=".7"/><stop offset="1" stop-color="#9b5cff" stop-opacity="0"/></linearGradient>`);
      back.push(`<path class="flame flame-ab" d="${flamePath(mouth, CY, e.half + 1, F)}" fill="url(#${id('a')})"/>`);
    }
    const fl = e.noz.map(o =>
      `<path d="${flamePath(mouth, CY + o, e.r * .92, e.len + (afterburner ? 8 : 0))}" fill="url(#${id('f')})"/>` +
      `<path d="${flamePath(mouth, CY + o, e.r * .42, e.len * .45)}" fill="#fff" opacity=".9"/>`).join('');
    back.push(`<g class="flame">${fl}</g>`);
  }

  // ---- fins (magenta, swept back) + tow hitch ----
  const top = CY - e.half, bot = CY + e.half;
  const fin = (y: number, tip: number) => `M${n1(S + 16)} ${n1(y)}L${n1(S + 4)} ${n1(tip)}H${n1(S - 1)}L${n1(S + 3)} ${n1(y)}Z`;
  body.push(`<path d="${fin(top + 2, hy)}${fin(bot - 2, 2 * CY - hy)}" fill="#ff4fd8" stroke="#ff4fd8" stroke-width="2" stroke-linejoin="round"/>`);
  body.push(`<path d="M${n1(S + 13)} ${n1(top + 1.5)}L${n1(S + 4.5)} ${n1(hy + 1)}" stroke="#ffc4f1" stroke-width="1" stroke-linecap="round" opacity=".8"/>`);

  // ---- nozzles ----
  for (const o of e.noz) {
    const y = CY + o, r = e.r;
    body.push(
      `<path d="M${n1(S + 1)} ${n1(y - r * .62)}L${n1(mouth)} ${n1(y - r)}V${n1(y + r)}L${n1(S + 1)} ${n1(y + r * .62)}Z" fill="#1a1e42" stroke="#59618f" stroke-width="1" stroke-linejoin="round"/>` +
      `<ellipse cx="${n1(mouth)}" cy="${n1(y)}" rx="1.5" ry="${n1(r * .82)}" fill="${e.glow}"/>`);
    if (engine >= 2) body.push(`<ellipse cx="${n1(S - 2.4)}" cy="${n1(y)}" rx="1.1" ry="${n1(r * .98)}" fill="none" stroke="${e.glow}" stroke-width="1.3"/>`);
  }
  // ---- afterburner rings ----
  if (afterburner) {
    const ring = (x: number, ry: number, w: number, o: number) =>
      `<ellipse cx="${n1(x)}" cy="${CY}" rx="${n1(ry * .2)}" ry="${n1(ry)}" fill="none" stroke="#ff4fd8" stroke-width="${w * 2.6}" opacity="${o * .3}"/>` +
      `<ellipse cx="${n1(x)}" cy="${CY}" rx="${n1(ry * .2)}" ry="${n1(ry)}" fill="none" stroke="#ff8fe6" stroke-width="${w}" opacity="${o}"/>`;
    front.push(`<g class="ab-rings">${ring(mouth - 4, e.half + 3, 1.7, 1)}${ring(mouth - 12, e.half + .5, 1.3, .75)}</g>`);
  }

  // ---- engine block ----
  body.push(`<rect x="${n1(S)}" y="${n1(top)}" width="${ENG}" height="${e.half * 2}" rx="5" fill="url(#${id('m')})" stroke="#0e1235" stroke-width=".6"/>`);
  body.push(`<rect x="${n1(S + 3)}" y="${n1(top + 2.2)}" width="${ENG - 6}" height="2.6" rx="1.3" fill="#fff" opacity=".28"/>`);
  for (const o of e.noz) body.push(`<rect x="${n1(S + 4)}" y="${n1(CY + o - 1.1)}" width="${ENG - 8}" height="2.2" rx="1.1" fill="${e.glow}" opacity=".9"/>`);

  // ---- cargo spine + pods ----
  body.push(`<rect x="${n1(S + ENG - 3)}" y="${CY - 4}" width="${pods * POD + 7}" height="8" rx="3" fill="#8d97c7"/>`);
  for (let i = 0; i < pods; i++) {
    const x = S + ENG + i * POD + 1;
    const accent = i % 2 ? '#9b5cff' : '#4de1ff';
    body.push(
      `<rect x="${n1(x)}" y="${CY - 12}" width="16" height="24" rx="5.5" fill="url(#${id('p')})" stroke="#93a2ee" stroke-opacity=".6" stroke-width=".8"/>` +
      `<rect x="${n1(x + 2.5)}" y="${CY - 9.8}" width="11" height="4" rx="2" fill="#fff" opacity=".26"/>` +
      `<rect x="${n1(x + 3.5)}" y="${CY + 3.5}" width="9" height="3" rx="1.5" fill="${accent}"/>`);
  }

  // ---- bridge ----
  body.push(`<path d="M${n1(B + 4)} ${CY - 13}H${n1(B + 16)}C${n1(B + 37)} ${CY - 13} ${n1(B + 52)} ${CY - 7} ${n1(B + 52)} ${CY}C${n1(B + 52)} ${CY + 7} ${n1(B + 37)} ${CY + 13} ${n1(B + 16)} ${CY + 13}H${n1(B + 4)}Q${n1(B)} ${CY + 13} ${n1(B)} ${CY + 9}V${CY - 9}Q${n1(B)} ${CY - 13} ${n1(B + 4)} ${CY - 13}Z" fill="url(#${id('h')})"/>`);
  body.push(`<path d="M${n1(B + 5)} ${CY + 7.5}H${n1(B + 30)}" stroke="#ff4fd8" stroke-width="2.2" stroke-linecap="round"/>`);
  // canopy
  body.push(`<path d="M${n1(B + 25)} ${CY - 9.5}C${n1(B + 36)} ${CY - 9.5} ${n1(B + 45)} ${CY - 6} ${n1(B + 48.5)} ${CY - 1.5}H${n1(B + 25)}Q${n1(B + 22)} ${CY - 1.5} ${n1(B + 22)} ${CY - 4.5}V${CY - 6.5}Q${n1(B + 22)} ${CY - 9.5} ${n1(B + 25)} ${CY - 9.5}Z" fill="url(#${id('g')})"/>`);
  body.push(`<path d="M${n1(B + 26)} ${CY - 7.3}Q${n1(B + 35)} ${CY - 7.3} ${n1(B + 41)} ${CY - 4.6}" stroke="#fff" stroke-width="1.4" fill="none" opacity=".85" stroke-linecap="round"/>`);
  // bridge panel: dark slot, or the trade computer's glowing screen
  if (computer) {
    body.push(
      `<g class="computer"><rect x="${n1(B + 4.5)}" y="${CY - 10.5}" width="15" height="12" rx="4" fill="#ff4fd8" opacity=".3"/>` +
      `<rect x="${n1(B + 6)}" y="${CY - 9}" width="12" height="9" rx="2.6" fill="#170a3a" stroke="#ff7fe2" stroke-width="1.1"/>` +
      `<path d="M${n1(B + 8.2)} ${CY - 2.4}L${n1(B + 10.6)} ${CY - 4.6}L${n1(B + 12.6)} ${CY - 3.4}L${n1(B + 15.8)} ${CY - 6.8}" stroke="#7dffb0" stroke-width="1.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle class="blink" cx="${n1(B + 15.8)}" cy="${CY - 6.8}" r="1.2" fill="#fff"/></g>`);
  } else {
    body.push(`<rect x="${n1(B + 6)}" y="${CY - 7}" width="12" height="4.5" rx="2.2" fill="#2a2f5a" opacity=".85"/>`);
  }

  // ---- scanner dish (on the bridge roof) ----
  if (scanner) {
    const sx = n1(B + 13);
    front.push(
      `<g class="scanner"><path d="M${sx} ${CY - 13}V${CY - 18}" stroke="#aab4dc" stroke-width="1.8" stroke-linecap="round"/>` +
      `<g transform="translate(${sx} ${CY - 19.5}) rotate(28)">` +
      `<path d="M-6 -1.5Q0 6.5 6 -1.5Z" fill="#e8edff" stroke="#8d97c7" stroke-width=".7" stroke-linejoin="round"/>` +
      `<path d="M0 0V-4.6" stroke="#aab4dc" stroke-width="1" stroke-linecap="round"/>` +
      `<circle cx="0" cy="-5.2" r="2.6" fill="#4de1ff" opacity=".35"/><circle cx="0" cy="-5.2" r="1.4" fill="#eaffff"/>` +
      `<path class="ping" d="M-3.4 -8.2Q0 -10.6 3.4 -8.2M-5.4 -10.6Q0 -14.4 5.4 -10.6" stroke="#4de1ff" stroke-width="1.1" fill="none" stroke-linecap="round"/>` +
      `</g></g>`);
  }

  // ---- laser turret (on a cargo pod roof) ----
  if (turret) {
    const k = Math.min(pods - 1, Math.floor(pods / 2));      // counted from the stern
    const tx = S + ENG + k * POD + 9 - (pods === 1 ? 1.5 : 0);
    const ty = CY - 12;
    front.push(
      `<g class="turret"><path d="M${n1(tx + 1.5)} ${ty - 4.6}L${n1(tx + 9.5)} ${ty - 8.4}" stroke="#dfe6ff" stroke-width="2.4" stroke-linecap="round"/>` +
      `<circle cx="${n1(tx + 10)}" cy="${ty - 8.6}" r="3.2" fill="#ff4fd8" opacity=".4"/><circle cx="${n1(tx + 10)}" cy="${ty - 8.6}" r="1.6" fill="#ffd6f5"/>` +
      `<path d="M${n1(tx - 5.2)} ${ty - 1.6}A5.2 5.2 0 0 1 ${n1(tx + 5.2)} ${ty - 1.6}Z" fill="url(#${id('h')})"/>` +
      `<rect x="${n1(tx - 6.5)}" y="${ty - 2.4}" width="13" height="3.4" rx="1.7" fill="#3d4478" stroke="#93a2ee" stroke-opacity=".6" stroke-width=".6"/></g>`);
  }

  // ---- decoy balloons (rack under the hull) ----
  if (decoys) {
    const rx = B - 6, ry = CY + 12.4;
    const cols = ['#ff4fd8', '#ffd166', '#4de1ff'];
    const b = cols.map((c, i) => {
      const x = n1(rx - 7 + i * 7), y = ry + 8.2 + (i === 1 ? 1.2 : 0);
      return `<path d="M${x} ${n1(ry + 2)}V${n1(y - 3)}" stroke="#aab4dc" stroke-width=".7"/>` +
        `<ellipse cx="${x}" cy="${n1(y)}" rx="3.1" ry="3.6" fill="${c}"/>` +
        `<ellipse cx="${n1(+x - 1)}" cy="${n1(y - 1.3)}" rx="1" ry="1.3" fill="#fff" opacity=".75"/>`;
    }).join('');
    front.push(`<g class="decoys">${b}<rect x="${n1(rx - 10)}" y="${n1(ry)}" width="20" height="2.6" rx="1.3" fill="#8d97c7" stroke="#3d4478" stroke-width=".5"/></g>`);
  }

  // ---- tow hitch on the top fin ----
  if (fr) front.push(`<circle cx="${n1(S + 1.5)}" cy="${hy}" r="3.6" fill="#4de1ff" opacity=".35"/><circle cx="${n1(S + 1.5)}" cy="${hy}" r="2" fill="#eaffff"/>`);

  // ---- shields (front shells) ----
  if (shields) {
    const sh: string[] = [];
    if (shields >= 3) {
      defs.push(
        `<pattern id="${id('x')}" width="10.4" height="18" patternUnits="userSpaceOnUse"><path d="M5.2 0L10.4 3V9L5.2 12L0 9V3ZM5.2 12V18" fill="none" stroke="#9ff0ff" stroke-width=".7"/></pattern>`,
        `<radialGradient id="${id('xm')}"><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".75"/></radialGradient>`,
        `<mask id="${id('xk')}"><ellipse cx="${n1(mid)}" cy="${CY}" rx="${n1(srx)}" ry="${sry}" fill="url(#${id('xm')})"/></mask>`,
      );
      sh.push(`<ellipse cx="${n1(mid)}" cy="${CY}" rx="${n1(srx)}" ry="${sry}" fill="url(#${id('x')})" mask="url(#${id('xk')})"/>`);
    }
    const shell = (grow: number, w: number, o: number, col: string) =>
      `<ellipse cx="${n1(mid)}" cy="${CY}" rx="${n1(srx + grow)}" ry="${sry + grow}" fill="none" stroke="${col}" stroke-width="${w}" opacity="${o}"/>`;
    sh.push(shell(0, 4, [0, .14, .2, .26][shields], '#4de1ff'), shell(0, 1.3, [0, .6, .8, 1][shields], '#9ff0ff'));
    if (shields >= 2) sh.push(shell(3, 1.1, shields === 2 ? .5 : .7, '#b98cff'));
    if (shields >= 3) sh.push(shell(6, 1, .5, '#ff8fe6'));
    // glossy glint on the upper front of the bubble
    sh.push(`<path d="M${n1(mid + srx * .35)} ${n1(CY - sry * .9)}Q${n1(mid + srx * .78)} ${n1(CY - sry * .72)} ${n1(mid + srx * .93)} ${n1(CY - sry * .28)}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity="${[0, .45, .6, .75][shields]}"/>`);
    front.push(`<g class="shield shield-${shields}">${sh.join('')}</g>`);
  }

  const cls = `shipart${opts.cls ? ` ${opts.cls}` : ''}${showFlame ? '' : ' docked'}`;
  return `<svg class="${cls}" viewBox="0 0 ${W} ${VH}" style="--ship-w:${W};--ship-h:${VH}" aria-hidden="true" focusable="false"><defs>${defs.join('')}</defs>${back.join('')}${body.join('')}${front.join('')}</svg>`;
}
