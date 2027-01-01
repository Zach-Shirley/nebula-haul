import '@fontsource/outfit/400.css';
import '@fontsource/outfit/600.css';
import '@fontsource/outfit/800.css';
import './style.css';
import './visual.css';
import { shipArt, type ShipLook } from './shipArt';
import { crewArt } from './crewArt';
import { MATE, SEAT_TRIPS, seatCount, type CrewId } from './crew';
import * as E from './engine';
import {
  GOODS, GOOD, PORTS, PORT, MODES, HOLD_LEVELS, ENGINE_LEVELS, ENGINE_DAYS, WAREHOUSE_COST, WAREHOUSE_SPACE, INTEREST, FREIGHTERS,
  GOALS, starsFor, rankFor, dailyKey, RUN_MODES, SHIPS, HAULERS, REP_TIERS, STATION_COST, OFFLINE_CAP_HOURS, MODULES, type GoodId, type PortId, type ModeId,
} from './data';
import { unlock, sfx, setMusic, setSfx } from './audio';
import { startStars } from './stars';

// ---------- Storage ----------
const SAVE_KEY = 'nebula-haul:save:v2', SCORE_KEY = 'nebula-haul:scores:v2', SET_KEY = 'nebula-haul:settings:v1', CAREER_KEY = 'nebula-haul:career:v1';
interface ScoreRow { score: number; rank: string; date: string; stars?: number; daily?: string }
const settings = { music: true, sfx: true, ...readJSON<Record<string, boolean>>(SET_KEY, {}) };
function readJSON<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) as T : d; } catch { return d; } }
function writeJSON(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } }
const saveSettings = () => writeJSON(SET_KEY, settings);
setMusic(settings.music); setSfx(settings.sfx);

let S: E.State | null = null;
let awayDue = false; // hours away are waiting to be paid, so saving must not reset the clock
function save() {
  if (!S || S.over) return;
  if (E.isCareer(S)) { if (!awayDue) S.lastSeen = Date.now(); writeJSON(CAREER_KEY, S); } else writeJSON(SAVE_KEY, S);
}
function loadSave(): E.State | null {
  const s = readJSON<E.State | null>(SAVE_KEY, null);
  return s && s.v === 2 && !s.over ? E.migrate(s) : null;
}
/** A Career lives in its own save, so it never clashes with a timed run. */
function loadCareer(): E.State | null {
  const s = readJSON<E.State | null>(CAREER_KEY, null);
  return s && s.v === 2 && s.mode === 'career' ? E.migrate(s) : null;
}
const todayLabel = (key?: string) => (key ? new Date(`${key}T12:00`) : new Date()).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const starStr = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
const scores = () => readJSON<Record<string, ScoreRow[]>>(SCORE_KEY, {});

// ---------- Helpers ----------
const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
const short = (n: number) => Math.abs(n) >= 1e15 ? `${(n / 1e15).toPrecision(3)}Q` : Math.abs(n) >= 1e12 ? `${(n / 1e12).toPrecision(3)}T` : Math.abs(n) >= 1e9 ? `${(n / 1e9).toPrecision(3)}B` : Math.abs(n) >= 1e6 ? `${(n / 1e6).toPrecision(3)}M` : Math.abs(n) >= 1e4 ? `${(n / 1e3).toFixed(1).replace(/\.0$/, "")}k` : fmt(n);
const crs = (n: number) => `<span class="cr">◈</span>${short(n)}`;
const cr = (n: number) => `<span class="cr">◈</span>${fmt(n)}`;
const esc = (t: string) => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

const app = $('#app');
const stars = startStars($<HTMLCanvasElement>('#stars'));

function planet(p: PortId, size = 96) {
  const c = PORT[p].colors;
  return `<div class="planet ${PORT[p].ring ? 'ringed' : ''}" style="--s:${size}px;--a:${c[0]};--b:${c[1]};--c:${c[2]}"><i></i></div>`;
}

let shipN = 0;
/** The player's ship, drawn in SVG: sleek hull, neon fins, flickering engine flame. Points right. */
/** What the player's ship looks like right now: every upgrade shows on it. */
function look(s: E.State | null): ShipLook {
  if (!s) return { hold: 0, engine: 0, shields: 0, turret: 0, decoys: 0, afterburner: 0, scanner: 0, computer: 0, freighter: 0 };
  return { hold: E.isCareer(s) ? Math.min(5, Math.round((s.ship ?? 0) * 5 / (SHIPS.length - 1))) : Math.round(s.hold * 5 / (HOLD_LEVELS.length - 1)), engine: E.engineLvl(s), shields: s.shields, turret: s.turret ?? 0, decoys: s.decoys ?? 0,
    afterburner: s.afterburner ?? 0, scanner: s.scanner ?? 0, computer: s.computer ?? 0, freighter: s.freighter ?? 0 };
}
function myShip() { const s = S; return `<div class="myship ${s?.freighter ? 'convoy' : ''} ${s && (s.hold >= 2 || (s.ship ?? 0) >= 2) ? 'long' : ''}">${shipArt(look(s))}</div>`; }
function shipSvg(cls = '') {
  const n = ++shipN;
  return `<svg class="shipsvg ${cls}" viewBox="0 0 120 60" aria-hidden="true">
    <defs>
      <linearGradient id="hl${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f7ff"/><stop offset=".55" stop-color="#aab4dc"/><stop offset="1" stop-color="#4c5487"/></linearGradient>
      <linearGradient id="fl${n}" x1="1" x2="0"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#4de1ff"/><stop offset="1" stop-color="#9b5cff" stop-opacity="0"/></linearGradient>
    </defs>
    <path class="flame" d="M31 23 L0 30 L31 37 Z" fill="url(#fl${n})"/>
    <path d="M44 15 L58 2 L72 16 Z M44 45 L58 58 L72 44 Z" fill="#ff4fd8"/>
    <path d="M28 18 L70 14 Q108 21 117 30 Q108 39 70 46 L28 42 L34 30 Z" fill="url(#hl${n})"/>
    <rect x="40" y="27" width="28" height="6" rx="3" fill="#2a2f5a"/>
    <path d="M82 23.5 Q97 25.5 104 30 Q97 34.5 82 36.5 Z" fill="#4de1ff"/>
    <path d="M86 25.5 Q94 27 98 29" stroke="#fff" stroke-width="1.6" fill="none" opacity=".8" stroke-linecap="round"/>
  </svg>`;
}

// ---------- Toasts ----------
function toast(html: string, kind: 'good' | 'bad' | '' = '') {
  const t = document.createElement('div');
  t.className = `toast ${kind ? `t-${kind}` : ""}`;
  t.innerHTML = html;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('out'), 2200);
  setTimeout(() => t.remove(), 2700);
}
function floatText(el: Element | null, text: string, good: boolean) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  const f = document.createElement('div');
  f.className = `float ${good ? 'good' : 'bad'}`;
  f.textContent = text;
  f.style.left = `${r.left + r.width / 2}px`; f.style.top = `${r.top}px`;
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 1100);
}

// ---------- Modal system ----------
type KeyHandler = (e: KeyboardEvent) => boolean | void;
let modalKeys: KeyHandler | null = null;
let modalClose: (() => void) | null = null;
function openModal(html: string, opts: { cls?: string; keys?: KeyHandler; onClose?: () => void; dismissable?: boolean } = {}) {
  const m = $('#modal');
  m.className = `modal show ${opts.cls ?? ''}`;
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  modalKeys = opts.keys ?? null;
  const dismissable = opts.dismissable !== false;
  modalClose = dismissable ? () => { closeModal(); opts.onClose?.(); } : null;
  m.onclick = e => { if (e.target === m && modalClose) modalClose(); };
  m.querySelectorAll<HTMLElement>('[data-close]').forEach(b => b.onclick = () => { sfx('click'); modalClose ? modalClose() : closeModal(); });
  const first = m.querySelector<HTMLElement>('[data-autofocus]');
  first?.focus({ preventScroll: true });
  return m;
}
function closeModal() {
  const m = $('#modal');
  m.className = 'modal';
  m.innerHTML = '';
  modalKeys = null; modalClose = null;
  if (S && E.crewOffer(S).length) setTimeout(maybeCrew); // a seat is waiting: ask as soon as the screen is free
  else if (awayDue) setTimeout(collectAway);
}
const modalOpen = () => $('#modal').classList.contains('show');

// ---------- Title ----------
function showTitle() {
  S = null; awayDue = false;
  closeModal();
  document.querySelectorAll('.confetti').forEach(c => c.remove());
  const saved = loadSave(), career = loadCareer();
  const sc = scores();
  const best = (m: ModeId) => (m === 'daily' ? sc[m]?.find(r => r.daily === dailyKey()) : sc[m]?.[0])?.score;
  app.innerHTML = `
  <section class="title">
    <div class="title-art">${planet('glitter', 150)}<div class="ship-icon">${shipSvg()}</div></div>
    <h1 class="logo">Space Cargo <span>Trader</span></h1>
    <p class="tag">Buy low. Fly fast. Sell high. Get rich before the days run out.</p>
    <div class="career-card">
      <div><b>🌌 Career</b><small>No time limit. Earn a name, open the frontier, buy bigger ships, run a fleet of haulers, and one day own Nova Dock itself.</small>
      ${career ? `<em>Day ${career.day} · ${REP_TIERS[E.tier(career)].name} · worth ${crs(E.score(career).total)} · ${career.goals?.length ?? 0}/${E.GOALS_CAREER.length} goals</em>` : ''}</div>
      ${career ? `<button class="btn primary" id="career-go">Continue career</button><button class="btn ghost small" id="career-new">New career</button>` : `<button class="btn primary" id="career-new">Start a career</button>`}
    </div>
    ${saved ? `<button class="btn primary big" id="continue">Continue run · Day ${saved.day}/${saved.maxDays}</button>` : ''}
    <h3 class="modes-h">Timed runs</h3>
    <div class="modes">
      ${RUN_MODES.map((m, i) => `
        <button class="mode ${!saved && m === 'classic' ? 'primary' : ''}" data-mode="${m}">
          <b>${MODES[m].name}${m === 'daily' ? ` <span class="today">${todayLabel()}</span>` : ''}</b><small>${MODES[m].blurb}</small>
          <em>${best(m) !== undefined ? `${m === 'daily' ? 'Today' : 'Best'} ${cr(best(m)!)} <span class="stars sm">${starStr(starsFor(m, best(m)!))}</span>` : `★ ${short(GOALS[m][0])} · ★★ ${short(GOALS[m][1])} · ★★★ ${short(GOALS[m][2])}`}</em>
          <kbd>${i + 1}</kbd>
        </button>`).join('')}
    </div>
    <div class="row-btns">
      <button class="btn ghost" id="how">How to play</button>
      <button class="btn ghost" id="hs">High scores</button>
    </div>
    <div class="toggles">
      <button class="chip" id="mus" aria-pressed="${settings.music}">♪ Music</button>
      <button class="chip" id="snd" aria-pressed="${settings.sfx}">🔊 Sound</button>
    </div>
    <p class="fine">A fictional space economy. No real money, ever.</p>
  </section>`;
  $('#continue')?.addEventListener('click', () => { unlock(); sfx('click'); S = saved; enterGame(); resumeTrip(); });
  $('#career-go')?.addEventListener('click', () => { unlock(); sfx('click'); S = career; const away = E.offlineHaul(S!); enterGame(); if (away) welcomeBack(away, resumeTrip); else resumeTrip(); });
  $('#career-new')?.addEventListener('click', () => startCareer(!!career));
  app.querySelectorAll<HTMLElement>('[data-mode]').forEach(b => b.onclick = () => startRun(b.dataset.mode as ModeId));
  $('#how').onclick = () => { unlock(); sfx('click'); showHow(); };
  $('#hs').onclick = () => { unlock(); sfx('click'); showScores(); };
  bindToggles();
}
function bindToggles() {
  const mus = $('#mus'), snd = $('#snd');
  if (mus) mus.onclick = () => { unlock(); settings.music = !settings.music; setMusic(settings.music); mus.setAttribute('aria-pressed', String(settings.music)); saveSettings(); };
  if (snd) snd.onclick = () => { unlock(); settings.sfx = !settings.sfx; setSfx(settings.sfx); snd.setAttribute('aria-pressed', String(settings.sfx)); saveSettings(); sfx('click'); };
}
function startCareer(overwrite: boolean) {
  unlock(); sfx('click');
  const go = () => { S = E.newGame('career'); save(); enterGame(); maybeCrew(); };
  if (!overwrite) { go(); return; }
  openModal(`<h2>Start a new career?</h2><p class="tag">Your current career (day ${loadCareer()?.day}) will be gone for good.</p>
    <div class="stack"><button class="btn primary" id="yes">Start over</button><button class="btn" data-close data-autofocus>Keep my career</button></div>`);
  $('#yes').onclick = () => { closeModal(); go(); };
}
function showCareerHow() {
  openModal(`<h2>🌌 Your career</h2>
    <ol class="how steps">
      <li><span>💰</span><div><b>Trade like a normal run</b>, but there is no last day. Your loan still grows, so pay it off.</div></li>
      <li><span>⭐</span><div><b>Earn a name.</b> Profitable sales, delivered contracts, rescues and beaten pirates raise your reputation. Each tier opens a frontier system, a ship class and more haulers.</div></li>
      <li><span>🚀</span><div><b>Buy bigger ships</b> at a shipyard. Your hull sets your hold; some are faster or tougher.</div></li>
      <li><span>🚚</span><div><b>Hire haulers</b> to run bulk routes on their own. They earn every day, and while you are away (each hour counts as a day, up to ${OFFLINE_CAP_HOURS}).</div></li>
      <li><span>🏆</span><div><b>Chase the goals</b>, all the way to buying Nova Dock station.</div></li>
    </ol>
    <button class="btn primary big" data-close data-autofocus>Let's fly</button><button class="btn ghost" id="ch-tips">How trading works</button>`);
  $('#ch-tips').onclick = () => { sfx('click'); showHow(); };
}
function stationModules(s: E.State) {
  const rent = E.rentDaily(s);
  return `<h3>🏢 Nova Dock modules</h3><p class="fine">You own the station. Build modules onto it here at Nova.${rent ? ` Docking rent: <b class="pos">+${fmt(rent)}/day</b>, ${fmt(s.rentPaid ?? 0)} so far.` : ''}</p>
    <div class="offers">${MODULES.map(m => { const lv = E.moduleLvl(s, m.id), c = E.moduleCost(s, m.id), why = E.canBuildModule(s, m.id);
      const now = m.id === 'ring' ? `+${fmt(m.values[lv] ?? 0)}/day` : m.id === 'hangar' ? `+${m.values[lv] ?? 0} haulers` : `${Math.round((1 - (m.values[lv] ?? 0)) * 100)}% fewer pirates`;
      return `<div class="offer ${why && c != null ? 'warn' : ''}"><div><span><b>${m.icon} ${m.name}</b> · level ${lv}/3</span><small>${m.text}</small>${c != null ? `<small>Next: ${now}</small>` : ''}</div>
      ${c == null ? '<span class="pos">✔ Max</span>' : `<button class="btn ${why ? '' : 'primary'} small" data-mod="${m.id}" ${why ? 'disabled' : ''}>${short(c)}</button>`}</div>`; }).join('')}</div>`;
}
function welcomeBack(a: { hours: number; days: number; earned: number; rent?: number }, onClose?: () => void) {
  openModal(`<h2>Welcome back, captain</h2>
    <p class="tag">You were away ${a.hours} hour${a.hours > 1 ? 's' : ''}. ${S?.fleet?.length ? 'Your haulers flew' : 'Nova Dock collected'} ${a.days} day${a.days > 1 ? 's' : ''} of ${S?.fleet?.length ? 'runs' : 'docking rent'}${a.hours > a.days ? ` (the most that counts while you are away is ${OFFLINE_CAP_HOURS})` : ''}.${a.rent && S?.fleet?.length ? ` That includes ${cr(a.rent)} of docking rent.` : ''}</p>
    <div class="big-num ${a.earned >= 0 ? 'pos' : 'neg'}">${a.earned >= 0 ? '+' : '−'}${cr(Math.abs(a.earned))}</div>
    <button class="btn primary big" data-close data-autofocus>Back to work</button>`, { onClose });
  sfx(a.earned >= 0 ? 'cash' : 'error');
}
/** Pay for hours away with the tab left open. Waits for any open window or trip to finish first. */
function collectAway() {
  if (!awayDue || !S || S.travel || modalOpen()) return;
  awayDue = false;
  const away = E.offlineHaul(S);
  if (away) { render(); welcomeBack(away); }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !S || !E.isCareer(S) || !S.lastSeen || Date.now() - S.lastSeen < 3.6e6) return;
  awayDue = true;
  collectAway();
});
function startRun(mode: ModeId) {
  unlock(); sfx('click');
  const go = () => { S = mode === 'daily' ? E.newDaily() : E.newGame(mode); save(); enterGame(); maybeCrew(); };
  if (loadSave()) {
    openModal(`<h2>Start a new run?</h2><p class="tag">Your saved run will be lost.</p>
      <div class="stack"><button class="btn primary" id="yes" data-autofocus>Start new run</button><button class="btn" data-close>Keep my save</button></div>`,
      { keys: e => { if (e.key === 'Enter') { closeModal(); go(); return true; } } });
    $('#yes').onclick = () => { closeModal(); go(); };
  } else go();
}

