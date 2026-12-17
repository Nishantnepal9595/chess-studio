/* Puzzles: rated puzzles, themed practice, timed rush, course drills */
const THEME_NAMES = {fork: 'Fork', pin: 'Pin', skewer: 'Skewer', discoveredAttack: 'Discovered attack', doubleCheck: 'Double check', discoveredCheck: 'Discovered check',
  hangingPiece: 'Hanging piece', trappedPiece: 'Trapped piece', deflection: 'Deflection', attraction: 'Attraction', capturingDefender: 'Remove the defender', overloading: 'Overloading',
  interference: 'Interference', clearance: 'Clearance', intermezzo: 'In-between move', xRayAttack: 'X-ray', sacrifice: 'Sacrifice', quietMove: 'Quiet move', defensiveMove: 'Defensive move',
  zugzwang: 'Zugzwang', mateIn1: 'Mate in 1', mateIn2: 'Mate in 2', mateIn3: 'Mate in 3', mateIn4: 'Mate in 4', mateIn5: 'Mate in 5+', backRankMate: 'Back-rank mate', smotheredMate: 'Smothered mate',
  anastasiaMate: "Anastasia's mate", arabianMate: 'Arabian mate', bodenMate: "Boden's mate", hookMate: 'Hook mate', doubleBishopMate: 'Double bishop mate', dovetailMate: 'Dovetail mate',
  operaMate: 'Opera mate', epauletteMate: 'Epaulette mate', pillsburysMate: "Pillsbury's mate", morphysMate: "Morphy's mate", cornerMate: 'Corner mate', triangleMate: 'Triangle mate',
  swallowstailMate: "Swallow's tail mate", vukovicMate: 'Vukovic mate', killBoxMate: 'Kill box mate', blindSwineMate: 'Blind swine mate', balestraMate: 'Balestra mate',
  kingsideAttack: 'Kingside attack', queensideAttack: 'Queenside attack', exposedKing: 'Exposed king', attackingF2F7: 'Attacking f2/f7', advancedPawn: 'Advanced pawn', promotion: 'Promotion',
  underPromotion: 'Underpromotion', enPassant: 'En passant', castling: 'Castling', opening: 'Opening', middlegame: 'Middlegame', endgame: 'Endgame', pawnEndgame: 'Pawn endgame',
  rookEndgame: 'Rook endgame', bishopEndgame: 'Bishop endgame', knightEndgame: 'Knight endgame', queenEndgame: 'Queen endgame', queenRookEndgame: 'Queen and rook endgame',
  oneMove: 'One-move puzzles', short: 'Short (2 moves)', long: 'Long (3 moves)', veryLong: 'Very long', mate: 'Checkmate', crushing: 'Crushing', advantage: 'Advantage', equality: 'Equality',
  collinearMove: 'Collinear move'};
