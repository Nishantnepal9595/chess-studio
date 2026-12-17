/* Analysis board: free play from any position with a live engine (top lines, eval bar) */
App.reg('analysis', (() => {
  let board, A = {line: [], idx: 0, start: new Chess().fen(), game: null, on: true, mpv: 3, depth: 24}, raf = 0, last = null, gen = 0;

  function init(el){
    el.innerHTML = `<div class="grid2">
      <section class="stage">
        <div class="pl" id="aTop"></div><div id="aBoard"></div><div class="pl" id="aBot"></div>
        <div class="navb"><button id="aFirst" aria-label="Start">⏮</button><button id="aPrev" aria-label="Back">◀</button><button id="aNext" aria-label="Forward">▶</button><button id="aLast" aria-label="End">⏭</button><button id="aFlip" aria-label="Flip board">⇅</button></div>
      </section>
      <aside class="card">
        <div class="row" style="justify-content:space-between"><h2>Analysis board</h2><label class="row" style="gap:8px;flex:none"><input type="checkbox" id="aOn" checked style="width:22px;height:22px;accent-color:var(--ind)"> Engine</label></div>
        <p class="note" id="aSrc">Make moves for either side. The engine follows every position.</p>
        <div class="evbig"><b id="aEval">…</b><span class="note" id="aDepth"></span></div>
        <div id="aLines" class="lines"></div>
        <div class="row"><span class="note">Lines</span><div class="seg" id="aMpv">${[1, 3, 5].map(n => `<button data-n="${n}" aria-label="${n} engine line${n > 1 ? 's' : ''}" aria-pressed="${n === 3}">${n}</button>`).join('')}</div>
          <select id="aMax" aria-label="Engine depth limit"><option value="18">Depth 18</option><option value="24" selected>Depth 24</option><option value="32">Depth 32</option><option value="99">No limit</option></select></div>
        <div class="row"><button id="aPlay">Play best move</button><button id="aBack" class="hid">Back to game</button><button id="aReset">Start position</button><button id="aVs">Play this position vs a bot</button></div>
        <div class="moves" id="aMoves"></div>
        <details><summary>Load a position or game</summary>
          <label class="f">FEN or PGN<textarea id="aIn" rows="3" placeholder="Paste a FEN like rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1, or a PGN"></textarea></label>
          <div class="row"><button class="pri" id="aLoad">Load</button><button id="aCopy">Copy FEN</button><button id="aCopyP">Copy moves</button></div></details>
      </aside></div>`;
    board = new Board($('aBoard'), {canMove: () => true, onMove: m => userMove(m)});
    $('aFirst').onclick = () => go(0); $('aPrev').onclick = () => go(A.idx - 1); $('aNext').onclick = () => go(A.idx + 1); $('aLast').onclick = () => go(A.line.length);
    $('aFlip').onclick = () => { board.flip(); draw(); };
    $('aOn').onchange = e => { A.on = e.target.checked; analyse(); };
    $('aMpv').onclick = e => { const b = e.target.closest('button'); if (!b) return; A.mpv = +b.dataset.n; $('aMpv').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); analyse(); };
    $('aMax').onchange = e => { A.depth = +e.target.value; analyse(); };
    $('aPlay').onclick = () => { if (last && last[0] && last[0].pv[0]) playUci([last[0].pv[0]]); };
    $('aReset').onclick = () => { A.start = new Chess().fen(); A.line = []; A.idx = 0; A.game = null; $('aSrc').textContent = 'Make moves for either side. The engine follows every position.'; $('aBack').classList.add('hid'); draw(); };
    $('aVs').onclick = () => { const c = new Chess(fen()); if (c.isGameOver()) { toast('The game is over in this position'); return; } App.views.play.newGame({fromFen: fen(), color: c.turn(), mode: 'bot', }); };
    $('aBack').onclick = () => A.game && App.go('review', {back: A.game.idx});
    $('aLines').addEventListener('click', e => { const b = e.target.closest('[data-l]'); if (!b || !last) return; const ln = last[+b.dataset.l]; if (ln) playUci(ln.pv.slice(0, +b.dataset.n + 1)); });
    $('aMoves').addEventListener('click', e => { const b = e.target.closest('.mvb'); if (b) go(+b.dataset.ply); });
    $('aLoad').onclick = () => load($('aIn').value.trim());
    $('aCopy').onclick = async () => { try { await navigator.clipboard.writeText(fen()); toast('FEN copied'); } catch (e) { toast('Copy was blocked by the browser'); } };
    $('aCopyP').onclick = async () => { const c = new Chess(A.start); A.line.forEach(m => c.move(m.san)); try { await navigator.clipboard.writeText(c.pgn()); toast('Moves copied'); } catch (e) { toast('Copy was blocked by the browser'); } };
    document.addEventListener('keydown', e => {
      if (App.cur !== 'analysis' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'ArrowLeft') { go(A.idx - 1); e.preventDefault(); } if (e.key === 'ArrowRight') { go(A.idx + 1); e.preventDefault(); }
    });
  }
  const fen = () => A.idx ? A.line[A.idx - 1].after : A.start;

  function show(arg){
    if (FullEngine.wanted() && FullEngine.possible()) App.views.review.pause();
    if (arg && arg.fen) {
      if (arg.game) {
        // keep the game's moves up to this point, so you can step back through them
        const g = arg.game; A.game = g; A.start = g.fens[0];
        const c = new Chess(g.fens[0]); A.line = g.moves.map(m => { const mm = c.move(m.san); return {san: mm.san, from: mm.from, to: mm.to, after: c.fen(), mv: mm}; });
        A.idx = g.idx; $('aSrc').textContent = `From ${g.title}. Moves after this point are replaced as soon as you play something different.`; $('aBack').classList.remove('hid');
      } else { A.game = null; A.start = arg.fen; A.line = []; A.idx = 0; $('aBack').classList.add('hid'); }
      if (arg.orient && board.orient !== arg.orient) board.flip();
    }
    draw();
  }
  function load(t){
    if (!t) return;
    try { const c = new Chess(t); A.start = c.fen(); A.line = []; A.idx = 0; }
    catch (e) {
      const c = new Chess(); try { c.loadPgn(t); } catch (e2) { toast("That isn't a FEN or PGN I can read"); return; }
      const h = c.history({verbose: true}); const s = new Chess(h.length ? h[0].before : c.fen()); A.start = s.fen();
      A.line = h.map(m => { const mm = s.move(m.san); return {san: mm.san, from: mm.from, to: mm.to, after: s.fen(), mv: mm}; }); A.idx = A.line.length;
    }
    A.game = null; $('aBack').classList.add('hid'); $('aSrc').textContent = 'Loaded. Make moves for either side.'; draw();
  }
  function userMove(m){
    const c = new Chess(fen()); let mm; try { mm = c.move(m); } catch (e) { draw(); return; }
    Sound.forMove(mm, c);
    const nx = A.line[A.idx];
    if (nx && nx.san === mm.san) A.idx++;
    else { A.line = A.line.slice(0, A.idx); A.line.push({san: mm.san, from: mm.from, to: mm.to, after: c.fen(), mv: mm}); A.idx++; }
    draw();
  }
  function playUci(us){
    for (const u of us) {
      const c = new Chess(fen()); let mm; try { mm = c.move(uciMove(u)); } catch (e) { break; }
      const nx = A.line[A.idx];
      if (nx && nx.san === mm.san) A.idx++; else { A.line = A.line.slice(0, A.idx); A.line.push({san: mm.san, from: mm.from, to: mm.to, after: c.fen(), mv: mm}); A.idx++; }
      if (u === us[us.length - 1]) Sound.forMove(mm, c);
    }
    draw();
  }
  function go(k){ const o = A.idx; A.idx = Math.max(0, Math.min(A.line.length, k)); if (A.idx !== o) { if (A.idx === o + 1) { const c = new Chess(fen()); Sound.forMove(A.line[o].mv, c); } else Sound.play('click'); } draw(); }

  function draw(){
    if (App.cur !== 'analysis') return;
    const f = fen(), m = A.idx ? A.line[A.idx - 1] : null;
    board.set(f, {last: m ? [m.from, m.to] : null});
    const c = new Chess(f), mat = material(c);
    const s = col => `${avatar(col === 'w' ? 'White' : 'Black', col === 'w' ? '#CBD5E1' : '#1E1B2E')}<span>${col === 'w' ? 'White' : 'Black'}${c.turn() === col ? ' <span class="pill">to move</span>' : ''}</span><span class="cap">${(col === 'w' ? mat : -mat) > 0 ? '+' + Math.abs(mat) : ''}</span>`;
    const top = board.orient === 'w' ? 'b' : 'w';
    $('aTop').innerHTML = s(top); $('aBot').innerHTML = s(board.orient);
    $('aTop').querySelector('.av').style.color = top === 'w' ? '#0F172A' : '#fff'; $('aBot').querySelector('.av').style.color = board.orient === 'w' ? '#0F172A' : '#fff';
    const sans = A.line.map(x => x.san), white = new Chess(A.start).turn() === 'w';
    $('aMoves').innerHTML = white ? moveTable(sans, A.idx, []) : `<p class="note">Started from a position with Black to move.</p>` + moveTable(['…', ...sans], A.idx + 1, []).replace(/data-ply="(\d+)"/g, (x, n) => `data-ply="${n - 1}"`);
    const cur = $('aMoves').querySelector('.cur'); if (cur) $('aMoves').scrollTop = cur.offsetTop - $('aMoves').clientHeight / 2;
    analyse();
  }
  async function analyse(){
    const g = ++gen; last = null;
    const f = fen(), c = new Chess(f);
    if (c.isGameOver()) {
      const e = evalFromSearch(f, null); board.setEval(e); $('aEval').textContent = c.isCheckmate() ? 'Checkmate' : 'Draw'; $('aDepth').textContent = ''; $('aLines').innerHTML = ''; LiveEng().halt(); return;
    }
    if (!A.on) { LiveEng().halt(); board.setEval(null); $('aEval').textContent = 'Engine off'; $('aDepth').textContent = ''; $('aLines').innerHTML = ''; return; }
    $('aEval').textContent = '…'; $('aDepth').textContent = 'Starting the engine…'; $('aLines').innerHTML = '';
    const E = LiveEng();
    await E.live(f, A.mpv, (lines, depth) => {
      if (g !== gen) return; last = lines;
      cancelAnimationFrame(raf); raf = requestAnimationFrame(() => render(f, lines, depth, E));
    }, A.depth);
  }
  function render(f, lines, depth, E){
    if (App.cur !== 'analysis' || f !== fen()) return;
    const e = evalFromSearch(f, {lines, best: lines[0] && lines[0].pv[0]});
    board.setEval(e); $('aEval').textContent = e.txt;
    const nps = lines[0] && lines[0].nps ? ` · ${Math.round(lines[0].nps / 1000)}k positions/s` : '';
    $('aDepth').textContent = `Depth ${depth} · ${engineLabel(E)}${nps}`;
    const w = new Chess(f).turn() === 'w' ? 1 : -1, moveNo = +f.split(' ')[5], white = new Chess(f).turn() === 'w';
    $('aLines').innerHTML = lines.map((l, i) => {
      const sans = uciToSan(f, l.pv, 12); let no = moveNo, wt = white;
      const parts = sans.map((s, j) => { const pre = wt ? `${no}.` : j === 0 ? `${no}…` : ''; if (!wt) no++; wt = !wt; return `<button class="lm" data-l="${i}" data-n="${j}">${pre}${esc(s)}</button>`; });
      const sc = evalTxt({cp: l.cp != null ? l.cp * w : null, mate: l.mate != null ? l.mate * w : null});
      const good = (l.mate != null ? l.mate * w > 0 : (l.cp || 0) * w >= 0);
      return `<div class="ln"><span class="sc ${good ? 'w' : 'b'}">${sc}</span><span>${parts.join(' ')}</span></div>`;
    }).join('');
    const arrows = lines.slice(0, 3).map((l, i) => l.pv[0] ? [l.pv[0].slice(0, 2), l.pv[0].slice(2, 4), i === 0 ? '#10B981' : 'rgba(99,102,241,.55)'] : null).filter(Boolean);
    const m = A.idx ? A.line[A.idx - 1] : null;
    board.opts = {...board.opts, arrows, last: m ? [m.from, m.to] : null}; board.draw();
  }
  return {init, show, leave(){ gen++; LiveEng().halt(); }};
})());