function showHow() {
  openModal(`
    <h2>How to play</h2>
    <ol class="how steps">
      <li><span>🚀</span><div><b>Pick a trip.</b> Each card shows the cargo, what it should earn, how long it takes and any extra. One tap loads it and flies.</div></li>
      <li><span>💰</span><div><b>Sell all</b> when you land. Then pick again, with more money.</div></li>
      <li><span>🗺️</span><div><b>Or do it your way.</b> Buy any goods you like, then tap <b>Travel</b> and choose any port. The ⭐ is the best good to carry there.</div></li>
      <li><span>🛠️</span><div><b>Upgrade your ship.</b> A bigger hold means bigger profits. Watch out for pirates!</div></li>
    </ol>
    <button class="btn primary big" data-close data-autofocus>Let's go!</button>
    <details class="more"><summary>More tips</summary><ul class="how">
      <li><b>A shop always buys back for less than it sells.</b> Selling where you bought loses a little. Profit comes from selling at a port that wants your goods.</li>
      <li><b>You trade whole freight crates.</b> Cheap food crates suit a small budget; Fusion Cores and Alien Relics cost a fortune but make the biggest profits per crate. A bigger hold is the key upgrade.</li>
      <li><b>Hire a 🚛 Bulk Freighter</b> at any bank to haul hundreds of food and ice crates on top of your hold. Great for melon runs; it costs a fee each day.</li>
      <li><b>Watch the news.</b> Each item says what it means for you: price jumps, markets that are <b>sold out</b> (you can't buy there, but they pay extra) or have <b>no buyers</b> (you can't sell there). Rumors tell you what's coming in a day or two.</li>
      <li><b>Wait a day</b> when it helps: let a rumored price spike arrive, let a pirate raid pass, or let a price you pushed by trading a huge pile settle back.</li>
      <li><b>Prices are set once a day.</b> They only move during a day when you buy or sell a big pile, and then only a little.</li>
      <li><b>Your loan grows ${Math.round(INTEREST * 100)}% every day.</b> Borrowing to fill a bigger hold is a fine plan; pay it back before the run ends.</li>
      <li><b>Take contracts.</b> Ports post delivery jobs that grow as you get richer: bring the goods before the deadline for a big bonus. You can carry 4 at once, and goods in your warehouse at the destination count.</li>
      <li><b>Earn stars.</b> Each run length has three goals. Hit them for ★★★.</li>
      <li><b>Score</b> = your credits + cargo and stored goods (sold for you at the end) − debt.</li>
    </ul></details>
    <p class="keys">Keys: ↑↓ pick a good · B buy · S sell · T travel · W wait · Y shipyard · L bank · H storage · J jobs · F freighter · Esc menu</p>
    <p class="keys">Press Enter or Esc to start.</p>`,
  { keys: e => { if (e.key === 'Enter') { closeModal(); return true; } } });
}

function showScores() {
  const sc = scores();
  openModal(`<h2>High scores</h2>
    <div class="hs-grid">${RUN_MODES.map(m => `
      <div class="hs"><h3>${MODES[m].name}</h3>
      ${(sc[m] ?? []).length ? `<ol>${sc[m].map(r => `<li><b>${cr(r.score)}</b> <span class="stars sm">${starStr(r.stars ?? starsFor(m, r.score))}</span><small>${esc(r.rank)} · ${esc(r.date)}</small></li>`).join('')}</ol>` : '<p class="dim">No runs yet.</p>'}
      </div>`).join('')}</div>
    <button class="btn primary" data-close data-autofocus>Close</button>`);
}

// ---------- Game screen ----------
let sel: GoodId = 'gum';

function enterGame() {
  closeModal();
  shownCash = null;
  app.innerHTML = `
  <section class="game">
    <header class="hud" id="hud"></header>
    <div class="cols">
      <div class="side">
        <div class="port glass" id="port"></div>
        <div class="goal glass" id="goal"></div>
        <div class="jobs glass" id="jobs"></div>
        <div class="news glass" id="news"></div>
      </div>
      <div class="main">
        <div class="market glass" id="market"></div>
      </div>
    </div>
    <nav class="actions" id="actions"></nav>
  </section>`;
  render();
}

function render() {
  if (!S) return;
  const s = S;
  const left = E.daysLeft(s);
  $('#hud').innerHTML = `
    <div class="pill day ${left <= 3 ? 'warn' : ''}"><small>Day</small><b>${s.day}${E.isCareer(s) ? '' : `<i>/${s.maxDays}</i>`}</b></div>
    <div class="pill" id="cash-pill"><small>Credits</small><b title="${fmt(s.cash)}" id="cash-b">${crs(shownCash ?? s.cash)}</b></div>
    <div class="pill ${s.debt > 0 ? 'debt' : 'clear'}"><small>Debt</small><b title="${fmt(s.debt)}">${s.debt > 0 ? crs(s.debt) : 'None'}</b></div>
    <div class="pill"><small>Hold${s.freighter ? ` · 🚛 ${E.freighterUsed(s)}/${E.freighterCap(s)}` : ''}</small><b>${E.holdUsed(s)}<i>/${E.holdCap(s)}</i></b></div>
    <button class="pill icon" id="menu-btn" aria-label="Menu">☰</button>`;
  $('#menu-btn').onclick = () => { sfx('click'); showMenu(); };
  tweenCash(s.cash);

  const p = PORT[s.port];
  const tags = [p.shipyard && '🛠️ Shipyard', p.bank && '🏦 Bank', s.warehouses[s.port] ? '📦 Your storage' : '📦 Storage for rent'].filter(Boolean);
  $('#port').innerHTML = `
    ${planet(s.port, 84)}
    <div class="port-info">
      <small class="eyebrow">Docked at</small>
      <h2>${p.name}</h2>
      <p>${p.blurb}</p>
      <div class="tags">${tags.map(t => `<span class="static">${t}</span>`).join('')}${p.bank || s.freighter ? `<button class="chip" id="hire-f">🚛 ${s.freighter ? `${FREIGHTERS[s.freighter].name} · ${fmt(FREIGHTERS[s.freighter].perDay)}/day` : 'Hire a freighter'}</button>` : ''}</div>
    </div>
    ${crewRow(s)}`;
  $('#crew-row').onclick = () => { sfx('click'); if (E.crewOffer(s).length) maybeCrew(); else showCrew(); };
  $('#hire-f')?.addEventListener('click', () => { sfx('click'); showFreighter(); });

  const worth = E.score(s).total;
  if (E.isCareer(s)) {
    const rp = E.repProgress(s), ng = E.nextGoal(s);
    $('#goal').innerHTML = `<div class="goal-top"><span class="rep">⭐ ${rp.name}</span><small>Worth ${cr(worth)}</small></div>
      <div class="bar rep"><i style="width:${Math.round(rp.pct * 100)}%"></i></div>
      <small class="dim">${rp.next ? `${fmt(rp.toGo)} reputation to ${rp.next}: ${E.unlockText(rp.tier + 1)}` : 'Legend! There is nobody more famous.'}</small>
      <button class="goal-next" id="goals-btn"><em>🏆 ${ng ? `Next goal: <b>${ng.name}</b> · ${ng.text}` : 'Every goal done!'}</em><span>${s.goals?.length ?? 0}/${E.GOALS_CAREER.length}</span></button>`;
    $('#goals-btn').onclick = () => { sfx('click'); showGoals(); };
  } else {
    const goals = GOALS[s.mode], got = starsFor(s.mode, worth);
    const next = goals[got], prev = got ? goals[got - 1] : 0;
    const pct = next ? Math.max(0, Math.min(100, ((worth - prev) / (next - prev)) * 100)) : 100;
    $('#goal').innerHTML = `<div class="goal-top"><span class="stars">${starStr(got)}</span><small>Worth ${cr(worth)}</small></div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <small class="dim">${next ? `Next star at ${cr(next)} (credits + cargo − debt)` : 'All three stars! Now push for a record.'}</small>`;
  }

  renderJobs();
  if (s.expired?.length) { for (const t of s.expired) toast(`📋 Contract expired: ${t}`, 'bad'); s.expired = []; }
  if (s.notes?.length) { for (const t of s.notes) toast(t, t.startsWith('⭐') ? 'good' : 'bad'); s.notes = []; }
  for (const g of E.checkGoals(s)) { toast(`🏆 Goal reached: <b>${g.name}</b>`, 'good'); sfx('upgrade'); }

  const items = E.news(s);
  $('#news').innerHTML = `<h3>📡 Galaxy News</h3>${items.length ? `<ul>${items.slice(0, 5).map(n => `
    <li class="${n.status} ${n.event.kind}"><span class="badge">${n.status === 'rumor' ? `Rumor · in ${n.days}d` : `Now · ${n.days}d left`}</span>${esc(n.text)}<small class="eff ${n.event.good && s.cargo[n.event.good] ? 'mine' : ''}">${E.eventEffect(n.event, s)}${n.event.good && s.cargo[n.event.good] ? ' · you carry this!' : ''}</small></li>`).join('')}</ul>`
    : '<p class="dim">Quiet day in the galaxy.</p>'}
    ${E.isBroke(s) ? `<div class="broke"><p>😬 <b>You're out of credits</b> and have nothing to sell.</p><button class="btn primary small" id="rescue">${E.canRescue(s) ? 'Call Space Rescue (+5,000, added to debt)' : E.isCareer(s) ? `Wait ${E.rescueIn(s)} day${E.rescueIn(s) > 1 ? 's' : ''} for Space Rescue` : 'End this run'}</button></div>` : ''}
    ${left <= 3 && !E.isCareer(s) ? `<p class="warnline">${left === 0 ? '🏁 Last day! Sell up, then finish your run.' : `⏳ ${left} day${left > 1 ? 's' : ''} left. Anything still in your hold is sold for you at the end.`}</p>` : ''}`;

  $('#rescue')?.addEventListener('click', () => {
    if (!E.canRescue(s)) {
      if (!E.isCareer(s)) { confirmFinish(); return; }
      const r = E.waitForRescue(s); sfx(r.rescued ? 'cash' : 'click'); render();
      toast(r.rescued ? `You wait ${r.days} day${r.days > 1 ? 's' : ''}, then Space Rescue tows you a 5,000 credit loan.` : `You wait ${r.days} day${r.days > 1 ? 's' : ''}. Your haulers earned you enough to trade again.`, 'good');
      return;
    }
    E.rescue(s); sfx('cash'); render(); toast('Space Rescue tows you a 5,000 credit loan. Spend it wisely!', 'good');
  });
  renderMarket();

  const last = left === 0;
  $('#actions').innerHTML = `
    ${last
      ? `<button class="act primary" id="a-finish"><span>🏁</span>Finish run</button>`
      : `<button class="act primary" id="a-travel"><span>🚀</span>Travel<kbd>T</kbd></button>`}
    <button class="act" id="a-wait" aria-label="Wait 1 day" ${last ? 'disabled' : ''}><span>⏭️</span>Wait<i class="wide"> 1 day</i><kbd>W</kbd></button>
    <button class="act" id="a-yard" ${p.shipyard ? '' : 'data-off'}><span>🛠️</span>Shipyard<kbd>Y</kbd></button>
    <button class="act" id="a-bank" ${p.bank ? '' : 'data-off'}><span>🏦</span>Bank<kbd>L</kbd></button>
    <button class="act" id="a-store"><span>📦</span>Storage<kbd>H</kbd></button>
    ${E.isCareer(s) ? `<button class="act" id="a-fleet"><span>🚚</span>Fleet<kbd>G</kbd></button>` : ''}`;
  $('#actions').classList.toggle('six', E.isCareer(s));
  $('#a-fleet')?.addEventListener('click', () => { sfx('click'); showFleet(); });
  $('#a-travel')?.addEventListener('click', () => { sfx('click'); showMap(); });
  $('#a-finish')?.addEventListener('click', () => confirmFinish());
  $('#a-wait').onclick = doWait;
  $('#a-yard').onclick = () => { sfx('click'); showShipyard(); };
  $('#a-bank').onclick = () => { sfx('click'); showBank(); };
  $('#a-store').onclick = () => { sfx('click'); showStorage(); };
  save();
}

/** What an extra on a trip says: a picture, a short line, and the small print. */
function extraText(x: E.Extra, counted = false): [string, string, string] {
  switch (x.id) {
    case 'passenger': return ['🧳', `Passenger pays <b>+${fmt(x.value)}</b>`, 'when you land'];
    case 'buyer': return [GOOD[x.good!].emoji, `Buyer adds <b>+${fmt(x.value)}</b>${x.qty! > 1 ? ' a crate' : ''}`, counted ? 'already counted' : `for up to ${x.qty} crate${x.qty! > 1 ? 's' : ''} of ${GOOD[x.good!].name}`];
    case 'wreck': return ['🛰️', `Wreck with <b>${fmt(x.value)}</b> inside`, `${Math.round(E.boardOdds(S!) * 100)}% chance it's safe to board`];
    case 'voucher': return ['🎟️', '<b>40% off</b> one upgrade', 'at the shipyard there'];
    case 'wind': return ['💨', 'Tail wind: <b>a day faster</b>', 'already counted'];
  }
}
/** The three trips on offer today. Each one loads the cargo named on it and flies, in one tap. */
function tripBoard(s: E.State) {
  const list = (s.board?.port === s.port && s.board.day === s.day ? s.board.list : []).filter(t => E.canTravel(s, t.to));
  const forSale = E.sellableHere(s);
  if (!list.length && !forSale.length) return '';
  // with cargo to sell, the cards already show what each trip will be worth once it is sold
  const after = forSale.length ? structuredClone(s) : s;
  if (forSale.length) E.sellAll(after);
  const carrying = E.spareCargo(after) > 0;
  const gain = forSale.reduce((a, x) => a + E.quoteSell(s, x.good, x.n) - Math.round(s.paid[x.good] * x.n), 0);
  const sellBar = forSale.length ? `<button class="sell-all" id="sell-all"><span>${forSale.slice(0, 4).map(x => `${x.n} ${GOOD[x.good].emoji}`).join(' · ')}</span><b>Sell all</b><em class="${gain >= 0 ? 'pos' : 'neg'}">${gain >= 0 ? '+' : '−'}${fmt(Math.abs(gain))} profit</em></button>` : '';
  return `<div class="trips"><h3>${!list.length ? 'Time to sell' : s.stats.trips ? 'Where next?' : 'Pick your first trip'}</h3>
    ${s.stats.trips ? '' : '<p class="trips-how">Buy goods here, sell them for more there. Each trip loads the best goods for you.</p>'}
    ${sellBar}<div class="trip-cards">${list.map((t, i) => {
      const d = E.travelDays(s, t.to), load = carrying ? null : E.bestLoad(after, t.to), profit = load ? load.profit : E.carriedProfit(after, t.to), risk = E.dangerLabel(s, t.to);
      const x = t.extra && extraText(t.extra, true);
      const cargo = load ? load.good ? `<span class="tc-load">${GOOD[load.good].emoji} <i>×${load.n}</i></span>` : '<span class="tc-load none">No cargo pays there</span>'
        : `<span class="tc-load"><i>Your cargo</i></span>`;
      return `<button class="trip-card" data-trip="${i}" style="--c:${PORT[t.to].colors[0]}"><kbd>${i + 1}</kbd>
        ${planet(t.to, 52)}
        <div class="tc-where"><b>${PORT[t.to].name}</b><small><span class="tc-days">${d} day${d > 1 ? 's' : ''}</span> · pirates <span class="risk-${risk}">${risk}</span></small></div>
        <div class="tc-cargo">${cargo}${load && !load.good ? '' : `<b class="${profit >= 0 ? 'pos' : 'neg'}">${profit >= 0 ? '+' : '−'}${fmt(Math.abs(profit))}</b>`}</div>
        <div class="tc-extra ${t.extra?.id ?? 'plain'}">${x ? `<span>${x[0]}</span><div>${x[1]}<small>${x[2]}</small></div>` : '<span>📈</span><div>Best prices today<small>no extra</small></div>'}</div>
        <span class="tc-go ${forSale.length ? 'wait' : ''}">${forSale.length ? 'Sell first' : load?.good ? 'Load and fly 🚀' : 'Fly 🚀'}</span></button>`;
    }).join('')}</div></div>`;
}
function takeTrip(i: number) {
  const s = S!, t = s.board?.list.filter(x => E.canTravel(s, x.to))[i];
  if (!t || E.daysLeft(s) < 1) return;
  if (E.sellableHere(s).length) { sellEverything(); return; }
  if (!E.spareCargo(s)) { const load = E.bestLoad(s, t.to); if (load.good && E.buy(s, load.good, load.n)) { sfx('buy'); toast(`Loaded <b>${load.n} ${GOOD[load.good].emoji} ${GOOD[load.good].name}</b> for ${fmt(load.cost)}`); } }
  launch(t.to);
}
function sellEverything() {
  const r = E.sellAll(S!);
  if (!r.got) return;
  sfx(r.profit > 5000 ? 'cash' : 'sell');
  render();
  coinBurst($('#cash-pill'), Math.min(14, 4 + Math.floor(Math.max(0, r.profit) / 8000)));
  toast(r.profit >= 0 ? `Profit <b>+${fmt(r.profit)}</b>!` : `Lost <b>${fmt(-r.profit)}</b> on that load.`, r.profit >= 0 ? 'good' : 'bad');
}