const THEME_GROUPS = [
  ['Motifs', ['fork', 'pin', 'skewer', 'discoveredAttack', 'doubleCheck', 'hangingPiece', 'trappedPiece', 'deflection', 'attraction', 'capturingDefender', 'clearance', 'interference', 'intermezzo', 'xRayAttack', 'sacrifice', 'quietMove', 'defensiveMove', 'zugzwang']],
  ['Checkmates', ['mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'backRankMate', 'smotheredMate', 'anastasiaMate', 'arabianMate', 'bodenMate', 'hookMate', 'doubleBishopMate', 'dovetailMate', 'operaMate', 'epauletteMate', 'pillsburysMate', 'morphysMate', 'cornerMate']],
  ['Phases and goals', ['opening', 'middlegame', 'endgame', 'kingsideAttack', 'queensideAttack', 'exposedKing', 'attackingF2F7', 'advancedPawn', 'promotion', 'underPromotion', 'enPassant', 'castling']],
  ['Endgames', ['pawnEndgame', 'rookEndgame', 'bishopEndgame', 'knightEndgame', 'queenEndgame', 'queenRookEndgame']],
  ['Length', ['oneMove', 'short', 'long', 'veryLong']]];
const themeName = t => THEME_NAMES[t] || t.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase());

App.reg('puzzles', (() => {
  let root, board, mode = 'rated', P = null, theme = null, rush = null, drill = null, rtick = null, busy = false;
  const PZ = () => Store.p.puzzle;

  function init(el){
    root = el;
    el.innerHTML = `<div class="grid2">
      <section class="stage"><div class="pl" id="zTop"></div><div id="zBoard"></div><div class="pl" id="zBot"></div></section>
      <aside class="card">
        <div class="seg" id="zMode"><button data-v="rated">Rated</button><button data-v="rush">Rush</button><button data-v="themes">Themes</button></div>
        <div id="zPanel"></div>
      </aside></div>`;
    board = new Board($('zBoard'), {canMove: () => P && !P.done && !busy && P.c.turn() === P.side, onMove: m => move(m)});
    $('zMode').onclick = e => { const b = e.target.closest('button'); if (!b) return; stopRush(); drill = null; theme = null; mode = b.dataset.v; P = null; show(); };
  }

  async function show(arg){
    if (arg && arg.drill) { stopRush(); drill = {...arg.drill, i: 0, ok: 0}; mode = 'drill'; P = null; }
    if (arg && arg.theme) { stopRush(); drill = null; theme = arg.theme; mode = 'theme'; P = null; }
    $('zMode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === mode || (mode === 'theme' && b.dataset.v === 'themes')));
    if (!PuzzleDB.list) { $('zPanel').innerHTML = '<p>Loading puzzles…</p>'; await PuzzleDB.load(); }
    if (mode === 'themes') return themesPanel();
    if (mode === 'rush' && !rush) return rushStart();
    if (!P) next(); else panel();
  }

  /* ---- picking ---- */
  function pick(target, themes){
    const seen = new Set(PZ().seen.slice(-3000)); if (rush) rush.used.forEach(id => seen.add(id));
    let pool = PuzzleDB.list.filter(p => !seen.has(p.id) && (!themes || themes.some(t => p.themes.includes(t))));
    if (!pool.length) pool = PuzzleDB.list.filter(p => !themes || themes.some(t => p.themes.includes(t)));
    if (!pool.length) return null;
    pool.sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target));
    const k = Math.min(pool.length, rush ? 6 : 25); return pool[Math.floor(Math.random() * k)];
  }
  function next(){
    let pz;
    if (mode === 'rush') pz = pick(rush.target());
    else if (mode === 'drill') pz = pick(Math.max(450, Math.min(PZ().r, drill.max || 3000)), drill.themes);
    else pz = pick(PZ().r, mode === 'theme' ? [theme] : null);
    if (!pz) { $('zPanel').innerHTML = '<p>No puzzles found.</p>'; return; }
    startPuzzle(pz);
  }
  function startPuzzle(pz){
    const c = new Chess(pz.fen); const side = c.turn() === 'w' ? 'b' : 'w';
    P = {pz, c, side, step: 0, failed: false, done: false, hint: false, msg: '', delta: null, wrong: null};
    if (rush) rush.used.push(pz.id);
    board.set(c.fen(), {orient: side}); busy = true; panel();
    setTimeout(() => { if (!P || P.pz !== pz) return; const m = c.move(uciMove(pz.moves[0])); Sound.forMove(m, c); P.step = 1; busy = false; board.set(c.fen(), {last: [m.from, m.to]}); panel(); }, 650);
  }

  /* ---- solving ---- */
  function move(mv){
    const exp = P.pz.moves[P.step]; let m;
    try { m = P.c.move(mv); } catch (e) { board.draw(); return; }
    const correct = m.lan === exp || P.c.isCheckmate();
    if (!correct) {
      P.c.undo(); P.wrong = m; Sound.play('wrong');
      board.set(P.c.fen(), {last: [m.from, m.to], marks: [[m.from, 'badsq'], [m.to, 'badsq']]});
      fail(); return;
    }
    P.step++; board.set(P.c.fen(), {last: [m.from, m.to], marks: [[m.to, 'good']]}); Sound.forMove(m, P.c);
    if (P.step >= P.pz.moves.length || P.c.isCheckmate()) return solved();
    busy = true; panel('Correct, keep going…');
    setTimeout(() => { if (!P) return; const r = P.c.move(uciMove(P.pz.moves[P.step])); Sound.forMove(r, P.c); P.step++; busy = false; board.set(P.c.fen(), {last: [r.from, r.to]}); panel(); }, 450);
  }
  function rate(score){
    const z = PZ(), before = z.r, nr = Glicko.rate(z, {r: P.pz.rating, rd: 80, vol: .06}, score);
    if (!z.hist.length) z.hist.push([now() - 1000, Math.round(before)]);
    Object.assign(z, nr); z.n++; z.best = Math.max(z.best || 0, z.r); z.hist.push([now(), Math.round(z.r)]); if (z.hist.length > 800) z.hist.shift();
    P.delta = z.r - before;
  }
  function record(ok){
    const z = PZ(); z.seen.push(P.pz.id); if (z.seen.length > 4000) z.seen.splice(0, z.seen.length - 4000);
    for (const t of P.pz.themes) { const s = z.themes[t] || (z.themes[t] = [0, 0]); s[1]++; if (ok) s[0]++; }
    z.recent.push([P.pz.id, ok ? 1 : 0, now()]); if (z.recent.length > 300) z.recent.shift();
    if (ok) { z.streak++; z.bestStreak = Math.max(z.bestStreak, z.streak); } else z.streak = 0;
    if (ok) z.w++; else z.l++;
  }
  function fail(){
    if (rush) { rush.strikes++; rush.log.push([P.pz, false]); record(false); Store.touch(); if (rush.strikes >= 3) return rushEnd(); toast('Wrong move'); return next(); }
    if (!P.failed) { P.failed = true; record(false); if (mode === 'rated') rate(0); if (drill) drill.i++; Store.touch(); }
    panel(`<b class="down">That's not it.</b> Try again, or see the solution.`);
  }
  function solved(){
    P.done = true; setTimeout(() => Sound.play('right'), 120);
    if (rush) { rush.score++; rush.log.push([P.pz, true]); record(true); Store.touch(); panel(); setTimeout(() => rush && next(), 350); return; }
    if (!P.failed) { record(true); if (mode === 'rated' && !P.hint) rate(1); if (drill) { drill.i++; drill.ok++; } Store.touch(); }
    panel(`<b class="up">Solved!</b>`);
  }
  function solution(){
    if (!P || P.done) return; if (!P.failed) fail(); busy = true;
    const play = () => { if (!P || P.step >= P.pz.moves.length) { busy = false; if (P) { P.done = true; panel('Solution shown.'); } return; }
      const m = P.c.move(uciMove(P.pz.moves[P.step])); Sound.forMove(m, P.c); P.step++; board.set(P.c.fen(), {last: [m.from, m.to]}); setTimeout(play, 650); };
    play();
  }
  function hintMove(){ if (!P || P.done) return; P.hint = true; const u = P.pz.moves[P.step]; board.set(P.c.fen(), {...board.opts, marks: [[u.slice(0, 2), 'sel']]}); if (mode === 'rated' && !P.failed) { P.failed = true; record(false); rate(0); Store.touch(); } panel('Hint: move the highlighted piece. (Hints count as a miss.)'); }

  /* ---- panel ---- */
  function panel(msg){
    if (msg !== undefined) P.msg = msg;
    const z = PZ(), side = P ? (P.side === 'w' ? 'White' : 'Black') : '';
    $('zTop').innerHTML = ''; $('zBot').innerHTML = P ? `<span class="pill" style="background:${P.side === 'w' ? '#F8FAFC' : '#1E1B2E'};color:${P.side === 'w' ? '#0F172A' : '#fff'};border:1px solid var(--line)">${side} to move</span><span class="note">Find the best move${P.pz.moves.length > 2 ? 's' : ''}</span>` : '';
    let h = '';
    if (mode === 'rush') {
      h = `<div class="row" style="justify-content:space-between"><div><span class="note">Score</span><div class="big">${rush.score}</div></div><div style="text-align:right"><span class="note">${rush.kind === 'surv' ? 'Survival' : rush.kind === 'r3' ? '3 minutes' : '5 minutes'}</span><div class="big" id="zTime">${rush.kind === 'surv' ? '∞' : ''}</div></div></div>
        <div class="strikes">${'✕'.repeat(rush.strikes)}<span style="opacity:.2">${'✕'.repeat(3 - rush.strikes)}</span></div><p class="note">Puzzles get harder as you go. Three wrong moves and the run ends.</p><button id="zQuit">End run</button>`;
    } else {
      const title = mode === 'drill' ? esc(drill.title) : mode === 'theme' ? `${esc(themeName(theme))} <span class="note">· practice</span>` : 'Rated puzzles';
      h = `<h2>${title}</h2>`;
      if (mode === 'drill') h += `<div class="prog"><i style="width:${100 * drill.i / drill.n}%"></i></div><p class="note">Puzzle ${Math.min(drill.i + (P && !P.done && !P.failed ? 1 : 0), drill.n)} of ${drill.n} · ${drill.ok} solved · pass mark ${drill.pass}</p>`;
      h += `<div class="row" style="justify-content:space-between"><div><span class="note">Your puzzle rating</span><div class="big">${Math.round(z.r)}${P && P.delta != null ? ` <span style="font-size:20px" class="${P.delta >= 0 ? 'up' : 'down'}">${P.delta >= 0 ? '+' : ''}${Math.round(P.delta)}</span>` : ''}</div></div><div style="text-align:right"><span class="note">Streak</span><div class="big">${z.streak}</div></div></div>`;
      if (P) h += `<p style="min-height:24px">${P.msg || ''}</p>`;
      if (P && (P.done || P.failed)) h += `<p class="note">Puzzle rated ${P.pz.rating} · ${P.pz.themes.filter(t => THEME_NAMES[t] && !['short', 'long', 'veryLong', 'oneMove', 'crushing', 'advantage', 'middlegame', 'endgame', 'opening', 'mate', 'master', 'masterVsMaster', 'superGM'].includes(t)).map(themeName).join(', ') || 'Mixed'} · <a href="https://lichess.org/training/${esc(P.pz.id)}" target="_blank" rel="noopener">Lichess #${esc(P.pz.id)}</a></p>`;
      const drillDone = drill && drill.i >= drill.n && P && (P.done || P.failed);
      h += `<div class="row">` + (drillDone ? `<button class="amb" id="zDrillEnd">See result</button>` : P && (P.done) ? `<button class="pri" id="zNext">Next puzzle</button>` :
        P && P.failed ? `<button id="zRetry">Retry</button><button id="zSol">Solution</button><button class="pri" id="zNext">Skip</button>` : `<button id="zHint">Hint</button><button id="zSol">Solution</button>`) + `</div>`;
      if (mode === 'theme' || mode === 'drill') h += `<button class="ghost" id="zBack">${mode === 'drill' ? 'Back to Learn' : 'All themes'}</button>`;
    }
    $('zPanel').innerHTML = h;
    const on = (id, f) => { const b = $(id); if (b) b.onclick = f; };
    on('zNext', next); on('zSol', solution); on('zHint', hintMove); on('zQuit', () => rushEnd());
    on('zRetry', () => { P.msg = ''; P.wrong = null; board.set(P.c.fen(), {last: board.opts.last}); panel(); });
    on('zBack', () => { if (mode === 'drill') { drill = null; mode = 'rated'; P = null; App.go('learn'); } else { mode = 'themes'; P = null; show(); } });
    on('zDrillEnd', drillEnd);
  }

  function themesPanel(){
    const z = PZ(), counts = {}; PuzzleDB.list.forEach(p => p.themes.forEach(t => counts[t] = (counts[t] || 0) + 1));
    let h = '<h2>Puzzle themes</h2><p class="note">Practise one idea at a time. Theme practice is unrated.</p>';
    for (const [g, ts] of THEME_GROUPS) {
      h += `<h3>${g}</h3><div class="themes">` + ts.filter(t => counts[t]).map(t => { const s = z.themes[t];
        return `<button class="theme" data-t="${t}">${esc(themeName(t))}<small>${counts[t]} puzzles${s ? ` · you ${Math.round(100 * s[0] / s[1])}% of ${s[1]}` : ''}</small></button>`; }).join('') + '</div>';
    }
    $('zPanel').innerHTML = h; $('zTop').innerHTML = ''; $('zBot').innerHTML = '';
    board.set(new Chess().fen(), {orient: 'w'});
    $('zPanel').onclick = e => { const b = e.target.closest('.theme'); if (b) { theme = b.dataset.t; mode = 'theme'; P = null; $('zPanel').onclick = null; show(); } };
  }

  /* ---- rush ---- */
  function rushStart(){
    const best = Store.p.rush.best;
    $('zPanel').innerHTML = `<h2>Puzzle Rush</h2><p>Solve as many puzzles as you can. They start easy and get harder. Three wrong moves end the run.</p>
      <div style="display:grid;gap:8px">${[['r3', '3 minutes'], ['r5', '5 minutes'], ['surv', 'Survival (no clock)']].map(([k, n]) => `<button class="${k === 'r3' ? 'pri' : ''}" data-k="${k}">${n} <span class="note" style="color:inherit;opacity:.8">· best ${best[k] || 0}</span></button>`).join('')}</div>
      <h3>Recent runs</h3><div>${Store.p.rush.runs.slice(-6).reverse().map(r => `<span class="pill" style="margin:2px">${r.k === 'surv' ? 'Survival' : r.k === 'r3' ? '3 min' : '5 min'}: ${r.s}</span>`).join('') || '<span class="note">None yet.</span>'}</div>`;
    $('zTop').innerHTML = ''; $('zBot').innerHTML = ''; board.set(new Chess().fen(), {orient: 'w'});
    $('zPanel').querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      const k = b.dataset.k; rush = {kind: k, score: 0, strikes: 0, used: [], log: [], end: k === 'surv' ? null : now() + (k === 'r3' ? 180 : 300) * 1000, target(){ return 420 + this.score * 45 + this.strikes * -20; }};
      clearInterval(rtick); rtick = setInterval(() => { if (!rush || !rush.end) return; const left = rush.end - now(); const t = $('zTime'); if (t) t.textContent = `${Math.floor(Math.max(0, left) / 60000)}:${String(Math.floor(Math.max(0, left) / 1000) % 60).padStart(2, '0')}`; if (left <= 0) rushEnd(); }, 200);
      next();
    });
  }
  function stopRush(){ clearInterval(rtick); rush = null; }
  function rushEnd(){
    if (!rush) return; const r = rush; stopRush(); P = null;
    const best = Store.p.rush.best, isBest = r.score > (best[r.kind] || 0); if (isBest) best[r.kind] = r.score;
    const dr = Store.p.drills['5.4']; if (dr && dr.pending && r.kind === 'r3' && r.score >= 10) { dr.done = now(); dr.pending = false; }
    Store.p.rush.runs.push({k: r.kind, s: r.score, ts: now()}); if (Store.p.rush.runs.length > 100) Store.p.rush.runs.shift(); Store.touch();
    modal(`<h2>${r.score} solved</h2><p class="note" style="font-size:15px">${isBest ? 'A new personal best!' : `Your best is ${best[r.kind]}.`} ${r.score ? `Hardest solved: ${Math.max(...r.log.filter(x => x[1]).map(x => x[0].rating))}.` : ''}</p><div class="row"><button class="pri" id="mAgain">Play again</button><button id="mClose">Close</button></div>`,
      b => { b.querySelector('#mAgain').onclick = () => { closeModal(); mode = 'rush'; show(); }; b.querySelector('#mClose').onclick = () => { closeModal(); mode = 'rush'; show(); }; });
  }

  function drillEnd(){
    const d = drill, pass = d.ok >= d.pass;
    if (d.id) { const rec = Store.p.drills[d.id] || {best: 0, tries: 0}; rec.tries++; rec.best = Math.max(rec.best, d.ok); if (pass) rec.done = now(); rec.last = now(); Store.p.drills[d.id] = rec; Store.touch(); }
    modal(`<h2>${pass ? 'Drill passed!' : 'Not yet'}</h2><p class="note" style="font-size:15px">${d.ok} of ${d.n} solved. ${pass ? 'This lesson is marked as done.' : `You need ${d.pass}. Review the lesson in your course book and try again.`}</p><div class="row"><button class="pri" id="mL">Back to Learn</button><button id="mA">Try again</button></div>`,
      b => { b.querySelector('#mL').onclick = () => { closeModal(); drill = null; mode = 'rated'; P = null; App.go('learn'); }; b.querySelector('#mA').onclick = () => { closeModal(); drill = {...d, i: 0, ok: 0}; P = null; next(); }; });
  }

  return {init, show, _p: () => P, leave(){ if (rush) { stopRush(); P = null; } }};
})());
