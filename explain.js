/* Explain: plain-language reasons why a move was a mistake, linked to the course lessons */
const Explain = (() => {
  const VAL = {p: 1, n: 3, b: 3, r: 5, q: 9, k: 100};
  const NAME = {p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king'};
  const LESSON = {
    '0.2': 'Piece values', '1.1': 'Fight for the center', '0.3': 'Checks, captures, threats', '1.3': 'Castle early', '1.4': "Don't move a piece twice",
    '1.5': 'The queen stays home', '1.6': 'Material vs time', '1.7': "Pawn moves can't be taken back", '2.1': 'Loose pieces',
    '2.2': 'The fork', '2.3': 'The pin', '2.4': 'The skewer', '2.5': 'Discovered attacks', '2.7': 'Mating patterns',
    '2.8': 'Counting exchanges', '4.1': 'The active king', '4.3': 'Passed pawns', '5.1': 'Blunder check'};
  const sqName = s => s;
  const other = c => c === 'w' ? 'b' : 'w';

  function play(fen, pv, n){
    const c = new Chess(fen); const out = [];
    for (const u of (pv || []).slice(0, n)) { try { out.push(c.move(uciMove(u))); } catch (e) { break; } }
    return {c, moves: out};
  }
  // material for `col` after the line has settled (keep going while captures continue, max 8 plies)
  function settle(fen, pv, col, min = 2){
    const c = new Chess(fen); let n = 0; const start = material(c);
    for (const u of (pv || []).slice(0, 8)) {
      let m; try { m = c.move(uciMove(u)); } catch (e) { break; } n++;
      if (c.isCheckmate()) return {mate: true, by: m.color, n, d: 0};
      const nx = (pv[n] && c.get(pv[n].slice(2, 4))) || null;
      if (n >= min && !nx && !m.captured && !m.promotion) break;
    }
    const d = material(c) - start; return {d: col === 'w' ? d : -d, n};
  }
  function mateIn(fen, pv){
    const c = new Chess(fen);
    for (let i = 0; i < Math.min((pv || []).length, 12); i++) { try { c.move(uciMove(pv[i])); } catch (e) { return 0; } if (c.isCheckmate()) return Math.ceil((i + 1) / 2); }
    return 0;
  }
  const defended = (c, sq, col) => c.attackers(sq, col).length > 0;
  // what the piece on `sq` attacks, as useful targets
  function targets(c, sq){
    const p = c.get(sq); if (!p) return [];
    const out = [];
    c.board().forEach(r => r.forEach(t => {
      if (!t || t.color === p.color) return;
      if (!c.attackers(t.square, p.color).includes(sq)) return;
      const loose = !defended(c, t.square, t.color);
      if (t.type === 'k' || VAL[t.type] > VAL[p.type] || (loose && VAL[t.type] >= 3)) out.push(t);
    }));
    return out;
  }
  const DIRS = {b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]]}; DIRS.q = [...DIRS.b, ...DIRS.r];
  function rays(c, sq){
    const p = c.get(sq); if (!p || !DIRS[p.type]) return null;
    const f0 = sq.charCodeAt(0) - 97, r0 = +sq[1] - 1;
    for (const [df, dr] of DIRS[p.type]) {
      let f = f0 + df, r = r0 + dr, first = null;
      while (f >= 0 && f < 8 && r >= 0 && r < 8) {
        const s = String.fromCharCode(97 + f) + (r + 1), t = c.get(s);
        if (t) {
          if (!first) { if (t.color === p.color) break; first = {...t, square: s}; }
          else {
            if (t.color === p.color) break;
            const second = {...t, square: s};
            if (second.type === 'k' || VAL[second.type] > VAL[first.type]) return {kind: 'pin', a: first, b: second, p};
            if ((first.type === 'k' || VAL[first.type] > VAL[second.type]) && (VAL[second.type] >= 3 || !defended(c, s, second.color))) return {kind: 'skewer', a: first, b: second, p};
            break;
          }
        }
        f += df; r += dr;
      }
    }
    return null;
  }
  // name the tactic in a line: look at the first few moves of the side that starts it
  function tactic(fen, pv){
    const {moves} = play(fen, pv, 5); const c = new Chess(fen);
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i]; c.move(m.san);
      if (i % 2) continue;
      if (m.promotion) return {t: 'promotion', m, txt: `promotes the pawn with <b>${esc(m.san)}</b>`, lesson: '4.3'};
      const ts = targets(c, m.to);
      if (ts.length >= 2 && m.piece !== 'k') return {t: 'fork', m, txt: `<b>${esc(m.san)}</b> forks the ${ts.map(t => NAME[t.type]).join(' and ')}`, lesson: '2.2'};
      const ry = rays(c, m.to);
      if (ry && ry.kind === 'pin' && ry.a.type !== 'p') return {t: 'pin', m, txt: `<b>${esc(m.san)}</b> pins the ${NAME[ry.a.type]} on ${ry.a.square} to the ${NAME[ry.b.type]}`, lesson: '2.3'};
      if (ry && ry.kind === 'skewer') return {t: 'skewer', m, txt: `<b>${esc(m.san)}</b> skewers the ${NAME[ry.a.type]}, winning the ${NAME[ry.b.type]} behind it`, lesson: '2.4'};
      if (m.flags.includes('c') || m.flags.includes('e')) {
        if (i === 0 && !c.attackers(m.to, other(m.color)).length && VAL[m.captured] >= 1) return {t: 'free', m, txt: `<b>${esc(m.san)}</b> simply takes a free ${NAME[m.captured]}`, lesson: '2.1'};
      }
      // discovered attack: a piece behind the mover now attacks something big
      const before = new Chess(fen); // cheap check only on the first move
      if (i === 0) {
        const disc = c.board().flat().filter(t => t && t.color === m.color && t.square !== m.to && DIRS[t.type]).some(t => targets(c, t.square).some(x => x.type === 'k' || VAL[x.type] >= 5) && !targets(before, t.square).some(x => x.type === 'k' || VAL[x.type] >= 5));
        if (disc && c.inCheck() && !c.attackers(findKing(c, other(m.color)), m.color).includes(m.to)) return {t: 'discovered', m, txt: `<b>${esc(m.san)}</b> uncovers a discovered check`, lesson: '2.5'};
      }
    }
    return null;
  }


  /* ---------- why the better move is better ---------- */
  const fenAfter = (fen, uci) => { const c = new Chess(fen); try { const m = c.move(uciMove(uci)); return {c, m}; } catch (e) { return null; } };
  const flip = fen => { const f = fen.split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'; return f.join(' '); };
  // the biggest piece of `col` that the other side can win right now (loose, or attacked by something cheaper)
  function threat(c, col){
    let best = null;
    c.board().forEach(r => r.forEach(t => {
      if (!t || t.color !== col || t.type === 'k') return;
      const att = c.attackers(t.square, other(col)); if (!att.length) return;
      const cheapest = Math.min(...att.map(s => VAL[c.get(s).type]));
      const loose = !defended(c, t.square, col);
      const gain = loose ? VAL[t.type] : VAL[t.type] - cheapest;
      if (gain >= 2 || (loose && VAL[t.type] >= 1 && t.type !== 'p') || (loose && t.type === 'p' && gain >= 1 && false)) {
        if (!best || gain > best.gain) best = {sq: t.square, type: t.type, gain, by: att.sort((a, b) => VAL[c.get(a).type] - VAL[c.get(b).type])[0]};
      }
    }));
    if (best) best.byType = c.get(best.by).type;
    return best;
  }
  function mobility(c, col){ try { const f = c.fen().split(' '); f[1] = col; f[3] = '-'; return new Chess(f.join(' ')).moves().length; } catch (e) { return null; } }
  const CENTER = ['d4', 'e4', 'd5', 'e5'];
  const centerControl = (c, col) => CENTER.reduce((n, s) => n + c.attackers(s, col).length + (c.get(s) && c.get(s).color === col ? 1 : 0), 0);
  function shieldWeakened(c0, m){
    if (m.piece !== 'p') return false;
    const k = findKing(c0, m.color); if (!k) return false;
    const kf = k.charCodeAt(0) - 97; if (kf >= 2 && kf <= 5) return false;     // king not tucked on a wing
    const pf = m.from.charCodeAt(0) - 97; return Math.abs(pf - kf) <= 1;
  }
  function isPassed(c, sq, col){
    const f = sq.charCodeAt(0) - 97, r = +sq[1];
    for (let df = -1; df <= 1; df++) { const ff = f + df; if (ff < 0 || ff > 7) continue;
      for (let rr = 1; rr <= 8; rr++) { if (col === 'w' ? rr <= r : rr >= r) continue; const p = c.get(String.fromCharCode(97 + ff) + rr); if (p && p.type === 'p' && p.color !== col) return false; } }
    return true;
  }
  function better(x, already){
    const out = [], cats = new Set(), links = new Set();
    if (!x.best || x.best === x.move.lan) return {out, cats, links};
    const me = x.move.color, B = fenAfter(x.fen0, x.best), P = fenAfter(x.fen0, x.move.lan);
    if (!B || !P) return {out, cats, links};
    const bm = B.m, bSan = `<b>${esc(bm.san)}</b>`, c0 = new Chess(x.fen0), n = Math.floor(x.ply / 2) + 1;
    // 1) a threat you ignored
    if (!c0.inCheck()) {
      const t0 = threat(c0, me), tP = threat(P.c, me), tB = threat(B.c, me);
      if (t0 && tP && tP.sq === t0.sq && (!tB || tB.gain < t0.gain - 1)) {
        let how = bm.from === t0.sq ? `moves it to safety` : bm.to === t0.by ? `captures the attacker` : defended(B.c, t0.sq, me) && !defended(c0, t0.sq, me) ? `defends it` : bm.captured ? `wins material first, so the trade comes out in your favour` : `deals with the threat`;
        out.push(`<b>Threat ignored.</b> Your ${NAME[t0.type]} on ${t0.sq} was attacked by the ${NAME[t0.byType]} on ${t0.by}. ${bSan} ${how}. Habit: before you move, ask "what is my opponent attacking?"`);
        cats.add('threat'); links.add('5.1');
      }
    }
    // 2) the better move creates a threat of its own
    if (!already.tactic && !bm.captured) {
      const ts = targets(B.c, bm.to).filter(t => t.type !== 'k');
      if (ts.length === 1 && !B.c.inCheck()) { out.push(`${bSan} attacks the ${NAME[ts[0].type]} on ${ts[0].square}, so your opponent has to react to you instead of making their own plans.`); cats.add('initiative'); links.add('0.3'); }
      else if (B.c.inCheck() && !already.mate) { out.push(`${bSan} is a check: it forces your opponent's reply and keeps the initiative.`); cats.add('initiative'); links.add('0.3'); }
    }
    // 3) opening principles
    if (n <= 12) {
      if (bm.flags.includes('k') || bm.flags.includes('q')) { out.push(`${bSan} castles: your king gets safe behind its pawns and your rooks connect.`); cats.add('kingsafety'); links.add('1.3'); }
      const home = me === 'w' ? ['b1', 'g1', 'c1', 'f1'] : ['b8', 'g8', 'c8', 'f8'];
      const dev = m => 'nb'.includes(m.piece) && home.includes(m.from);
      if (dev(bm) && !dev(x.move)) { out.push(`${bSan} develops a new piece (${NAME[bm.piece]} to ${bm.to}). In the opening, each move should bring another piece into play.`); cats.add('development'); links.add('1.4'); }
      const cb = centerControl(B.c, me), cp = centerControl(P.c, me);
      if (cb >= cp + 2 || (bm.piece === 'p' && CENTER.includes(bm.to) && !CENTER.includes(x.move.to))) { out.push(`${bSan} fights for the center (d4, e4, d5, e5). Pieces in or aimed at the center reach both sides of the board fastest.`); cats.add('center'); links.add('1.1'); }
    }
    // 4) king safety
    if (shieldWeakened(c0, x.move) && !shieldWeakened(c0, bm)) { out.push(`Your move pushed a pawn in front of your own king, which creates holes your opponent can use. ${bSan} keeps that shelter intact.`); cats.add('kingsafety'); links.add('1.3'); }
    // 5) endgame ideas
    if (pieceMaterial(c0) <= 16) {
      if (bm.piece === 'p' && isPassed(c0, bm.from, me)) { out.push(`${bSan} pushes your passed pawn: nothing can stop it with a pawn, and every step brings it closer to becoming a queen.`); cats.add('passed'); links.add('4.3'); }
      else if (bm.piece === 'k') { const d = s => Math.max(Math.abs(s.charCodeAt(0) - 100.5), Math.abs(+s[1] - 4.5)); if (d(bm.to) < d(bm.from)) { out.push(`${bSan} brings your king toward the center. With fewer pieces left, the king becomes a strong fighting piece.`); cats.add('activity'); links.add('4.1'); } }
    }
    // 6) piece activity
    if (!out.length) {
      const mb = mobility(B.c, me), mp = mobility(P.c, me);
      if (mb != null && mp != null && mb >= mp + 4) { out.push(`${bSan} gives your pieces more room: about ${mb} possible moves next turn instead of ${mp}. Active pieces create threats; passive ones only defend.`); cats.add('activity'); }
    }
    if (!out.length && !already.missed) {
      const line = uciToSan(x.fen0, x.bestPv || [x.best], 4);
      out.push(`No single tactic here: the engine simply rates ${bSan} as keeping a better position. Play through its idea${line.length > 1 ? ` (<b>${esc(line.join(' '))}</b>)` : ''} on the Analyse board and ask what each move is aiming at.`);
      cats.add('positional');
    }
    return {out, cats, links};
  }
  const CAT = {mate: ['Checkmate', '#E11D48'], tactic: ['Tactic', '#E11D48'], hang: ['Hanging piece', '#F97316'], material: ['Material', '#F97316'], missed: ['Missed tactic', '#E11D48'],
    threat: ['Threat ignored', '#F97316'], initiative: ['Initiative', '#6366F1'], development: ['Principle: development', '#10B981'], center: ['Principle: center', '#10B981'],
    kingsafety: ['King safety', '#0EA5E9'], opening: ['Opening principle', '#10B981'], passed: ['Endgame: passed pawn', '#8B5CF6'], activity: ['Piece activity', '#8B5CF6'], positional: ['Positional', '#64748B']};
  const tagCat = t => t === 'mate' || t === 'missedmate' ? 'mate' : ['fork', 'pin', 'skewer', 'discovered', 'promotion'].includes(t) ? 'tactic' : t.startsWith('missed-') ? 'missed' : t === 'hang' || t === 'free' ? 'hang' : t === 'material' ? 'material' : ['earlyqueen', 'pawngrab', 'twice', 'king', 'flank'].includes(t) ? 'opening' : null;
  /* why(ctx): ctx = {fen0, fen1, move (verbose: san, from, to, color, piece, captured, flags), best, bestPv, replyPv, loss, cls, ply, history (verbose moves before)} */
  function why(x){
    const out = [], links = new Set(), tags = new Set();
    const me = x.move.color, opp = other(me);
    const bad = ['inaccuracy', 'mistake', 'blunder', 'miss'].includes(x.cls);
    if (!bad) return {lines: out, better: [], cats: [], bestLine: [], links: [], tags: []};
    const bestSan = x.best ? uciToSan(x.fen0, [x.best], 1)[0] : null;
    // 1) what the move allows
    const mt = mateIn(x.fen1, x.replyPv);
    if (mt) { const r = uciToSan(x.fen1, x.replyPv, 1)[0]; out.push(`This allows checkmate in ${mt}${r ? `, starting with <b>${esc(r)}</b>` : ''}. Before each move, check every check your opponent could give.`); links.add('2.7'); links.add('5.1'); tags.add('mate'); }
    else if (x.replyPv && x.replyPv.length) {
      const s = settle(x.fen1, x.replyPv, me, 4);
      const first = play(x.fen1, x.replyPv, 1).moves[0];
      if (s.d <= -2) {
        const tc0 = tactic(x.fen1, x.replyPv);
        if (tc0 && ['fork', 'pin', 'skewer', 'discovered'].includes(tc0.t)) { out.push(`It allows a ${tc0.t}: ${tc0.txt}. You lose about ${Math.abs(s.d)} point${Math.abs(s.d) === 1 ? '' : 's'} of material.`); links.add(tc0.lesson); tags.add(tc0.t); }
        else if (first && first.captured) {
          const c1 = new Chess(x.fen1);
          const wasLoose = !defended(c1, first.to, me);
          const pts = Math.abs(s.d), more = pts > VAL[first.captured] + 1;
          out.push(`It ${x.move.to === first.to ? 'puts' : 'leaves'} your ${NAME[first.captured]} on ${first.to} ${wasLoose ? 'undefended' : 'where it can be won'}: <b>${esc(first.san)}</b> takes it${more ? `, and the follow-up costs you about ${pts} points in total` : `, and you end up ${pts} point${pts === 1 ? '' : 's'} down`}.`);
          links.add(wasLoose ? '2.1' : '2.8'); tags.add('hang');
        } else {
          const tc = tactic(x.fen1, x.replyPv);
          if (tc) { out.push(`It allows a ${tc.t === 'free' ? 'capture' : tc.t}: ${tc.txt}. You lose about ${Math.abs(s.d)} point${Math.abs(s.d) === 1 ? '' : 's'} of material.`); links.add(tc.lesson); tags.add(tc.t); }
          else { out.push(`After <b>${esc(first ? first.san : '')}</b> you lose about ${Math.abs(s.d)} point${Math.abs(s.d) === 1 ? '' : 's'} of material.`); links.add('5.1'); tags.add('material'); }
        }
      }
    }
    // 2) what it misses
    if (x.best && x.best !== x.move.lan && x.bestPv && x.bestPv.length) {
      const bm = mateIn(x.fen0, x.bestPv);
      if (bm) { out.push(`You missed checkmate in ${bm} with <b>${esc(bestSan)}</b>.`); links.add('2.7'); links.add('0.3'); tags.add('missedmate'); }
      else {
        const g = settle(x.fen0, x.bestPv, me), gp = x.replyPv ? settle(x.fen0, [x.move.lan, ...x.replyPv], me) : {d: 0};
        if (g.d >= 2 && g.d - gp.d >= 2) {
          const tc = tactic(x.fen0, x.bestPv);
          out.push(tc ? `You missed a ${tc.t === 'free' ? 'free piece' : tc.t}: ${tc.txt}, winning about ${g.d} point${g.d === 1 ? '' : 's'}.` : `You missed <b>${esc(bestSan)}</b>, which wins about ${g.d} point${g.d === 1 ? '' : 's'} of material.`);
          links.add(tc ? tc.lesson : '0.3'); tags.add('missed-' + (tc ? tc.t : 'material'));
        }
      }
    }
    // 3) principles in the opening
    const n = Math.floor(x.ply / 2) + 1, h = x.history || [];
    if (n <= 12) {
      const mine = h.filter(m => m.color === me);
      if (x.move.piece === 'q' && n <= 8 && !x.move.captured) { out.push('Bringing the queen out this early lets your opponent develop with tempo by attacking her.'); links.add('1.5'); tags.add('earlyqueen'); }
      if (x.move.piece === 'q' && x.move.captured === 'p' && n <= 12) { out.push('Grabbing a pawn with the queen costs time while your other pieces are still at home.'); links.add('1.6'); tags.add('pawngrab'); }
      const last = mine[mine.length - 1];
      const undeveloped = (() => { const c = new Chess(x.fen0); const home = me === 'w' ? ['b1', 'g1', 'c1', 'f1'] : ['b8', 'g8', 'c8', 'f8']; return home.filter(s => { const p = c.get(s); return p && p.color === me && 'nb'.includes(p.type); }).length; })();
      if (last && last.to === x.move.from && !x.move.captured && !(last.captured) && x.move.piece !== 'p' && undeveloped >= 2) { out.push(`This moves the same piece twice while ${undeveloped} of your minor pieces are still at home.`); links.add('1.4'); tags.add('twice'); }
      if (x.move.piece === 'k' && !x.move.flags.includes('k') && !x.move.flags.includes('q')) { const c = new Chess(x.fen0); const cr = c.getCastlingRights ? c.getCastlingRights(me) : null; if (!cr || cr.k || cr.q) { out.push('Moving the king gives up the right to castle and leaves it in the middle.'); links.add('1.3'); tags.add('king'); } }
      if (x.move.piece === 'p' && 'abgh'.includes(x.move.from[0]) && n <= 8 && !x.move.captured) { out.push("Edge pawn moves in the opening don't help you develop or fight for the center."); links.add('1.7'); tags.add('flank'); }
    } else {
      const c = new Chess(x.fen0);
      if (pieceMaterial(c) <= 14 && x.move.piece !== 'k' && !out.length) { links.add('4.1'); }
    }
    if (!out.length && bestSan) {
      const tc = x.bestPv ? tactic(x.fen0, x.bestPv) : null;
      if (tc && tc.t !== 'free') { out.push(`You missed a ${tc.t}: ${tc.txt}.`); links.add(tc.lesson); tags.add('missed-' + tc.t); }
    }
    const bt = better(x, {tactic: [...tags].some(t => tagCat(t) === 'tactic' || tagCat(t) === 'missed'), mate: tags.has('mate') || tags.has('missedmate'), missed: [...tags].some(t => t === 'missedmate' || t.startsWith('missed-'))});
    bt.links.forEach(l => links.add(l)); bt.cats.forEach(c => tags.add(c));
    const cats = [...new Set([...tags].map(t => CAT[t] ? t : tagCat(t)).filter(Boolean))];
    const bestLine = x.bestPv && x.bestPv.length ? uciToSan(x.fen0, x.bestPv, 5) : (bestSan ? [bestSan] : []);
    return {lines: out, better: bt.out, bestSan, bestLine, cats: cats.map(c => ({k: c, t: CAT[c][0], c: CAT[c][1]})), links: [...links].filter(l => LESSON[l]).map(id => ({id, t: LESSON[id]})), tags: [...tags]};
  }
  const linkHtml = links => links.length ? `<div class="row" style="gap:6px;margin-top:6px">${links.map(l => `<button class="sm ghost" data-lesson="${l.id}">Practise ${l.id}: ${esc(l.t)}</button>`).join('')}</div>` : '';
  const TAGTXT = {hang: ['Left pieces hanging', '2.1'], mate: ['Allowed checkmate', '5.1'], fork: ['Walked into forks', '2.2'], pin: ['Walked into pins', '2.3'], skewer: ['Walked into skewers', '2.4'],
    material: ['Lost material to tactics', '5.1'], missedmate: ['Missed a checkmate', '2.7'], 'missed-fork': ['Missed forks', '2.2'], 'missed-pin': ['Missed pins', '2.3'], 'missed-skewer': ['Missed skewers', '2.4'],
    'missed-free': ['Missed free pieces', '0.3'], 'missed-material': ['Missed winning material', '0.3'], 'missed-promotion': ['Missed a promotion', '4.3'], 'missed-discovered': ['Missed discovered attacks', '2.5'],
    earlyqueen: ['Early queen moves', '1.5'], pawngrab: ['Pawn grabs with the queen', '1.6'], twice: ['Same piece twice in the opening', '1.4'], king: ['King moves that lost castling', '1.3'], flank: ['Edge pawn moves in the opening', '1.7'],
    discovered: ['Allowed discovered attacks', '2.5'], threat: ['Ignored threats to your pieces', '5.1'], development: ['Slow development', '1.4'], center: ['Giving up the center', '1.1'], kingsafety: ['King safety', '1.3'], passed: ['Not pushing passed pawns', '4.3'], promotion: ['Let a pawn promote', '4.3'], free: ['Left pieces hanging', '2.1']};
  function whyHtml(w){
    if (!w || !(w.lines.length || (w.better && w.better.length))) return '';
    const chips = (w.cats || []).map(c => `<span class="pill" style="background:${c.c};color:#fff">${esc(c.t)}</span>`).join(' ');
    const wrong = w.lines.length ? `<p class="wh">What went wrong</p><ul>${w.lines.map(x => `<li>${x}</li>`).join('')}</ul>` : '';
    const good = w.better && w.better.length ? `<p class="wh">Why ${w.bestSan ? `<b>${esc(w.bestSan)}</b>` : 'the engine move'} is better</p><ul>${w.better.map(x => `<li>${x}</li>`).join('')}</ul>` : '';
    const line = w.bestLine && w.bestLine.length > 1 ? `<p class="note" style="margin-top:6px">Best line: <b>${esc(w.bestLine.join(' '))}</b></p>` : '';
    return `<div class="why">${chips ? `<div class="row" style="gap:6px;margin-bottom:4px">${chips}</div>` : ''}${wrong}${good}${line}${linkHtml(w.links)}</div>`;
  }
  return {why, whyHtml, linkHtml, TAGTXT, LESSON};
})();
document.addEventListener('click', e => { const b = e.target.closest('[data-lesson]'); if (b) App.go('learn', {lesson: b.dataset.lesson}); });