function renderMarket() {
  const s = S!;
  const ev = (g: GoodId) => s.events.find(e => e.good === g && (e.port === s.port || e.port === null) && s.day >= e.start && s.day <= e.end);
  $('#market').innerHTML = `
    ${tripBoard(s)}
    <div class="market-head"><h3>Market</h3><small>Or trade by hand: pick your own goods here, then any port on the star map.</small></div>
    <div class="rows">${E.tradeGoods(s).map(g => {
      const own = s.cargo[g.id], b = E.buyPrice(s, g.id), sp = E.sellPrice(s, g.id), tr = E.trend(s, g.id), e = ev(g.id);
      const pl = own ? (sp >= s.paid[g.id] ? 'up' : 'down') : '';
      const canBuy = E.maxBuy(s, g.id) > 0, soldOut = !E.canBuyHere(s, g.id), noBuyers = !E.canSellHere(s, g.id);
      return `<div class="good ${sel === g.id ? 'sel' : ''}" data-g="${g.id}">
        <div class="emoji">${g.emoji}</div>
        <div class="gname"><b>${g.name}${e ? `<span class="hot ${e.mult > 1 ? 'hi' : 'lo'}">${soldOut || noBuyers ? '🚫' : e.mult > 1 ? '🔥' : '❄️'}</span>` : ''}</b>
          <small>${soldOut ? '<b class="neg">Sold out here today</b> · ' : noBuyers ? '<b class="neg">No buyers here today</b> · ' : ''}${own ? `You have <b>${own}</b> · paid ${fmt(s.paid[g.id])} each` : 'You have 0'}${g.bulk && s.freighter ? ' · 🚛' : ''}</small></div>
        <div class="prices"><span class="bp"><i>buy</i> ${cr(b)}</span><span class="sp ${pl}">${E.sellerOf(s, g.id) ? `<i class="plus" title="${MATE[E.sellerOf(s, g.id)!].name}: sells for 10% more">+10%</i> ` : ''}sell ${fmt(sp)}</span>
          ${tr ? `<span class="tr ${tr > 0 ? 'up' : 'down'}">${tr > 0 ? '▲' : '▼'}</span>` : ''}</div>
        <div class="gbtns"><button class="mini buy ${canBuy ? '' : 'dimmed'}" data-buy="${g.id}" ${soldOut ? 'disabled' : ''}>Buy</button><button class="mini sell" data-sell="${g.id}" ${own && !noBuyers ? '' : 'disabled'}>Sell</button></div>
      </div>`;
    }).join('')}</div>`;
  $('#market').querySelectorAll<HTMLElement>('.good').forEach(r => r.onclick = ev2 => {
    if ((ev2.target as HTMLElement).closest('button')) return;
    sel = r.dataset.g as GoodId; renderMarket();
  });
  $('#market').querySelectorAll<HTMLElement>('[data-buy]').forEach(b => b.onclick = () => { sel = b.dataset.buy as GoodId; showTrade('buy', sel); });
  $('#sell-all')?.addEventListener('click', sellEverything);
  $('#market').querySelectorAll<HTMLElement>('[data-trip]').forEach(b => b.onclick = () => takeTrip(+b.dataset.trip!));
  $('#market').querySelectorAll<HTMLElement>('[data-sell]').forEach(b => b.onclick = () => { sel = b.dataset.sell as GoodId; showTrade('sell', sel); });
}

// ---------- Crew ----------
/** The seats on board: who is in them, and when the next one opens. */
function crewRow(s: E.State) {
  const crew = s.crew ?? [], seats = seatCount(E.isCareer(s)), open = E.crewOffer(s).length > 0, next = E.nextSeatIn(s);
  return `<button class="crew-row ${open ? 'open' : ''}" id="crew-row" aria-label="Your crew">
    ${Array.from({ length: seats }, (_, i) => crew[i] ? crewArt(crew[i], 40) : `<i class="seat">${i === crew.length && open ? '?' : ''}</i>`).join('')}
    <small>${open ? '<b>Pick a crew mate</b>' : `<b>Your crew</b>${next ? `next in ${next} trip${next > 1 ? 's' : ''}` : 'tap to see'}`}</small></button>`;
}
const mateText = (c: CrewId) => `<b>${MATE[c].name}</b><span>${(S && E.isCareer(S) && MATE[c].careerPerk) || MATE[c].perk}</span>`;
/** A seat is free: choose one of three. The first comes before the first trip. */
function maybeCrew() {
  const s = S;
  if (!s || modalOpen()) return;
  const who = E.crewOffer(s);
  if (!who.length) return;
  const first = !s.crew?.length && !s.stats.trips;
  const pick = (c: CrewId) => {
    if (!E.hireMate(s, c)) return;
    sfx('upgrade'); closeModal(); render();
    const el = document.querySelectorAll('#crew-row .mate-art')[s.crew!.length - 1];
    el?.classList.add('joined'); confettiSmall(el);
    toast(`<b>${MATE[c].name}</b> joins your crew!`, 'good');
  };
  openModal(`<h2>${first ? 'Who flies with you?' : 'Room for one more!'}</h2>
    <p class="tag">${first ? 'You buy goods where they are cheap and sell them where they are wanted.<br>' : ''}Pick one helper. They stay for the whole ${E.isCareer(s) ? 'career' : 'run'}.</p>
    <div class="mates">${who.map((c, i) => `<button class="mate" data-mate="${c}" style="--c:${MATE[c].color}"><kbd>${i + 1}</kbd>${crewArt(c, 96)}
      <div>${mateText(c)}<em>${MATE[c].plan}</em></div></button>`).join('')}</div>`,
  { dismissable: false, cls: 'crewm', keys: e => { const n = parseInt(e.key, 10); if (n >= 1 && n <= who.length) { pick(who[n - 1]); } return e.key !== 'Tab' && e.key !== 'Enter' && e.key !== ' '; } });
  document.querySelectorAll<HTMLElement>('[data-mate]').forEach(b => b.onclick = () => pick(b.dataset.mate as CrewId));
}
function showCrew() {
  const s = S!, crew = s.crew ?? [], seats = seatCount(E.isCareer(s));
  openModal(`<h2>Your crew</h2><div class="mates list">${Array.from({ length: seats }, (_, i) => crew[i]
    ? `<div class="mate" style="--c:${MATE[crew[i]].color}">${crewArt(crew[i], 64)}<div>${mateText(crew[i])}</div></div>`
    : `<div class="mate empty"><i class="seat"></i><div><b>Empty seat</b><span>Opens after ${SEAT_TRIPS[i]} trips. You have made ${s.stats.trips}.</span></div></div>`).join('')}</div>
    <button class="btn primary" data-close data-autofocus>Done</button>`);
}

// ---------- Trade sheet ----------
function showTrade(mode: 'buy' | 'sell', g: GoodId) {
  const s = S!;
  const max = mode === 'buy' ? E.maxBuy(s, g) : E.canSellHere(s, g) ? s.cargo[g] : 0;
  if (max <= 0) {
    sfx('error');
    toast(mode === 'buy' ? (!E.canBuyHere(s, g) ? `${GOOD[g].name} are sold out here today.` : E.holdFree(s, g) <= 0 ? (GOOD[g].bulk ? 'Your hold and freighter are full!' : 'Your hold is full! (A freighter only carries food and ice.)') : 'Not enough credits.')
      : !E.canSellHere(s, g) && s.cargo[g] ? `Nobody at ${PORT[s.port].name} is buying ${GOOD[g].name} today.` : `You have no ${GOOD[g].name}.`, 'bad');
    return;
  }
  sfx('click');
  let qty = max;
  const good = GOOD[g];
  openModal(`
    <div class="trade-head"><div class="emoji big">${good.emoji}</div><div><small class="eyebrow">${mode === 'buy' ? 'Buy' : 'Sell'}</small><h2>${good.name}</h2>
      <p class="dim">${mode === 'buy' ? `${cr(E.buyPrice(s, g))} each` : `${cr(E.sellPrice(s, g))} each${s.paid[g] ? ` · you paid ${fmt(s.paid[g])}` : ''}`}</p></div></div>
    <div class="qty">
      <button class="round" id="minus" aria-label="Less">−</button>
      <output id="qn">0</output>
      <button class="round" id="plus" aria-label="More">+</button>
    </div>
    <input type="range" id="slider" min="0" max="${max}" value="${qty}" aria-label="Amount">
    <div class="quick">${[1, 5, 10].filter(n => n < max).map(n => `<button class="chip" data-q="${n}">${n}</button>`).join('')}<button class="chip" data-q="${Math.ceil(max / 2)}">Half</button><button class="chip" data-q="${max}">Max ${max}</button></div>
    <div class="summary" id="sum"></div>
    <div class="stack"><button class="btn primary big" id="go" data-autofocus></button><button class="btn ghost" data-close>Cancel</button></div>
    <p class="keys">← → change · Shift ×10 · M max · Enter confirm · Esc cancel</p>`,
  { cls: 'trade', keys: e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { set(qty - (e.shiftKey ? 10 : 1)); return true; }
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { set(qty + (e.shiftKey ? 10 : 1)); return true; }
    if (e.key === 'm' || e.key === 'M') { set(max); return true; }
    if (e.key === 'Enter') { confirm(); return true; }
  } });
  const slider = $<HTMLInputElement>('#slider');
  function set(n: number) {
    qty = Math.max(0, Math.min(max, Math.round(n)));
    slider.value = String(qty);
    $('#qn').textContent = String(qty);
    const total = mode === 'buy' ? E.quoteBuy(s, g, qty) : E.quoteSell(s, g, qty);
    const profit = mode === 'sell' && s.paid[g] ? total - Math.round(s.paid[g] * qty) : null;
    $('#sum').innerHTML = (mode === 'buy'
      ? `<div><span>Total cost</span><b>${cr(total)}</b></div><div><span>Credits after</span><b>${cr(s.cash - total)}</b></div><div><span>Space left after</span><b>${E.holdFree(s, g) - qty} crate${E.holdFree(s, g) - qty === 1 ? '' : 's'}</b></div>`
      : `<div><span>You get</span><b>${cr(total)}</b></div>${profit !== null ? `<div><span>Profit</span><b class="${profit >= 0 ? 'pos' : 'neg'}">${profit >= 0 ? '+' : '−'}${fmt(Math.abs(profit))}</b></div>` : ''}<div><span>Credits after</span><b>${cr(s.cash + total)}</b></div>`) + (qty > 1 ? `<p class="dim avg-note">Big orders move the price: about ${fmt(Math.round(total / qty))} each on average.</p>` : '');
    const go = $<HTMLButtonElement>('#go');
    go.textContent = qty ? `${mode === 'buy' ? 'Buy' : 'Sell'} ${qty}` : 'Pick an amount';
    go.disabled = qty === 0;
  }
  function confirm() {
    if (!qty) return;
    const row = document.querySelector(`.good[data-g="${g}"]`);
    if (mode === 'buy') {
      const cost = E.quoteBuy(s, g, qty);
      if (E.buy(s, g, qty)) { sfx('buy'); closeModal(); render(); floatText(document.querySelector(`.good[data-g="${g}"]`), `−${fmt(cost)}`, false); }
    } else {
      const paid = Math.round(s.paid[g] * qty);
      const got = E.sell(s, g, qty);
      if (got) {
        const profit = got - paid;
        sfx(profit > 5000 ? 'cash' : 'sell');
        closeModal(); render();
        floatText(document.querySelector(`.good[data-g="${g}"]`) ?? row, `+${fmt(got)}`, true);
        coinBurst(document.querySelector(`.good[data-g="${g}"]`), Math.min(14, 4 + Math.floor(Math.max(0, profit) / 8000)));
        if (paid) toast(profit >= 0 ? `Profit <b>+${fmt(profit)}</b> on ${GOOD[g].name}!` : `Lost <b>${fmt(-profit)}</b> on ${GOOD[g].name}.`, profit >= 0 ? 'good' : 'bad');
      }
    }
  }
  slider.oninput = () => set(+slider.value);
  $('#minus').onclick = () => set(qty - 1);
  $('#plus').onclick = () => set(qty + 1);
  document.querySelectorAll<HTMLElement>('[data-q]').forEach(b => b.onclick = () => set(+b.dataset.q!));
  $('#go').onclick = confirm;
  set(qty);
}

