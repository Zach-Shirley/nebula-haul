// Crew portraits, drawn in SVG: a bust in a round window. Every mate has their own head, face and gear.
import { MATE, type CrewId } from './crew';

let n = 0;
const eye = (x: number, y: number, r = 5, look = 0.8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + look}" cy="${y + 0.6}" r="${r * 0.55}" fill="#1b1638"/><circle cx="${x + look + r * 0.2}" cy="${y - r * 0.15}" r="${r * 0.18}" fill="#fff"/>`;
const smile = (x: number, y: number, w = 8, c = '#3a1f3f') => `<path d="M${x - w} ${y} Q${x} ${y + w * 0.9} ${x + w} ${y}" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round"/>`;
const grin = (x: number, y: number, w = 9) => `<path d="M${x - w} ${y} H${x + w} Q${x + w - 1} ${y + w} ${x} ${y + w} Q${x - w + 1} ${y + w} ${x - w} ${y}Z" fill="#3a1830"/><path d="M${x - w + 1.5} ${y} H${x + w - 1.5} V${y + 2.8} H${x - w + 1.5}Z" fill="#fff"/>`;
const body = (c: string, extra = '') => `<path d="M14 100 Q16 74 36 71 L50 75 L64 71 Q84 74 86 100Z" fill="${c}"/><path d="M14 100 Q16 74 36 71 L38 100Z" fill="#fff" opacity=".12"/>${extra}`;
const shade = (d: string) => `<path d="${d}" fill="#1a0f3a" opacity=".16"/>`;

