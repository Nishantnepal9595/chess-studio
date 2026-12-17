/* Explain: plain-language reasons why a move was a mistake, linked to the course lessons */
const Explain = (() => {
  const VAL = {p: 1, n: 3, b: 3, r: 5, q: 9, k: 100};
  const NAME = {p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king'};
  const LESSON = {
    '0.2': 'Piece values', '0.3': 'Checks, captures, threats', '1.3': 'Castle early', '1.4': "Don't move a piece twice",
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

  /* why(ctx): ctx = {fen0, fen1, move (verbose: san, from, to, color, piece, captured, flags), best, bestPv, replyPv, loss, cls, ply, history (verbose moves before)} */
  function why(x){
    const out = [], links = new Set(), tags = new Set();
    const me = x.move.color, opp = other(me);
    const bad = ['inaccuracy', 'mistake', 'blunder', 'miss'].includes(x.cls);
    if (!bad) return {lines: out, links: [], tags: []};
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
      if (tc && tc.t !== 'free') { out.push(`The better move set up a ${tc.t}: ${tc.txt}.`); links.add(tc.lesson); }
      else if (x.loss >= 10) out.push(`It doesn't lose material right away, but it worsens your position. <b>${esc(bestSan)}</b> kept a better game.`);
    }
    return {lines: out, links: [...links].filter(l => LESSON[l]).map(id => ({id, t: LESSON[id]})), tags: [...tags]};
  }
  const linkHtml = links => links.length ? `<div class="row" style="gap:6px;margin-top:6px">${links.map(l => `<button class="sm ghost" data-lesson="${l.id}">Practise ${l.id}: ${esc(l.t)}</button>`).join('')}</div>` : '';
  const TAGTXT = {hang: ['Left pieces hanging', '2.1'], mate: ['Allowed checkmate', '5.1'], fork: ['Walked into forks', '2.2'], pin: ['Walked into pins', '2.3'], skewer: ['Walked into skewers', '2.4'],
    material: ['Lost material to tactics', '5.1'], missedmate: ['Missed a checkmate', '2.7'], 'missed-fork': ['Missed forks', '2.2'], 'missed-pin': ['Missed pins', '2.3'], 'missed-skewer': ['Missed skewers', '2.4'],
    'missed-free': ['Missed free pieces', '0.3'], 'missed-material': ['Missed winning material', '0.3'], 'missed-promotion': ['Missed a promotion', '4.3'], 'missed-discovered': ['Missed discovered attacks', '2.5'],
    earlyqueen: ['Early queen moves', '1.5'], pawngrab: ['Pawn grabs with the queen', '1.6'], twice: ['Same piece twice in the opening', '1.4'], king: ['King moves that lost castling', '1.3'], flank: ['Edge pawn moves in the opening', '1.7'],
    discovered: ['Allowed discovered attacks', '2.5'], promotion: ['Let a pawn promote', '4.3'], free: ['Left pieces hanging', '2.1']};
  return {why, linkHtml, TAGTXT, LESSON};
})();
document.addEventListener('click', e => { const b = e.target.closest('[data-lesson]'); if (b) App.go('learn', {lesson: b.dataset.lesson}); });