// ---------- Map / travel ----------
/** Where a port's name sits on the star map. */
function labelAt(p: (typeof PORTS)[number], here: PortId) {
  if (p.side) return { x: p.x - 7, y: p.y + 1.5 };
  return { x: p.x, y: p.y + (p.y > 85 || (p.id === here && p.y > 12) ? -9 : 11) };
}
let keyAt: (p: (typeof PORTS)[number]) => { x: number; y: number } = p => ({ x: p.x + 6, y: p.y - 5 });
function showMap(initial?: PortId) {
  const s = S!;
  let target: PortId | null = initial ?? null;
  const others = E.openPorts(s).filter(p => p.id !== s.port);
  const locked = E.isCareer(s) ? PORTS.filter(p => !E.isOpen(s, p.id)) : [];
  const chips: { x: number; y: number }[] = []; // trip-day labels already placed on the map
  const draw = () => {
    const here = PORT[s.port];
    const hints = E.level(s, 'computer') ? E.bestTrades(s) : null;
    const svg = `<svg viewBox="-8 -6 116 112" class="starmap" role="img" aria-label="Star map">
      <defs>${PORTS.map(p => `<radialGradient id="pg-${p.id}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="${p.colors[0]}"/><stop offset=".55" stop-color="${p.colors[1]}"/><stop offset="1" stop-color="${p.colors[2]}"/></radialGradient>`).join('')}
        <radialGradient id="neb-a"><stop offset="0" stop-color="#9b5cff" stop-opacity=".22"/><stop offset="1" stop-color="#9b5cff" stop-opacity="0"/></radialGradient>
        <radialGradient id="neb-b"><stop offset="0" stop-color="#4de1ff" stop-opacity=".14"/><stop offset="1" stop-color="#4de1ff" stop-opacity="0"/></radialGradient></defs>
      ${MAP_SKY}
      ${haulLanes(s)}
      ${(chips.length = 0, others).map(p => {
        const ok = E.canTravel(s, p.id), d = E.travelDays(s, p.id);
        // nearer the destination, clear of your own port's label; slide along the line if a port or its name is in the way
        const len = Math.hypot(p.x - here.x, p.y - here.y), nx = -(p.y - here.y) / len, ny = (p.x - here.x) / len;
        const at = (f: number, off = 0) => ({ x: here.x + (p.x - here.x) * f + nx * off, y: here.y + (p.y - here.y) * f + ny * off, off });
        // keep the clearest spot: the most room between the chip and every planet and name on the map
        const room = (c: { x: number; y: number }) => Math.min(...E.worldPorts(s).flatMap(q => {
          const l = labelAt(q, s.port), hw = q.name.length * 1.05 + (q.id === s.port ? 3 : 0), cx = q.side ? l.x - hw : l.x;
          return [Math.hypot(c.x - q.x, c.y - q.y) - 11, Math.max(Math.abs(c.x - cx) - hw - 5, Math.abs(c.y - (l.y - 1.5)) - 5.9)];
        }), ...chips.map(o => Math.max(Math.abs(c.x - o.x) - 10.5, Math.abs(c.y - o.y) - 7.3)));
        // the first clear spot on the line; off to the side only when the whole line is crowded
        const onLine = [0.54, 0.46, 0.62, 0.38, 0.7].map(f => at(f)), side = [0.54, 0.46, 0.62].flatMap(f => [at(f, 6.5), at(f, -6.5)]);
        const { x: mx, y: my } = onLine.find(c => room(c) >= -1) ?? side.find(c => room(c) >= -1) ?? onLine[0];
        chips.push({ x: mx, y: my });
        return `<line x1="${here.x}" y1="${here.y}" x2="${p.x}" y2="${p.y}" class="route ${target === p.id ? 'on' : ''} ${ok ? '' : 'off'}"/>
          <g class="dlabel ${target === p.id ? 'on' : ''}"><rect x="${mx - 5}" y="${my - 3.4}" width="10" height="6.8" rx="3.4"/><text x="${mx}" y="${my + 1.6}">${d}d</text></g>`;
      }).join('')}
      ${locked.map(p => `<g class="node locked"><circle cx="${p.x}" cy="${p.y}" r="4" class="orb"/><text x="${labelAt(p, s.port).x}" y="${labelAt(p, s.port).y}" class="pname" ${p.side ? 'style="text-anchor:end"' : ''}>🔒 ${REP_TIERS[p.frontier!].name}</text></g>`).join('')}
      ${(() => { keyAt = (p: (typeof PORTS)[number]) => {
        // the keyboard number goes in the corner with the most room from every planet, name and day chip
        const boxes = E.worldPorts(s).map(q => { const l = labelAt(q, s.port), hw = q.name.length * 1.05 + (q.id === s.port || (q.id === 'nova' && s.station) ? 3 : 0); return { x: q.side ? l.x - hw : l.x, y: l.y - 1.5, hw, hh: 2.6 }; });
        const room = (c: { x: number; y: number }) => Math.min(...E.worldPorts(s).filter(q => q.id !== p.id).map(q => Math.hypot(c.x - q.x, c.y - q.y) - 7),
          ...boxes.map(b => Math.max(Math.abs(c.x - b.x) - b.hw - 1.5, Math.abs(c.y - b.y) - b.hh - 1.8)), ...chips.map(o => Math.max(Math.abs(c.x - o.x) - 6.5, Math.abs(c.y - o.y) - 4.8)));
        const spots = [[6, -5], [-7, -5], [7, 1.5], [-8, 1.5], [0, -8], [6, 7], [-7, 7]].map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy }));
        return spots.find(c => room(c) >= 0) ?? spots.reduce((best, c) => room(c) > room(best) ? c : best);
      }; return ''; })()}
      ${E.openPorts(s).map(p => `<g class="node ${p.id === s.port ? 'here' : ''} ${target === p.id ? 'on' : ''} ${p.id !== s.port && !E.canTravel(s, p.id) ? 'off' : ''}" data-p="${p.id}" tabindex="-1">
        <circle cx="${p.x}" cy="${p.y}" r="9" class="hit"/>
        ${p.id === s.port ? `<circle cx="${p.x}" cy="${p.y}" r="6" class="halo"/>` : ''}
        <circle cx="${p.x}" cy="${p.y}" r="${p.id === s.port ? 6 : 5}" fill="url(#pg-${p.id})" class="orb"/>
        ${p.ring ? `<ellipse cx="${p.x}" cy="${p.y}" rx="8" ry="2.2" class="ring"/>` : ''}
        ${p.id === 'nova' && s.station ? `<circle cx="${p.x}" cy="${p.y}" r="${8 + E.modulesBuilt(s) * 0.25}" class="owned"/>` : ''}
        <text x="${labelAt(p, s.port).x}" y="${labelAt(p, s.port).y}" class="pname" ${p.side ? 'style="text-anchor:end"' : ''}>${p.id === s.port ? '📍 ' : ''}${E.blockade(s, p.id) ? '🚫 ' : ''}${s.bounty?.port === p.id ? '🎯 ' : ''}${p.id === 'nova' && s.station ? '👑 ' : ''}${p.name}</text>
        ${p.id !== s.port ? (() => { const k = keyAt(p); return `<text x="${k.x}" y="${k.y}" class="pnum">${others.indexOf(p) + 1}</text>`; })() : ''}
        ${hints && hints[p.id] && hints[p.id]!.profit > 0 ? (() => { const hx = p.x > 80 ? p.x - 16 : p.x + 16; return `<g class="hint"><rect x="${hx - 7.5}" y="${p.y - 2.8}" width="15" height="5.6" rx="2.8"/><text x="${hx}" y="${p.y + 1.3}">+${short(hints[p.id]!.profit)}</text></g>`; })() : ''}
      </g>`).join('')}
    </svg>`;
    let panel = '<p class="dim center">Tap a port on the map  to see what it pays.</p>';
    if (target) {
      const t = PORT[target], d = E.travelDays(s, target), ok = E.canTravel(s, target), seen = E.knownPrices(s, target), live = !!E.level(s, 'scanner');
      const risk = E.dangerLabel(s, target);
      const evs = E.news(s).filter(n => n.event.port === target || n.event.port === null);
      // In words, right above Launch: what your cargo would earn there, or the best good to load first.
      // goods held for contracts are not for sale, so they do not count here
      const spare = (g: GoodId) => s.cargo[g] - E.jobCargo(s, g);
      const carried = E.tradeGoods(s).filter(g => spare(g.id) > 0), sellable = carried.filter(g => E.canSellHere(s, g.id, target!));
      const cargoGain = sellable.reduce((a, g) => a + (seen.sell[g.id] - s.paid[g.id]) * spare(g.id), 0);
      // The ⭐: the best whole load, counting what you can afford and fit (one pricey crate can earn less than a hold of cheap ones).
      const loads = E.tradeGoods(s).map(g => ({ g, each: seen.sell[g.id] - E.buyPrice(s, g.id), n: E.canSellHere(s, g.id, target!) ? E.maxBuy(s, g.id) : 0 }))
        .filter(l => l.each > 0 && l.n > 0).sort((a, b) => b.each * b.n - a.each * a.n);
      const star = carried.length ? undefined : loads[0];
      const tipLine = carried.length
        ? sellable.length ? `Your cargo ${cargoGain >= 0 ? 'earns' : 'loses'} about <b class="${cargoGain >= 0 ? 'pos' : 'neg'}">${cargoGain >= 0 ? '+' : '−'}${fmt(Math.abs(cargoGain))}</b> there` : `<b class="neg">Nobody there is buying your cargo today</b>`
        : star ? `⭐ Load up on <b>${star.g.emoji} ${star.g.name}</b> first: <b class="pos">+${fmt(star.each)}</b> a crate, and you can take ${star.n}` : 'Nothing you can afford here earns a profit there today';
      panel = `
        <div class="dest-head">${planet(target, 52)}<div><h3>${t.name}</h3>
          <p class="dim">${d} day${d > 1 ? 's' : ''} · arrive day ${s.day + d} · pirates <b class="risk-${risk}">${risk}</b>${t.shipyard ? ' · 🛠️' : ''}${t.bank ? ' · 🏦' : ''}</p></div></div>
        ${(s.contracts ?? []).filter(c => c.to === target).map(c => `<p class="advice job">📋 Contract: deliver ${c.qty} ${GOOD[c.good].emoji} here by day ${c.due} for <b class="pos">+${fmt(c.reward)}</b> (you have ${s.cargo[c.good]})</p>`).join('')}
        ${E.extraTo(s, target) ? (() => { const x = extraText(E.extraTo(s, target!)!); return `<p class="advice trip-extra">${x[0]} ${x[1]} <small>${x[2]}</small></p>`; })() : ''}
        ${hints && hints[target] ? `<p class="advice">🧠 ${hints[target]!.profit > 0 ? `Best haul: ${hints[target]!.good ? `buy ${GOOD[hints[target]!.good!].emoji} ${GOOD[hints[target]!.good!].name} here` : 'sell your cargo there'} for about <b class="pos">+${fmt(hints[target]!.profit)}</b>` : 'No profitable haul to here right now.'}</p>` : ''}
        <p class="dest-tip">${tipLine}</p>
        ${E.mailPay(s, target, s.day + d) ? `<p class="advice mail">${crewArt('postman', 30)} Your Mail Carrier earns about <b class="pos">+${fmt(E.mailPay(s, target, s.day + d))}</b> for docking there</p>` : ''}
        ${(() => { const c = E.tripCosts(s, target!); return c.fee || c.interest ? `<p class="fine trip-cost">On the way: ${c.fee ? `🚛 freighter fees ${fmt(c.fee)}` : ''}${c.fee && c.interest ? ' · ' : ''}${c.interest ? `loan interest about ${fmt(c.interest)}` : ''}${c.fee > s.cash ? ' <b class="neg">(more than your credits: the rest goes on your loan)</b>' : ''}</p>` : ''; })()}
        <button class="btn primary big" id="launch" data-autofocus ${ok ? '' : 'disabled'}>${ok ? `Launch to ${t.name} 🚀` : E.blockade(s, target) ? `🚫 Blockaded until day ${E.blockade(s, target)!.end + 1}` : 'Not enough days left'}</button>
        ${evs.length ? `<div class="dest-news">${evs.slice(0, 2).map(n => `<span class="${n.status}">${n.status === 'rumor' ? `Rumor (in ${n.days}d)` : 'Now'}: ${esc(n.text)}</span>`).join('')}</div>` : ''}
        <table class="cmp"><thead><tr><th>Good</th><th>Buy here</th><th>${live ? `There, day ${seen.day}` : 'Sells there'}</th><th>Profit each</th></tr></thead><tbody>
        ${(() => { const ok = (g: GoodId) => E.canSellHere(s, g, target!); return E.tradeGoods(s).map(g => {
          const hereB = E.buyPrice(s, g.id), thereS: number | undefined = ok(g.id) ? seen.sell[g.id] : undefined, best = star?.g.id === g.id;
          const gain = thereS !== undefined ? thereS - hereB : 0;
          const ownGain = s.cargo[g.id] && thereS !== undefined ? thereS - s.paid[g.id] : null;
          return `<tr class="${s.cargo[g.id] ? 'own' : ''}${best ? ' best' : ''}"><td>${g.emoji} <span class="gn">${g.name}</span>${s.cargo[g.id] ? ` <small>×${s.cargo[g.id]}</small>` : ''}</td><td>${E.canBuyHere(s, g.id) ? fmt(hereB) : '<span class="neg">sold out</span>'}</td><td>${thereS !== undefined ? fmt(thereS) : '<span class="neg">🚫 no buyers</span>'}</td>
            <td class="${(ownGain ?? gain) > 0 ? 'pos' : 'neg'}">${thereS === undefined || (ownGain === null && !E.canBuyHere(s, g.id)) ? '' : `${Math.round(ownGain ?? gain) === 0 ? '' : (ownGain ?? gain) > 0 ? '+' : '−'}${fmt(Math.abs(ownGain ?? gain))}${best ? ' ⭐' : ''}`}</td></tr>`;
        }).join(''); })()}</tbody></table>
        <p class="fine">${live ? `📡 Your Trade Scanner shows the prices for the day you arrive (day ${seen.day}), including the news.` : `Today's prices there. They can drift a little by the time you arrive, and the news can move them more. ⭐ = the best load you can afford and fit. A Trade Scanner shows arrival-day prices.`}</p>
        `;
    }
    return `<div class="map-head"><h2>Star Map</h2><button class="btn ghost small" data-close>✕ Close</button></div>
      <div class="map-body">${svg}<div class="dest">${panel}</div></div>`;
  };
  const bind = (m: HTMLElement) => {
    m.querySelectorAll<SVGGElement>('.node').forEach(n => n.addEventListener('click', () => {
      const p = n.dataset.p as PortId;
      if (p === s.port) return;
      sfx('click'); target = p; refresh();
    }));
    $('#launch', m)?.addEventListener('click', () => target && launch(target));
    m.querySelectorAll<HTMLElement>('[data-close]').forEach(b => b.onclick = () => { sfx('click'); closeModal(); });
  };
  const refresh = () => { const sh = $('#modal .sheet'); sh.innerHTML = draw(); bind(sh); $<HTMLElement>('#launch', sh)?.focus({ preventScroll: true }); };
  const m = openModal(draw(), { cls: 'map', keys: e => {
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= others.length) { target = others[n - 1].id; sfx('click'); refresh(); return true; }
    if (e.key === 'Enter' && target) { launch(target); return true; }
  } });
  bind(m);
}

function launch(to: PortId) {
  const s = S!;
  if (!E.canTravel(s, to)) return;
  const from = s.port, startDay = s.day;
  const enc = E.depart(s, to);
  save();
  closeModal();
  sfx('whoosh');
  stars.warp(true);
  const days = s.travel!.days;
  const ov = $('#travel');
  ov.innerHTML = `<div class="trip">
    <div class="trip-ends">${planet(from, 54)}<div class="lane"><div class="ship">${myShip()}</div></div>${planet(to, 54)}</div>
    <p class="trip-names"><span>${PORT[from].name}</span><span>${PORT[to].name}</span></p>
    <h2 id="tday">Day ${startDay}</h2></div>`;
  ov.classList.add('show');
  const dur = 900 + 450 * days;
  const t0 = performance.now();
  const tick = () => {
    const k = Math.min(1, (performance.now() - t0) / dur);
    const endK = enc ? 0.55 : 1;
    $('.ship', ov).style.left = `${k * endK * 100}%`;
    $('#tday').textContent = `Day ${Math.min(s.day, startDay + Math.floor(k * days + 0.0001))}`;
    if (k < 1) requestAnimationFrame(tick);
    else if (enc) { stars.warp(false); showEncounter(); }
    else finishTrip();
  };
  requestAnimationFrame(tick);
}

/** A run saved mid-trip (tab closed or reloaded): show the encounter again, or just land. */
function resumeTrip() {
  const s = S!;
  if (!s.travel) { maybeCrew(); return; }
  const ov = $('#travel');
  ov.innerHTML = `<div class="trip">
    <div class="trip-ends">${planet(s.travel.from, 54)}<div class="lane"><div class="ship" style="left:55%">${myShip()}</div></div>${planet(s.travel.to, 54)}</div>
    <p class="trip-names"><span>${PORT[s.travel.from].name}</span><span>${PORT[s.travel.to].name}</span></p>
    <h2 id="tday">Day ${s.day}</h2></div>`;
  ov.classList.add('show');
  if (s.encounter) showEncounter(); else finishTrip();
}

function finishTrip() {
  const s = S!;
  E.arrive(s);
  stars.warp(false);
  const ov = $('#travel');
  ov.classList.add('fade');
  setTimeout(() => { ov.classList.remove('show', 'fade'); ov.innerHTML = ''; }, 350);
  render();
  if (E.crewOffer(s).length) maybeCrew();
  else if (awayDue) setTimeout(collectAway, 400);
  window.scrollTo({ top: 0 });
  $('#port')?.classList.add('arrive');
  if (E.offersHere(s).length && (s.contracts?.length ?? 0) < E.MAX_CONTRACTS && s.stats.trips === 2 && !s.stats.delivered && !E.crewOffer(s).length) setTimeout(() => toast('📋 New jobs on the board here. Press <b>Jobs</b> to see them.'), 600);
}

const ENC_ART: Record<E.Encounter['kind'], [string, string, string]> = {
  pirates: ['🏴‍☠️', 'Pirates!', 'A spiky pirate ship swoops out of an asteroid field. "Your cargo or your pride!"'],
  storm: ['🌩️', 'Ion storm ahead!', 'A crackling purple storm blocks the space lane. It could shake crates loose.'],
  crate: ['📦', 'Floating crate!', 'Somebody lost some cargo out here. Finders keepers!'],
  trader: ['🛸', 'Wandering trader', 'A tiny saucer pulls up beside you. "Psst. Want a bargain?"'],
  derelict: ['🛰️', 'Derelict ship', 'An old cargo ship drifts in the dark, lights flickering. Nobody answers your hails.'],
  whale: ['🐋', 'Space whale!', 'A giant glowing space whale glides past, humming a deep, friendly song.'],
  distress: ['🆘', 'Distress call!', 'A space taxi full of tourists ran out of fuel. "Can anybody hear us? Please help!"'],
  asteroids: ['☄️', 'Asteroid field', 'Tumbling rocks block the lane. Some of them glow with valuable ore…'],
};
function showEncounter() {
  const s = S!, e = s.encounter!;
  const [icon, title, text] = e.kind === 'pirates' && e.boss ? ['🎯', `${e.boss}!`, `The wanted captain ${e.boss} blocks the lane, cannons glowing. Beat them in a fight to collect the bounty.`] : ENC_ART[e.kind];
  const scary = e.kind === 'pirates' || e.kind === 'storm' || e.kind === 'asteroids';
  sfx(scary ? 'alarm' : 'good');
  const extra = e.kind === 'pirates' ? `<p class="dim">Pirate strength ${'💀'.repeat(e.strength)}</p>${e.boss && s.bounty?.name === e.boss ? `<p class="tip">🎯 This is the captain you are hunting. Win to collect ${cr(s.bounty.reward)}. Losing only costs repairs, and paying keeps you safe but the hunt goes on.</p>` : s.engine + s.shields < 2 ? '<p class="tip">Tip: paying is the safe choice. Engine and shield upgrades at a shipyard boost your odds of escaping or winning.</p>' : ''}` : e.kind === 'trader' ? `<p class="dim">Selling ${e.qty} ${GOOD[e.good].emoji} ${GOOD[e.good].name}</p>`
    : e.kind === 'derelict' && !E.level(s, 'scanner') ? '<p class="tip">Shields and a Trade Scanner make boarding safer.</p>'
    : e.kind === 'asteroids' && !s.engine ? '<p class="tip">Better engines and an Afterburner make the run safer.</p>' : '';
  const choices = E.encounterChoices(s);
  openModal(`<div class="enc ${e.kind}"><div class="enc-icon"><span>${icon}</span></div><h2>${title}</h2><p>${text}</p>${extra}
    <div class="choices">${choices.map((c, i) => `<button class="choice" data-c="${c.id}" ${c.disabled ? 'disabled' : ''} ${i === 0 ? 'data-autofocus' : ''}>
      <kbd>${i + 1}</kbd><b>${c.label}</b>${c.odds !== undefined ? `<span class="odds">${Math.round(c.odds * 100)}% chance</span>` : ''}<small>${c.detail}</small></button>`).join('')}</div></div>`,
  { dismissable: false, cls: `encm ${e.kind === 'pirates' ? 'shake' : ''}`, keys: ev => {
    const n = parseInt(ev.key, 10);
    if (n >= 1 && n <= choices.length && !choices[n - 1].disabled) { choose(choices[n - 1].id); return true; }
    return true;
  } });
  document.querySelectorAll<HTMLElement>('[data-c]').forEach(b => b.onclick = () => choose(b.dataset.c!));
  function choose(id: string) {
    const out = E.resolveEncounter(s, id);
    save();
    sfx(out.good ? 'good' : 'bad');
    openModal(`<div class="enc ${out.good ? 'win' : 'lose'}"><div class="enc-icon"><span>${out.good ? '✨' : '💥'}</span></div><h2>${out.title}</h2><p>${esc(out.text)}</p>
      <button class="btn primary big" id="onward" data-autofocus>Continue to ${PORT[s.travel!.to].name}</button></div>`,
    { dismissable: false, cls: out.good ? '' : 'shake', keys: ev => { if (ev.key === 'Enter' || ev.key === ' ') { go(); return true; } return true; } });
    let done = false;
    function go() {
      if (done) return; done = true;
      closeModal();
      stars.warp(true);
      const ship = $('#travel .ship');
      if (ship) { ship.style.transition = 'left .7s ease-in'; ship.style.left = '100%'; }
      const dayEl = $('#tday'); if (dayEl) dayEl.textContent = `Day ${s.day}`;
      setTimeout(finishTrip, 750);
    }
    $('#onward').onclick = go;
  }
}

function doWait() {
  const s = S!;
  if (!E.wait(s)) { sfx('error'); return; }
  sfx('click');
  render();
  toast(`You wait a day. <b>Day ${s.day}</b>${s.debt && E.interestRate(s) ? ` · debt +${Math.round(INTEREST * 100)}%` : ''}`);
}

// ---------- Contracts ----------
function jobLine(c: E.Contract) {
  const s = S!, left = c.due - s.day;
  return `<span class="jl-good">${GOOD[c.good].emoji} <b>${c.qty}</b> ${GOOD[c.good].name}</span> <span class="nowrap">→ <b>${PORT[c.to].name}</b></span>
    <span class="jl-meta">by day ${c.due} · <span class="${left <= 2 ? 'neg' : ''}">${left} day${left === 1 ? '' : 's'} left</span> · <b class="pos">+${fmt(c.reward)}</b></span>`;
}
function renderJobs() {
  const s = S!, el = $('#jobs');
  if (!el) return;
  const active = s.contracts ?? [], offers = E.offersHere(s);
  el.classList.toggle('has-ready', active.some(c => E.canDeliver(s, c)));
  el.innerHTML = `<div class="jobs-head"><h3>📋 Contracts <small>${active.length}/${E.maxContracts(s)}</small></h3>
      <button class="chip ${offers.length ? 'primary' : ''}" id="job-board">Jobs here${offers.length ? ` · ${offers.length}` : ''}</button></div>
    ${active.length ? `<ul>${active.map(c => {
      const ok = E.canDeliver(s, c), here = c.to === s.port;
      return `<li class="${ok ? 'ready' : ''}"><div>${jobLine(c)}</div>${ok ? `<button class="btn primary small" data-deliver="${c.id}">Deliver</button>`
        : here ? `<small class="neg">Need ${c.qty - E.deliverable(s, c)} more</small>` : `<small class="dim">have ${s.cargo[c.good]}/${c.qty}</small>`}</li>`;
    }).join('')}</ul>` : '<p class="dim jobs-empty">No jobs yet. Ports post delivery jobs with big rewards.</p>'}
    ${s.bounty ? `<p class="wanted">🎯 <b>Wanted: ${esc(s.bounty.name)}</b> ${'💀'.repeat(s.bounty.strength)} on the lanes to and from <b>${PORT[s.bounty.port].name}</b> · beat them by day ${s.bounty.due} for <b class="pos">+${fmt(s.bounty.reward)}</b> and +${s.bounty.rep} reputation</p>` : ''}`;
  $('#job-board').onclick = () => { sfx('click'); showJobs(); };
  el.querySelectorAll<HTMLElement>('[data-deliver]').forEach(b => b.onclick = () => doDeliver(+b.dataset.deliver!, b));
}
function doDeliver(id: number, el?: Element | null) {
  const s = S!;
  const got = E.deliver(s, id);
  if (!got) { sfx('error'); return; }
  sfx('cash'); confettiSmall(el);
  render();
  coinBurst(el && document.body.contains(el) ? el : $('#jobs'), 12);
  toast(`📋 Delivered! <b>+${fmt(got)}</b>`, 'good');
}
function showJobs() {
  const s = S!;
  const offers = E.offersHere(s), active = s.contracts ?? [], full = active.length >= E.maxContracts(s);
  openModal(`<h2>📋 Job board · ${PORT[s.port].name}</h2>
    <p class="tag">Bring the goods to the port before the deadline. You hand the goods over and get paid the reward, so buy them as cheaply as you can! Goods in your warehouse at that port count too. Bigger captains get bigger jobs.${E.isCareer(s) ? ` <b>Delivering raises your reputation (+${6 + 2 * E.tier(s)}); missing a deadline costs 4, dropping a job costs 2.</b>` : ''}</p>
    ${offers.length ? `<div class="offers">${offers.map(c => {
      const need = Math.max(0, c.qty - s.cargo[c.good]), cost = E.quoteBuy(s, c.good, need);
      const short = need > 0 && E.canBuyHere(s, c.good) && cost > s.cash, room = need > E.holdFree(s, c.good);
      return `<div class="offer ${short || room ? 'warn' : ''}"><div>${jobLine(c)}<small class="dim">${E.travelDays(s, c.to)} days away · ${!need ? 'you already have them!' : !E.canBuyHere(s, c.good) ? `sold out here today: buy ${need} somewhere else` : `buying ${need} here costs about ${fmt(cost)}`}${s.cargo[c.good] && need ? ` · you have ${s.cargo[c.good]}` : ''}</small>
        ${short ? `<small class="neg">⚠️ You can't afford ${need} here yet (you have ${fmt(s.cash)}). Earn more first or find them cheaper.</small>` : room ? `<small class="neg">⚠️ Not enough free space (${E.holdFree(s, c.good)} free).${GOOD[c.good].bulk ? ' A bulk order: hire a 🚛 freighter at any bank.' : ''}</small>` : ''}</div>
        <button class="btn ${full ? '' : 'primary'} small" data-accept="${c.id}" ${full ? 'disabled' : ''}>Accept</button></div>`;
    }).join('')}</div>${full ? `<p class="fine">You already have ${E.maxContracts(s)} contracts. Finish or drop one first.</p>` : ''}` : '<p class="dim">No new jobs here today. Check back tomorrow or at another port.</p>'}
    ${active.length ? `<h3>Your contracts</h3><div class="offers">${active.map(c => `<div class="offer"><div>${jobLine(c)}</div>${E.canDeliver(s, c) ? `<button class="btn primary small" data-deliver="${c.id}">Deliver</button>` : `<button class="chip" data-drop="${c.id}">Drop</button>`}</div>`).join('')}</div>` : ''}
    <button class="btn ghost" data-close data-autofocus>Done</button>`);
  document.querySelectorAll<HTMLElement>('[data-accept]').forEach(b => b.onclick = () => {
    if (E.acceptContract(s, +b.dataset.accept!)) { sfx('upgrade'); render(); showJobs(); toast('📋 Contract accepted!', 'good'); } else sfx('error');
  });
  document.querySelectorAll<HTMLElement>('[data-drop]').forEach(b => b.onclick = () => { E.abandonContract(s, +b.dataset.drop!); sfx('click'); render(); showJobs(); });
  document.querySelectorAll<HTMLElement>('.offers [data-deliver]').forEach(b => b.onclick = () => { closeModal(); doDeliver(+b.dataset.deliver!); });
}

// ---------- Juice ----------
let shownCash: number | null = null, cashAnim = 0;
function tweenCash(to: number) {
  const el = $('#cash-b');
  if (!el) return;
  const from = shownCash ?? to;
  shownCash = to;
  cancelAnimationFrame(cashAnim);
  if (from === to || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.innerHTML = crs(to); return; }
  const t0 = performance.now(), dur = 650;
  const pill = $('#cash-pill');
  pill?.classList.remove('up', 'down'); void pill?.offsetWidth; pill?.classList.add(to > from ? 'up' : 'down');
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
    const live = $('#cash-b');
    if (live) live.innerHTML = crs(Math.round(from + (to - from) * e));
    if (k < 1) cashAnim = requestAnimationFrame(step);
  };
  cashAnim = requestAnimationFrame(step);
}
/** Little gold coins fly from an element to the credits counter. */
function coinBurst(fromEl: Element | null, n: number) {
  const target = $('#cash-pill');
  if (!fromEl || !target || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const a = fromEl.getBoundingClientRect(), b = target.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.className = 'coin';
    c.textContent = '◈';
    const sx = a.left + a.width * (0.3 + Math.random() * 0.4), sy = a.top + a.height / 2;
    c.style.left = `${sx}px`; c.style.top = `${sy}px`;
    document.body.appendChild(c);
    const mx = (Math.random() - 0.5) * 120, my = -40 - Math.random() * 60;
    const dx = b.left + b.width / 2 - sx, dy = b.top + b.height / 2 - sy;
    c.animate([
      { transform: 'translate(-50%, -50%) scale(.6)', opacity: 0 },
      { transform: `translate(calc(-50% + ${mx}px), calc(-50% + ${my}px)) scale(1.1)`, opacity: 1, offset: 0.35 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.7)`, opacity: 0.9 },
    ], { duration: 700 + Math.random() * 250, delay: i * 35, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' }).onfinish = () => c.remove();
  }
}
function confettiSmall(el?: Element | null) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  for (let i = 0; i < 16; i++) {
    const c = document.createElement('i');
    c.className = 'spark';
    c.style.left = `${r.left + r.width / 2}px`; c.style.top = `${r.top + r.height / 2}px`;
    c.style.background = ['#4de1ff', '#9b5cff', '#ff4fd8', '#ffd166'][i % 4];
    document.body.appendChild(c);
    const ang = (i / 16) * Math.PI * 2, d = 40 + Math.random() * 40;
    c.animate([{ transform: 'translate(-50%,-50%)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * d}px), calc(-50% + ${Math.sin(ang) * d}px)) scale(.4)`, opacity: 0 }],
      { duration: 600, easing: 'ease-out', fill: 'forwards' }).onfinish = () => c.remove();
  }
}

// ---------- Shipyard ----------
function showShipyard() {
  const s = S!;
  const p = PORT[s.port];
  if (!p.shipyard) {
    openModal(`<h2>🛠️ No shipyard here</h2><p class="tag">Upgrades are sold at ${PORTS.filter(x => x.shipyard).map(x => `<b>${x.name}</b>`).join(', ')}.</p>
      <button class="btn primary" data-close data-autofocus>OK</button>`);
    return;
  }
  const has = (u: E.UpgradeId) => E.level(s, u) > 0;
  // Engines shorten trips in whole days, so show exactly which trips from here get shorter.
  const tripDays = (lvl: number) => E.openPorts(s).filter(x => x.id !== s.port).map(x => ({ x, d: E.travelDays({ ...s, engine: lvl } as E.State, x.id) }));
  function tripsNow() { const t = tripDays(s.engine), lo = Math.min(...t.map(a => a.d)), hi = Math.max(...t.map(a => a.d)); return `trips from here take ${lo === hi ? lo : `${lo}–${hi}`} day${hi > 1 ? 's' : ''}`; }
  function tripsNext() {
    const a = tripDays(s.engine), b = tripDays(s.engine + 1);
    const ch = a.map((t, i) => ({ ...t, n: b[i].d })).filter(t => t.n < t.d);
    const rule = [2, 3, 4, 5].map(d => [d, ENGINE_DAYS[s.engine][d - 1], ENGINE_DAYS[s.engine + 1][d - 1]]).filter(([, x, y]) => y < x).map(([d, , y]) => `${d}-day trips take ${y}`).join(', ');
    return `${rule}.${ch.length ? ` From here: ${ch.map(t => `${t.x.name} <b>${t.d}→${t.n}</b>`).join(' · ')} days.` : ''} Better escapes too.`;
  }
  const info: Record<E.UpgradeId, { icon: string; name: string; now: string; next: string }> = {
    hold: { icon: '📦', name: 'Cargo Hold', now: `${E.packed(s, HOLD_LEVELS[s.hold])} crates`, next: s.hold + 1 < HOLD_LEVELS.length ? `${E.packed(s, HOLD_LEVELS[s.hold + 1])} crates` : '' },
    engine: { icon: '🔥', name: 'Engines', now: tripsNow(), next: s.engine + 1 < ENGINE_LEVELS.length ? tripsNext() : '' },
    afterburner: { icon: '☄️', name: 'Afterburner', now: has('afterburner') ? 'Escapes and asteroid runs +20%' : 'Not installed', next: has('afterburner') ? '' : 'Escape pirates and dodge asteroids far more often' },
    shields: { icon: '🛡️', name: 'Shields', now: `Level ${s.shields}`, next: s.shields < 3 ? `Level ${s.shields + 1}: win more fights, lose less in storms` : '' },
    turret: { icon: '🔫', name: 'Laser Turret', now: has('turret') ? 'Fights +22%' : 'Not installed', next: has('turret') ? '' : 'Win far more pirate fights (and their loot)' },
    decoys: { icon: '🎈', name: 'Decoy Balloons', now: has('decoys') ? 'Pirates chase your decoys' : 'Not installed', next: has('decoys') ? '' : 'Pirates find you about 3× less often' },
    scanner: { icon: '📡', name: 'Trade Scanner', now: has('scanner') ? 'Map shows prices on the day you arrive' : 'Not installed', next: has('scanner') ? '' : 'The map shows what prices will be when you arrive, counting the news' },
    computer: { icon: '🧠', name: 'Trade Computer', now: has('computer') ? 'Best haul shown on the map' : 'Not installed', next: has('computer') ? '' : 'The map shows the most profitable trip to each port' },
  };
  const branches: [string, E.UpgradeId[]][] = [
    ...(E.isCareer(s) ? [] : [['Cargo', ['hold']]] as [string, E.UpgradeId[]][]), ['Propulsion', ['engine', 'afterburner']], ['Defense', ['shields', 'turret', 'decoys']], ['Tech', ['scanner', 'computer']],
  ];
  const order = branches.flatMap(b => b[1]);
  const node = (u: E.UpgradeId, child: boolean) => {
    const c = info[u], cost = E.upgradeCost(s, u), max = E.upgradeMax(u), lvl = E.level(s, u), lock = E.upgradeLocked(s, u);
    const needName = lock ? `${info[lock[0]].name} level ${lock[1]}` : '';
    const action = cost === null ? '<span class="maxed">MAX</span>'
      : lock ? `<span class="locked">🔒 Needs ${needName}</span>`
      : `<button class="btn ${cost <= s.cash ? 'primary' : ''} small" data-u="${u}" ${cost <= s.cash ? '' : 'disabled'}><kbd>${order.indexOf(u) + 1}</kbd>${cr(cost)}</button>`;
    return `<div class="upg ${child ? 'child' : ''} ${lock ? 'is-locked' : ''} ${cost === null ? 'is-max' : ''}"><div class="upg-icon">${c.icon}</div><div class="upg-info"><b>${c.name}</b>
      <div class="pips">${Array.from({ length: max }, (_, k) => `<i class="${k < lvl ? 'on' : ''}"></i>`).join('')}</div>
      <small>${lvl || max > 1 ? `Now: ${c.now}` : ''}${c.next ? `${lvl || max > 1 ? '<br>Next: ' : ''}${c.next}` : ''}</small></div>${action}</div>`;
  };
  openModal(`<h2>🛠️ ${p.name} Shipyard</h2>
    <div class="yard-ship">${shipArt(look(s), { cls: 'grow', flame: false })}<p class="dim">Your ship: ${E.isCareer(s) ? `${SHIPS[s.ship ?? 0].name}, ` : ''}${E.holdCap(s)}-crate hold · ${['basic engines', 'Engines I', 'Engines II', 'Engines III'][s.engine]}${s.shields ? ` · Shields ${s.shields}` : ''}${s.freighter ? ` · towing a ${FREIGHTERS[s.freighter].name}` : ''}</p></div>
    ${E.isCareer(s) ? shipClasses(s) : ''}
    ${E.daysLeft(s) <= 4 ? `<p class="tip">⏳ Only ${E.daysLeft(s)} day${E.daysLeft(s) === 1 ? '' : 's'} left. Upgrades don't count toward your score, so make sure one pays for itself.</p>` : ''}
    <p class="tag">You have ${cr(s.cash)}. Every upgrade shows on your ship. Some modules unlock after a base upgrade.</p>
    <div class="tree">${branches.map(([name, ids]) => `<section class="branch"><h3>${name}</h3>${ids.map((u, i) => node(u, i > 0)).join('')}</section>`).join('')}</div>
    <button class="btn ghost" data-close data-autofocus>Done</button>`,
  { cls: 'yard', keys: e => { const n = parseInt(e.key, 10); if (n >= 1 && n <= order.length) { buyUp(order[n - 1]); return true; } } });
  document.querySelectorAll<HTMLElement>('[data-u]').forEach(b => b.onclick = () => buyUp(b.dataset.u as E.UpgradeId));
  document.querySelectorAll<HTMLElement>('[data-ship]').forEach(b => b.onclick = () => {
    const i = +b.dataset.ship!;
    if (E.buyShip(s, i)) { sfx('upgrade'); render(); showShipyard(); toast(`🚀 Your new ${SHIPS[i].name} is ready!`, 'good'); } else sfx('error');
  });
  function buyUp(id: E.UpgradeId) {
    if (E.upgrade(s, id)) { sfx('upgrade'); render(); showShipyard(); toast(`${info[id].icon} ${info[id].name} installed!`, 'good'); }
    else sfx('error');
  }
}

/** The map's sky: fixed faint stars and two nebula clouds, the same every time. */
const MAP_SKY = (() => {
  let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
  const stars = Array.from({ length: 70 }, (_, i) => `<circle cx="${(rnd() * 116 - 8).toFixed(1)}" cy="${(rnd() * 112 - 6).toFixed(1)}" r="${(0.15 + rnd() * 0.35).toFixed(2)}" class="star${i % 7 === 0 ? ' tw' : ''}" style="--d:${(rnd() * 4).toFixed(1)}s"/>`).join('');
  return `<g class="sky" aria-hidden="true"><ellipse cx="22" cy="70" rx="34" ry="22" fill="url(#neb-a)"/><ellipse cx="78" cy="26" rx="30" ry="20" fill="url(#neb-b)"/>${stars}</g>`;
})();
/** Career: your haulers' routes as gold lanes on the map. */
function haulLanes(s: E.State) {
  const seen = new Set<string>();
  return (s.fleet ?? []).map(h => {
    const k = [h.from, h.to].sort().join('-');
    if (seen.has(k)) return ''; seen.add(k);
    const a = PORT[h.from], b = PORT[h.to];
    return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="lane"/>`;
  }).join('');
}
/** How a hull class looks in the shipyard: bigger hold, more engine, more armor as you go up. */
const hullLook = (i: number): ShipLook => ({ hold: Math.min(5, Math.round(i * 5 / (SHIPS.length - 1))), engine: SHIPS[i].speed > 0 ? 2 : SHIPS[i].speed < 0 ? 0 : 1, shields: Math.min(3, SHIPS[i].armor), turret: i >= 5 ? 1 : 0, decoys: 0, afterburner: SHIPS[i].speed > 0 && i >= 3 ? 1 : 0, scanner: 0, computer: 0, freighter: 0 });
/** Career: hulls for sale. You trade your old one in for half what it cost. */
function shipClasses(s: E.State) {
  const cur = s.ship ?? 0;
  return `<h3>Ships <small class="dim">trade-in for your ${SHIPS[cur].name}: ${cr(E.tradeIn(s))}</small></h3><div class="ships">${SHIPS.map((sh, i) => {
    const why = E.canBuyShip(s, i), mine = i === cur;
    const stats = `${E.packed(s, sh.hold)} crates${sh.speed > 0 ? ' · faster' : sh.speed < 0 ? ' · slower' : ''}${sh.armor ? ` · armor ${sh.armor}` : ''}`;
    return `<div class="shipc ${mine ? 'mine' : ''} ${why && !mine ? 'no' : ''}"><div class="shipc-art">${shipArt(hullLook(i), { flame: false })}</div><div><b>${sh.name}</b><small>${stats}</small></div>
      ${mine ? '<span class="maxed">Yours</span>' : i < cur ? '<span></span>' : why && why.startsWith('Needs') ? `<span class="locked">🔒 ${why.replace('Needs ', '')}</span>` : `<button class="btn ${why ? '' : 'primary'} small" data-ship="${i}" ${why ? 'disabled' : ''} title="${why ?? ''}">${cr(E.shipPrice(s, i))}</button>`}<small class="dim shipc-blurb">${sh.blurb}</small></div>`;
  }).join('')}</div>`;
}

