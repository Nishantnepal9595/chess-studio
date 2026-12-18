/* Chess Studio core: utilities, storage, ratings, engine, board, opening book, router */
'use strict';
const $ = id => document.getElementById(id);
const FILES = 'abcdefgh';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const epd = fen => fen.split(' ').slice(0, 4).join(' ');
const now = () => Date.now();
const fmtDate = ts => new Date(ts).toLocaleDateString(undefined, {day: 'numeric', month: 'short', year: 'numeric'});
const winPct = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
const APP_VERSION = '4.9';
const uciMove = u => ({from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4]});

function toast(msg, ms = 2200){ const t = $('toast'); t.textContent = msg; t.classList.remove('hid'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hid'), ms); }
function modal(html, bind){ $('mbox').innerHTML = html; $('modal').classList.remove('hid'); bind && bind($('mbox')); }
function closeModal(){ $('modal').classList.add('hid'); }
function confirmBox(title, text, okLabel){
  return new Promise(res => modal(`<h2>${esc(title)}</h2><p class="note" style="font-size:15px">${esc(text)}</p><div class="row"><button class="pri" id="cOk">${esc(okLabel)}</button><button id="cNo">Cancel</button></div>`,
    b => { b.querySelector('#cOk').onclick = () => { closeModal(); res(true); }; b.querySelector('#cNo').onclick = () => { closeModal(); res(false); }; }));
}

/* ---------- move classes ---------- */
const CLS = {
  book: {t: 'Book', i: '📖', c: '#A16207'}, great: {t: 'Great move', i: '!', c: '#3B82F6'}, best: {t: 'Best move', i: '★', c: '#10B981'},
  excellent: {t: 'Excellent', i: '✓', c: '#14B8A6'}, good: {t: 'Good', i: '✓', c: '#64748B'}, inaccuracy: {t: 'Inaccuracy', i: '?!', c: '#F59E0B'},
  miss: {t: 'Miss', i: '×', c: '#8B5CF6'}, mistake: {t: 'Mistake', i: '?', c: '#F97316'}, blunder: {t: 'Blunder', i: '??', c: '#E11D48'}};
CLS.book.i = 'B';
const CLS_ORDER = ['book', 'great', 'best', 'excellent', 'good', 'inaccuracy', 'miss', 'mistake', 'blunder'];

/* ---------- bots and time controls ---------- */
const BOTS = [
  {id: 'pip', n: 'Pip', r: 250, c: '#F59E0B', d: 'Just learned how the pieces move. Leaves things hanging.', L: {k: 14, d: 1, T: 450, rnd: .28}},
  {id: 'moss', n: 'Moss', r: 400, c: '#84CC16', d: 'Spots free pieces now and then, misses a lot.', L: {k: 10, d: 2, T: 260, rnd: .14}},
  {id: 'juno', n: 'Juno', r: 600, c: '#10B981', d: 'Knows the basics and likes to attack early.', L: {k: 8, d: 3, T: 170, rnd: .07}},
  {id: 'theo', n: 'Theo', r: 800, c: '#14B8A6', d: 'Solid in the opening, shaky in tactics.', L: {k: 6, d: 5, T: 110, rnd: .03}},
  {id: 'rhea', n: 'Rhea', r: 1000, c: '#3B82F6', d: 'Punishes loose pieces. Plays the opening well.', L: {k: 5, d: 7, T: 65, rnd: .01}},
  {id: 'ivo', n: 'Ivo', r: 1200, c: '#6366F1', d: 'A steady club player who rarely blunders.', L: {k: 4, d: 9, T: 38}},
  {id: 'sana', n: 'Sana', r: 1400, c: '#8B5CF6', d: 'Tactically sharp. Converts winning positions.', L: {skill: 3, d: 9}},
  {id: 'kai', n: 'Kai', r: 1600, c: '#A855F7', d: 'Strong club player with good endgames.', L: {skill: 7, d: 10}},
  {id: 'vera', n: 'Vera', r: 1900, c: '#EC4899', d: 'Expert level. Plans ahead and attacks well.', L: {skill: 12, d: 12}},
  {id: 'atlas', n: 'Atlas', r: 2300, c: '#E11D48', d: 'Master strength. Very few mistakes.', L: {skill: 17, mt: 700}},
  {id: 'titan', n: 'Titan', r: 2800, c: '#0F172A', d: 'Full-strength Stockfish. Good luck.', L: {skill: 20, mt: 1200}}];
// custom bot: any rating from 250 to 3000. Below 1320 it blends the hand-tuned bots, above it uses Stockfish's own Elo limiter
function customBot(){
  const r = Math.round(Math.max(250, Math.min(3000, +((Store.p && Store.p.settings.play && Store.p.settings.play.customElo) || 1500))));
  const B = {id: 'custom', n: 'Nova', r, c: '#0EA5E9', d: `Your custom opponent, set to ${r}.`};
  if (r >= 1320) { B.L = {elo: r, mt: r >= 2400 ? 900 : 500}; return B; }
  const lad = BOTS.filter(b => b.L.k); let lo = lad[0], hi = lad[lad.length - 1];
  for (const b of lad) { if (b.r <= r) lo = b; if (b.r >= r && hi.r >= b.r) hi = b; }
  const t = hi.r === lo.r ? 0 : (r - lo.r) / (hi.r - lo.r), mix = (a, b) => a + (b - a) * t;
  B.L = {k: Math.round(mix(lo.L.k, hi.L.k)), d: Math.round(mix(lo.L.d, hi.L.d)), T: mix(lo.L.T, hi.L.T), rnd: mix(lo.L.rnd || 0, hi.L.rnd || 0)};
  if (r > 1200) B.L = {skill: Math.round(1 + (r - 1200) / 60), d: 9};
  return B;
}
const bot = id => id === 'custom' ? customBot() : BOTS.find(b => b.id === id) || BOTS[1];
const STYLES = {balanced: 'Balanced', attack: 'Attacker', solid: 'Solid', tricky: 'Tricky'};
const TCS = [
  {id: '1+0', b: 60, i: 0, cat: 'bullet'}, {id: '2+1', b: 120, i: 1, cat: 'bullet'},
  {id: '3+0', b: 180, i: 0, cat: 'blitz'}, {id: '3+2', b: 180, i: 2, cat: 'blitz'}, {id: '5+0', b: 300, i: 0, cat: 'blitz'}, {id: '5+3', b: 300, i: 3, cat: 'blitz'},
  {id: '10+0', b: 600, i: 0, cat: 'rapid'}, {id: '10+5', b: 600, i: 5, cat: 'rapid'}, {id: '15+10', b: 900, i: 10, cat: 'rapid'}, {id: '30+0', b: 1800, i: 0, cat: 'rapid'},
  {id: 'none', b: 0, i: 0, cat: 'untimed'}];
const CATS = {bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid', untimed: 'Untimed', puzzle: 'Puzzles'};
const tcLabel = id => id === 'none' ? 'Untimed' : id.replace('+', ' | ');

/* ---------- Glicko-2 ---------- */
const Glicko = {
  rate(p, opp, score){
    // p, opp: {r, rd, vol}; score: 1, .5, 0. Returns new {r, rd, vol}
    const S = 173.7178, tau = .5;
    const mu = (p.r - 1500) / S, phi = p.rd / S, muj = (opp.r - 1500) / S, phij = opp.rd / S;
    const g = 1 / Math.sqrt(1 + 3 * phij * phij / (Math.PI * Math.PI));
    const E = 1 / (1 + Math.exp(-g * (mu - muj)));
    const v = 1 / (g * g * E * (1 - E));
    const delta = v * g * (score - E);
    const a = Math.log(p.vol * p.vol); const f = x => Math.exp(x) * (delta * delta - phi * phi - v - Math.exp(x)) / (2 * (phi * phi + v + Math.exp(x)) ** 2) - (x - a) / (tau * tau);
    let A = a, B; if (delta * delta > phi * phi + v) B = Math.log(delta * delta - phi * phi - v); else { let k = 1; while (f(a - k * tau) < 0) k++; B = a - k * tau; }
    let fA = f(A), fB = f(B);
    for (let it = 0; it < 60 && Math.abs(B - A) > 1e-6; it++) { const C = A + (A - B) * fA / (fB - fA), fC = f(C); if (fC * fB <= 0) { A = B; fA = fB; } else fA /= 2; B = C; fB = fC; }
    const vol = Math.exp(A / 2); const phis = Math.sqrt(phi * phi + vol * vol);
    const phin = 1 / Math.sqrt(1 / (phis * phis) + 1 / v); const mun = mu + phin * phin * g * (score - E);
    return {r: Math.max(100, mun * S + 1500), rd: Math.max(45, Math.min(350, phin * S)), vol};
  },
  expected(r1, r2){ return 1 / (1 + 10 ** ((r2 - r1) / 400)); }
};

/* ---------- storage: on-device database (IndexedDB), backup files, optional sync ---------- */
const IDB = {
  db: null,
  open(){
    return new Promise(res => {
      try {
        const r = indexedDB.open('chess-studio', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => { this.db = r.result; res(true); };
        r.onerror = () => res(false); r.onblocked = () => res(false);
      } catch (e) { res(false); }
    });
  },
  get(k){ return new Promise(res => { try { const q = this.db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); } catch (e) { res(undefined); } }); },
  set(k, v){ return new Promise(res => { try { const t = this.db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(true); t.onerror = () => res(false); } catch (e) { res(false); } }); }
};
const Store = {
  KEY: 'chess-studio-v2', db: null, uid: null, games: [], p: null, timer: null, dirty: new Set(), mode: 'local',
  fresh(){
    const r0 = () => ({r: 400, rd: 200, vol: .06, n: 0, w: 0, d: 0, l: 0, best: 400, hist: []});
    return {v: 2, created: now(), updated: 0, name: '', username: '', start: 400,
      ratings: {bullet: r0(), blitz: r0(), rapid: r0(), untimed: r0()},
      puzzle: {...r0(), r: 500, best: 500, seen: [], themes: {}, streak: 0, bestStreak: 0, recent: []},
      rush: {best: {r3: 0, r5: 0, surv: 0}, runs: []}, drills: {}, trainer: {}, deleted: [], lastBackup: 0,
      settings: {board: 'classic', play: {bot: 'moss', tc: '10+0', color: 'w', rated: true}}, activity: {}};
  },
  async load(){
    let d = null;
    if (await IDB.open()) { this.mode = 'idb'; d = await IDB.get('state'); }
    if (!d) { try { d = JSON.parse(localStorage.getItem(this.KEY) || 'null'); } catch (e) {} }   // first run, or migrate older saves
    this.p = d && d.p ? Object.assign(this.fresh(), d.p) : this.fresh();
    this.games = d && d.games ? d.games : [];
    if (this.mode === 'idb' && d && !(await IDB.get('state'))) await IDB.set('state', {p: this.p, games: this.games});
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
  },
  saveLocal(){
    const snap = {p: this.p, games: this.games};
    if (this.mode === 'idb') IDB.set('state', JSON.parse(JSON.stringify(snap)));
    else { try { localStorage.setItem(this.KEY, JSON.stringify(snap)); } catch (e) { console.warn('local save', e); } }
  },
  touch(){ this.p.updated = now(); const day = new Date().toLocaleDateString('en-CA'); this.p.activity[day] = (this.p.activity[day] || 0) + 1; this.save(); },
  save(gameId){
    this.saveLocal(); this.dirty.add('profile'); if (gameId) this.dirty.add(gameId);
    clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), this.db ? 1200 : 4000);
  },
  async flush(){
    if (Sync.on()) return Sync.push();
    if (!this.db || !this.uid) return;
    const items = [...this.dirty]; this.dirty.clear();
    for (const id of items) {
      try {
        if (id === 'profile') await this.db.doc(`data/users/${this.uid}/profile`).set(JSON.parse(JSON.stringify(this.p)));
        else if (id.startsWith('del:')) await this.db.doc(`data/users/${this.uid}/${id.slice(4)}`).delete();
        else { const g = this.games.find(x => x.id === id); if (g) await this.db.doc(`data/users/${this.uid}/${id}`).set(JSON.parse(JSON.stringify(g))); }
      } catch (e) { console.warn('cloud save', id, e); if (e && e.code === 'unavailable') this.dirty.add(id); }
    }
    syncLabel('Saved to your Claude account');
  },
  // merge another copy (cloud or file) into this one; returns true if anything here changed
  merge(other){
    let changed = false; const dead = new Set([...(this.p.deleted || []), ...((other.p && other.p.deleted) || [])]);
    const have = new Set(this.games.map(g => g.id));
    for (const g of other.games || []) if (!have.has(g.id) && !dead.has(g.id)) { this.games.push(JSON.parse(JSON.stringify(g))); changed = true; }
    const before = this.games.length; this.games = this.games.filter(g => !dead.has(g.id)); if (this.games.length !== before) changed = true;
    // analysis done on another device
    const om = new Map((other.games || []).map(g => [g.id, g])); for (const g of this.games) { const o = om.get(g.id); if (o && o.an && !g.an) { g.an = o.an; g.acc = o.acc; g.counts = o.counts; changed = true; } }
    this.games.sort((a, b) => b.ts - a.ts);
    if (other.p && (other.p.updated || 0) > (this.p.updated || 0)) { this.p = Object.assign(this.fresh(), JSON.parse(JSON.stringify(other.p))); changed = true; }
    this.p.deleted = [...dead].slice(-2000);
    return changed;
  },
  async connect(){
    if (Sync.on()) return Sync.pull();
    try {
      const use = window.claude?.use; if (!use) return;
      const [db, user] = await Promise.all([use('db'), use('user')]);
      if (!db || !user) return;
      const uid = await user.id(); if (!uid) return;
      const col = await db.collection(`data/users/${uid}`).get();
      let cloudP = null; const cloudGames = [];
      col.docs.forEach(s => { if (!s.exists) return; if (s.id === 'profile') cloudP = s.data(); else if (s.id.startsWith('g')) cloudGames.push(s.data()); });
      this.db = db; this.uid = uid;
      const cloud = new Set(cloudGames.map(g => g.id));
      const changed = this.merge({p: cloudP, games: cloudGames});
      for (const g of this.games) if (!cloud.has(g.id)) this.dirty.add(g.id);
      if (!cloudP || (this.p.updated || 0) > (cloudP.updated || 0)) this.dirty.add('profile');
      this.saveLocal(); this.flush(); syncLabel('Saved to your Claude account');
      if (changed) App.refresh();
    } catch (e) { console.warn('cloud connect', e); }
  },
  addGame(g){ this.games.unshift(g); this.save(g.id); },
  updateGame(g){ this.save(g.id); },
  deleteGame(id){ this.games = this.games.filter(g => g.id !== id); (this.p.deleted = this.p.deleted || []).push(id); this.dirty.add('del:' + id); this.touch(); },
  backupJSON(){ return JSON.stringify({app: 'chess-studio', v: 2, saved: now(), p: this.p, games: this.games}); }
};
function syncLabel(t){ const el = $('sync'); if (el) el.textContent = t; }

/* ---------- sync across devices through a private GitHub gist the owner controls ---------- */
const Sync = {
  TK: 'chess-studio-sync', busy: false, again: false, cfg(){ try { return JSON.parse(localStorage.getItem(this.TK) || 'null'); } catch (e) { return null; } },
  on(){ return !window.claude?.use && !!(this.cfg() && this.cfg().token); },
  setCfg(c){ try { if (c) localStorage.setItem(this.TK, JSON.stringify(c)); else localStorage.removeItem(this.TK); } catch (e) {} },
  async api(path, opt = {}){
    const r = await fetch('https://api.github.com' + path, {...opt, headers: {Authorization: 'Bearer ' + this.cfg().token, Accept: 'application/vnd.github+json', ...(opt.body ? {'Content-Type': 'application/json'} : {})}});
    if (!r.ok) throw new Error(`GitHub said ${r.status}${r.status === 401 ? ' (token not accepted)' : r.status === 404 ? ' (gist not found)' : ''}`);
    return r.json();
  },
  async findGist(){
    const c = this.cfg(); if (c.gist) return c.gist;
    for (let page = 1; page <= 5; page++) {
      const list = await this.api(`/gists?per_page=100&page=${page}`);
      const g = list.find(x => x.files && x.files['chess-studio.json']); if (g) { this.setCfg({...c, gist: g.id}); return g.id; }
      if (list.length < 100) break;
    }
    return null;
  },
  async read(id){
    const g = await this.api('/gists/' + id); const f = g.files['chess-studio.json']; if (!f) return null;
    const txt = f.truncated ? await (await fetch(f.raw_url)).text() : f.content; return JSON.parse(txt || 'null');
  },
  async pull(){
    if (this.busy) return; this.busy = true; syncLabel('Syncing…');
    try {
      const id = await this.findGist();
      if (id) { const remote = await this.read(id); if (remote && remote.p) { const ch = Store.merge(remote); Store.saveLocal(); if (ch) App.refresh(); } }
      this.busy = false; await this.push(true);
    } catch (e) { this.busy = false; syncLabel('Sync failed: ' + e.message); console.warn(e); }
  },
  async push(force){
    if (this.busy) { this.again = true; return; }
    if (!force && !Store.dirty.size) return;
    this.busy = true; Store.dirty.clear(); syncLabel('Syncing…');
    try {
      const c = this.cfg(); let id = await this.findGist();
      if (id) { // merge first so another device's new games are never overwritten
        const remote = await this.read(id); if (remote && remote.p && Store.merge(remote)) { Store.saveLocal(); App.refresh(); }
        await this.api('/gists/' + id, {method: 'PATCH', body: JSON.stringify({files: {'chess-studio.json': {content: Store.backupJSON()}}})});
      } else {
        const g = await this.api('/gists', {method: 'POST', body: JSON.stringify({description: 'Chess Studio sync (private data)', public: false, files: {'chess-studio.json': {content: Store.backupJSON()}}})});
        this.setCfg({...c, gist: g.id});
      }
      const t = new Date(); syncLabel(`Synced ${t.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}`);
      this.setCfg({...this.cfg(), last: now()});
    } catch (e) { syncLabel('Sync failed: ' + e.message); console.warn(e); }
    this.busy = false; if (this.again) { this.again = false; this.push(true); }
  }
};
window.addEventListener('online', () => Sync.on() && Sync.pull());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && Sync.on() && Store.dirty.size) Sync.push(); });

