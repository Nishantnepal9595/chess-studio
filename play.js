/* Play: rated games vs bots with clocks, or two players on one device */
function customBotAt(r){ const keep = Store.p.settings.play.customElo; Store.p.settings.play.customElo = r; const b = customBot(); Store.p.settings.play.customElo = keep; return b; }
function styleBonus(fen, u, style){
  const c = new Chess(fen); let m; try { m = c.move(uciMove(u)); } catch (e) { return 0; }
  const me = m.color, fwd = me === 'w' ? +m.to[1] - +m.from[1] : +m.from[1] - +m.to[1], deep = me === 'w' ? +m.to[1] >= 5 : +m.to[1] <= 4;
  const ek = findKing(c, me === 'w' ? 'b' : 'w'), dist = ek ? Math.max(Math.abs(ek.charCodeAt(0) - m.to.charCodeAt(0)), Math.abs(+ek[1] - +m.to[1])) : 8;
  if (style === 'attack') return (c.inCheck() ? 35 : 0) + (m.captured ? 15 : 0) + (deep && m.piece !== 'k' ? 12 : 0) + (dist <= 2 ? 15 : 0) + (m.piece === 'p' && fwd > 0 && 'fgh'.includes(m.to[0]) ? 8 : 0);
  if (style === 'solid') return (m.flags.includes('k') || m.flags.includes('q') ? 40 : 0) + (m.captured === 'q' && m.piece === 'q' ? 30 : 0) + (m.captured ? 8 : 0) - (c.inCheck() ? 10 : 0) - (m.piece === 'q' && c.history().length < 16 ? 20 : 0) - (deep && m.piece !== 'p' ? 8 : 0);
  if (style === 'tricky') { const replies = c.moves().length; return (replies < 8 ? 25 : replies < 15 ? 10 : 0) + (c.inCheck() ? 15 : 0) + (m.flags.includes('p') ? 10 : 0) + (!m.captured && fwd > 0 ? 6 : 0); }
  return 0;
}
App.reg('play', (() => {
  const LKEY = 'chess-studio-live';
  let root, board, L = null, gen = 0, tick = null, thinking = false, hint = null;
  const S = () => Store.p.settings.play;
  const LB = () => L && L.bot === 'custom' && L.botR ? customBotAt(L.botR) : bot(L.bot);

  function init(el){
    root = el;
    el.innerHTML = `<div class="grid2">
      <section class="stage">
        <div class="pl" id="pTop"></div><div id="pBoard"></div><div class="pl" id="pBot"></div>
      </section>
      <aside>
        <div class="card" id="pSetup">
          <h2>New game</h2>
          <div class="seg" id="pMode"><button data-v="bot">vs Bot</button><button data-v="local">Friend on this device</button></div>
          <div class="f" id="pBotWrap">Opponent<div class="bots" id="pBots"></div>
            <div id="pCustom" class="hid"><label class="f">Custom strength: <b id="pElo"></b><input type="range" id="pEloR" min="250" max="3000" step="50" style="accent-color:var(--ind)"></label></div>
            <div class="f">Playing style<div class="seg" id="pStyle">${Object.entries(STYLES).map(([k, v]) => `<button data-v="${k}">${v}</button>`).join('')}</div></div></div>
          <div id="pFrom" class="hid note" style="padding:10px 12px;border-radius:12px;background:var(--soft)"></div>
          <div class="f">Time control<div class="tcs" id="pTcs"></div></div>
          <div class="f">Play as<div class="seg" id="pColor"><button data-v="w">White</button><button data-v="r">Random</button><button data-v="b">Black</button></div></div>
          <label class="row hid" id="pFaceWrap" style="font-weight:600;font-size:14px;gap:10px"><input type="checkbox" id="pFace" style="width:22px;height:22px;accent-color:var(--ind)"> Face-to-face <span class="note">(turns the top player's pieces and clock toward them, for playing across a table)</span></label>
          <label class="row" id="pRatedWrap" style="font-weight:600;font-size:14px;gap:10px"><input type="checkbox" id="pRated" style="width:22px;height:22px;accent-color:var(--ind)"> Rated game <span class="note">(no hints or take-backs)</span></label>
          <p class="note" id="pInfo"></p>
          <button class="pri" id="pStart">Play</button>
        </div>
        <div class="card hid" id="pGame">
          <div class="row" style="justify-content:space-between"><h2 id="pTitle"></h2><span class="pill" id="pTc"></span></div>
          <div id="pStatus" style="padding:12px 14px;border-radius:12px;background:var(--soft);font-weight:600"></div>
          <p class="note" id="pOpening"></p>
          <div class="moves" id="pMoves"></div>
          <div class="row hid" id="pAfter"><button class="amb" id="pRev">Review game</button><button class="pri" id="pRe">Rematch</button><button id="pNew">New game</button></div>
          <div class="row" id="pLiveBtns"><button id="pResign">Resign</button><button id="pDraw">Offer draw</button><button id="pAbort">Abort</button></div>
          <div class="row" id="pHelp"><button id="pHint">Hint</button><button id="pUndo">Take back</button></div>
          <div class="row"><button id="pFlip">Flip board</button><button id="pFaceBtn" class="hid">Face-to-face: on</button></div>
        </div>
      </aside></div>`;
    board = new Board($('pBoard'), {canMove: () => L && !L.over && !thinking && (L.mode === 'local' || L.chess.turn() === L.you), onMove: m => human(m)});
    $('pMode').onclick = e => { const b = e.target.closest('button'); if (b) { S().mode = b.dataset.v; Store.save(); setup(); } };
    $('pColor').onclick = e => { const b = e.target.closest('button'); if (b) { S().color = b.dataset.v; Store.save(); setup(); } };
    $('pBots').onclick = e => { const b = e.target.closest('button'); if (b) { S().bot = b.dataset.v; Store.save(); setup(); } };
    $('pTcs').onclick = e => { const b = e.target.closest('button'); if (b) { S().tc = b.dataset.v; Store.save(); setup(); } };
    $('pRated').onchange = e => { S().rated = e.target.checked; Store.save(); setup(); };
    $('pStart').onclick = () => start();
    $('pStyle').onclick = e => { const b = e.target.closest('button'); if (b) { S().style = b.dataset.v; Store.save(); setup(); } };
    $('pEloR').oninput = e => { S().customElo = +e.target.value; $('pElo').textContent = e.target.value; };
    $('pEloR').onchange = () => { Store.save(); setup(); };
    $('pResign').onclick = async () => { if (L && !L.over && await confirmBox('Resign?', 'This counts as a loss.', 'Resign')) finish(L.mode === 'local' ? (L.chess.turn() === 'w' ? '0-1' : '1-0') : (L.you === 'w' ? '0-1' : '1-0'), 'resignation'); };
    $('pAbort').onclick = () => { if (L && L.chess.history().length < 2) { gen++; L = null; saveLive(); setup(); toast('Game aborted'); } };
    $('pDraw').onclick = offerDraw;
    $('pRev').onclick = () => L && L.gameId && App.go('review', {id: L.gameId});
    $('pRe').onclick = () => { if (!L) return; S().color = L.mode === 'bot' ? (L.you === 'w' ? 'b' : 'w') : 'w'; L = null; start(); };
    $('pNew').onclick = () => { L = null; setup(); };
    $('pHint').onclick = showHint;
    $('pUndo').onclick = takeBack;
    $('pFlip').onclick = () => { board.flip(); render(); };
    $('pFace').onchange = e => { S().face = e.target.checked; Store.save(); setup(); };
    $('pFaceBtn').onclick = () => { S().face = S().face === false; Store.save(); render(); };
    try { const s = JSON.parse(localStorage.getItem(LKEY) || 'null'); if (s && !s.over) resume(s); } catch (e) {}
  }

  function setup(){
    const s = S(); s.mode = s.mode || 'bot';
    $('pSetup').classList.toggle('hid', !!L); $('pGame').classList.toggle('hid', !L);
    if (L) return render();
    const r = Store.p.ratings;
    $('pMode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === s.mode));
    $('pFaceWrap').classList.toggle('hid', s.mode !== 'local'); $('pFace').checked = s.face !== false; face();
    $('pBotWrap').classList.toggle('hid', s.mode !== 'bot'); $('pRatedWrap').classList.toggle('hid', s.mode !== 'bot');
    $('pBots').innerHTML = [...BOTS, customBot()].map(b => `<button class="bot" data-v="${b.id}" aria-pressed="${b.id === s.bot}">${avatar(b.n, b.c)}<span>${b.n}<small>${b.r}</small></span></button>`).join('');
    $('pTcs').innerHTML = TCS.map(t => `<button data-v="${t.id}" aria-pressed="${t.id === s.tc}">${tcLabel(t.id)}</button>`).join('');
    $('pColor').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === s.color));
    $('pRated').checked = s.rated !== false && !s.fromFen;
    $('pCustom').classList.toggle('hid', s.bot !== 'custom'); $('pEloR').value = customBot().r; $('pElo').textContent = customBot().r;
    $('pStyle').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === (s.style || 'balanced')));
    $('pFrom').classList.toggle('hid', !s.fromFen); $('pRatedWrap').classList.toggle('hid', s.mode !== 'bot' || !!s.fromFen);
    if (s.fromFen) $('pFrom').innerHTML = `Starting from your analysis position (unrated). <button class="sm ghost" id="pFromX">Use normal start</button>`;
    if (s.fromFen) $('pFromX').onclick = () => { delete S().fromFen; Store.save(); setup(); };
    const tc = TCS.find(t => t.id === s.tc) || TCS[6], B = bot(s.bot), my = r[tc.cat];
    $('pInfo').textContent = s.mode === 'local' ? 'Two players share this board. These games are saved but not rated.'
      : `${B.n}: ${B.d} Your ${CATS[tc.cat]} rating is ${Math.round(my.r)}${my.n < 5 ? ' (provisional)' : ''}.` + (s.rated !== false && !s.fromFen ? ` Win: about +${Math.round(gain(my, B, 1) - my.r)}, lose: about ${Math.round(gain(my, B, 0) - my.r)}.` : ' Unrated: hints and take-backs allowed.');
    const fen = s.fromFen || new Chess().fen(); board.set(fen, {orient: s.color === 'b' ? 'b' : 'w'}); board.setEval(null);
    strips();
  }
  const gain = (my, B, sc) => Glicko.rate(my, {r: B.r, rd: 60}, sc).r;

  function start(){
    const s = S(); const tc = TCS.find(t => t.id === s.tc) || TCS[6];
    const you = s.mode === 'local' ? 'w' : (s.color === 'r' ? (Math.random() < .5 ? 'w' : 'b') : s.color);
    const B = bot(s.bot);
    const from = s.fromFen || null; delete s.fromFen;
    L = {chess: from ? new Chess(from) : new Chess(), mode: s.mode, bot: B.id, botR: B.r, style: s.style || 'balanced', tc: tc.id, cat: tc.cat, inc: tc.i * 1000, timed: tc.b > 0, clocks: {w: tc.b * 1000, b: tc.b * 1000},
      you, rated: s.mode === 'bot' && s.rated !== false && !from, over: null, started: now(), turnStart: now(), ply: 0};
    if (from) { L.chess.setHeader('SetUp', '1'); L.chess.setHeader('FEN', from); }
    const names = pnames(); L.chess.setHeader('White', names.w); L.chess.setHeader('Black', names.b);
    L.chess.setHeader('Date', new Date().toLocaleDateString('en-CA').replace(/-/g, '.')); L.chess.setHeader('TimeControl', tc.id === 'none' ? '-' : `${tc.b}+${tc.i}`);
    gen++; hint = null; board.set(L.chess.fen(), {orient: s.mode === 'local' ? 'w' : you});
    Sound.play('start'); saveLive(); setup(); startTick(); window.scrollTo({top: 0, behavior: 'smooth'});
    if (L.mode === 'bot' && L.chess.turn() !== you) botMove();
  }
  function pnames(){
    if (L.mode === 'local') return {w: 'White', b: 'Black'};
    const B = LB(), me = Store.p.username || 'You';
    const st = L.style && L.style !== 'balanced' ? `, ${STYLES[L.style].toLowerCase()}` : '';
    return L.you === 'w' ? {w: me, b: `${B.n} (bot ${B.r}${st})`} : {w: `${B.n} (bot ${B.r}${st})`, b: me};
  }
  function resume(s){
    const c = new Chess(); try { c.loadPgn(s.pgn); } catch (e) { return; }
    L = {...s, chess: c, turnStart: now()}; delete L.pgn;
    board.set(c.fen(), {orient: L.mode === 'local' ? 'w' : L.you});
    startTick();
  }
  function saveLive(){
    try { if (!L || L.over) localStorage.removeItem(LKEY); else { const {chess, ...rest} = L; localStorage.setItem(LKEY, JSON.stringify({...rest, clocks: liveClocks(), pgn: chess.pgn()})); } } catch (e) {}
  }
  function liveClocks(){ const c = {...L.clocks}; if (L.timed && !L.over && L.chess.history().length >= 1) c[L.chess.turn()] -= now() - L.turnStart; return c; }

  function startTick(){ clearInterval(tick); tick = setInterval(() => { if (!L || L.over) return; drawClocks(); checkFlag(); }, 100); }
  function checkFlag(){
    if (!L.timed || L.chess.history().length < 1) return;
    const c = liveClocks(), t = L.chess.turn();
    if (c[t] <= 0) {
      L.clocks[t] = 0; const other = t === 'w' ? 'b' : 'w';
      finish(canMate(other) ? (other === 'w' ? '1-0' : '0-1') : '1/2-1/2', canMate(other) ? 'timeout' : 'timeout vs insufficient material');
    }
  }
  function canMate(col){ let n = 0, minor = 0; L.chess.board().forEach(r => r.forEach(p => { if (p && p.color === col && p.type !== 'k') { n++; if ('nb'.includes(p.type)) minor++; } })); return !(n === 0 || (n === 1 && minor === 1)); }
  const fmtClock = ms => { ms = Math.max(0, ms); const s = ms / 1000; if (s < 10) return '0:0' + s.toFixed(1); const m = Math.floor(s / 60), r = Math.floor(s % 60); return `${m}:${String(r).padStart(2, '0')}`; };

  function human(m){
    if (!L || L.over) return;
    try { L.chess.move(m); } catch (e) { board.draw(); return; }
    afterMove();
  }
  function afterMove(){
    { const hh = L.chess.history({verbose: true}); Sound.forMove(hh[hh.length - 1], L.chess); }
    const mover = L.chess.turn() === 'w' ? 'b' : 'w';
    if (L.timed && L.chess.history().length > 1) { L.clocks[mover] -= now() - L.turnStart; L.clocks[mover] += L.inc; }
    L.turnStart = now(); hint = null;
    if (L.timed && L.clocks[mover] <= 0) { L.clocks[mover] = 0; }
    const c = L.chess;
    if (c.isCheckmate()) return finish(c.turn() === 'w' ? '0-1' : '1-0', 'checkmate');
    if (c.isStalemate()) return finish('1/2-1/2', 'stalemate');
    if (c.isThreefoldRepetition()) return finish('1/2-1/2', 'repetition');
    if (c.isInsufficientMaterial()) return finish('1/2-1/2', 'insufficient material');
    if (c.isDraw()) return finish('1/2-1/2', '50-move rule');
    saveLive(); render();
    if (L.mode === 'bot' && c.turn() !== L.you) botMove();
  }

  async function botMove(){
    if (thinking) return; const g = gen; thinking = true; render();
    const B = LB(), P = B.L, c = L.chess, fen = c.fen(), t0 = now();
    let mv; const legal = c.moves({verbose: true});
    if (P.rnd && Math.random() < P.rnd) {
      const caps = legal.filter(m => m.captured); const pool = caps.length && Math.random() < .5 ? caps : legal; mv = pool[Math.floor(Math.random() * pool.length)].lan;
    } else {
      let mt = P.mt; if (L.timed && mt) mt = Math.min(mt, Math.max(80, L.clocks[c.turn()] / 40));
      const styled = L.style && L.style !== 'balanced';
      const o = P.elo ? {elo: P.elo, mt} : P.skill != null ? {skill: P.skill, depth: P.d, mt} : {depth: P.d, multipv: P.k};
      if (styled) o.multipv = Math.max(o.multipv || 1, 5);
      const r = await PlayEng.search(fen, o);
      if (g !== gen) return;
      if (styled && r.lines.length > 1) {
        // a style only picks between moves that are nearly as good, so the bot keeps its strength
        const sc = r.lines.map(l => l.mate != null ? (l.mate > 0 ? 1e5 - l.mate : -1e5 - l.mate) : l.cp);
        const win = P.k ? Math.max(40, P.T || 40) : B.r < 1600 ? 45 : B.r < 2200 ? 30 : 18;
        const top = Math.max(...sc); let bi = -1, bs = -1e9;
        r.lines.forEach((l, i) => { if (sc[i] < top - win || !l.pv[0]) return; const v = sc[i] + styleBonus(fen, l.pv[0], L.style) + Math.random() * 6; if (v > bs) { bs = v; bi = i; } });
        mv = bi >= 0 ? r.lines[bi].pv[0] : r.best;
      } else if (P.k && r.lines.length) {
        const sc = r.lines.map(l => l.mate != null ? (l.mate > 0 ? 1e5 - l.mate : -1e5 - l.mate) : l.cp);
        const top = Math.max(...sc), w = sc.map(s => Math.exp(Math.max(-30, (s - top) / P.T)));
        let x = Math.random() * w.reduce((a, b) => a + b, 0), i = 0; while (i < w.length - 1 && (x -= w[i]) > 0) i++;
        mv = r.lines[i].pv[0];
      } else mv = r.best || legal[0].lan;
    }
    // human-like thinking time that scales with the clock
    let want = 500 + Math.random() * 700;
    if (L.timed) { const base = (TCS.find(t => t.id === L.tc) || {b: 600}).b; want = Math.min(L.clocks[c.turn()] / 25, (base / 600) * (900 + Math.random() * 2200)); if (c.history().length < 8) want *= .4; }
    const wait = want - (now() - t0); if (wait > 0) await sleep(wait);
    if (g !== gen || !L || L.over) return;
    thinking = false;
    try { c.move(uciMove(mv)); } catch (e) { console.warn('bad bot move', mv); c.move(legal[0].san); }
    afterMove();
  }

  async function offerDraw(){
    if (!L || L.over) return;
    if (L.mode === 'local') { if (await confirmBox('Agree to a draw?', 'Both players agree to end the game as a draw.', 'Draw')) finish('1/2-1/2', 'agreement'); return; }
    if (L.chess.history().length < 20) { toast(`${LB().n} declines: too early for a draw.`); return; }
    const r = await AnaEng().search(L.chess.fen(), {depth: 10}); const ev = evalFromSearch(L.chess.fen(), r);
    const botWp = L.you === 'w' ? 100 - ev.wp : ev.wp;
    if (botWp < 58) finish('1/2-1/2', 'agreement'); else toast(`${LB().n} declines the draw.`);
  }
  async function showHint(){
    if (!L || L.over || L.rated || L.chess.turn() !== L.you && L.mode === 'bot') return;
    $('pHint').disabled = true; const r = await AnaEng().search(L.chess.fen(), {depth: 14}); $('pHint').disabled = false;
    if (r.best) { hint = r.best; render(); }
  }
  function takeBack(){
    if (!L || L.over || L.rated) return;
    gen++; thinking = false; PlayEng.stop();
    L.chess.undo(); if (L.mode === 'bot' && L.chess.turn() !== L.you && L.chess.history().length) L.chess.undo();
    L.turnStart = now(); hint = null; saveLive(); render();
    if (L.mode === 'bot' && L.chess.turn() !== L.you) botMove();
  }

  function finish(result, reason){
    if (!L || L.over) return;
    gen++; thinking = false; PlayEng.stop();
    L.clocks = liveClocks(); L.over = true; L.result = result; L.reason = reason;
    L.chess.setHeader('Result', result); L.chess.setHeader('Termination', reason);
    const hist = L.chess.history({verbose: true});
    let delta = null, before = null, after = null; const cat = L.cat;
    const myScore = L.mode === 'bot' ? (result === '1/2-1/2' ? .5 : (result === '1-0') === (L.you === 'w') ? 1 : 0) : null;
    if (L.mode === 'bot' && hist.length >= 2) {
      const R = Store.p.ratings[cat];
      if (myScore === 1) R.w++; else if (myScore === 0) R.l++; else R.d++;
      if (L.rated) {
        before = R.r; const nr = Glicko.rate(R, {r: LB().r, rd: 60, vol: .06}, myScore);
        if (!R.hist.length) R.hist.push([L.started, Math.round(before)]);
        Object.assign(R, nr); R.n++; R.best = Math.max(R.best || 0, R.r); R.hist.push([now(), Math.round(R.r)]); if (R.hist.length > 600) R.hist.shift();
        after = R.r; delta = after - before;
      }
    }
    let gameId = null;
    if (hist.length >= 2 || L.mode === 'bot') {
      const fens = hist.map(m => m.after); const op = Book.nameFor(fens);
      const g = {id: 'g' + now(), ts: now(), pgn: L.chess.pgn(), white: L.chess.getHeaders().White, black: L.chess.getHeaders().Black, result, reason, tc: L.tc, cat,
        mode: L.mode, rated: L.rated, you: L.mode === 'bot' ? L.you : null, bot: L.mode === 'bot' ? L.bot : null, oppR: L.mode === 'bot' ? LB().r : null,
        before: before && Math.round(before), after: after && Math.round(after), plies: hist.length, opening: op ? op.name : '', eco: op ? op.eco : '', score: myScore, source: 'app'};
      if (hist.length >= 1) { Store.addGame(g); gameId = g.id; L.gameId = g.id; }
    }
    Store.touch(); saveLive(); render();
    setTimeout(() => Sound.play(result === '1/2-1/2' || myScore === .5 ? 'draw' : L.mode === 'local' || myScore === 1 ? 'win' : 'lose'), 350);
    const title = result === '1/2-1/2' ? 'Draw' : L.mode === 'local' ? (result === '1-0' ? 'White won' : 'Black won') : myScore === 1 ? 'You won!' : `${LB().n} won`;
    modal(`<h2>${title}</h2><p class="note" style="font-size:15px">By ${esc(reason)}.</p>` +
      (delta != null ? `<p style="font-size:18px">${CATS[cat]} rating <b>${Math.round(after)}</b> <span class="${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '+' : ''}${Math.round(delta)}</span></p>` : '') +
      `<div class="row"><button class="amb" id="mRev" ${gameId ? '' : 'disabled'}>Review game</button><button class="pri" id="mRe">Rematch</button></div><button id="mNew">New game</button>`,
      b => {
        b.querySelector('#mRev').onclick = () => { closeModal(); App.go('review', {id: gameId}); };
        b.querySelector('#mRe').onclick = () => { closeModal(); const you = L.you; S().color = L.mode === 'bot' ? (you === 'w' ? 'b' : 'w') : 'w'; L = null; start(); };
        b.querySelector('#mNew').onclick = () => { closeModal(); L = null; setup(); };
      });
  }

  function strips(){
    const top = board.orient === 'w' ? 'b' : 'w', bot_ = board.orient;
    const info = col => {
      if (!L) { const s = S(), B = bot(s.bot); const you = s.color === 'b' ? 'b' : 'w'; if (s.mode === 'local') return {n: col === 'w' ? 'White' : 'Black', r: '', c: '#64748B'};
        return col === you ? {n: Store.p.username || 'You', r: Math.round(Store.p.ratings[(TCS.find(t => t.id === s.tc) || TCS[6]).cat].r), c: '#6366F1'} : {n: B.n, r: B.r, c: B.c}; }
      if (L.mode === 'local') return {n: col === 'w' ? 'White' : 'Black', r: '', c: '#64748B'};
      const B = LB(); return col === L.you ? {n: Store.p.username || 'You', r: Math.round(Store.p.ratings[L.cat].r), c: '#6366F1'} : {n: B.n, r: B.r, c: B.c};
    };
    const mat = L ? material(L.chess) : 0;
    const strip = col => { const i = info(col), d = col === 'w' ? mat : -mat;
      return `${avatar(i.n, i.c)}<span>${esc(i.n)} <span class="note">${i.r}</span></span><span class="cap">${d > 0 ? '+' + d : ''}</span><span class="clock" data-c="${col}"></span>`; };
    $('pTop').innerHTML = strip(top); $('pBot').innerHTML = strip(bot_); drawClocks();
  }
  function drawClocks(){
    root.querySelectorAll('.clock').forEach(el => {
      const col = el.dataset.c;
      if (!L || !L.timed) { const tc = TCS.find(t => t.id === (L ? L.tc : S().tc)); el.classList.toggle('hid', !tc || tc.b === 0); el.textContent = tc && tc.b ? fmtClock(tc.b * 1000) : ''; el.classList.remove('run', 'low'); return; }
      const c = liveClocks(); el.classList.remove('hid'); el.textContent = fmtClock(c[col]);
      const run = !L.over && L.chess.turn() === col && L.chess.history().length >= 1; el.classList.toggle('run', run); el.classList.toggle('low', c[col] < 10000 && run);
      if (run && c[col] < 10000 && c[col] > 0 && (L.mode === 'local' || col === L.you)) { const sec = Math.ceil(c[col] / 1000); if (sec !== L._beep) { L._beep = sec; Sound.play('lowtime'); } }
    });
  }
  function face(){
    const on = !!L && L.mode === 'local' && S().face !== false;
    root.classList.toggle('face', on);
    const fb = $('pFaceBtn'); fb.classList.toggle('hid', !L || L.mode !== 'local'); fb.textContent = 'Face-to-face: ' + (S().face !== false ? 'on' : 'off');
  }
  function render(){
    if (!L) return setup();
    const c = L.chess, h = c.history({verbose: true}), lm = h[h.length - 1];
    board.set(c.fen(), {last: lm ? [lm.from, lm.to] : null, arrows: hint ? [[hint.slice(0, 2), hint.slice(2, 4), '#6366F1']] : []});
    strips(); face();
    const B = LB();
    $('pTitle').textContent = L.mode === 'local' ? 'Two players' : `vs ${B.n} (${B.r})`;
    $('pTc').textContent = (L.rated ? 'Rated · ' : 'Casual · ') + tcLabel(L.tc);
    $('pStatus').textContent = L.over ? `Game over: ${L.result} by ${L.reason}` : thinking ? `${B.n} is thinking…` : (c.turn() === 'w' ? 'White' : 'Black') + ' to move' + (c.inCheck() ? ' (check!)' : '') + (L.mode === 'bot' && c.turn() === L.you ? ' · your move' : '');
    const op = Book.nameFor(h.map(m => m.after)); $('pOpening').textContent = op ? `${op.eco} · ${op.name}` : '';
    const pm = $('pMoves'); pm.innerHTML = moveTable(h.map(m => m.san), h.length); pm.scrollTop = pm.scrollHeight;
    $('pAbort').classList.toggle('hid', h.length >= 2 || !!L.over); $('pResign').disabled = !!L.over; $('pDraw').disabled = !!L.over;
    $('pHelp').classList.toggle('hid', L.rated || L.mode === 'local' && false);
    $('pHint').disabled = !!L.over || thinking; $('pUndo').disabled = !!L.over || !h.length || thinking;
    $('pAfter').classList.toggle('hid', !L.over); $('pLiveBtns').classList.toggle('hid', !!L.over); if (L.over) $('pHelp').classList.add('hid');
    $('pRev').disabled = !L.gameId;
  }

  return {
    init, show(){ if (L && L.over && $('modal').classList.contains('hid')) { /* keep last position visible */ } setup(); },
    newGame(opts){ L = null; Object.assign(S(), opts || {}); Store.save(); App.go('play'); },
    live: () => L
  };
})());