/** Career: the Patrol's wanted poster at a bank. */
function bountyBoard(s: E.State) {
  if (s.bounty) { const b = s.bounty; return `<h3>🎯 Bounty board</h3><p class="fine">You are hunting <b>${esc(b.name)}</b> ${'💀'.repeat(b.strength)} near ${PORT[b.port].name} until day ${b.due}: <b class="pos">+${fmt(b.reward)}</b>. Fly to or from ${PORT[b.port].name} to find them, and fight to win (your odds now: ${Math.round(E.fightOdds(s, b.strength) * 100)}%).</p><button class="chip" id="drop-bounty">Give up the hunt</button>`; }
  if (E.tier(s) < 2) return `<h3>🎯 Bounty board</h3><p class="fine">The Patrol posts pirate bounties for <b>Trusted</b> captains and up.</p>`;
  const b = E.bountyOffer(s);
  if (!b) return `<h3>🎯 Bounty board</h3><p class="fine">No wanted posters here today.</p>`;
  const odds = Math.round(E.fightOdds(s, b.strength) * 100);
  return `<h3>🎯 Bounty board</h3><div class="offer"><div><span><b>WANTED: ${esc(b.name)}</b> ${'💀'.repeat(b.strength)}</span><small>Prowls the lanes to and from <b>${PORT[b.port].name}</b>. Beat them by day ${b.due}: <b class="pos">+${fmt(b.reward)}</b> and +${b.rep} reputation.</small><small class="${odds < 50 ? 'neg' : 'dim'}">Your fight odds against them: ${odds}%.${odds < 50 ? ' Shields, armor and a Laser Turret help.' : ''}</small></div><button class="btn primary small" id="take-bounty">Hunt</button></div>`;
}