/* ---------- strongest engine: full Stockfish 18 with the big NNUE net, downloaded once ---------- */
const FullEngine = {
  PARTS: 12, CACHE: 'cs-engine-sf18-full12', SIZE: 113007340,
  isolated: () => !!(self.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined'),
  possible(){ return !window.claude?.use && 'caches' in self && this.isolated(); },
  wanted(){ return Store.p && Store.p.settings && Store.p.settings.engine === 'full'; },
  partUrl: i => new URL(`sf/full/stockfish-18.wasm.part${i}`, location.href).href,
  async have(){ try { const c = await caches.open(this.CACHE); for (let i = 0; i < this.PARTS; i++) if (!(await c.match(this.partUrl(i)))) return false; return true; } catch (e) { return false; } },
  async download(onProgress){
    const c = await caches.open(this.CACHE); let got = 0;
    for (let i = 0; i < this.PARTS; i++) {
      const u = this.partUrl(i); const hit = await c.match(u);
      if (hit) { got += +(hit.headers.get('content-length') || (await hit.clone().arrayBuffer()).byteLength); onProgress && onProgress(got / this.SIZE); continue; }
      const r = await fetch(u, {cache: 'no-store'}); if (!r.ok) throw new Error('Download failed (' + r.status + ')');
      const rd = r.body.getReader(), chunks = []; let n = 0;
      for (;;) { const {done, value} = await rd.read(); if (done) break; chunks.push(value); n += value.length; onProgress && onProgress((got + n) / this.SIZE); }
      const blob = new Blob(chunks); await c.put(u, new Response(blob, {headers: {'content-length': String(blob.size)}})); got += blob.size;
    }
    return true;
  },
  async remove(){ try { await caches.delete(this.CACHE); } catch (e) {} if (this._url) { URL.revokeObjectURL(this._url); this._url = null; } },
  async url(){
    if (this._url) return this._url;
    const c = await caches.open(this.CACHE); const parts = [];
    for (let i = 0; i < this.PARTS; i++) { const r = await c.match(this.partUrl(i)); if (!r) throw new Error('missing part'); parts.push(await r.blob()); }
    return (this._url = URL.createObjectURL(new Blob(parts, {type: 'application/wasm'})));
  }
};
const coreCount = () => Math.max(1, Math.min(16, (navigator.hardwareConcurrency || 2) - 1));

/* ---------- engine (Stockfish in a worker) ---------- */
class Engine {
  constructor(name, mt){ this.name = name; this.mt = mt; this.threads = 1; this.q = Promise.resolve(); this.on = null; this.ok = false; this.kind = ''; this.ready = this.start(); }
  async start(){
    const list = [['sf/stockfish.js', 'wasm', 30000], ['sf/stockfish-asm.js', 'compat', 60000]];
    if (this.mt && FullEngine.isolated()) list.unshift(['sf/stockfish-mt.js', 'multi-core', 30000]);
    if (this.mt && FullEngine.possible() && FullEngine.wanted() && await FullEngine.have()) {
      try { list.unshift(['sf/stockfish-full.js#' + encodeURIComponent(await FullEngine.url()), 'full', 90000]); } catch (e) { console.warn('full engine', e); }
    }
    for (const [url, kind, t] of list) {
      try { this.w = await this.tryLoad(url, t); this.kind = kind; this.ok = true; this.w.onmessage = e => this.on && this.on(String(e.data));
        if (kind === 'multi-core' || kind === 'full') { this.threads = coreCount(); this.send('setoption name Threads value ' + this.threads); }
        const mobile = /iPhone|iPad|Android/i.test(navigator.userAgent);
        this.send('setoption name Hash value ' + (kind === 'full' ? (mobile ? 64 : 256) : kind === 'multi-core' ? (mobile ? 64 : 128) : 32));
        return true; }
      catch (e) { console.warn('engine', url, e); }
    }
    return false;
  }
  tryLoad(url, t){
    return new Promise((res, rej) => {
      let w; try { w = new Worker(url); } catch (e) { return rej(e); }
      const iv = setInterval(() => w.postMessage('uci'), 1500);
      const to = setTimeout(() => { clearInterval(iv); w.terminate(); rej('timeout'); }, t);
      w.onmessage = e => { if (String(e.data).trim() === 'uciok') { clearTimeout(to); clearInterval(iv); w.postMessage('isready'); res(w); } };
      w.onerror = e => { clearTimeout(to); clearInterval(iv); w.terminate(); rej(e.message || 'error'); };
      w.postMessage('uci');
    });
  }
  send(c){ this.w && this.w.postMessage(c); }
  stop(){ this.send('stop'); }
  static parse(l, lines){
    if (!(l.startsWith('info') && l.includes(' pv '))) return false;
    const t = l.split(' '); const g = k => t[t.indexOf(k) + 1];
    const mpv = t.includes('multipv') ? +g('multipv') : 1; const si = t.indexOf('score'); if (si < 0) return false;
    if (t.includes('upperbound') || t.includes('lowerbound')) return false;
    const typ = t[si + 1], val = +t[si + 2];
    lines[mpv] = {cp: typ === 'cp' ? val : null, mate: typ === 'mate' ? val : null, depth: +g('depth'), nps: +g('nps') || 0, pv: t.slice(t.indexOf('pv') + 1)};
    return true;
  }
  // continuous analysis for the analysis board: calls cb(lines, depth) as the search deepens
  async live(fen, multipv, cb, maxDepth = 30){
    if (!(await this.ready)) return;
    const token = (this.liveTok = (this.liveTok || 0) + 1);
    if (this.running) { this.send('stop'); await new Promise(r => { this.afterStop = r; }); }
    if (token !== this.liveTok) return;
    const lines = {}; this.running = true;
    this.on = l => {
      if (Engine.parse(l, lines)) { const ls = Object.keys(lines).sort((a, b) => a - b).map(k => lines[k]); cb(ls, Math.min(...ls.map(x => x.depth))); }
      else if (l.startsWith('bestmove')) { this.running = false; this.on = null; const a = this.afterStop; this.afterStop = null; a && a(); }
    };
    this.send('setoption name Skill Level value 20'); this.send('setoption name MultiPV value ' + multipv);
    this.send('position fen ' + fen); this.send('go depth ' + maxDepth);
  }
  async halt(){ this.liveTok = (this.liveTok || 0) + 1; if (this.running) { this.send('stop'); await new Promise(r => { this.afterStop = r; }); } }
  search(fen, o = {}){
    const job = async () => {
      if (!(await this.ready)) return {best: null, lines: []};
      if (this.running) await this.halt();
      return new Promise(res => {
        const lines = {};
        this.on = l => {
          if (Engine.parse(l, lines)) return;
          if (l.startsWith('bestmove')) {
            this.on = null; const b = l.split(' ')[1];
            res({best: b && b !== '(none)' ? b : null, lines: Object.keys(lines).sort((a, b) => a - b).map(k => lines[k])});
          }
        };
        this.send('setoption name UCI_LimitStrength value ' + (o.elo ? 'true' : 'false'));
        if (o.elo) this.send('setoption name UCI_Elo value ' + Math.round(Math.max(1320, Math.min(3190, o.elo))));
        this.send('setoption name Skill Level value ' + (o.skill ?? 20));
        this.send('setoption name MultiPV value ' + (o.multipv || 1));
        this.send('position fen ' + fen);
        this.send('go' + (o.depth ? ' depth ' + o.depth : '') + (o.mt ? ' movetime ' + o.mt : '') + (!o.depth && !o.mt ? ' depth 12' : ''));
      });
    };
    const p = this.q.then(job); this.q = p.catch(() => {}); return p;
  }
}
// score helpers: engine lines are from side-to-move view; convert to white's view
function evalFromSearch(fen, r){
  const c = new Chess(fen); const stm = c.turn();
  if (c.isCheckmate()) return {wp: stm === 'w' ? 0 : 100, txt: stm === 'w' ? '0-1' : '1-0', term: true, lines: []};
  if (c.isGameOver()) return {wp: 50, txt: '½', cp: 0, term: true, lines: []};
  const s = stm === 'w' ? 1 : -1;
  const lines = (r?.lines || []).map(l => ({...l, cp: l.cp != null ? l.cp * s : null, mate: l.mate != null ? l.mate * s : null}));
  const l0 = lines[0] || {cp: 0, mate: null};
  return {best: r?.best, pv: l0.pv || (r?.best ? [r.best] : []), lines, cp: l0.cp, mate: l0.mate, wp: lineWp(l0), txt: evalTxt(l0)};
}
const lineWp = l => l.mate != null ? (l.mate > 0 ? 100 : 0) : winPct(l.cp || 0);
const evalTxt = l => l.mate != null ? (l.mate > 0 ? 'M' : '-M') + Math.abs(l.mate) : (((l.cp || 0) > 0 ? '+' : '') + ((l.cp || 0) / 100).toFixed(1));
const PlayEng = new Engine('play');
let _anaEng = null, _liveEng = null; const AnaEng = () => _anaEng || (_anaEng = new Engine('analysis', true)); const LiveEng = () => _liveEng || (_liveEng = FullEngine.wanted() && FullEngine.possible() ? AnaEng() : new Engine('live', true));
const engineLabel = E => !E || !E.ok ? '' : E.kind === 'full' ? `Full Stockfish 18 · ${E.threads} cores` : E.kind === 'multi-core' ? `Stockfish 18 lite · ${E.threads} cores` : 'Stockfish 18 lite · 1 core';
async function restartEngines(){ for (const e of [_anaEng, _liveEng]) { try { e && e.w && e.w.terminate(); } catch (x) {} } _anaEng = null; _liveEng = null; }
PlayEng.ready.then(async ok => {
  if (ok) { $('engst').textContent = `Stockfish 18 ready${PlayEng.kind === 'compat' ? ' (compatibility mode)' : ''}`; return; }
  // say why, and what to do
  let why;
  if (location.protocol === 'file:') why = "The engine can't start when the app is opened as a file from your computer. Open your web address instead (https://YOURNAME.github.io/chess-studio/).";
  else {
    const miss = [];
    for (const f of ['sf/stockfish.js', 'sf/stockfish.wasm']) { try { const r = await fetch(f, {method: 'HEAD', cache: 'no-store'}); if (!r.ok) miss.push(f); } catch (e) { miss.push(f); } }
    why = miss.length ? `These engine files are missing from your site: ${miss.join(', ')}. Upload the whole "sf" folder to your repository again (Add file → Upload files), wait 2 minutes, then reload.`
      : 'The engine files are there, but this browser refused to start them. Update the browser, or try Chrome, Edge or Safari, then reload.';
  }
  $('engst').textContent = 'Engine could not start: tap for help';
  $('engst').style.cursor = 'pointer'; $('engst').style.color = '#FCA5A5';
  const help = () => modal(`<h2>The chess engine could not start</h2><p style="font-size:15px">${esc(why)}</p><p class="note">Bots, reviews and analysis need the engine. Puzzles, openings and your saved games still work.</p><div class="row"><button class="pri" id="mOk">OK</button></div>`, m => { m.querySelector('#mOk').onclick = closeModal; });
  $('engst').onclick = help; help();
});

function uciToSan(fen, ucis, n = 99){
  const c = new Chess(fen); const out = [];
  for (const u of (ucis || []).slice(0, n)) { try { out.push(c.move(uciMove(u)).san); } catch (e) { break; } }
  return out;
}
function material(c){
  const v = {p: 1, n: 3, b: 3, r: 5, q: 9, k: 0}; let w = 0, b = 0;
  c.board().forEach(r => r.forEach(p => { if (p) p.color === 'w' ? w += v[p.type] : b += v[p.type]; })); return w - b;
}
function pieceMaterial(c){ const v = {n: 3, b: 3, r: 5, q: 9}; let s = 0; c.board().forEach(r => r.forEach(p => { if (p && v[p.type]) s += v[p.type]; })); return s; }
function findKing(c, col){ for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === col) return p.square; }

