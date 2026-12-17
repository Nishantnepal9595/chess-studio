/* Learn: drills linked to the course book's lessons, endgame drills vs the engine */
const MODULES = [
  {n: 0, t: 'Foundations', c: '#6366F1'}, {n: 1, t: 'The opening', c: '#10B981'}, {n: 2, t: 'Tactics', c: '#E11D48'},
  {n: 3, t: 'The middlegame', c: '#3B82F6'}, {n: 4, t: 'The endgame', c: '#F59E0B'}, {n: 5, t: 'Putting it together', c: '#8B5CF6'}];
const pz = (themes, max, n = 10, pass = 7) => ({type: 'puzzles', themes, max, n, pass});
const LESSONS = [
  ['0.1', 'Principles are maps, calculation is the road', 'Calculation warm-up: short tactics', pz(['oneMove', 'short'], 900)],
  ['0.2', 'Piece values, and when they lie', 'Grab the free or trapped piece', pz(['hangingPiece', 'trappedPiece'], 1000)],
  ['0.3', 'Checks, captures, threats: the forcing-move scan', 'Forcing moves: mates and free material', pz(['mateIn1', 'hangingPiece', 'fork'], 900)],
  ['1.1', 'Fight for the center', 'Opening trainer: Italian Game as White', {type: 'opening', rep: 0}],
  ['1.2', 'Develop with purpose', 'Opening trainer: London System', {type: 'opening', rep: 1}],
  ['1.3', 'Castle early: king safety', 'Punish a king left in the middle', pz(['exposedKing', 'attackingF2F7'], 1100)],
  ['1.4', "Time: don't move a piece twice", "Opening trainer: Queen's Gambit Declined", {type: 'opening', rep: 2}],
  ['1.5', 'The queen stays home (mostly)', 'Opening traps and early-queen punishments', pz(['opening'], 1100)],
  ['1.6', 'Material vs time: gambits and pawn grabs', 'Attack f2/f7 and punish pawn grabs', pz(['attackingF2F7', 'opening'], 1200)],
  ['1.7', "Pawn moves can't be taken back", 'Opening trainer: Caro-Kann as Black', {type: 'opening', rep: 6}],
  ['1.8', 'Finishing the opening: rooks and a plan', 'Play a rapid game vs Theo, then review it', {type: 'play', bot: 'theo', tc: '10+0'}],
  ['1.9', 'A starter repertoire built on ideas', 'Opening trainer: Scandinavian as Black', {type: 'opening', rep: 5}],
  ['2.1', 'Why tactics happen: loose pieces and exposed kings', 'Spot the hanging piece', pz(['hangingPiece'], 1000, 10, 8)],
  ['2.2', 'The fork (double attack)', 'Fork drill', pz(['fork'], 1200)],
  ['2.3', 'The pin', 'Pin drill', pz(['pin'], 1300)],
  ['2.4', 'The skewer', 'Skewer drill', pz(['skewer'], 1300)],
  ['2.5', 'Discovered attacks and double check', 'Discoveries and double checks', pz(['discoveredAttack', 'doubleCheck', 'discoveredCheck'], 1300)],
  ['2.6', 'Removing and overloading the defender', 'Remove, deflect and overload defenders', pz(['capturingDefender', 'deflection', 'attraction'], 1400)],
  ['2.7', 'Mating patterns you must know', 'Mating patterns', pz(['backRankMate', 'smotheredMate', 'mateIn2', 'anastasiaMate', 'arabianMate', 'hookMate'], 1300)],
  ['2.8', 'Counting exchanges and the in-between move', 'In-between moves and x-rays', pz(['intermezzo', 'xRayAttack'], 1500, 8, 5)],
  ['3.1', 'Piece activity and the worst piece', 'Quiet moves and trapped pieces', pz(['quietMove', 'trappedPiece'], 1500, 8, 5)],
  ['3.2', 'Knights, bishops and outposts', 'Clearance and quiet improving moves', pz(['clearance', 'quietMove'], 1500, 8, 5)],
  ['3.3', 'Pawn structure: strengths and weaknesses', 'Advanced and passed pawns', pz(['advancedPawn'], 1400)],
  ['3.4', 'Open files, the 7th rank and weak squares', 'Back ranks and x-rays on open files', pz(['backRankMate', 'xRayAttack'], 1400)],
  ['3.5', 'Attacking the king', 'King attack drill', pz(['kingsideAttack', 'exposedKing'], 1400)],
  ['3.6', 'Pawn breaks: attack where your pawns point', 'Pawn breaks and promotions', pz(['advancedPawn', 'promotion'], 1400)],
  ['3.7', 'When to trade pieces', 'Pawn endgames after the trades', pz(['pawnEndgame'], 1500, 8, 5)],
  ['3.8', 'Making a plan (and stopping theirs)', 'Play a rapid game vs Rhea, then review it', {type: 'play', bot: 'rhea', tc: '15+10'}],
  ['4.1', 'The king becomes a fighter', 'Mate with king and queen (within 25 moves)', {type: 'endgame', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', goal: 'mate', limit: 25}],
  ['4.2', 'Opposition and key squares', 'Win king and pawn vs king with the opposition', {type: 'endgame', fen: '8/8/8/4k3/8/3K4/4P3/8 w - - 0 1', goal: 'promote', limit: 30}],
  ['4.3', 'Passed pawns must be pushed', 'Promotion puzzles', pz(['promotion', 'advancedPawn'], 1400)],
  ['4.4', 'Rook endgames: activity, Lucena and Philidor', 'Win the Lucena position (build a bridge)', {type: 'endgame', fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', goal: 'promote', limit: 25}],
  ['4.4b', 'Rook endgames: Philidor defence', 'Hold the Philidor draw as Black for 20 moves', {type: 'endgame', fen: '4k3/8/7r/3PK3/8/8/8/R7 b - - 0 1', goal: 'draw', limit: 20}],
  ['4.5', 'Converting an advantage without stalemate', 'Mate with king and rook (within 35 moves)', {type: 'endgame', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', goal: 'mate', limit: 35}],
  ['4.6', "Exceptions: when extra material isn't enough", 'Hold the wrong-bishop draw as Black', {type: 'endgame', fen: '7k/8/8/6KP/2B5/8/8/8 b - - 0 1', goal: 'draw', limit: 20}],
  ['5.1', 'A thinking routine for every move', 'Blunder check: defend and spot threats', pz(['defensiveMove', 'hangingPiece'], 1300)],
  ['5.2', 'How to calculate', 'Longer calculation puzzles', pz(['long', 'veryLong'], 1400, 8, 5)],
  ['5.3', 'When principles collide with reality', 'Sacrifices that break the rules', pz(['sacrifice', 'quietMove'], 1500, 8, 5)],
  ['5.4', 'The clock and the practical game', 'Puzzle Rush, 3 minutes: score 10 or more', {type: 'rush'}],
  ['5.5', 'Learning from your own games', 'Retry the mistakes from your latest game', {type: 'review'}]];

App.reg('learn', (() => {
  let root, board, D = null, gen = 0;
  const done = id => Store.p.drills[id] && Store.p.drills[id].done;

  function init(el){
    root = el;
    el.innerHTML = `<div id="lList"></div><div class="grid2 hid" id="lDrill"><section class="stage"><div class="pl" id="lTop"></div><div id="lBoard"></div></section><aside class="card" id="lPanel"></aside></div>`;
    board = new Board($('lBoard'), {canMove: () => D && !D.over && !D.busy && D.c.turn() === D.side, onMove: m => endMove(m)});
  }
  function show(arg){
    if (arg && arg.lesson) { const l = LESSONS.find(x => x[0] === arg.lesson); if (l) { D = null; return start(l); } }
    if (D) return;
    $('lDrill').classList.add('hid'); $('lList').classList.remove('hid');
    const total = LESSONS.length, n = LESSONS.filter(l => done(l[0])).length;
    let h = `<h1>Course drills</h1><p class="note" style="margin-bottom:16px">Each lesson in <i>The Chess Course: Principles and Exceptions</i> has a drill here. Read the lesson, then pass its drill. ${n} of ${total} passed.</p>
      <div class="bar" style="height:14px;margin-bottom:20px"><i style="width:${100 * n / total}%;background:var(--amb)"></i></div><div class="cols" style="margin-top:0">`;
    for (const M of MODULES) {
      const ls = LESSONS.filter(l => l[0].startsWith(M.n + '.')), dn = ls.filter(l => done(l[0])).length;
      h += `<div class="card"><div class="row" style="justify-content:space-between"><h2 style="color:${M.c}">Module ${M.n} · ${M.t}</h2><span class="pill">${dn}/${ls.length}</span></div><div class="bar"><i style="width:${100 * dn / ls.length}%;background:${M.c}"></i></div>` +
        ls.map(l => { const rec = Store.p.drills[l[0]];
          return `<div class="lesson"><span class="num" style="background:${M.c}">${esc(l[0].replace('b', ''))}</span><div style="flex:1"><b>${esc(l[1])}</b><p class="note">${esc(l[2])}${rec && rec.best != null && l[3].type === 'puzzles' ? ` · best ${rec.best}/${l[3].n}` : ''}</p></div>${done(l[0]) ? '<span class="done" title="Passed">✓</span>' : ''}<button class="sm ${done(l[0]) ? '' : 'pri'}" data-id="${l[0]}">${done(l[0]) ? 'Again' : 'Start'}</button></div>`; }).join('') + '</div>';
    }
    $('lList').innerHTML = h + '</div>';
    $('lList').onclick = e => { const b = e.target.closest('button[data-id]'); if (b) start(LESSONS.find(l => l[0] === b.dataset.id)); };
  }
  function start(l){
    const [id, title, desc, d] = l;
    if (d.type === 'puzzles') return App.go('puzzles', {drill: {id, title: `${id.replace('b', '')} · ${desc}`, themes: d.themes, n: d.n, pass: d.pass, max: d.max}});
    if (d.type === 'opening') { const r = REPERTOIRE[d.rep]; Store.p.drills[id] = {...(Store.p.drills[id] || {}), done: now(), best: null}; Store.touch(); return App.views.openings.train(r[0], r[2].split(' '), r[1]); }
    if (d.type === 'play') { Store.p.drills[id] = {...(Store.p.drills[id] || {}), done: now()}; Store.touch(); return App.views.play.newGame({mode: 'bot', bot: d.bot, tc: d.tc, rated: true}); }
    if (d.type === 'rush') { toast('Score 10 or more in a 3-minute rush'); Store.p.drills[id] = {...(Store.p.drills[id] || {}), pending: true}; Store.save(); return App.go('puzzles'); }
    if (d.type === 'review') { const g = Store.games[0]; if (!g) { toast('Play or import a game first'); return; } Store.p.drills[id] = {...(Store.p.drills[id] || {}), done: now()}; Store.touch(); return App.go('review', {id: g.id}); }
    if (d.type === 'endgame') return startEnd(id, title, desc, d);
  }

  /* ---- endgame drills ---- */
  function startEnd(id, title, desc, d){
    const c = new Chess(d.fen); D = {id, title, desc, d, c, side: c.turn(), n: 0, over: false, busy: false, msg: ''};
    $('lList').classList.add('hid'); $('lDrill').classList.remove('hid'); board.set(c.fen(), {orient: D.side}); board.setEval(null); endPanel(); window.scrollTo(0, 0);
  }
  function goalText(){ const g = D.d.goal; return g === 'mate' ? `Checkmate within ${D.d.limit} moves.` : g === 'promote' ? `Promote your pawn and keep a winning position (${D.d.limit} moves).` : `Don't lose: hold the draw for ${D.d.limit} moves.`; }
  function endPanel(){
    $('lTop').innerHTML = `<b>${esc(D.id.replace('b', ''))} · ${esc(D.desc)}</b>`;
    $('lPanel').innerHTML = `<h2>${esc(D.desc)}</h2><p class="note">Course lesson ${esc(D.id.replace('b', ''))}: ${esc(D.title)}</p><p><b>Goal:</b> ${goalText()} The engine defends at full strength.</p>
      <div class="row" style="justify-content:space-between"><span>Your moves: <b>${D.n}</b> / ${D.d.limit}</span></div><p style="min-height:48px">${D.msg}</p>
      <div class="moves" style="max-height:160px">${moveTable(D.c.history(), D.c.history().length)}</div>
      <div class="row"><button id="eRe">Restart</button><button id="eHint" ${D.over ? 'disabled' : ''}>Hint</button><button id="eBack">Back to drills</button></div>`;
    $('eRe').onclick = () => { gen++; const x = D; startEnd(x.id, x.title, x.desc, x.d); };
    $('eHint').onclick = async () => { const r = await AnaEng().search(D.c.fen(), {depth: 18}); if (r.best && D) board.set(D.c.fen(), {...board.opts, arrows: [[r.best.slice(0, 2), r.best.slice(2, 4), '#6366F1']]}); };
    $('eBack').onclick = () => { gen++; D = null; show(); };
  }
  async function endMove(mv){
    let m; try { m = D.c.move(mv); } catch (e) { board.draw(); return; }
    D.n++; Sound.forMove(m, D.c); board.set(D.c.fen(), {last: [m.from, m.to]}); D.busy = true; endPanel();
    const g = gen, goal = D.d.goal;
    if (D.c.isCheckmate()) return endResult(goal === 'mate' || goal === 'promote', 'Checkmate!');
    if (D.c.isGameOver()) return endResult(goal === 'draw', D.c.isStalemate() ? 'Stalemate: the game is drawn.' : 'The game is drawn.');
    const r = await AnaEng().search(D.c.fen(), {depth: 14}); if (g !== gen || !D) return;
    const ev = evalFromSearch(D.c.fen(), r), myWp = D.side === 'w' ? ev.wp : 100 - ev.wp;
    if (goal === 'draw' && myWp < 15) return endResult(false, `That move loses (eval ${ev.txt}). Restart and try to keep the defensive setup.`);
    if (goal === 'promote' && m.promotion) { if (myWp > 85) return endResult(true, 'Promoted with a winning position!'); return endResult(false, 'You promoted, but the new queen is lost or the position is not winning.'); }
    if (goal === 'promote' && myWp < 60) return endResult(false, `The win slipped away (eval ${ev.txt}). Look again at the opposition and key squares.`);
    if (goal === 'mate' && myWp < 90) return endResult(false, `That gave away the win (eval ${ev.txt}).`);
    if (D.n >= D.d.limit) return endResult(goal === 'draw', goal === 'draw' ? `You held for ${D.d.limit} moves.` : 'Out of moves. Drive the king to the edge faster.');
    // engine reply at full strength
    const rr = await AnaEng().search(D.c.fen(), {depth: 16, mt: 600}); if (g !== gen || !D) return;
    await sleep(250); const em = D.c.move(uciMove(rr.best)); Sound.forMove(em, D.c); board.set(D.c.fen(), {last: [em.from, em.to]});
    D.busy = false;
    if (D.c.isCheckmate()) return endResult(false, 'You were checkmated.');
    if (D.c.isGameOver()) return endResult(goal === 'draw', 'The game is drawn.');
    endPanel();
  }
  function endResult(ok, msg){
    Sound.play(ok ? 'win' : 'lose'); D.over = true; D.busy = false; D.msg = `<b class="${ok ? 'up' : 'down'}">${ok ? 'Drill passed!' : 'Not this time.'}</b> ${esc(msg)}`;
    const rec = Store.p.drills[D.id] || {tries: 0}; rec.tries = (rec.tries || 0) + 1; rec.last = now(); if (ok) rec.done = now(); Store.p.drills[D.id] = rec; Store.touch();
    endPanel();
  }

  return {init, show, leave(){ }};
})());
