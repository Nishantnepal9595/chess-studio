/* Openings: explorer (book + your games + engine), trainer, your opening tracker */
const REPERTOIRE = [
  ['Italian Game', 'w', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O'],
  ['London System', 'w', 'd4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3 O-O Bd3 c5 c3 Nc6 Nbd2'],
  ["Queen's Gambit Declined", 'w', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4'],
  ['Ruy Lopez', 'w', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O'],
  ['Scotch Game', 'w', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4'],
  ['Scandinavian Defense', 'b', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2 e6'],
  ['Caro-Kann Defense', 'b', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7'],
  ['Italian Game (as Black)', 'b', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O'],
  ['French Defense', 'b', 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4 O-O'],
  ["Queen's Gambit Declined (as Black)", 'b', 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6'],
  ["King's Indian Defense", 'b', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7']];

App.reg('openings', (() => {
  let root, board, tab = 'explorer', moves = [], T = null, engOn = false, egen = 0, pend = null;

  function init(el){
    root = el;
    el.innerHTML = `<div class="grid2">
      <section class="stage"><div class="pl" id="oTop"></div><div id="oBoard"></div><div class="navb"><button id="oBack" aria-label="Back one move">◀</button><button id="oReset" aria-label="Back to start">⏮</button><button id="oFlip" aria-label="Flip board">⇅</button></div></section>
      <aside class="card"><div class="seg" id="oTabs"><button data-v="explorer">Explorer</button><button data-v="trainer">Trainer</button><button data-v="mine">My openings</button></div><div id="oPanel" style="display:flex;flex-direction:column;gap:12px"></div></aside></div>`;
    board = new Board($('oBoard'), {canMove: () => tab === 'explorer' || (tab === 'trainer' && T && !T.done && T.c.turn() === T.color && !T.busy), onMove: m => tab === 'trainer' ? trainMove(m) : explore(m)});
    $('oTabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.v; T = null; show(); } };
    $('oBack').onclick = () => { if (tab === 'explorer' && moves.length) { moves.pop(); show(); } };
    $('oReset').onclick = () => { if (tab === 'explorer') { moves = []; show(); } };
    $('oFlip').onclick = () => { board.flip(); };
  }
  async function show(arg){
    if (arg && arg.moves) { tab = 'explorer'; moves = arg.moves.slice(); }
    $('oTabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === tab));
    if (!Book.pos) { $('oPanel').innerHTML = '<p>Loading the opening book…</p>'; await Book.load(); }
    $('oBack').parentElement.classList.toggle('hid', tab !== 'explorer');
    if (pend) { const x = pend; pend = null; return startTrain(...x); }
    if (tab === 'explorer') explorer(); else if (tab === 'trainer') trainer(); else mine();
  }

  /* ---- explorer ---- */
  function chessOf(ms){ const c = new Chess(); for (const s of ms) { try { c.move(s); } catch (e) { break; } } return c; }
  function explore(m){ const c = chessOf(moves); try { const r = c.move(m); moves.push(r.san); Sound.forMove(r, c); } catch (e) {} explorer(); }
  function myIndex(){
    const idx = new Map();
    for (const g of Store.games) {
      const c = new Chess(); try { c.loadPgn(g.pgn); } catch (e) { continue; }
      const h = c.history(); const you = g.you || sideOfHd(g); const sc = g.result === '1/2-1/2' ? 'd' : !you ? null : (g.result === '1-0') === (you === 'w') ? 'w' : 'l';
      const r = new Chess();
      for (const s of h.slice(0, 24)) { const k = epd(r.fen()); r.move(s); const e = idx.get(k) || {}; const x = e[s] || (e[s] = {n: 0, w: 0, d: 0, l: 0}); x.n++; if (sc) x[sc]++; idx.set(k, e); }
    }
    return idx;
  }
  function sideOfHd(g){ const u = (Store.p.username || '').toLowerCase(); if (!u) return null; if ((g.white || '').toLowerCase() === u) return 'w'; if ((g.black || '').toLowerCase() === u) return 'b'; return null; }
  function wdl(x){ if (!x) return '<span class="note">–</span>'; const t = x.w + x.d + x.l || 1; return `<div class="bar" style="width:90px" title="${x.w} won, ${x.d} drawn, ${x.l} lost"><i style="width:${100 * x.w / t}%;background:var(--ok)"></i><i style="width:${100 * x.d / t}%;background:#94A3B8"></i><i style="width:${100 * x.l / t}%;background:var(--bad)"></i></div>`; }
  async function explorer(){
    const c = chessOf(moves); moves = c.history(); const key = epd(c.fen()); const h = c.history({verbose: true}); const lm = h[h.length - 1];
    board.set(c.fen(), {last: lm ? [lm.from, lm.to] : null}); board.setEval(null);
    const node = Book.pos.get(key), op = Book.nameFor(h.map(m => m.after)); const mine = myIndex().get(key) || {};
    const bookNext = node ? Object.entries(node.next) : [];
    const rows = bookNext.map(([san, k2]) => ({san, label: Book.pos.get(k2)?.name || Book.labelAfter(k2), me: mine[san], c: node.cnt[san] || 0}));
    Object.entries(mine).forEach(([san, x]) => { if (!node || !node.next[san]) rows.push({san, label: 'Not in the book', me: x}); });
    rows.sort((a, b) => (b.me?.n || 0) - (a.me?.n || 0) || (b.c || 0) - (a.c || 0));
    $('oTop').innerHTML = `<b>${op ? esc(op.eco + ' · ' + op.name) : moves.length ? 'Out of the book' : 'Starting position'}</b>`;
    $('oPanel').innerHTML = `<p class="note">Move pieces on the board or pick a move below. Names come from the standard opening catalogue; the bars show how you scored from here.</p>
      <div class="moves" style="max-height:120px">${moves.length ? moveTable(moves, moves.length) : '<p class="note" style="padding:8px">No moves yet.</p>'}</div>
      <div class="scroll"><table class="t"><tr><th>Move</th><th>Leads to</th><th>Your games</th></tr>${rows.map(r => `<tr class="click" data-s="${esc(r.san)}"><td><b>${esc(r.san)}</b></td><td>${esc(r.label)}</td><td>${r.me ? r.me.n + ' ' + wdl(r.me) : '<span class="note">0</span>'}</td></tr>`).join('') || '<tr><td colspan="3" class="note">No book moves from here. You are in your own territory now.</td></tr>'}</table></div>
      <div class="row"><button id="oEng">${engOn ? 'Hide engine' : 'Show engine lines'}</button><button id="oTrain" ${moves.length ? '' : 'disabled'}>Practise this line</button></div><div id="oEngOut"></div>`;
    $('oPanel').querySelector('table').onclick = e => { const tr = e.target.closest('tr[data-s]'); if (tr) { const c = chessOf(moves); try { Sound.forMove(c.move(tr.dataset.s), c); } catch (e) {} moves.push(tr.dataset.s); explorer(); } };
    $('oPanel').querySelector('.moves').onclick = e => { const b = e.target.closest('.mvb'); if (b) { moves = moves.slice(0, +b.dataset.ply); explorer(); } };
    $('oEng').onclick = () => { engOn = !engOn; explorer(); };
    $('oTrain').onclick = () => { tab = 'trainer'; startTrain(op ? op.name : 'Custom line', moves.slice(), moves.length % 2 === 1 ? 'w' : 'b'); };
    if (engOn) runEngine(c.fen());
  }
  async function runEngine(fen){
    const g = ++egen; const out = $('oEngOut'); out.innerHTML = '<p class="note">Thinking…</p>';
    const r = await AnaEng().search(fen, {depth: 16, multipv: 3}); if (g !== egen || !$('oEngOut')) return;
    const e = evalFromSearch(fen, r); board.setEval(e);
    out.innerHTML = e.lines.map(l => `<p style="font-size:14px"><b>${esc(evalTxt(l))}</b> ${esc(uciToSan(fen, l.pv, 6).join(' '))}</p>`).join('') || '<p class="note">Game over in this position.</p>';
    if (e.best) board.set(fen, {...board.opts, arrows: [[e.best.slice(0, 2), e.best.slice(2, 4), '#6366F1']]});
  }

  /* ---- trainer ---- */
  function trainer(){
    if (T) return trainPanel();
    board.set(new Chess().fen(), {orient: 'w'}); board.setEval(null); $('oTop').innerHTML = '';
    const tr = Store.p.trainer;
    $('oPanel').innerHTML = `<p>Learn an opening by playing it. You make your side's moves from memory; the app answers with the book reply. Mistakes show the right move.</p>
      <h3>Starter repertoire</h3><div style="display:grid;gap:6px">${REPERTOIRE.map((r, i) => { const s = tr[r[0]]; return `<button class="km" data-r="${i}"><span class="ic" style="background:${r[1] === 'w' ? '#CBD5E1;color:#0F172A' : '#1E1B2E'}">${r[1] === 'w' ? 'W' : 'B'}</span><b>${esc(r[0])}</b><span class="note">${s ? `${s.clean} clean of ${s.n}` : 'not practised'}</span></button>`; }).join('')}</div>
      <h3>Any named opening</h3><input type="search" id="oSearch" placeholder="Search 3,800 openings, e.g. Sicilian Najdorf"><div id="oRes" style="display:grid;gap:6px"></div>`;
    $('oPanel').querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const r = REPERTOIRE[+b.dataset.r]; startTrain(r[0], r[2].split(' '), r[1]); });
    $('oSearch').oninput = e => {
      const q = e.target.value.trim().toLowerCase(); if (q.length < 2) { $('oRes').innerHTML = ''; return; }
      const hits = Book.lines.filter(l => l[1].toLowerCase().includes(q) || l[0].toLowerCase() === q).slice(0, 12);
      $('oRes').innerHTML = hits.map((l, i) => `<div class="row" style="flex-wrap:nowrap"><span style="flex:1;font-size:14px"><b>${esc(l[0])}</b> ${esc(l[1])}<br><span class="note">${esc(l[2])}</span></span><button class="sm" data-i="${Book.lines.indexOf(l)}" data-c="w">White</button><button class="sm" data-i="${Book.lines.indexOf(l)}" data-c="b">Black</button></div>`).join('') || '<p class="note">No match.</p>';
      $('oRes').querySelectorAll('button').forEach(b => b.onclick = () => { const l = Book.lines[+b.dataset.i]; startTrain(l[1], l[2].split(' '), b.dataset.c); });
    };
  }
  function startTrain(name, line, color){
    T = {name, line, color, c: new Chess(), i: 0, errors: 0, done: false, msg: '', busy: false};
    board.set(T.c.fen(), {orient: color}); tab = 'trainer'; $('oTabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === tab));
    $('oBack').parentElement.classList.add('hid'); trainPanel(); autoReply();
  }
  function autoReply(){
    if (T.i >= T.line.length) return trainDone();
    if (T.c.turn() !== T.color) { T.busy = true; setTimeout(() => { if (!T) return; const m = T.c.move(T.line[T.i]); Sound.forMove(m, T.c); T.i++; T.busy = false; board.set(T.c.fen(), {last: [m.from, m.to]}); trainPanel(); if (T.i >= T.line.length) trainDone(); }, 500); }
  }
  function trainMove(mv){
    const exp = T.line[T.i]; const c2 = new Chess(T.c.fen()); let m; try { m = c2.move(mv); } catch (e) { board.draw(); return; }
    if (m.san === exp) { T.c.move(exp); Sound.forMove(m, T.c); T.i++; T.msg = `<b class="up">${esc(m.san)} ✓</b>`; board.set(T.c.fen(), {last: [m.from, m.to], marks: [[m.to, 'good']]}); trainPanel(); autoReply(); }
    else { Sound.play('wrong'); T.errors++; const want = new Chess(T.c.fen()).move(exp); T.msg = `<b class="down">${esc(m.san)} is not the book move.</b> The line plays <b>${esc(exp)}</b>. Play it to continue.`; board.set(T.c.fen(), {last: board.opts.last, arrows: [[want.from, want.to, '#10B981']]}); trainPanel(); }
  }
  function trainDone(){
    if (T.done) return; T.done = true; const s = Store.p.trainer[T.name] || {n: 0, clean: 0}; s.n++; if (!T.errors) s.clean++; s.last = now(); Store.p.trainer[T.name] = s; Store.touch();
    Sound.play(T.errors ? 'draw' : 'win'); T.msg = T.errors ? `Line complete with ${T.errors} slip${T.errors > 1 ? 's' : ''}. Go again until it's clean.` : '<b class="up">Perfect run!</b> Repeat it on a few different days to lock it in.'; trainPanel();
  }
  function trainPanel(){
    const mine = Math.ceil((T.line.length - (T.color === 'w' ? 0 : 1)) / 2), done = Math.floor((T.i + (T.color === 'w' ? 1 : 0)) / 2);
    $('oTop').innerHTML = `<b>${esc(T.name)}</b><span class="note">as ${T.color === 'w' ? 'White' : 'Black'}</span>`;
    $('oPanel').innerHTML = `<h2>${esc(T.name)}</h2><div class="prog"><i style="width:${100 * T.i / T.line.length}%"></i></div><p class="note">Your moves: ${Math.min(done, mine)} of ${mine}</p><p style="min-height:48px">${T.msg || (T.c.turn() === T.color ? 'Your move.' : 'Watch the reply…')}</p>
      <div class="moves" style="max-height:140px">${moveTable(T.c.history(), T.c.history().length)}</div>
      <div class="row">${T.done ? '<button class="pri" id="tAgain">Again</button>' : '<button id="tShow">Show move</button>'}<button id="tExit">Choose another</button></div>`;
    const a = $('tAgain'); if (a) a.onclick = () => startTrain(T.name, T.line, T.color);
    const s = $('tShow'); if (s) s.onclick = () => { if (T.c.turn() !== T.color) return; T.errors++; const w = new Chess(T.c.fen()).move(T.line[T.i]); board.set(T.c.fen(), {last: board.opts.last, arrows: [[w.from, w.to, '#10B981']]}); };
    $('tExit').onclick = () => { T = null; trainer(); };
  }

  /* ---- my openings ---- */
  function mine(){
    board.set(new Chess().fen(), {orient: 'w'}); board.setEval(null); $('oTop').innerHTML = '';
    const agg = {};
    for (const g of Store.games) {
      const you = g.you || sideOfHd(g); if (!you) continue;
      let name = g.opening; if (!name) { const c = new Chess(); try { c.loadPgn(g.pgn); } catch (e) { continue; } const op = Book.nameFor(c.history({verbose: true}).map(m => m.after)); name = op ? op.name : ''; }
      const fam = (name || 'Unnamed opening').split(':')[0]; const k = you + '|' + fam;
      const a = agg[k] || (agg[k] = {fam, you, n: 0, w: 0, d: 0, l: 0, acc: [], full: name}); a.n++;
      if (g.result === '1/2-1/2') a.d++; else if ((g.result === '1-0') === (you === 'w')) a.w++; else a.l++;
      if (g.acc && g.acc[you] != null) a.acc.push(g.acc[you]);
    }
    const rows = Object.values(agg).sort((a, b) => b.n - a.n);
    const tbl = col => { const rs = rows.filter(r => r.you === col); return rs.length ? `<div class="scroll"><table class="t"><tr><th>Opening</th><th>Games</th><th>Score</th><th>Accuracy</th></tr>${rs.map(r => `<tr class="click" data-f="${esc(r.fam)}"><td>${esc(r.fam)}</td><td>${r.n}</td><td>${Math.round(100 * (r.w + r.d / 2) / r.n)}% ${wdl(r)}</td><td>${r.acc.length ? (r.acc.reduce((a, b) => a + b, 0) / r.acc.length).toFixed(0) : '–'}</td></tr>`).join('')}</table></div>` : '<p class="note">No games yet with this colour.</p>'; };
    $('oPanel').innerHTML = `<p class="note">Built from your saved games${Store.p.username ? '' : '. Set your chess.com username on the Games page so imported games count too'}.</p><h3>As White</h3>${tbl('w')}<h3>As Black</h3>${tbl('b')}`;
    $('oPanel').querySelectorAll('tr[data-f]').forEach(tr => tr.onclick = () => { const l = Book.lines.find(x => x[1] === tr.dataset.f) || Book.lines.find(x => x[1].startsWith(tr.dataset.f)); if (l) { tab = 'explorer'; moves = l[2].split(' '); show(); } });
  }

  return {init, show, train: (name, line, color) => { pend = [name, line, color]; tab = 'trainer'; T = null; App.go('openings'); }};
})());
