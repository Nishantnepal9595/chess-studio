/* Review: engine analysis of a finished game, key moments, retry your mistakes */
App.reg('review', (() => {
  let root, board, R = null, rgen = 0, showNext = false, retry = null;
  const DEPTH = {fast: {depth: 10, mt: 400}, std: {depth: 14, mt: 1500}, deep: {depth: 18, mt: 4000}, max: {depth: 22, mt: 10000}};
  const why = k => { if (!R || !R.ev[k] || !R.ev[k + 1] || !R.cls[k]) return null; R.why = R.why || []; if (R.why[k] && R.why[k].cls === R.cls[k]) return R.why[k];
    let w; try { w = Explain.why({fen0: R.fens[k], fen1: R.fens[k + 1], move: R.moves[k], best: R.ev[k].best, bestPv: R.ev[k].pv, replyPv: R.ev[k + 1].pv, loss: R.loss[k], cls: R.cls[k], ply: k, history: R.moves.slice(0, k)}); } catch (e) { console.warn(e); w = {lines: [], links: [], tags: []}; }
    w.cls = R.cls[k]; return (R.why[k] = w); };

  function init(el){
    root = el;
    el.innerHTML = `<div id="rEmpty" class="card" style="max-width:720px"><h2>Game review</h2><p>Pick a finished game to review. Every move gets an engine verdict, the key moments are picked out, and you can retry your mistakes.</p><div id="rRecent"></div><div class="row"><button class="pri" id="rImport">Import a PGN</button><button id="rPlay">Play a game</button></div></div>
    <div class="grid2 hid" id="rMain">
      <section class="stage">
        <div class="pl" id="rTop"></div><div id="rBoard"></div><div class="pl" id="rBot"></div>
        <div class="navb"><button id="rFirst" aria-label="First move">⏮</button><button id="rPrev" aria-label="Previous move">◀</button><button id="rNext" aria-label="Next move">▶</button><button id="rLast" aria-label="Last move">⏭</button><button id="rFlip" aria-label="Flip board">⇅</button></div>
      </section>
      <aside class="card">
        <div><h2 id="rTitle"></h2><p class="note" id="rSub"></p></div>
        <div id="rProg" style="display:grid;gap:6px"><div class="prog"><i id="rBar"></i></div><span class="note" id="rProgTxt"></span></div>
        <div class="acc"><div class="w"><small id="rWn">White</small><b id="rAw">–</b><small>accuracy</small></div><div class="b"><small id="rBn">Black</small><b id="rAb">–</b><small>accuracy</small></div></div>
        <table class="t" id="rPhase"></table>
        <svg class="graph" id="rGraph" aria-label="Evaluation graph. Click to jump to a move."></svg>
        <div class="coach" id="rCoach"></div><div class="row"><button class="pri" id="rAna">Analyse this position</button></div>
        <div class="card story hid" id="rStory"></div>
        <div class="row hid" id="rRetryBar"></div>
        <div><h3 style="margin-bottom:6px">Key moments</h3><div id="rKey" style="display:grid;gap:6px"></div></div>
        <div class="row"><button class="amb" id="rRetry">Retry my mistakes</button><button id="rBest">Show best move</button></div>
        <table class="t" id="rCnt"></table>
        <div class="moves" id="rMoves"></div>
        <div class="row"><select id="rDepth" aria-label="Review depth"><option value="fast">Fast review</option><option value="std" selected>Standard review</option><option value="deep">Deep review (slow)</option><option value="max">Maximum depth (very slow)</option></select><span class="note" id="rEng"></span><button id="rAgain">Run again</button></div>
        <div class="row"><button id="rCopy">Copy PGN</button><button id="rExplore">Open in explorer</button></div>
      </aside></div>`;
    board = new Board($('rBoard'), {canMove: () => !!retry && !retry.solved, onMove: m => retryMove(m)});
    $('rImport').onclick = () => App.go('games', {import: true}); $('rPlay').onclick = () => App.go('play');
    $('rFirst').onclick = () => go(0); $('rPrev').onclick = () => go(R.idx - 1); $('rNext').onclick = () => go(R.idx + 1); $('rLast').onclick = () => go(R.fens.length - 1);
    $('rFlip').onclick = () => { board.flip(); render(); };
    $('rBest').onclick = () => { showNext = !showNext; $('rBest').textContent = showNext ? 'Hide best move' : 'Show best move'; render(); };
    $('rAgain').onclick = () => R && analyse(true); $('rDepth').onchange = () => R && analyse(true);
    $('rMoves').addEventListener('click', e => { const b = e.target.closest('.mvb'); if (b) go(+b.dataset.ply); });
    $('rKey').addEventListener('click', e => { const b = e.target.closest('[data-ply]'); if (b) go(+b.dataset.ply); });
    $('rRetry').onclick = () => startRetry();
    $('rAna').onclick = () => App.go('analysis', {fen: R.fens[R.idx], game: {fens: R.fens, moves: R.moves, idx: R.idx, title: $('rTitle').textContent}, orient: board.orient});
    $('rStory').addEventListener('click', e => { const b = e.target.closest('[data-ply]'); if (b) { go(+b.dataset.ply); window.scrollTo({top: 0, behavior: 'smooth'}); } });
    $('rCopy').onclick = async () => { try { await navigator.clipboard.writeText(R.pgn); toast('PGN copied'); } catch (e) { toast('Copy was blocked by the browser'); } };
    $('rExplore').onclick = () => App.go('openings', {moves: R.moves.slice(0, Math.max(1, R.idx)).map(m => m.san)});
    const G = $('rGraph'); const ro = new ResizeObserver(() => drawGraph()); ro.observe(G);
    G.addEventListener('click', e => { if (!R) return; const b = G.getBoundingClientRect(); go(Math.round((e.clientX - b.left) / b.width * (R.fens.length - 1))); });
    document.addEventListener('keydown', e => {
      if (App.cur !== 'review' || !R || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'ArrowLeft') { go(R.idx - 1); e.preventDefault(); } if (e.key === 'ArrowRight') { go(R.idx + 1); e.preventDefault(); }
    });
  }

  function show(arg){
    if (arg && (arg.id || arg.pgn)) load(arg);
    if (arg && arg.back != null && R) R.idx = Math.min(arg.back, R.fens.length - 1);
    if (R && !R.done && R.paused) { R.paused = false; analyse('resume'); }
    $('rEmpty').classList.toggle('hid', !!R); $('rMain').classList.toggle('hid', !R);
    if (!R) {
      const gs = Store.games.slice(0, 8);
      $('rRecent').innerHTML = gs.length ? `<table class="t">${gs.map(g => `<tr class="click" data-id="${g.id}"><td>${esc(g.white)} vs ${esc(g.black)}</td><td>${esc(g.result)}</td><td class="note">${fmtDate(g.ts)}</td></tr>`).join('')}</table>` : '<p class="note">No games yet.</p>';
      $('rRecent').onclick = e => { const tr = e.target.closest('tr[data-id]'); if (tr) App.go('review', {id: tr.dataset.id}); };
      return;
    }
    render();
  }

  function sideOf(hd){
    const u = (Store.p.username || '').toLowerCase(); if (!u) return null;
    if ((hd.White || '').toLowerCase() === u) return 'w'; if ((hd.Black || '').toLowerCase() === u) return 'b'; return null;
  }
  function load(arg){
    const g = arg.id ? Store.games.find(x => x.id === arg.id) : null; const pgn = g ? g.pgn : arg.pgn;
    const c = new Chess(); try { c.loadPgn(pgn); } catch (e) { toast('Could not read that game'); return; }
    const hist = c.history({verbose: true}); if (!hist.length) { toast('That game has no moves'); return; }
    const hd = c.getHeaders();
    R = {gid: g ? g.id : null, pgn, hd, moves: hist.map(m => ({san: m.san, from: m.from, to: m.to, uci: m.lan, lan: m.lan, color: m.color, piece: m.piece, captured: m.captured, promotion: m.promotion, flags: m.flags})),
      fens: [hist[0].before, ...hist.map(m => m.after)], ev: [], cls: [], loss: [], idx: hist.length, done: false,
      you: g && g.you ? g.you : sideOf(hd)};
    retry = null; showNext = false; $('rBest').textContent = 'Show best move';
    board.set(R.fens[R.idx], {orient: R.you === 'b' ? 'b' : 'w'});
    if (g && g.an && g.an.ev && g.an.ev.length === R.fens.length) { R.ev = g.an.ev; R.cls = g.an.cls; R.loss = g.an.loss; R.done = true; $('rDepth').value = g.an.d || 'std'; }
    else analyse();
  }

  async function analyse(force){
    const g = ++rgen; R.done = false; if (force !== 'resume') { R.ev = []; R.cls = []; R.loss = []; } render();
    await Book.load(); if (g !== rgen) return;
    const E = AnaEng(); E.stop(); const o = DEPTH[$('rDepth').value]; R.why = [];
    E.ready.then(() => { $('rEng').textContent = engineLabel(E); });
    $('rProgTxt').textContent = 'Starting the engine…';
    for (let i = 0; i < R.fens.length; i++) {
      if (R.ev[i]) continue;
      const c = new Chess(R.fens[i]);
      const r = c.isGameOver() ? null : await E.search(R.fens[i], {depth: o.depth, mt: o.mt, multipv: 2});
      if (g !== rgen) return;
      const e = evalFromSearch(R.fens[i], r);
      R.ev[i] = {wp: +e.wp.toFixed(1), txt: e.txt, best: e.best || null, pv: (e.pv || []).slice(0, 10), w2: e.lines && e.lines[1] ? +lineWp(e.lines[1]).toFixed(1) : null, w1: e.lines && e.lines[0] ? +lineWp(e.lines[0]).toFixed(1) : null};
      if (i > 0) classify(i - 1);
      $('rBar').style.width = (100 * (i + 1) / R.fens.length) + '%';
      $('rProgTxt').textContent = `Analysing position ${i + 1} of ${R.fens.length}…`;
      if (App.cur === 'review' && (i % 3 === 2 || i === R.fens.length - 1)) render();
    }
    R.done = true;
    const gm = R.gid && Store.games.find(x => x.id === R.gid);
    if (gm) { gm.an = {d: $('rDepth').value, ev: R.ev, cls: R.cls, loss: R.loss}; gm.acc = {w: accuracy('w'), b: accuracy('b')}; gm.counts = counts(); Store.updateGame(gm); }
    render();
  }
  function classify(k){
    const m = R.moves[k], a = R.ev[k], b = R.ev[k + 1]; const me = m.color === 'w' ? x => x : x => 100 - x;
    const before = me(a.wp), after = me(b.wp), loss = Math.max(0, before - after); R.loss[k] = loss;
    let c;
    const bookSoFar = k === 0 || R.cls[k - 1] === 'book';
    if (bookSoFar && k < 30 && Book.inBook(R.fens[k + 1])) c = 'book';
    else if (a.best && m.uci === a.best) c = a.w2 != null && (me(a.w1) - me(a.w2)) >= 18 && before < 90 && before > 10 ? 'great' : 'best';
    else c = loss < 2 ? 'excellent' : loss < 5 ? 'good' : loss < 10 ? 'inaccuracy' : loss < 20 ? 'mistake' : 'blunder';
    if (k > 0 && ['mistake', 'blunder'].includes(c) && ['mistake', 'blunder'].includes(R.cls[k - 1]) && loss < 30) c = 'miss';
    R.cls[k] = c;
  }
  const moveAcc = l => Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * l) - 3.1669));
  function accuracy(col, filter){
    const xs = []; R.loss.forEach((l, k) => { if (l != null && R.moves[k].color === col && R.cls[k] !== 'book' && (!filter || filter(k))) xs.push(moveAcc(l)); });
    if (!xs.length) return null;
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length, harm = xs.length / xs.reduce((a, b) => a + 1 / Math.max(b, 1), 0);
    return +((mean + harm) / 2).toFixed(1);
  }
  function counts(){ const o = {w: {}, b: {}}; R.cls.forEach((c, k) => { if (c) { const s = R.moves[k].color; o[s][c] = (o[s][c] || 0) + 1; } }); return o; }
  function phaseOf(k){ if (k < 20 || R.cls[k] === 'book') return 'Opening'; return pieceMaterial(new Chess(R.fens[k])) <= 26 ? 'Endgame' : 'Middlegame'; }

  function go(k){ if (!R) return; const old = R.idx; R.idx = Math.max(0, Math.min(R.fens.length - 1, k));
    if (R.idx === old + 1) { const c = new Chess(R.fens[old]); try { Sound.forMove(c.move(R.moves[old].san), c); } catch (e) {} } else if (R.idx !== old) Sound.play('click'); if (retry) { retry = null; $('rRetryBar').classList.add('hid'); } render(); }

  function render(){
    if (!R || App.cur !== 'review') return;
    $('rEmpty').classList.add('hid'); $('rMain').classList.remove('hid');
    const hd = R.hd, wn = hd.White || 'White', bn = hd.Black || 'Black';
    $('rTitle').textContent = `${wn} vs ${bn}`;
    const op = Book.nameFor(R.fens.slice(1));
    $('rSub').textContent = [hd.Result && hd.Result !== '*' ? hd.Result : '', hd.Termination || '', op ? `${op.eco} ${op.name}` : '', hd.Date && hd.Date !== '????.??.??' ? hd.Date : ''].filter(Boolean).join(' · ');
    $('rProg').classList.toggle('hid', R.done); $('rWn').textContent = wn; $('rBn').textContent = bn;
    const aw = accuracy('w'), ab = accuracy('b'); $('rAw').textContent = aw ?? '–'; $('rAb').textContent = ab ?? '–';
    const ph = ['Opening', 'Middlegame', 'Endgame'].map(p => [p, accuracy('w', k => phaseOf(k) === p), accuracy('b', k => phaseOf(k) === p)]).filter(r => r[1] != null || r[2] != null);
    $('rPhase').innerHTML = ph.length ? `<tr><th>Phase</th><th>White</th><th>Black</th></tr>` + ph.map(r => `<tr><td>${r[0]}</td><td>${r[1] ?? '–'}</td><td>${r[2] ?? '–'}</td></tr>`).join('') : '';
    const i = R.idx, fen = retry ? R.fens[retry.list[retry.at]] : R.fens[i];
    const m = i > 0 ? R.moves[i - 1] : null, cls = i > 0 ? R.cls[i - 1] : null, prev = i > 0 ? R.ev[i - 1] : null, ev = R.ev[i];
    if (retry) renderRetry();
    else {
      const arrows = [];
      if (m && cls && prev && prev.best && !['best', 'great', 'book'].includes(cls)) arrows.push([prev.best.slice(0, 2), prev.best.slice(2, 4), '#10B981']);
      if (showNext && ev && ev.best) arrows.push([ev.best.slice(0, 2), ev.best.slice(2, 4), '#6366F1']);
      board.set(fen, {last: m ? [m.from, m.to] : null, arrows, badge: m && cls ? {sq: m.to, cls} : null});
      board.setEval(ev || {wp: 50, txt: '…'});
      coach(m, cls, prev, ev, fen, wn, bn);
    }
    strips(wn, bn, fen);
    const cn = counts();
    $('rCnt').innerHTML = `<tr><th>${esc(wn)}</th><th></th><th style="text-align:right">${esc(bn)}</th></tr>` + CLS_ORDER.map(c => `<tr><td>${cn.w[c] || 0}</td><td><span class="ic" style="background:${CLS[c].c}">${CLS[c].i}</span> ${CLS[c].t}</td><td style="text-align:right">${cn.b[c] || 0}</td></tr>`).join('');
    const km = R.cls.map((c, k) => ({c, k, l: R.loss[k] || 0})).filter(x => ['blunder', 'mistake', 'miss'].includes(x.c)).sort((a, b) => b.l - a.l).slice(0, 6).sort((a, b) => a.k - b.k);
    $('rKey').innerHTML = km.length ? km.map(x => { const mv = R.moves[x.k]; return `<button class="km" data-ply="${x.k + 1}"><span class="ic" style="background:${CLS[x.c].c}">${CLS[x.c].i}</span><b>${Math.floor(x.k / 2) + 1}${mv.color === 'w' ? '.' : '…'} ${esc(mv.san)}</b><span class="note">${mv.color === 'w' ? esc(wn) : esc(bn)} · ${CLS[x.c].t.toLowerCase()}, lost ${Math.round(x.l)}% winning chances</span></button>`; }).join('') : `<p class="note">${R.done ? 'No big mistakes in this game. Clean play!' : 'Appears when the review finishes.'}</p>`;
    const mine = myMistakes(); $('rRetry').disabled = !R.done || !mine.length; $('rRetry').textContent = mine.length ? `Retry my mistakes (${mine.length})` : 'Retry my mistakes';
    const rm = $('rMoves'); rm.innerHTML = moveTable(R.moves.map(x => x.san), retry ? -1 : i, R.cls);
    const cur = rm.querySelector('.cur'); if (cur) rm.scrollTop = cur.offsetTop - rm.clientHeight / 2;
    drawGraph(); story(wn, bn);
  }
  /* ---- game story: summary of key moments and your patterns ---- */
  function story(wn, bn){
    const el = $('rStory'); if (!R.done) { el.classList.add('hid'); return; }
    el.classList.remove('hid');
    const n = k => `${Math.floor(k / 2) + 1}${R.moves[k].color === 'w' ? '.' : '…'} ${esc(R.moves[k].san)}`;
    const name = col => col === 'w' ? esc(wn) : esc(bn);
    const lead = wp => wp >= 65 ? 'w' : wp <= 35 ? 'b' : null;
    const pts = []; let cur = null, bookEnd = R.cls.findIndex(c => c !== 'book');
    const op = Book.nameFor(R.fens.slice(1));
    if (op) pts.push(`<li>The game opened with the <b>${esc(op.name)}</b>${bookEnd > 0 ? ` and left known theory at move ${n(bookEnd)}` : ''}.</li>`);
    for (let k = 1; k < R.ev.length; k++) {
      const l = lead(R.ev[k].wp); if (l === cur || !l) { if (l) cur = l; continue; }
      const mk = k - 1, c = R.cls[mk];
      if (cur && l !== cur) pts.push(`<li><button class="link" data-ply="${k}">${n(mk)}</button> turned the game: ${name(l)} took over${['mistake', 'blunder', 'miss'].includes(c) ? ` after ${name(R.moves[mk].color)}'s ${CLS[c].t.toLowerCase()}` : ''}.</li>`);
      else if (!cur) pts.push(`<li><button class="link" data-ply="${k}">${n(mk)}</button>: ${name(l)} got a clear advantage${['mistake', 'blunder', 'miss', 'inaccuracy'].includes(c) && R.moves[mk].color !== l ? ` after ${name(R.moves[mk].color)}'s ${CLS[c].t.toLowerCase()}` : ''}.</li>`);
      cur = l;
    }
    const worst = col => { let b = -1; R.loss.forEach((l, k) => { if (R.moves[k].color === col && R.cls[k] !== 'book' && (b < 0 || l > R.loss[b])) b = k; }); return b >= 0 && R.loss[b] >= 10 ? b : -1; };
    const big = ['w', 'b'].map(col => { const k = worst(col); if (k < 0) return ''; const w = why(k); return `<li><b>${name(col)}'s biggest slip:</b> <button class="link" data-ply="${k + 1}">${n(k)}</button> (lost ${Math.round(R.loss[k])}% winning chances). ${w && w.lines[0] ? w.lines[0] : ''}</li>`; }).join('');
    const res = R.hd.Result, fin = R.ev[R.ev.length - 1].wp;
    const verdict = res === '1-0' || res === '0-1' ? `${res === '1-0' ? esc(wn) : esc(bn)} won${R.hd.Termination ? ` (${esc(R.hd.Termination.replace(/^.* won /, ''))})` : ''}.` : res === '1/2-1/2' ? 'The game was drawn.' : '';
    const fair = (res === '1-0' && fin < 35) || (res === '0-1' && fin > 65) ? ' The final position was actually better for the loser: the result came from the clock or a resignation.' : '';
    // your recurring problems
    const side = R.you; const tally = {};
    R.cls.forEach((c, k) => { if (!side || R.moves[k].color === side) { const w = why(k); if (w) w.tags.forEach(t => tally[t] = (tally[t] || 0) + 1); } });
    const top = Object.entries(tally).filter(([t]) => Explain.TAGTXT[t]).sort((a, b) => b[1] - a[1]).slice(0, 3);
    el.innerHTML = `<h3>Game summary</h3><ul class="story">${pts.join('')}${big}</ul><p>${verdict}${fair}</p>` +
      (top.length ? `<h3 style="margin-top:8px">${side ? 'What to work on' : 'Patterns in this game'}</h3><div style="display:grid;gap:6px">${top.map(([t, c]) => `<div class="row" style="justify-content:space-between"><span>${Explain.TAGTXT[t][0]} <span class="pill">${c}×</span></span><button class="sm ghost" data-lesson="${Explain.TAGTXT[t][1]}">Lesson ${Explain.TAGTXT[t][1]}</button></div>`).join('')}</div>` : '');
  }
  function strips(wn, bn, fen){
    const mat = material(new Chess(fen));
    const s = (col, n) => `${avatar(n, col === 'w' ? '#CBD5E1' : '#1E1B2E')}<span>${esc(n)}${R.you === col ? ' <span class="pill">you</span>' : ''}</span><span class="cap">${(col === 'w' ? mat : -mat) > 0 ? '+' + Math.abs(mat) : ''}</span>`;
    const top = board.orient === 'w' ? 'b' : 'w';
    $('rTop').innerHTML = s(top, top === 'w' ? wn : bn); $('rBot').innerHTML = s(board.orient, board.orient === 'w' ? wn : bn);
    $('rTop').querySelector('.av').style.color = top === 'w' ? '#0F172A' : '#fff'; $('rBot').querySelector('.av').style.color = board.orient === 'w' ? '#0F172A' : '#fff';
  }
  function coach(m, cls, prev, ev, fen, wn, bn){
    const co = $('rCoach'); co.style.borderLeftColor = 'var(--ind)';
    if (!m) { co.innerHTML = `<div class="hd">Starting position</div><p>Step through with the arrows or ← → keys. A green arrow shows the move the engine preferred.</p>`; return; }
    if (!cls) { co.innerHTML = `<div class="hd">${esc(m.san)}</div><p>Still analysing this move…</p>`; return; }
    const k = CLS[cls], who = m.color === 'w' ? wn : bn; co.style.borderLeftColor = k.c;
    const bestSan = prev.best ? uciToSan(R.fens[R.idx - 1], [prev.best], 1)[0] : null;
    let p = '';
    if (cls === 'book') { const op = Book.nameFor(R.fens.slice(1, R.idx + 1)); p = `A known opening move${op ? ': ' + esc(op.name) : ''}.`; }
    else if (cls === 'great') p = 'The only good move. Everything else was clearly worse.';
    else if (cls === 'best') p = "The engine's top choice.";
    else if (cls === 'miss') p = `Your opponent had just slipped, and this move let the chance go. ${bestSan ? `<b>${esc(bestSan)}</b> would have punished it.` : ''}`;
    else if (bestSan) p = `Better was <b>${esc(bestSan)}</b>.`;
    if (['inaccuracy', 'mistake', 'blunder', 'miss'].includes(cls) && ev && ev.best) {
      const reply = uciToSan(fen, [ev.best], 1)[0];
      if (reply) p += ` Now the best reply is <b>${esc(reply)}</b>` + (/#/.test(reply) ? ', which is checkmate.' : /x/.test(reply) ? ', which wins material.' : /\+/.test(reply) ? ', with check.' : '.');
    }
    if (prev.pv && prev.pv.length > 1 && !['best', 'great', 'book'].includes(cls)) { const line = uciToSan(R.fens[R.idx - 1], prev.pv, 5); if (line.length > 1) p += `<br><span class="note">Engine line: ${esc(line.join(' '))}</span>`; }
    const w = why(R.idx - 1); const wh = w && w.lines.length ? `<div class="why"><b>Why?</b><ul>${w.lines.map(x => `<li>${x}</li>`).join('')}</ul>${Explain.linkHtml(w.links)}</div>` : '';
    co.innerHTML = `<div class="hd"><span class="ic" style="background:${k.c}">${k.i}</span>${esc(m.san)} · ${k.t}</div><p class="note">${esc(who)} · eval ${esc(ev ? ev.txt : '')}</p><p>${p}</p>${wh}`;
  }
  function drawGraph(){
    const G = $('rGraph'); if (!R || !G.clientWidth) return;
    const W = G.clientWidth, H = G.clientHeight || 110; G.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const n = R.fens.length - 1 || 1, X = k => k / n * W, Y = wp => H - wp / 100 * H;
    const pts = R.ev.map((e, k) => e ? [X(k), Y(e.wp)] : null).filter(Boolean);
    let s = `<line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" stroke="#6366F1" stroke-opacity=".6" stroke-dasharray="4 4"/>`;
    if (pts.length) s += `<path d="M0,${H} ${pts.map(p => 'L' + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')} L${pts[pts.length - 1][0].toFixed(1)},${H} Z" fill="#F8FAFC"/>`;
    R.cls.forEach((c, k) => { if (['mistake', 'blunder', 'miss', 'inaccuracy'].includes(c) && R.ev[k + 1]) s += `<circle cx="${X(k + 1)}" cy="${Y(R.ev[k + 1].wp)}" r="${c === 'inaccuracy' ? 3 : 4.5}" fill="${CLS[c].c}" stroke="#1E1B2E"/>`; });
    s += `<line x1="${X(R.idx)}" y1="0" x2="${X(R.idx)}" y2="${H}" stroke="#F59E0B" stroke-width="2"/>`;
    G.innerHTML = s;
  }

  /* ---- retry mistakes ---- */
  function myMistakes(){
    if (!R || !R.done) return [];
    const side = R.you; return R.cls.map((c, k) => k).filter(k => ['inaccuracy', 'mistake', 'blunder', 'miss'].includes(R.cls[k]) && (!side || R.moves[k].color === side));
  }
  function startRetry(){
    const list = myMistakes(); if (!list.length) return;
    retry = {list, at: 0, tries: 0, solved: false, msg: ''}; board.set(R.fens[list[0]], {orient: R.moves[list[0]].color}); render(); window.scrollTo({top: 0, behavior: 'smooth'});
  }
  function renderRetry(){
    const k = retry.list[retry.at], m = R.moves[k], ev = R.ev[k];
    const marks = retry.solved && retry.good ? [[retry.good.from, 'good'], [retry.good.to, 'good']] : retry.bad ? [[retry.bad.from, 'badsq'], [retry.bad.to, 'badsq']] : [];
    const arrows = retry.answer && ev.best ? [[ev.best.slice(0, 2), ev.best.slice(2, 4), '#10B981']] : [];
    board.opts = {marks, arrows, last: k > 0 ? [R.moves[k - 1].from, R.moves[k - 1].to] : null}; board.fen = retry.fen || R.fens[k]; board.draw(); board.setEval(null);
    const co = $('rCoach'); co.style.borderLeftColor = 'var(--amb)';
    co.innerHTML = `<div class="hd">Retry ${retry.at + 1} of ${retry.list.length}</div><p>In the game, ${m.color === 'w' ? 'White' : 'Black'} played <b>${esc(m.san)}</b> (${CLS[R.cls[k]].t.toLowerCase()}). Find a better move.</p><p>${retry.msg}</p>`;
    const bar = $('rRetryBar'); bar.classList.remove('hid');
    bar.innerHTML = `<button id="rtAns">Show answer</button><button class="pri" id="rtNext">${retry.at + 1 < retry.list.length ? 'Next' : 'Finish'}</button><button id="rtExit">Exit</button>`;
    bar.querySelector('#rtAns').onclick = () => { retry.answer = true; retry.solved = true; retry.msg = `The engine's move was <b>${esc(uciToSan(R.fens[k], [ev.best], 1)[0] || '')}</b>.`; renderRetry(); };
    bar.querySelector('#rtNext').onclick = () => { if (retry.at + 1 >= retry.list.length) { toast(`Done: ${retry.ok || 0} of ${retry.list.length} found`); retry = null; $('rRetryBar').classList.add('hid'); render(); return; }
      retry = {...retry, at: retry.at + 1, tries: 0, solved: false, msg: '', answer: false, good: null, bad: null, fen: null}; board.orient = R.moves[retry.list[retry.at]].color; renderRetry(); };
    bar.querySelector('#rtExit').onclick = () => { retry = null; bar.classList.add('hid'); render(); };
  }
  async function retryMove(mv){
    const k = retry.list[retry.at], fen0 = R.fens[k], ev = R.ev[k], c = new Chess(fen0);
    let mm; try { mm = c.move(mv); } catch (e) { renderRetry(); return; }
    retry.fen = c.fen(); retry.msg = 'Checking…'; retry.bad = null; renderRetry();
    const me = R.moves[k].color === 'w' ? x => x : x => 100 - x;
    let ok = mm.lan === ev.best || c.isCheckmate(), info = '';
    if (!ok) { const r = await AnaEng().search(c.fen(), {depth: 12}); const e2 = evalFromSearch(c.fen(), r); const loss = me(ev.wp) - me(e2.wp); ok = loss < 4; info = e2.txt; }
    if (!retry) return;
    Sound.play(ok ? 'right' : 'wrong');
    if (ok) { retry.solved = true; retry.good = mm; retry.ok = (retry.ok || 0) + 1; retry.msg = `<b class="up">${esc(mm.san)} works!</b> ${mm.lan === ev.best ? "That's the engine's top move." : 'Nearly as strong as the top move.'}`; }
    else { retry.tries++; retry.bad = mm; retry.fen = null; retry.msg = `<b class="down">${esc(mm.san)} isn't it</b> (eval after it: ${esc(info)}). Try again${retry.tries >= 2 ? ', or show the answer' : ''}.`; }
    renderRetry();
  }

  // the analysis board may share the engine: pause the review while it is open
  return {init, show, leave(){ }, pause(){ if (R && !R.done) { rgen++; R.paused = true; } }};
})());