// ---------- Career: fleet and goals ----------
/** A hauler's last two weeks as little bars, with its 7-day total and its total on this route. */
function haulBars(h: E.Hauler) {
  const { log, week, avg } = E.haulHistory(h);
  if (!log.length) return `<small class="dim">New on this route · earned ${fmt(h.earned)} in all</small>`;
  const top = Math.max(1, ...log.map(Math.abs));
  return `<div class="hbars" title="Last ${log.length} days">${log.map(v => `<i class="${v < 0 ? 'neg' : ''}" style="height:${Math.max(8, Math.round(Math.abs(v) / top * 100))}%"></i>`).join('')}</div>
    <small class="dim">Last 7 days <b class="${week >= 0 ? 'pos' : 'neg'}">${week >= 0 ? '+' : '−'}${fmt(Math.abs(week))}</b> · avg ${fmt(avg)}/day${h.since ? ` · on this route since day ${h.since}` : ''} · ${fmt(h.earned)} in all</small>`;
}
function routeLine(r: { from: PortId; to: PortId; good: GoodId }) { return `${GOOD[r.good].emoji} ${PORT[r.from].name} → ${PORT[r.to].name}`; }
function showFleet() {
  const s = S!, fleet = s.fleet ?? [], max = E.fleetMax(E.tier(s), s);
  openModal(`<h2>🚚 Your fleet <small class="dim">${fleet.length}/${max}</small></h2>
    <p class="tag">Haulers run one bulk route (food, ice or tea) on their own, there and back. They earn every day, and while you are away: each hour away counts as a day, up to ${OFFLINE_CAP_HOURS}. ${fleet.length ? (() => { const last = fleet.reduce((a, h) => a + (h.log?.at(-1) ?? 0), 0); return `Their last day earned <b class="${last >= 0 ? 'pos' : 'neg'}">${last >= 0 ? '+' : '−'}${fmt(Math.abs(last))}</b>.`; })() : ''}</p>
    ${fleet.length ? `<div class="offers">${fleet.map(h => { const d = E.routeDaily(s, h.type, h.from, h.to, h.good); return `<div class="offer"><div><span><b>${HAULERS[h.type].name}</b> · ${HAULERS[h.type].cap} crates</span>
      <small>${routeLine(h)} · <b class="${d >= 0 ? 'pos' : 'neg'}">${d >= 0 ? '+' : '−'}${fmt(Math.abs(d))}/day</b> today${E.blockade(s, h.from) || E.blockade(s, h.to) ? ' · 🚫 blockaded' : ''}</small>${haulBars(h)}</div>
      <div class="col-btns"><button class="chip" data-route="${h.id}">Route</button><button class="chip" data-sellh="${h.id}">Sell ${short(HAULERS[h.type].cost / 2)}</button></div></div>`; }).join('')}</div>` : '<p class="dim">No haulers yet.</p>'}
    <h3>Hire</h3><div class="offers">${HAULERS.map((h, i) => { const why = E.canHire(s, i), best = E.bestRoutes(s, i, 1)[0]; return `<div class="offer ${why ? 'warn' : ''}"><div><span><b>${h.name}</b> · ${h.cap} crates · wage ${fmt(h.wage)}/day</span>
      <small>${best ? `Best route now: ${routeLine(best)} <b class="pos">+${fmt(best.daily)}/day</b>` : 'No profitable bulk route right now'}</small>${why ? `<small class="neg">${why}</small>` : ''}</div>
      <button class="btn ${why ? '' : 'primary'} small" data-hire-h="${i}" ${why || !best ? 'disabled' : ''}>${cr(h.cost)}</button></div>`; }).join('')}</div>
    <button class="btn ghost" data-close data-autofocus>Done</button>`);
  document.querySelectorAll<HTMLElement>('[data-hire-h]').forEach(b => b.onclick = () => {
    const i = +b.dataset.hireH!; pickRoute(i, r => { if (E.hireHauler(s, i, r)) { sfx('upgrade'); toast(`🚚 Your ${HAULERS[i].name} sets off!`, 'good'); render(); } else sfx('error'); showFleet(); });
  });
  document.querySelectorAll<HTMLElement>('[data-route]').forEach(b => b.onclick = () => {
    const h = fleet.find(x => x.id === +b.dataset.route!)!; pickRoute(h.type, r => { E.setRoute(s, h.id, r); sfx('click'); render(); showFleet(); });
  });
  document.querySelectorAll<HTMLElement>('[data-sellh]').forEach(b => b.onclick = () => { if (E.sellHauler(s, +b.dataset.sellh!)) { sfx('sell'); render(); showFleet(); } });
}
function pickRoute(type: number, done: (r: { from: PortId; to: PortId; good: GoodId }) => void) {
  const s = S!, routes = E.bestRoutes(s, type, 6);
  openModal(`<h2>Pick a route</h2><p class="tag">The best bulk routes for a ${HAULERS[type].name} at today's prices, after wages. Prices move, so check back now and then.</p>
    <div class="offers">${routes.map((r, i) => `<div class="offer"><div>${routeLine(r)}<small><b class="pos">+${fmt(r.daily)}/day</b> · ${E.baseDays(r.from, r.to) * 2}-day round trip</small></div><button class="btn ${i ? '' : 'primary'} small" data-r="${i}">Choose</button></div>`).join('') || '<p class="dim">No profitable route right now.</p>'}</div>
    <button class="btn ghost" id="back">Back</button>`);
  document.querySelectorAll<HTMLElement>('[data-r]').forEach(b => b.onclick = () => done(routes[+b.dataset.r!]));
  $('#back').onclick = () => showFleet();
}
function showGoals() {
  const s = S!, done = s.goals ?? [];
  openModal(`<h2>🏆 Career goals <small class="dim">${done.length}/${E.GOALS_CAREER.length}</small></h2>
    <ul class="goals">${E.GOALS_CAREER.map(g => `<li class="${done.includes(g.id) ? 'got' : ''}"><span>${done.includes(g.id) ? '✅' : '⬜'}</span><div><b>${g.name}</b><small>${g.text}</small></div></li>`).join('')}</ul>
    <h3>Reputation</h3><ul class="goals">${REP_TIERS.map((r, i) => `<li class="${E.tier(s) >= i ? 'got' : ''}"><span>${E.tier(s) >= i ? '⭐' : '☆'}</span><div><b>${r.name}</b> <small class="dim">${fmt(r.min)}</small>${i ? `<small>${E.unlockText(i)}</small>` : ''}</div></li>`).join('')}</ul>
    <button class="btn ghost" data-close data-autofocus>Done</button>`);
}