/* ---------- board ---------- */
class Board {
  constructor(host, o = {}){
    this.o = o; this.orient = 'w'; this.fen = new Chess().fen(); this.sel = null; this.opts = {};
    host.innerHTML = `<div class="brow"><div class="evalbar"><b></b><span></span></div><div class="board"><svg class="arrows" viewBox="0 0 8 8"></svg></div></div>`;
    this.el = host.querySelector('.board'); this.ar = host.querySelector('.arrows'); this.eb = host.querySelector('.evalbar');
    this.bind(); this.draw();
  }
  xy(sq){ const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1; return this.orient === 'w' ? [f, 7 - r] : [7 - f, r]; }
  pos(sq){ const [c, r] = this.xy(sq); return `left:${c * 12.5}%;top:${r * 12.5}%`; }
  sqAt(x, y){
    const b = this.el.getBoundingClientRect(); const f = Math.floor((x - b.left) / b.width * 8), r = Math.floor((y - b.top) / b.height * 8);
    if (f < 0 || f > 7 || r < 0 || r > 7) return null;
    return this.orient === 'w' ? FILES[f] + (8 - r) : FILES[7 - f] + (r + 1);
  }
  set(fen, opts = {}){ this.fen = fen; this.opts = opts; this.sel = null; if (opts.orient) this.orient = opts.orient; this.draw(); }
  flip(){ this.orient = this.orient === 'w' ? 'b' : 'w'; this.draw(); }
  draw(){
    const c = new Chess(this.fen), o = this.opts; let h = '';
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const sq = this.orient === 'w' ? FILES[f] + (8 - r) : FILES[7 - f] + (r + 1);
      const light = (sq.charCodeAt(0) - 97 + +sq[1]) % 2 === 1;
      let co = ''; if (f === 0) co += `<span class="co rk">${sq[1]}</span>`; if (r === 7) co += `<span class="co fl">${sq[0]}</span>`;
      h += `<div class="sq ${light ? 'l' : 'd'}" style="left:${f * 12.5}%;top:${r * 12.5}%">${co}</div>`;
    }
    if (o.last) for (const s of o.last) h += `<div class="hl last" style="${this.pos(s)}"></div>`;
    if (o.marks) for (const [s, k] of o.marks) h += `<div class="hl ${k}" style="${this.pos(s)}"></div>`;
    if (c.inCheck()) { const k = findKing(c, c.turn()); if (k) h += `<div class="hl chk" style="${this.pos(k)}"></div>`; }
    if (this.sel) {
      h += `<div class="hl sel" style="${this.pos(this.sel)}"></div>`;
      for (const m of c.moves({square: this.sel, verbose: true})) h += `<div class="hl ${m.captured ? 'cp' : 'mv'}" style="${this.pos(m.to)}"></div>`;
    }
    c.board().forEach(row => row.forEach(p => { if (p) h += `<div class="pc" data-sq="${p.square}" data-c="${p.color}" style="${this.pos(p.square)};background-image:url(${PIECES[p.color + p.type.toUpperCase()]})"></div>`; }));
    if (o.badge) { const [cx, cy] = this.xy(o.badge.sq); const k = CLS[o.badge.cls]; if (k) h += `<div class="badge" style="left:${(cx + 1) * 12.5}%;top:${cy * 12.5}%;background:${k.c}">${k.i}</div>`; }
    this.el.dataset.top = this.orient === 'w' ? 'b' : 'w';
    this.el.innerHTML = h; this.el.appendChild(this.ar);
    this.ar.innerHTML = (o.arrows || []).map(a => this.arrow(...a)).join('');
  }
  arrow(from, to, col){
    const [x1, y1] = this.xy(from).map(v => v + .5), [x2, y2] = this.xy(to).map(v => v + .5);
    const d = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / d, uy = (y2 - y1) / d;
    const ex = x2 - ux * .42, ey = y2 - uy * .42, px = -uy, py = ux, w = .11, hw = .27, sx = x1 + ux * .25, sy = y1 + uy * .25;
    const pts = [[sx + px * w, sy + py * w], [ex + px * w, ey + py * w], [ex + px * hw, ey + py * hw], [x2 - ux * .08, y2 - uy * .08], [ex - px * hw, ey - py * hw], [ex - px * w, ey - py * w], [sx - px * w, sy - py * w]];
    return `<polygon points="${pts.map(p => p.map(v => v.toFixed(3)).join(',')).join(' ')}" fill="${col}" opacity=".82"/>`;
  }
  setEval(ev){
    const eb = this.eb; if (!ev) { eb.classList.remove('on'); return; }
    eb.classList.add('on'); const wp = ev.wp ?? 50, fill = eb.querySelector('b'), tx = eb.querySelector('span');
    fill.style.height = (this.orient === 'w' ? wp : 100 - wp) + '%';
    fill.style.background = this.orient === 'w' ? '#F8FAFC' : '#1E1B2E'; eb.style.background = this.orient === 'w' ? '#1E1B2E' : '#F8FAFC';
    tx.textContent = (ev.txt || '').replace('-', ''); const wa = wp >= 50, bottom = (this.orient === 'w') === wa;
    tx.style.top = bottom ? 'auto' : '0'; tx.style.bottom = bottom ? '0' : 'auto'; tx.style.color = wa ? '#0F172A' : '#F8FAFC';
  }
  canMove(){ return this.o.canMove ? this.o.canMove() : false; }
  bind(){
    const el = this.el; let drag = null;
    el.addEventListener('pointerdown', e => {
      if (!this.canMove()) return;
      const sq = this.sqAt(e.clientX, e.clientY); if (!sq) return;
      const c = new Chess(this.fen);
      if (this.sel && this.sel !== sq && this.tryMove(this.sel, sq)) return;
      const p = c.get(sq);
      if (p && p.color === c.turn()) {
        this.sel = sq; this.draw();
        const pe = el.querySelector(`.pc[data-sq="${sq}"]`);
        if (pe) { drag = {sq, el: pe, x: e.clientX, y: e.clientY, moved: false}; pe.classList.add('drag'); try { el.setPointerCapture(e.pointerId); } catch (_) {} }
      } else if (this.sel) { this.sel = null; this.draw(); }
    });
    el.addEventListener('pointermove', e => {
      if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true; drag.el.style.transform = `translate(${dx}px,${dy}px)`;
    });
    el.addEventListener('pointerup', e => {
      if (!drag) return; const d = drag; drag = null; d.el.classList.remove('drag'); d.el.style.transform = '';
      const to = this.sqAt(e.clientX, e.clientY);
      if (d.moved && to && to !== d.sq) { if (!this.tryMove(d.sq, to)) { this.sel = null; this.draw(); } }
    });
    el.addEventListener('pointercancel', () => { if (drag) { drag.el.style.transform = ''; drag = null; } });
  }
  tryMove(from, to){
    const c = new Chess(this.fen); const ms = c.moves({square: from, verbose: true}).filter(m => m.to === to);
    if (!ms.length) return false;
    const done = pr => { this.sel = null; if (pr === null) { this.draw(); return; } this.o.onMove && this.o.onMove({from, to, promotion: pr}); };
    if (ms.some(m => m.promotion)) { this.askPromo(c.turn()).then(done); return true; }
    done(undefined); return true;
  }
  askPromo(col){
    return new Promise(res => {
      const d = document.createElement('div'); d.className = 'promo';
      d.innerHTML = '<div>' + ['q', 'r', 'b', 'n'].map(p => `<button data-p="${p}" aria-label="Promote to ${({q: 'queen', r: 'rook', b: 'bishop', n: 'knight'})[p]}" style="background-image:url(${PIECES[col + p.toUpperCase()]})"></button>`).join('') + '</div>';
      d.addEventListener('pointerdown', e => { e.stopPropagation(); const b = e.target.closest('button'); d.remove(); res(b ? b.dataset.p : null); });
      this.el.appendChild(d);
    });
  }
}