const ART: Record<CrewId, string> = {
  // round green face, chef's hat, moustache
  cook: `${body('#f4f1ff', '<circle cx="50" cy="83" r="2" fill="#ff8a5c"/><circle cx="50" cy="92" r="2" fill="#ff8a5c"/><path d="M36 71 Q50 84 64 71 L60 80 Q50 85 40 80Z" fill="#ff6b4a"/>')}
    <ellipse cx="50" cy="52" rx="23" ry="22" fill="#8fdc7a"/>${shade('M50 74 Q73 73 73 52 Q73 42 68 37 Q72 66 50 74Z')}
    <ellipse cx="35" cy="59" rx="4.5" ry="3" fill="#ff8f8f" opacity=".6"/><ellipse cx="65" cy="59" rx="4.5" ry="3" fill="#ff8f8f" opacity=".6"/>
    ${eye(41, 48)}${eye(59, 48)}<path d="M50 58 Q42 54 35 61 Q43 66 50 61 Q57 66 65 61 Q58 54 50 58Z" fill="#4a2b1d"/>
    <path d="M30 37 Q20 32 25 22 Q30 13 39 17 Q50 6 61 17 Q71 13 75 22 Q80 32 70 37 L69 43 Q50 37 31 43Z" fill="#fff"/><path d="M31 37 Q50 31 69 37 L69 43 Q50 37 31 43Z" fill="#d9d4f2"/>`,
  // a boxy robot who builds robots
  robot: `${body('#4b6fb5', '<rect x="40" y="80" width="20" height="12" rx="3" fill="#24365f"/><circle cx="46" cy="86" r="2.4" fill="#3ef0a1"/><circle cx="54" cy="86" r="2.4" fill="#ffd166"/>')}
    <rect x="43" y="66" width="14" height="9" fill="#7c8db5"/><path d="M50 27 V17" stroke="#9fb3dd" stroke-width="3"/><circle cx="50" cy="14" r="4.5" fill="#ffd166"/>
    <rect x="26" y="27" width="48" height="41" rx="11" fill="#b9cdf5"/>${shade('M66 27 Q74 27 74 38 V57 Q74 68 63 68 Q69 50 66 27Z')}
    <rect x="21" y="41" width="6" height="14" rx="3" fill="#7c8db5"/><rect x="73" y="41" width="6" height="14" rx="3" fill="#7c8db5"/>
    <rect x="31" y="34" width="38" height="19" rx="9" fill="#1b2347"/><circle cx="41" cy="43.5" r="5" fill="#4de1ff"/><circle cx="59" cy="43.5" r="5" fill="#4de1ff"/><circle cx="42.5" cy="42" r="1.6" fill="#fff"/><circle cx="60.5" cy="42" r="1.6" fill="#fff"/>
    <path d="M40 60 H60" stroke="#5b6f9e" stroke-width="3" stroke-linecap="round"/><path d="M45 58 V62 M50 58 V62 M55 58 V62" stroke="#b9cdf5" stroke-width="1.4"/>`,
  // purple, elegant, a magnifier over one eye
  jeweller: `${body('#5a2a7a', '<path d="M36 71 Q50 92 64 71" fill="none" stroke="#ffd166" stroke-width="2.5"/><path d="M50 80 L56 86 L50 94 L44 86Z" fill="#6df0ff"/><path d="M50 80 L53 86 L50 94Z" fill="#fff" opacity=".6"/>')}
    <path d="M50 24 Q74 24 72 48 Q70 70 50 74 Q30 70 28 48 Q26 24 50 24Z" fill="#d9a0ff"/>${shade('M60 26 Q74 30 72 48 Q70 70 50 74 Q68 58 60 26Z')}
    <path d="M27 47 Q21 16 50 17 Q79 16 73 47 Q70 31 50 31 Q30 31 27 47Z" fill="#3b1a63"/><circle cx="50" cy="13" r="8" fill="#3b1a63"/><circle cx="50" cy="20" r="2.6" fill="#ffd166"/>
    ${eye(40, 48)}<path d="M34 41 Q40 38 45 41" stroke="#3b1a63" stroke-width="2" fill="none"/>
    <circle cx="60" cy="48" r="8.5" fill="#bff6ff" stroke="#ffd166" stroke-width="3"/><circle cx="60" cy="48.5" r="4.4" fill="#1b1638"/><circle cx="62" cy="46.5" r="1.6" fill="#fff"/><path d="M68 52 Q74 60 71 71" stroke="#ffd166" stroke-width="1.5" fill="none"/>
    ${smile(50, 61, 6, '#7a1f5f')}`,
  // blue, captain's cap, goggles up
  navigator: `${body('#1f4f8a', '<path d="M36 71 L50 86 L64 71 L58 71 L50 78 L42 71Z" fill="#cfe9ff"/><circle cx="29" cy="84" r="4.5" fill="#ffd166"/><path d="M29 80.5 L30 84 L29 87.5 L28 84Z" fill="#7a4a00"/>')}
    <path d="M27 50 L16 40 L28 42Z M73 50 L84 40 L72 42Z" fill="#46b9dc"/><ellipse cx="50" cy="51" rx="23" ry="23" fill="#6fdcf5"/>${shade('M62 32 Q73 40 73 52 Q72 73 50 74 Q68 60 62 32Z')}
    ${eye(41, 51, 5, 1.8)}${eye(59, 51, 5, 1.8)}${smile(51, 62, 6)}
    <path d="M26 39 Q26 20 50 19 Q74 20 74 39 Q50 31 26 39Z" fill="#f3f6ff"/><path d="M25 37 Q50 28 75 37 L75 43 Q50 34 25 43Z" fill="#16315e"/><path d="M33 41 Q50 34 67 41 Q58 46 50 45 Q42 46 33 41Z" fill="#0d1f3f"/><path d="M50 22 L52 27 L57 28 L52 29.5 L50 34 L48 29.5 L43 28 L48 27Z" fill="#ffd166"/>`,
  // big friendly orange fellow with a beanie
  packer: `${body('#c9742b', '<path d="M30 73 L33 100 M70 73 L67 100" stroke="#5b3517" stroke-width="5"/><rect x="41" y="83" width="18" height="14" rx="2" fill="#e8b36b"/><path d="M50 83 V97 M41 88 H59" stroke="#9c6a2d" stroke-width="2"/>')}
    <path d="M24 46 Q24 28 50 28 Q76 28 76 46 L77 60 Q76 76 50 76 Q24 76 23 60Z" fill="#ffb45c"/>${shade('M66 31 Q76 35 76 46 L77 60 Q76 76 50 76 Q72 66 66 31Z')}
    ${eye(38, 50, 4.6)}${eye(62, 50, 4.6)}<path d="M33 43 L43 44 M67 43 L57 44" stroke="#7a3d10" stroke-width="3" stroke-linecap="round"/>${grin(50, 60, 10)}<path d="M43 63 L44.5 57 L46.5 63Z M57 63 L55.5 57 L53.5 63Z" fill="#fff"/>
    <path d="M23 41 Q23 16 50 16 Q77 16 77 41 Q50 33 23 41Z" fill="#3f8f6b"/><path d="M22 36 Q50 27 78 36 L78 44 Q50 35 22 44Z" fill="#57b78a"/><circle cx="50" cy="14" r="5" fill="#ffd166"/>`,
  // welding mask pushed up, one big eye
  mechanic: `${body('#3d6b46', '<path d="M34 72 V100 M66 72 V100" stroke="#264a2e" stroke-width="7"/><path d="M58 98 L72 80 M69 76 A5.5 5.5 0 1 0 77 82" stroke="#d8def0" stroke-width="4" fill="none" stroke-linecap="round"/>')}
    <path d="M50 28 Q72 28 72 51 Q72 74 50 74 Q28 74 28 51 Q28 28 50 28Z" fill="#b6e86f"/>${shade('M62 31 Q72 37 72 51 Q72 74 50 74 Q68 60 62 31Z')}
    ${eye(50, 50, 10, 1)}${grin(50, 64, 6)}<circle cx="36" cy="62" r="2" fill="#5b7a2e"/><circle cx="39" cy="66" r="1.4" fill="#5b7a2e"/>
    <path d="M24 40 Q22 13 50 12 Q78 13 76 40 Q50 30 24 40Z" fill="#5c6485"/><rect x="34" y="18" width="32" height="12" rx="4" fill="#1b2347"/><path d="M37 21 H52" stroke="#4de1ff" stroke-width="2" stroke-linecap="round"/><path d="M24 40 Q50 30 76 40 L76 44 Q50 35 24 44Z" fill="#3c4260"/>`,
  // tidy, top hat, glasses
  banker: `${body('#20344f', '<path d="M36 71 L50 90 L64 71 L56 70 L50 76 L44 70Z" fill="#fff"/><path d="M50 77 L54 81 L51 97 L49 97 L46 81Z" fill="#3ef0a1"/>')}
    <ellipse cx="50" cy="52" rx="21" ry="23" fill="#9ff0cf"/>${shade('M61 33 Q71 41 71 53 Q70 74 50 75 Q67 60 61 33Z')}
    ${eye(41, 51, 5)}${eye(59, 51, 5)}<circle cx="41" cy="51" r="7.5" fill="none" stroke="#ffd166" stroke-width="2.2"/><circle cx="59" cy="51" r="7.5" fill="none" stroke="#ffd166" stroke-width="2.2"/><path d="M48.5 50 Q50 48.5 51.5 50" stroke="#ffd166" stroke-width="2.2" fill="none"/>${smile(50, 64, 5)}
    <path d="M33 34 L31 9 Q50 4 69 9 L67 34Z" fill="#2a2350"/><path d="M32.5 26 Q50 22 67.5 26 L67 34 L33 34Z" fill="#3ef0a1"/><path d="M22 36 Q50 26 78 36 Q50 42 22 36Z" fill="#372e68"/>`,
  // pink, mail cap, satchel, antennae
  postman: `${body('#2f58b8', '<path d="M30 73 L66 100" stroke="#8a5427" stroke-width="6"/><rect x="42" y="82" width="24" height="16" rx="2.5" fill="#fff"/><path d="M42 84 L54 92 L66 84" stroke="#ff5d73" stroke-width="2.2" fill="none"/>')}
    <path d="M36 32 Q28 20 24 14 M64 32 Q72 20 76 14" stroke="#e56a8c" stroke-width="3" fill="none"/><circle cx="23" cy="12" r="4.5" fill="#ffd166"/><circle cx="77" cy="12" r="4.5" fill="#ffd166"/>
    <ellipse cx="50" cy="52" rx="24" ry="21" fill="#ff9db4"/>${shade('M64 35 Q74 42 74 53 Q72 72 50 73 Q70 60 64 35Z')}
    ${eye(40, 50, 6)}${eye(60, 50, 6)}${grin(50, 60, 6)}
    <path d="M28 39 Q29 22 50 22 Q71 22 72 39 Q50 32 28 39Z" fill="#2f58b8"/><path d="M27 39 Q50 31 73 39 Q77 45 70 45 Q50 37 30 45 Q23 45 27 39Z" fill="#1c3778"/><rect x="43" y="25" width="14" height="8" rx="1.5" fill="#fff"/><path d="M43 26 L50 30 L57 26" stroke="#ff5d73" stroke-width="1.5" fill="none"/>`,
  // headset, tall ears
  agent: `${body('#7a4a3a', '<path d="M36 71 L50 82 L64 71 L62 86 L50 82 L38 86Z" fill="#f4e6d6"/>')}
    <path d="M33 38 Q22 12 34 8 Q43 12 43 32Z M67 38 Q78 12 66 8 Q57 12 57 32Z" fill="#dcb58e"/><path d="M34 32 Q28 16 34 13 Q39 18 39 31Z M66 32 Q72 16 66 13 Q61 18 61 31Z" fill="#ff9d9d" opacity=".7"/>
    <ellipse cx="50" cy="51" rx="22" ry="22" fill="#e8c49c"/>${shade('M62 33 Q72 40 72 52 Q71 73 50 73 Q68 60 62 33Z')}
    ${eye(41, 48)}${eye(59, 48)}<path d="M46.5 56 H53.5 L50 60Z" fill="#7a3d3d"/>${smile(50, 62, 6)}
    <path d="M27 50 Q27 25 50 25 Q73 25 73 50" stroke="#3b3560" stroke-width="4" fill="none"/><rect x="22" y="45" width="9" height="15" rx="4" fill="#4de1ff"/><rect x="69" y="45" width="9" height="15" rx="4" fill="#4de1ff"/><path d="M26 59 Q28 70 40 69" stroke="#3b3560" stroke-width="2.5" fill="none"/><circle cx="41" cy="69" r="3" fill="#ff5d73"/>`,
  // three eyes, press hat, camera
  reporter: `${body('#8a7a4f', '<path d="M36 71 L44 100 M64 71 L56 100" stroke="#6b5d39" stroke-width="4"/><rect x="36" y="82" width="28" height="17" rx="4" fill="#262244"/><circle cx="50" cy="90" r="6" fill="#4de1ff"/><circle cx="50" cy="90" r="3" fill="#0d1f3f"/><rect x="57" y="79" width="6" height="4" rx="1" fill="#fff"/>')}
    <ellipse cx="50" cy="52" rx="24" ry="20" fill="#b9c4ff"/>${shade('M64 36 Q74 42 74 52 Q72 71 50 72 Q70 60 64 36Z')}
    ${eye(36, 50, 4.6)}${eye(50, 47, 5.4)}${eye(64, 50, 4.6)}${grin(50, 58, 7)}
    <path d="M32 36 Q32 14 50 18 Q68 14 68 36Z" fill="#a07c45"/><path d="M31.5 30 Q50 25 68.5 30 L68 37 L32 37Z" fill="#4a3416"/><path d="M19 38 Q50 27 81 38 Q50 44 19 38Z" fill="#b58f54"/><rect x="58" y="18" width="13" height="12" rx="1" fill="#fff" transform="rotate(12 64 24)"/><path d="M61 23 L69 24.7 M60.5 26 L67 27.4" stroke="#262244" stroke-width="1.3"/>`,
  // eye patch, bandana, gold tooth
  expirate: `${body('#5b2c4f', '<path d="M36 71 L50 95 L64 71" fill="#f1e4d0"/><path d="M18 88 Q26 80 34 86" stroke="#ffd166" stroke-width="3" fill="none"/>')}
    <path d="M27 48 L15 44 L27 56Z M73 48 L85 44 L73 56Z" fill="#8f6be0"/><circle cx="84" cy="51" r="3.5" fill="none" stroke="#ffd166" stroke-width="2"/>
    <path d="M50 27 Q74 27 74 49 Q74 62 62 70 Q50 78 38 70 Q26 62 26 49 Q26 27 50 27Z" fill="#b79bff"/>${shade('M62 30 Q74 35 74 49 Q74 62 62 70 Q56 74 50 74 Q68 60 62 30Z')}
    ${eye(40, 50, 5.4)}<path d="M52 45 L68 45 Q69 58 60 58 Q52 57 52 45Z" fill="#1b1638"/><path d="M27 43 L73 46" stroke="#1b1638" stroke-width="2.2"/>
    ${grin(49, 62, 9)}<rect x="51" y="62" width="4" height="4" fill="#ffd166"/>
    <path d="M25 44 Q24 18 50 18 Q76 18 75 44 Q50 32 25 44Z" fill="#e0384f"/><path d="M75 38 L89 32 L84 42 L90 48 L75 43Z" fill="#b8263c"/><circle cx="38" cy="28" r="2.3" fill="#fff"/><circle cx="50" cy="24" r="2.3" fill="#fff"/><circle cx="62" cy="28" r="2.3" fill="#fff"/>`,
  // red, helmet with a sight
  gunner: `${body('#4a4f6a', '<path d="M22 84 L42 76 M78 84 L58 76" stroke="#2d3149" stroke-width="5"/><path d="M50 82 L57 85 Q57 95 50 98 Q43 95 43 85Z" fill="#ff5d73"/>')}
    <path d="M27 48 Q27 32 50 32 Q73 32 73 48 L70 64 Q62 75 50 75 Q38 75 30 64Z" fill="#ff8a7a"/>${shade('M64 35 Q73 40 73 48 L70 64 Q62 75 50 75 Q68 62 64 35Z')}
    ${eye(41, 51, 4.8)}<path d="M34 45 L47 48" stroke="#7a1f24" stroke-width="3" stroke-linecap="round"/>
    <circle cx="60" cy="51" r="8" fill="#321028" stroke="#aab4dc" stroke-width="2.5"/><circle cx="60" cy="51" r="4" fill="#ff3b4e"/><path d="M60 43 V46 M60 56 V59 M52 51 H55 M65 51 H68" stroke="#fff" stroke-width="1.5"/>
    <path d="M42 65 Q50 62 58 65" stroke="#7a1f24" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M23 45 Q20 15 50 14 Q80 15 77 45 L70 45 Q66 36 50 36 Q34 36 30 45Z" fill="#6b7396"/><path d="M46 14 H54 V36 H46Z" fill="#ff5d73"/><path d="M23 45 L30 45 L32 60 Q25 58 23 45Z M77 45 L70 45 L68 60 Q75 58 77 45Z" fill="#565d7d"/>`,
};

export function crewArt(id: CrewId, size = 64) {
  const k = ++n, c = MATE[id].color;
  return `<svg class="mate-art" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${MATE[id].name}">
    <defs><radialGradient id="ca${k}" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="${c}" stop-opacity=".55"/><stop offset="1" stop-color="#17123a"/></radialGradient><clipPath id="cc${k}"><circle cx="50" cy="50" r="48"/></clipPath></defs>
    <g clip-path="url(#cc${k})"><rect width="100" height="100" fill="url(#ca${k})"/><g transform="translate(5 6) scale(.9)">${ART[id].replace(/100Z/g, '112Z')}</g></g>
    <circle cx="50" cy="50" r="48" fill="none" stroke="${c}" stroke-width="3"/></svg>`;
}