// ---------- Bank ----------
function showBank() {
  const s = S!;
  if (!PORT[s.port].bank) {
    openModal(`<h2>🏦 No bank here</h2><p class="tag">Rustbucket Rift is too wild for banks. Every other port has one.</p><button class="btn primary" data-close data-autofocus>OK</button>`);
    return;
  }
  const lim = E.borrowLimit(s);
  const tomorrow = Math.ceil(s.debt * INTEREST);
  openModal(`<h2>🏦 Bank of Bort</h2>
    <div class="bank-stats"><div><small>Credits</small><b title="${fmt(s.cash)}">${s.cash >= 1e8 ? crs(s.cash) : cr(s.cash)}</b></div><div><small>Debt</small><b class="${s.debt ? 'neg' : 'pos'}">${s.debt ? (s.debt >= 1e8 ? crs(s.debt) : cr(s.debt)) : 'None!'}</b></div></div>
    <p class="tag">${s.debt && !E.interestRate(s) ? 'Your Banker stops your debt from growing. It still comes off your final score.' : s.debt ? `Your debt grows ${Math.round(INTEREST * 100)}% a day (+${fmt(tomorrow)} tomorrow). ${E.isCareer(s) ? `Interest is capped at ${fmt(E.CAREER_INTEREST_CAP)} a day in a Career.` : 'Debt is taken off your final score.'}` : 'You are debt free. Bort is very proud of you.'}</p>
    ${s.debt ? `<h3>Repay</h3><div class="quick">
      ${[5000, 20000, 100000].filter(n => n < Math.min(s.debt, s.cash)).map(n => `<button class="chip" data-r="${n}">${fmt(n)}</button>`).join('')}
      <button class="chip primary" data-r="all" ${s.debt && s.cash ? '' : 'disabled'}>Repay ${fmt(Math.min(s.debt, s.cash))}</button></div>` : ''}
    <h3>Borrow</h3><div class="quick">
      ${[5000, 20000, 100000].filter(n => n <= lim).map(n => `<button class="chip" data-b="${n}">+${fmt(n)}</button>`).join('')}
      <button class="chip" data-b="max" ${lim ? '' : 'disabled'}>Max +${fmt(lim)}</button></div>
    <p class="fine">You can borrow up to ${cr(lim)} more right now.</p><p class="keys">R repays as much as you can</p>
    ${E.isCareer(s) ? bountyBoard(s) : ''}
    ${E.isCareer(s) && s.port === 'nova' && !s.station ? `<h3>🏢 Buy Nova Dock</h3>${(() => { const legend = E.tier(s) >= REP_TIERS.length - 1, ok = legend && s.cash >= STATION_COST; return `<p class="fine">The station's owners will sell for ${cr(STATION_COST)}, but only to a Legend.${legend ? '' : ` You are ${REP_TIERS[E.tier(s)].name}.`} It is the last career goal.</p><button class="btn ${ok ? 'primary' : ''}" id="station" ${ok ? '' : 'disabled'}>${legend ? 'Buy the station' : '🔒 Needs Legend reputation'}</button>`; })()}` : ''}
    ${E.isCareer(s) && s.station ? stationModules(s) : ''}
    <button class="btn ghost" data-close data-autofocus>Done</button>`,
  { keys: e => { if (e.key === 'r' || e.key === 'R') { doRepay('all'); return true; } } });
  document.querySelectorAll<HTMLElement>('[data-r]').forEach(b => b.onclick = () => doRepay(b.dataset.r!));
  $('#take-bounty')?.addEventListener('click', () => { if (E.takeBounty(s)) { sfx('alarm'); render(); showBank(); toast(`🎯 You are hunting <b>${esc(s.bounty!.name)}</b>!`, 'good'); } });
  $('#drop-bounty')?.addEventListener('click', () => { E.dropBounty(s); sfx('click'); render(); showBank(); });
  document.querySelectorAll<HTMLElement>('[data-mod]').forEach(b => b.onclick = () => {
    const m = MODULES.find(x => x.id === b.dataset.mod)!;
    if (E.buildModule(s, m.id)) { sfx('upgrade'); render(); showBank(); toast(`${m.icon} ${m.name} level ${E.moduleLvl(s, m.id)} is built!`, 'good'); } else sfx('error');
  });
  $('#station')?.addEventListener('click', () => { if (E.buyStation(s)) { sfx('upgrade'); closeModal(); render(); confetti(); openModal(`<h2>🏢 You own Nova Dock!</h2><p class="tag">From a 20-crate shuttle to the biggest station in the galaxy. Your career goes on as long as you like.</p><button class="btn primary big" data-close data-autofocus>Keep flying</button>`); } });
  document.querySelectorAll<HTMLElement>('[data-b]').forEach(b => b.onclick = () => {
    const amt = b.dataset.b === 'max' ? E.borrowLimit(s) : +b.dataset.b!;
    if (E.borrow(s, amt)) { sfx('cash'); render(); showBank(); } else sfx('error');
  });
  function doRepay(v: string) {
    const amt = v === 'all' ? Math.min(s.debt, s.cash) : +v;
    if (E.repay(s, amt)) { sfx('good'); render(); showBank(); if (!s.debt) toast('Debt paid off! 🎉', 'good'); } else sfx('error');
  }
}