/* ---------- player strip ---------- */
function avatar(name, color){ return `<span class="av" style="background:${color || '#64748B'}">${esc((name || '?')[0].toUpperCase())}</span>`; }
function moveTable(sans, cur, cls){
  let h = '<table>';
  for (let i = 0; i < sans.length; i += 2) {
    const cell = j => j < sans.length ? `<td><button class="mvb${cur === j + 1 ? ' cur' : ''}" data-ply="${j + 1}">${cls && cls[j] ? `<span class="ic" style="background:${CLS[cls[j]].c}">${CLS[cls[j]].i}</span>` : ''}${esc(sans[j])}</button></td>` : '<td></td>';
    h += `<tr><td>${i / 2 + 1}.</td>${cell(i)}${cell(i + 1)}</tr>`;
  }
  return h + '</table>';
}

/* ---------- opening book ---------- */
const Book = {
  pos: null, lines: null, loading: null,
  load(){
    if (this.loading) return this.loading;
    this.loading = fetch('openings.json').then(r => r.json()).then(async rows => {
      this.lines = rows; const pos = new Map();
      // trie of SAN sequences so each shared prefix is replayed once
      const root = {k: {}}; rows.forEach((r, i) => { let n = root; for (const s of r[2].split(' ')) { n = n.k[s] || (n.k[s] = {k: {}, c: 0}); n.c++; } n.end = n.end ?? i; });
      const c = new Chess(); let count = 0;
      const walk = async (n, key) => {
        const e = pos.get(key) || {next: {}, cnt: {}}; pos.set(key, e);
        if (n.end != null && e.name == null) { e.name = rows[n.end][1]; e.eco = rows[n.end][0]; e.line = n.end; }
        for (const s of Object.keys(n.k)) {
          try { c.move(s); } catch (err) { continue; }
          const k2 = epd(c.fen()); e.next[s] = k2; e.cnt[s] = (e.cnt[s] || 0) + n.k[s].c; await walk(n.k[s], k2); c.undo();
          if (++count % 2000 === 0) await sleep(0);
        }
      };
      await walk(root, epd(c.fen()));
      this.pos = pos; return pos;
    }).catch(e => { console.warn('book', e); this.pos = new Map(); return this.pos; });
    return this.loading;
  },
  // name of the deepest named position along a list of FENs (after each move)
  nameFor(fens){ let best = null; if (!this.pos) return null; for (const f of fens) { const e = this.pos.get(epd(f)); if (!e) break; if (e.name) best = {name: e.name, eco: e.eco}; } return best; },
  inBook(fen){ return !!(this.pos && this.pos.get(epd(fen))); },
  // first named line reachable after a move (for explorer labels)
  labelAfter(key){ if (!this.pos) return ''; let e = this.pos.get(key), guard = 0; while (e && !e.name && guard++ < 12) { const ks = Object.values(e.next); if (!ks.length) break; e = this.pos.get(ks[0]); } return e?.name || ''; }
};

/* ---------- puzzles data ---------- */
const PuzzleDB = {
  list: null, loading: null,
  load(){ return this.loading || (this.loading = fetch('puzzles.json').then(r => r.json()).then(d => (this.list = d.map(([id, fen, moves, rating, themes]) => ({id, fen, moves: moves.split(' '), rating, themes: themes.split(' ')})))).catch(e => { console.warn('puzzles', e); this.list = []; return []; })); }
};

/* ---------- router ---------- */
const App = {
  views: {}, cur: null,
  reg(name, v){ this.views[name] = v; },
  go(name, arg){
    if (!this.views[name]) name = 'home';
    if (this.cur && this.cur !== name && this.views[this.cur].leave) this.views[this.cur].leave();
    this.cur = name;
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + name));
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.v === name));
    const mb = document.getElementById('morebtn'), nv = document.getElementById('nav');
    if (mb) { mb.classList.toggle('on', !!document.querySelector('#xtra a.on')); nv.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); }
    if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
    const v = this.views[name]; if (!v.inited) { v.init($('v-' + name)); v.inited = true; }
    v.show && v.show(arg);
    window.scrollTo(0, 0);
  },
  refresh(){ const v = this.views[this.cur]; v && v.show && v.show(); }
};
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  const name = a.getAttribute('href').slice(1); if (App.views[name]) { e.preventDefault(); App.go(name); }
});
window.addEventListener('hashchange', () => { const n = location.hash.slice(1); if (n && n !== App.cur && App.views[n]) App.go(n); });
$('modal').addEventListener('click', e => { if (e.target.id === 'modal' && !$('modal').dataset.lock) closeModal(); });