// ---------- Bulk Freighter ----------
function showFreighter() {
  const s = S!, cur = s.freighter ?? 0, bank = PORT[s.port].bank;
  openModal(`<h2>🚛 Bulk Freighters</h2>
    <p class="tag">Hire a tanker that trails your ship and carries <b>food and ice only</b> (🍬 🍈 🧊 🍜), so cheap goods can make big money in bulk. You pay its fee every morning, even while flying, and big convoys attract a few more pirates.${bank ? '' : ' Hire or swap at any port with a bank.'}</p>
    <div class="offers">${FREIGHTERS.map((f, i) => i === 0 ? '' : `<div class="offer ${i === cur ? 'ready' : ''}"><div><b>${f.name}</b> · ${f.cap} bulk crates<small class="dim">${fmt(f.perDay)} credits a day</small></div>
      ${i === cur ? '<span class="maxed">Hired</span>' : `<button class="btn ${bank ? 'primary' : ''} small" data-hire="${i}" ${bank ? '' : 'disabled'}>${cur ? 'Swap' : 'Hire'}</button>`}</div>`).join('')}</div>
    ${cur ? `<button class="btn ghost" id="dismiss" ${bank && E.canDismiss(s) ? '' : 'disabled'}>Send the freighter home</button>${E.canDismiss(s) ? '' : '<p class="fine">Sell or store some food and ice first: it would not fit in your own hold.</p>'}` : ''}
    <button class="btn ghost" data-close data-autofocus>Done</button>`);
  document.querySelectorAll<HTMLElement>('[data-hire]').forEach(b => b.onclick = () => {
    if (E.hireFreighter(s, +b.dataset.hire!)) { sfx('upgrade'); render(); showFreighter(); toast(`🚛 ${FREIGHTERS[s.freighter!].name} joins your convoy!`, 'good'); }
    else { sfx('error'); toast('That freighter is too small for the food and ice you carry.', 'bad'); }
  });
  $('#dismiss')?.addEventListener('click', () => { if (E.hireFreighter(s, 0)) { sfx('click'); render(); showFreighter(); } else sfx('error'); });
}

// ---------- Storage ----------
let storeStep = 0; // 0 = everything
function showStorage() {
  const s = S!;
  const w = s.warehouses[s.port];
  const elsewhere = E.worldPorts(s).filter(p => p.id !== s.port && s.warehouses[p.id] && E.warehouseUsed(s, p.id) > 0);
  const elseHtml = elsewhere.length ? `<h3>Your other storage</h3><ul class="else">${elsewhere.map(p => `<li><b>${p.name}</b>: ${GOODS.filter(g => s.warehouses[p.id]![g.id]).map(g => `${g.emoji}×${s.warehouses[p.id]![g.id]}`).join(' ')}</li>`).join('')}</ul>` : '';
  if (!w) {
    openModal(`<h2>📦 Storage at ${PORT[s.port].name}</h2>
      <p class="tag">Rent a warehouse here to stash up to ${WAREHOUSE_SPACE} crates. Stock up when prices crash, sell when news makes them spike, or keep goods ready for contracts that deliver here (stored goods count). ${E.isCareer(s) ? 'Stored goods count toward your worth.' : 'Anything stored is sold for you at the end of the run.'}</p>
      <button class="btn primary big" id="rent" ${s.cash >= WAREHOUSE_COST ? '' : 'disabled'} data-autofocus>Rent for ${cr(WAREHOUSE_COST)}</button>
      ${elseHtml}<button class="btn ghost" data-close>Close</button>`);
    $('#rent').onclick = () => { if (E.buyWarehouse(s)) { sfx('upgrade'); render(); showStorage(); } else sfx('error'); };
    return;
  }
  const used = E.warehouseUsed(s);
  openModal(`<h2>📦 Your storage at ${PORT[s.port].name}</h2>
    <p class="tag">Stored ${used}/${WAREHOUSE_SPACE} · Hold ${E.holdUsed(s)}/${E.holdCap(s)}</p>
    <div class="quick step"><span class="dim">Move</span>${([1, 10, 0] as const).map(n => `<button class="chip ${storeStep === n ? 'primary' : ''}" data-step="${n}">${n || 'All'}</button>`).join('')}</div>
    <div class="store-rows">${GOODS.filter(g => s.cargo[g.id] || w[g.id]).map(g => `<div class="srow"><span>${g.emoji} ${g.name}</span>
      <span class="dim">ship ${s.cargo[g.id]} · stored ${w[g.id]}</span>
      <button class="chip" data-st="${g.id}" ${s.cargo[g.id] && used < WAREHOUSE_SPACE ? '' : 'disabled'}>Store ↓</button>
      <button class="chip" data-tk="${g.id}" ${w[g.id] && E.holdFree(s, g.id) > 0 ? '' : 'disabled'}>Take ↑</button></div>`).join('') || '<p class="dim">Nothing in your hold or storage yet.</p>'}</div>
    ${elseHtml}<button class="btn ghost" data-close data-autofocus>Done</button>`);
  const amt = () => storeStep || 9999;
  document.querySelectorAll<HTMLElement>('[data-step]').forEach(b => b.onclick = () => { storeStep = +b.dataset.step!; sfx('click'); showStorage(); });
  document.querySelectorAll<HTMLElement>('[data-st]').forEach(b => b.onclick = () => { E.store(s, b.dataset.st as GoodId, amt()); sfx('buy'); render(); showStorage(); });
  document.querySelectorAll<HTMLElement>('[data-tk]').forEach(b => b.onclick = () => { E.take(s, b.dataset.tk as GoodId, amt()); sfx('sell'); render(); showStorage(); });
}

// ---------- Menu / end ----------
function showMenu() {
  openModal(`<h2>Paused</h2>
    <div class="stack">
      <button class="btn primary" data-close data-autofocus>Resume</button>
      <button class="btn" id="m-how">How to play</button>
      <div class="toggles"><button class="chip" id="mus" aria-pressed="${settings.music}">♪ Music</button><button class="chip" id="snd" aria-pressed="${settings.sfx}">🔊 Sound</button></div>
      ${S && E.isCareer(S) ? `<button class="btn" id="m-goals">🏆 Goals</button>` : `<button class="btn" id="m-end">End run now</button>`}
      <button class="btn ghost" id="m-quit">Save &amp; quit to title</button>
    </div>`);
  bindToggles();
  $('#m-how').onclick = () => S && E.isCareer(S) ? showCareerHow() : showHow();
  $('#m-end')?.addEventListener('click', () => confirmFinish());
  $('#m-goals')?.addEventListener('click', () => showGoals());
  $('#m-quit').onclick = () => { save(); showTitle(); };
}

function confirmFinish() {
  const s = S!;
  const sc = E.score(s);
  const early = E.daysLeft(s) > 0;
  openModal(`<h2>${early ? 'End your run early?' : 'Finish your run?'}</h2>
    <p class="tag">${sc.cargo + sc.stored > 0 ? `Your leftover goods will be sold for ${cr(sc.cargo + sc.stored)}. ` : ''}Final score: <b>${cr(sc.total)}</b></p>
    <div class="stack"><button class="btn primary big" id="fin" data-autofocus>Finish 🏁</button><button class="btn ghost" data-close>Keep trading</button></div>`,
  { keys: e => { if (e.key === 'Enter') { endRun(); return true; } } });
  $('#fin').onclick = endRun;
}

function endRun() {
  const s = S!;
  const sc = E.finish(s);
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  const rank = rankFor(sc.total);
  const all = scores();
  const list = all[s.mode] ?? [];
  const stars = starsFor(s.mode, sc.total);
  const daily = E.dailyKeyOf(s);
  const row: ScoreRow = { score: sc.total, rank, stars, daily, date: todayLabel(daily) };
  if (sc.total > 0) list.push(row);
  list.sort((a, b) => b.score - a.score);
  const place = list.indexOf(row);
  all[s.mode] = list.slice(0, 5);
  writeJSON(SCORE_KEY, all);
  sfx('end');
  $('#toasts').innerHTML = '';
  const best = place === 0;
  const bdg = E.badges(s);
  openModal(`<div class="end">
    <small class="eyebrow">${MODES[s.mode].name} · ${daily ? todayLabel(daily) : `${s.maxDays} days`}</small>
    <h2>${best ? '🏆 New high score!' : sc.total > 0 ? 'Run complete!' : 'Ouch! In the red'}</h2>
    <div class="final">${cr(sc.total)}</div>
    <div class="stars big">${starStr(stars)}</div>
    <p class="rank">${rank}</p>
    <p class="dim goalline">${stars < 3 ? `Next star at ${cr(GOALS[s.mode][stars])}` : 'Three-star trader!'}</p>
    <div class="breakdown">
      <div><span>Credits</span><b>${cr(sc.cash)}</b></div>
      ${sc.cargo ? `<div><span>Cargo sold</span><b>+${fmt(sc.cargo)}</b></div>` : ''}
      ${sc.stored ? `<div><span>Storage sold</span><b>+${fmt(sc.stored)}</b></div>` : ''}
      ${sc.debt ? `<div><span>Debt</span><b class="neg">−${fmt(sc.debt)}</b></div>` : ''}
    </div>
    ${s.crew?.length ? `<div class="end-crew">${s.crew.map(c => `<span>${crewArt(c, 52)}<small>${MATE[c].name}</small></span>`).join('')}</div>` : ''}
    ${worthChart(s, sc.total)}
    <div class="statline"><span>🚀 ${s.stats.trips} trip${s.stats.trips === 1 ? '' : 's'}</span><span>📦 ${fmt(s.stats.sold)} sold</span><span>☠️ ${s.stats.piratesBeaten} pirate${s.stats.piratesBeaten === 1 ? '' : 's'} beaten</span><span>🧭 ${s.visited?.length ?? 1}/${E.worldPorts(s).length} ports</span></div>
    <h3 class="bhead">Badges ${bdg.filter(b => b.got).length}/${bdg.length}</h3>
    <div class="badges">${bdg.map(b => `<div class="badge-c ${b.got ? 'got' : ''}" title="${esc(b.desc)}"><span>${b.icon}</span><b>${b.name}</b><small>${b.desc}</small></div>`).join('')}</div>
    ${place >= 0 && place < 5 ? `<p class="dim">#${place + 1} on your ${MODES[s.mode].name} board.</p>` : sc.total <= 0 ? '<p class="dim">Scores below zero don\'t go on the board. Tip: buy cheap goods first and keep some credits spare.</p>' : ''}
    <div class="stack"><button class="btn primary big" id="again" data-autofocus>Play again</button><button class="btn ghost" id="totitle">Title screen</button></div>
  </div>`, { dismissable: false, cls: 'endm', keys: e => { if (e.key === 'Enter') { startRun(s.mode); return true; } return true; } });
  $('#again').onclick = () => startRun(s.mode);
  $('#totitle').onclick = () => { sfx('click'); showTitle(); };
  if (best) confetti();
}

/** Net worth day by day, with the star goals as dashed lines. */
function worthChart(s: E.State, final: number) {
  const pts = [...(s.history ?? []), final];
  if (pts.length < 2) return '';
  const goals = GOALS[s.mode];
  const top = Math.max(...pts, goals.find(g => g > Math.max(...pts)) ?? 0) * 1.08 || 1;
  const bot = Math.min(0, ...pts);
  const W = 300, H = 96;
  const x = (i: number) => (i / (pts.length - 1)) * W, y = (v: number) => H - ((v - bot) / (top - bot)) * H;
  const line = pts.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return `<div class="chart"><div class="chart-head"><small>Net worth by day</small><small>Day 1 → ${s.day}</small></div>
    <svg viewBox="-2 -4 ${W + 4} ${H + 8}" preserveAspectRatio="none" aria-label="Net worth chart">
      <defs><linearGradient id="cf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9b5cff" stop-opacity=".45"/><stop offset="1" stop-color="#9b5cff" stop-opacity="0"/></linearGradient>
      <linearGradient id="cl" x1="0" x2="1"><stop offset="0" stop-color="#4de1ff"/><stop offset=".6" stop-color="#9b5cff"/><stop offset="1" stop-color="#ff4fd8"/></linearGradient></defs>
      ${goals.filter(g => g < top).map(g => `<line x1="0" x2="${W}" y1="${y(g)}" y2="${y(g)}" class="goal-l"/><text x="${W - 2}" y="${y(g) - 2}" class="goal-t">★ ${short(g)}</text>`).join('')}
      ${bot < 0 ? `<line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" class="zero-l"/>` : ''}
      <polygon points="0,${H} ${line} ${W},${H}" fill="url(#cf)"/>
      <polyline points="${line}" fill="none" stroke="url(#cl)" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    </svg></div>`;
}

function confetti() {
  for (let i = 0; i < 60; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = `${Math.random() * 100}vw`;
    c.style.background = ['#4de1ff', '#9b5cff', '#ff4fd8', '#ffd166'][i % 4];
    c.style.animationDelay = `${Math.random() * 0.6}s`;
    c.style.setProperty('--dx', `${(Math.random() - 0.5) * 200}px`);
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 3200);
  }
}

// ---------- Keyboard ----------
window.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if ($('#travel').classList.contains('show') && !modalOpen()) return;
  if (modalOpen()) {
    if (modalKeys && modalKeys(e)) { e.preventDefault(); return; }
    if (e.key === 'Escape' && modalClose) { e.preventDefault(); modalClose(); }
    return;
  }
  if (!S) {
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= 4) startRun((['quick', 'classic', 'marathon', 'daily'] as ModeId[])[n - 1]);
    return;
  }
  const k = e.key.toLowerCase();
  const list = E.tradeGoods(S!), idx = list.findIndex(g => g.id === sel);
  if (e.key === 'ArrowDown') { sel = list[(idx + 1) % list.length].id; renderMarket(); scrollSel(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { sel = list[(idx + list.length - 1) % list.length].id; renderMarket(); scrollSel(); e.preventDefault(); }
  else if (k === 'b') showTrade('buy', sel);
  else if (k === 's') showTrade('sell', sel);
  else if (k === 't' || k === 'm') { if (E.daysLeft(S) > 0) { sfx('click'); showMap(); } else confirmFinish(); }
  else if (k >= '1' && k <= '3') takeTrip(+k - 1);
  else if (k === 'a') sellEverything();
  else if (k === 'w') doWait();
  else if (k === 'y') showShipyard();
  else if (k === 'l') showBank();
  else if (k === 'h') showStorage();
  else if (k === 'g' && E.isCareer(S!)) showFleet();
  else if (k === 'j') showJobs();
  else if (k === 'f') showFreighter();
  else if (e.key === 'Escape') showMenu();
  else return;
});
function scrollSel() { document.querySelector('.good.sel')?.scrollIntoView({ block: 'nearest' }); }

document.addEventListener('pointerdown', () => unlock(), { once: true });

// ---------- PWA ----------
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
}

showTitle();