function syncMute(){ const b = $('mute'); if (!b) return; const on = Store.p.settings.soundOn !== false; b.textContent = on ? '🔊 Sound on' : '🔇 Sound off'; b.setAttribute('aria-pressed', on); }
function applyBoardTheme(){ document.documentElement.dataset.board = Store.p.settings.board || 'classic'; }
async function boot(){
  await Store.load(); applyBoardTheme(); syncMute();
  $('mute').onclick = () => { Store.p.settings.soundOn = Store.p.settings.soundOn === false; Store.save(); syncMute(); Sound.play('move'); };
  syncLabel(Sync.on() ? 'Sync on' : window.claude?.use ? 'Saved in this browser' : 'Saved on this device');
  if (location.hash.startsWith('#import=')) {
    // a finished game sent by the chess.com button: save it and open the review
    let pgn = ''; try { pgn = decodeURIComponent(location.hash.slice(8)); } catch (e) {}
    history.replaceState(null, '', '#review'); await Book.load();
    if (pgn) { App.views.games.importPgn(pgn); const link = (pgn.match(/\[Link "([^"]+)"/) || [])[1]; const g = Store.games.find(x => link ? x.link === link : x.pgn === pgn.trim()); App.go('review', g ? {id: g.id} : {pgn}); }
    else App.go('review');
  } else App.go(location.hash.slice(1) || 'home');
  setTimeout(() => Store.connect(), 50);
  Book.load();
  if ('serviceWorker' in navigator && !window.claude?.use && /^https:|^http:\/\/(localhost|127\.0\.0\.1)/.test(location.href)) {
    const hadSW = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!self.crossOriginIsolated && !sessionStorage.getItem('cs-coi')) { sessionStorage.setItem('cs-coi', '1'); location.reload(); return; }
      // a new version took over: show it right away (once per page load, never mid-game reload loops)
      if (hadSW && performance.now() < 15000 && !sessionStorage.getItem('cs-upd')) { sessionStorage.setItem('cs-upd', '1'); location.reload(); }
    });
    // an app reopened from the home screen often resumes instead of reloading: look for a new version each time it comes back
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {}); });
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
      // once the offline worker is in charge it can enable multi-core: reload once if the host didn't already
      if (!self.crossOriginIsolated && !sessionStorage.getItem('cs-coi') && navigator.serviceWorker.controller) { sessionStorage.setItem('cs-coi', '1'); location.reload(); }
    }).catch(e => console.warn('sw', e));
  }
}

// phone "More" menu in the bottom tab bar
(function(){
  const mb = document.getElementById('morebtn'), nv = document.getElementById('nav');
  if (!mb || !nv) return;
  mb.addEventListener('click', e => { e.stopPropagation(); const o = nv.classList.toggle('open'); mb.setAttribute('aria-expanded', o ? 'true' : 'false'); });
  document.addEventListener('click', e => { if (nv.classList.contains('open') && !nv.contains(e.target)) { nv.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); } });
  nv.querySelectorAll('#xtra a').forEach(a => a.addEventListener('click', () => { nv.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); }));
})();
