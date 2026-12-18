/* Home dashboard, game archive with import and settings, and boot */
function lineChart(svg, pts, o = {}){
  const W = svg.clientWidth || 600, H = svg.clientHeight || 220; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  if (pts.length < 2) { svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="currentColor" opacity=".55" font-size="14">${esc(o.empty || 'Play a few rated games to see your graph')}</text>`; return; }
  const ys = pts.map(p => p[1]); let lo = Math.min(...ys), hi = Math.max(...ys); const pad = Math.max(20, (hi - lo) * .15); lo -= pad; hi += pad;
  const L = 44, Rr = 10, T = 10, B = 24, X = i => L + i / (pts.length - 1) * (W - L - Rr), Y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let s = '';
  for (let k = 0; k <= 3; k++) { const v = lo + (hi - lo) * k / 3; s += `<line x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="currentColor" opacity=".12"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="currentColor" opacity=".6">${Math.round(v)}</text>`; }
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ');
  s += `<path d="${d} L${X(pts.length - 1)},${H - B} L${L},${H - B} Z" fill="${o.color || '#6366F1'}" opacity=".12"/><path d="${d}" fill="none" stroke="${o.color || '#6366F1'}" stroke-width="2.5" stroke-linejoin="round"/>`;
  s += `<circle cx="${X(pts.length - 1)}" cy="${Y(pts[pts.length - 1][1])}" r="5" fill="${o.color || '#6366F1'}"/>`;
  s += `<text x="${L}" y="${H - 6}" font-size="11" fill="currentColor" opacity=".6">${esc(fmtDate(pts[0][0]))}</text><text x="${W - Rr}" y="${H - 6}" text-anchor="end" font-size="11" fill="currentColor" opacity=".6">${esc(fmtDate(pts[pts.length - 1][0]))}</text>`;
  svg.innerHTML = s;
}

App.reg('home', (() => {
  let root, cat = 'rapid';
  function init(el){ root = el; }
  function show(){
    const p = Store.p, R = p.ratings, z = p.puzzle;
    const played = Object.values(R).reduce((a, r) => a + r.w + r.d + r.l, 0);
    if (!R[cat].hist.length) { const c = Object.keys(R).find(k => R[k].hist.length); if (c) cat = c; }
    const sugg = BOTS.reduce((a, b) => Math.abs(b.r - (R.rapid.r + 50)) < Math.abs(a.r - (R.rapid.r + 50)) ? b : a);
    const nextLesson = LESSONS.find(l => !(p.drills[l[0]] && p.drills[l[0]].done));
    const reviewed = Store.games.filter(g => g.acc && g.you).slice(0, 20);
    const myAcc = reviewed.map(g => g.acc[g.you]).filter(x => x != null);
    const unreviewed = Store.games.filter(g => !g.an && g.plies > 6).length;
    const th = Object.entries(z.themes).filter(([t, s]) => s[1] >= 4 && THEME_NAMES[t] && !['short', 'long', 'veryLong', 'oneMove', 'crushing', 'advantage', 'middlegame', 'endgame', 'opening', 'mate'].includes(t)).map(([t, s]) => [t, s[0] / s[1], s[1]]).sort((a, b) => a[1] - b[1]);
    const days = []; for (let i = 27; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toLocaleDateString('en-CA'); days.push([d, p.activity[d] || 0]); }
    const streak = (() => { let s = 0; for (let i = days.length - 1; i >= 0; i--) { if (days[i][1]) s++; else if (i < days.length - 1) break; } return s; })();
    const card = (k, label, val, sub) => `<button class="rc" data-cat="${k}" aria-pressed="${k === cat}"><small>${label}</small><b>${val}</b><span class="note">${sub}</span></button>`;
    const rsub = r => r.n ? `${r.n} rated · best ${Math.round(r.best)}` : 'not played yet';
    root.innerHTML = `
      <div class="hero"><div><h1>${p.username ? `Welcome back, ${esc(p.username)}` : 'Your chess home'}</h1>
        <p class="note" style="margin-bottom:16px">${played ? `${played} game${played > 1 ? 's' : ''} played here. ` : ''}${streak ? `${streak}-day practice streak. ` : ''}Every game, puzzle and drill you do is saved.</p>
        <div class="row"><button class="amb" id="hPlay">Play 10 | 0 vs ${sugg.n} (${sugg.r})</button><button class="pri" id="hPuz">Rated puzzle</button></div>
        ${nextLesson ? `<div class="row" style="margin-top:8px"><button id="hLesson" style="background:rgba(255,255,255,.1);color:#fff">Next drill: ${esc(nextLesson[0].replace('b', ''))} ${esc(nextLesson[2])}</button></div>` : ''}</div>
        <div id="hMiniW"><svg class="chart" id="hMini" style="height:170px;color:#C7D2FE"></svg></div></div>
      <div class="rcards">${card('rapid', 'Rapid', Math.round(R.rapid.r), rsub(R.rapid))}${card('blitz', 'Blitz', Math.round(R.blitz.r), rsub(R.blitz))}${card('bullet', 'Bullet', Math.round(R.bullet.r), rsub(R.bullet))}${card('untimed', 'Untimed', Math.round(R.untimed.r), rsub(R.untimed))}${card('puzzle', 'Puzzles', Math.round(z.r), z.n ? `${z.n} solved or tried · best ${Math.round(z.best)}` : 'start solving')}
        <button class="rc" id="hRush"><small>Puzzle Rush best</small><b>${Math.max(p.rush.best.r3 || 0, p.rush.best.r5 || 0, p.rush.best.surv || 0)}</b><span class="note">3 min ${p.rush.best.r3 || 0} · 5 min ${p.rush.best.r5 || 0}</span></button></div>
      <div class="card"><div class="row" style="justify-content:space-between"><h2 id="hChartT"></h2><span class="note" id="hChartS"></span></div><svg class="chart" id="hChart"></svg></div>
      <div class="cols">
        <div class="card"><h2>Results</h2>${resultsBlock()}</div>
        <div class="card"><h2>Accuracy</h2>${myAcc.length ? `<div class="big">${(myAcc.reduce((a, b) => a + b, 0) / myAcc.length).toFixed(1)}</div><p class="note">Average over your last ${myAcc.length} reviewed games. Higher is better; 80+ is solid club play.</p><svg class="chart" id="hAcc" style="height:120px"></svg>` : '<p class="note">Review a game to start tracking your accuracy.</p>'}
          ${unreviewed ? `<button id="hUnrev">${unreviewed} game${unreviewed > 1 ? 's' : ''} not reviewed yet</button>` : ''}</div>
        <div class="card"><h2>Puzzle themes</h2>${th.length ? `<p class="note">Weakest first. Practise the top ones.</p>` + th.slice(0, 5).map(([t, r, n]) => `<button class="km" data-theme="${t}"><span style="flex:1">${esc(themeName(t))} <span class="note">${n} tries</span></span><b class="${r < .5 ? 'down' : r > .75 ? 'up' : ''}">${Math.round(r * 100)}%</b></button>`).join('') + (th.length > 5 ? `<p class="note">Strongest: ${th.slice(-3).reverse().map(x => esc(themeName(x[0])) + ' ' + Math.round(x[1] * 100) + '%').join(', ')}</p>` : '') : '<p class="note">Solve some puzzles to see your strong and weak themes.</p>'}</div>
        <div class="card"><h2>Activity</h2><div style="display:grid;grid-template-columns:repeat(14,1fr);gap:4px">${days.map(([d, n]) => `<span title="${d}: ${n} activities" style="aspect-ratio:1;border-radius:4px;background:${n ? `rgba(99,102,241,${Math.min(1, .25 + n / 20)})` : 'var(--soft)'}"></span>`).join('')}</div><p class="note">Last 4 weeks. Each game, puzzle or drill counts.</p>
          <h3>Course progress</h3><div class="bar" style="height:12px"><i style="width:${100 * LESSONS.filter(l => p.drills[l[0]] && p.drills[l[0]].done).length / LESSONS.length}%;background:var(--amb)"></i></div><p class="note">${LESSONS.filter(l => p.drills[l[0]] && p.drills[l[0]].done).length} of ${LESSONS.length} lesson drills passed.</p></div>
      </div>
      <div class="card" style="margin-top:20px"><div class="row" style="justify-content:space-between"><h2>Recent games</h2><a href="#games">All games</a></div>${gamesTable(Store.games.slice(0, 6))}</div>`;
    const ch = () => { const h = cat === 'puzzle' ? z.hist : R[cat].hist;
      $('hChartT').textContent = `${CATS[cat]} rating ${Math.round(cat === 'puzzle' ? z.r : R[cat].r)}`;
      const m30 = h.filter(x => x[0] > now() - 30 * 864e5); $('hChartS').textContent = m30.length > 1 ? `${m30[m30.length - 1][1] - m30[0][1] >= 0 ? '+' : ''}${m30[m30.length - 1][1] - m30[0][1]} in 30 days` : '';
      lineChart($('hChart'), h.slice(-200), {color: cat === 'puzzle' ? '#F59E0B' : '#6366F1'});
      $('hMiniW').classList.toggle('hid', h.length < 2); lineChart($('hMini'), h.slice(-60), {color: '#F59E0B'});
      if ($('hAcc')) lineChart($('hAcc'), reviewed.slice().reverse().map(g => [g.ts, Math.round(g.acc[g.you])]), {color: '#10B981'}); };
    ch();
    root.querySelectorAll('.rc[data-cat]').forEach(b => b.onclick = () => { cat = b.dataset.cat; root.querySelectorAll('.rc[data-cat]').forEach(x => x.setAttribute('aria-pressed', x === b)); ch(); });
    $('hPlay').onclick = () => App.views.play.newGame({mode: 'bot', bot: sugg.id, tc: '10+0', rated: true});
    $('hPuz').onclick = () => App.go('puzzles'); $('hRush').onclick = () => App.go('puzzles');
    if ($('hLesson')) $('hLesson').onclick = () => App.go('learn');
    if ($('hUnrev')) $('hUnrev').onclick = () => { const g = Store.games.find(g => !g.an && g.plies > 6); App.go('review', {id: g.id}); };
    root.querySelectorAll('[data-theme]').forEach(b => b.onclick = () => App.go('puzzles', {theme: b.dataset.theme}));
    bindGames(root);
  }
  function resultsBlock(){
    const gs = Store.games.filter(g => g.score != null || (g.you && g.result));
    if (!gs.length) return '<p class="note">No games yet.</p>';
    const sc = g => g.result === '1/2-1/2' ? 'd' : (g.result === '1-0') === (g.you === 'w') ? 'w' : 'l';
    const t = {w: 0, d: 0, l: 0}, col = {w: {w: 0, d: 0, l: 0}, b: {w: 0, d: 0, l: 0}}; gs.forEach(g => { const s = sc(g); t[s]++; col[g.you][s]++; });
    const n = gs.length, bar = o => { const k = o.w + o.d + o.l || 1; return `<div class="bar"><i style="width:${100 * o.w / k}%;background:var(--ok)"></i><i style="width:${100 * o.d / k}%;background:#94A3B8"></i><i style="width:${100 * o.l / k}%;background:var(--bad)"></i></div>`; };
    return `<div class="big">${Math.round(100 * t.w / n)}% <span style="font-size:16px" class="note">won</span></div><p class="note">${t.w} won · ${t.d} drawn · ${t.l} lost</p>${bar(t)}<p class="note">As White: ${col.w.w}/${col.w.d}/${col.w.l}</p>${bar(col.w)}<p class="note">As Black: ${col.b.w}/${col.b.d}/${col.b.l}</p>${bar(col.b)}`;
  }
  return {init, show};
})());

function gameRes(g){
  if (!g.you) return `<span>${esc(g.result)}</span>`;
  const s = g.result === '1/2-1/2' ? ['½', '#94A3B8'] : (g.result === '1-0') === (g.you === 'w') ? ['Won', 'var(--ok)'] : ['Lost', 'var(--bad)'];
  return `<span class="pill" style="background:${s[1]};color:#fff">${s[0]}</span>`;
}
function gamesTable(gs, del){
  if (!gs.length) return '<p class="note">No games yet. Play one, or import your games from chess.com.</p>';
  return `<div class="scroll"><table class="t"><tr><th>Date</th><th>Players</th><th>Result</th><th>Type</th><th>Accuracy</th><th>Opening</th>${del ? '<th></th>' : ''}</tr>` + gs.map(g => {
    const acc = g.acc && g.you ? g.acc[g.you] : null;
    const rc = g.rated && g.after != null ? ` <span class="${g.after - g.before >= 0 ? 'up' : 'down'}">${g.after - g.before >= 0 ? '+' : ''}${g.after - g.before}</span>` : '';
    return `<tr class="click" data-gid="${g.id}"><td class="note">${esc(fmtDate(g.ts))}</td><td>${esc(g.white)}<br>${esc(g.black)}</td><td>${gameRes(g)}${rc}</td><td class="note">${g.source === 'import' ? 'Imported · ' : ''}${esc(tcLabel(g.tc || 'none'))}${g.rated ? ' · rated' : ''}</td><td>${acc != null ? acc.toFixed(0) : g.an ? '–' : '<span class="note">not reviewed</span>'}</td><td class="note">${esc(g.opening || '')}</td>${del ? `<td><button class="sm ghost" data-del="${g.id}" aria-label="Delete game">✕</button></td>` : ''}</tr>`;
  }).join('') + '</table></div>';
}
function bindGames(el){
  el.querySelectorAll('tr[data-gid]').forEach(tr => tr.onclick = async e => {
    const d = e.target.closest('[data-del]');
    if (d) { e.stopPropagation(); if (await confirmBox('Delete this game?', 'It will be removed from your archive and stats. Ratings stay as they are.', 'Delete')) { Store.deleteGame(d.dataset.del); App.refresh(); } return; }
    App.go('review', {id: tr.dataset.gid});
  });
}

App.reg('games', (() => {
  let root, filter = 'all', q = '';
  function init(el){ root = el; }
  function tcFromHeader(h){
    const t = h.TimeControl || ''; const m = t.match(/^(\d+)(?:\+(\d+))?$/); if (!m) return {tc: 'none', cat: 'untimed'};
    const base = +m[1], inc = +(m[2] || 0), est = base + 40 * inc; const cat = est < 180 ? 'bullet' : est < 600 ? 'blitz' : 'rapid';
    return {tc: `${Math.round(base / 60)}+${inc}`, cat};
  }
  function importPgn(text){
    const parts = text.replace(/\r/g, '').split(/\n\s*\n(?=\[Event )/).map(s => s.trim()).filter(Boolean);
    let added = 0, skipped = 0, bad = 0; const existing = new Set(Store.games.map(g => g.link || g.pgn));
    parts.forEach((pgn, i) => {
      const c = new Chess(); try { c.loadPgn(pgn); } catch (e) { bad++; return; }
      const h = c.getHeaders(), hist = c.history({verbose: true});
      if (!hist.length || !h.Result || h.Result === '*') { skipped++; return; }
      const link = h.Link || null; if (existing.has(link || pgn)) { skipped++; return; }
      const u = (Store.p.username || '').toLowerCase(); const you = u && (h.White || '').toLowerCase() === u ? 'w' : u && (h.Black || '').toLowerCase() === u ? 'b' : null;
      const d = (h.UTCDate || h.Date || '').replace(/\./g, '-'); const ts = Date.parse(d + 'T' + (h.UTCTime || '12:00:00') + 'Z') || now() - i;
      const op = Book.nameFor(hist.map(m => m.after)); const t = tcFromHeader(h);
      Store.games.push({id: 'g' + now() + '_' + i, ts, pgn, white: h.White || 'White', black: h.Black || 'Black', result: h.Result, reason: h.Termination || '', tc: t.tc, cat: t.cat, mode: 'import', rated: false, you,
        plies: hist.length, opening: op ? op.name : (h.Opening || ''), eco: op ? op.eco : (h.ECO || ''), link, score: you ? (h.Result === '1/2-1/2' ? .5 : (h.Result === '1-0') === (you === 'w') ? 1 : 0) : null, source: 'import', elo: you ? +(you === 'w' ? h.WhiteElo : h.BlackElo) || null : null});
      Store.dirty.add(Store.games[Store.games.length - 1].id); added++;
    });
    Store.games.sort((a, b) => b.ts - a.ts); Store.touch();
    return {added, skipped, bad};
  }
  function show(arg){
    const p = Store.p;
    let gs = Store.games.filter(g => filter === 'all' || (filter === 'rated' && g.rated) || (filter === 'import' && g.source === 'import') || (filter === 'bots' && g.mode === 'bot') || (filter === 'local' && g.mode === 'local'));
    if (q) gs = gs.filter(g => (g.white + ' ' + g.black + ' ' + (g.opening || '')).toLowerCase().includes(q.toLowerCase()));
    root.innerHTML = `<h1>Games</h1><p class="note" style="margin-bottom:16px">${Store.games.length} games saved. Click one to review it.</p>
      <div class="grid2"><div class="card"><div class="row"><div class="seg" id="gF" style="flex:1">${[['all', 'All'], ['rated', 'Rated'], ['bots', 'vs bots'], ['import', 'Imported'], ['local', 'Two players']].map(([k, n]) => `<button data-f="${k}" aria-pressed="${k === filter}">${n}</button>`).join('')}</div></div>
        <input type="search" id="gQ" placeholder="Search by player or opening" value="${esc(q)}">${gamesTable(gs.slice(0, 300), true)}</div>
      <div style="display:flex;flex-direction:column;gap:20px">
        <div class="card" id="gImp"><h2>Import games</h2>
          <label class="f">Get your recent chess.com games<div class="row"><input type="text" id="gCu" value="${esc(p.username)}" placeholder="chess.com username" autocomplete="off" style="flex:1"><button class="pri" id="gCg">Get games</button></div></label><p class="note" id="gCm"></p><p class="note">Paste one or many finished games in PGN. On chess.com: open your game archive, select games and download the PGN, or open a single game and copy its PGN from Share. Unfinished games are refused: reviews are for finished games only.</p>
          <textarea id="gPgn" placeholder="[Event &quot;Live Chess&quot;] ..."></textarea><label class="f">Or open a .pgn file<input type="file" id="gFile" accept=".pgn,.txt,text/plain"></label>
          <button class="amb" id="gGo">Import</button><p class="note" id="gMsg"></p></div>
        <div class="card"><h2>Settings</h2>
          <label class="f">Your chess.com (or Lichess) username<input type="text" id="sUser" value="${esc(p.username)}" placeholder="So imported games know which side is you" autocomplete="off"></label>
          <label class="f">Board colours<select id="sBoard">${[['classic', 'Course book tan'], ['green', 'Green'], ['blue', 'Blue grey'], ['violet', 'Violet']].map(([k, n]) => `<option value="${k}" ${p.settings.board === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <div class="f">Sound<div class="row"><label class="row" style="gap:8px;flex:none"><input type="checkbox" id="sSnd" ${p.settings.soundOn !== false ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--ind)"> On</label><input type="range" id="sVol" min="0" max="1" step=".05" value="${p.settings.volume ?? .7}" style="flex:1;accent-color:var(--ind)" aria-label="Volume"><button class="sm" id="sTest">Test</button></div></div>
          <h3>Backups</h3><p class="note">Your data lives in a database on this device${p.lastBackup ? `. Last backup file: ${esc(fmtDate(p.lastBackup))}` : ''}.</p>
          <div class="row">${STANDALONE ? '<button id="sDown">Download backup file</button>' : '<button id="sCopy">Copy backup</button>'}<label class="row" style="flex:1;margin:0"><span class="note" style="flex:none">Restore:</span><input type="file" id="sFile" accept=".json,application/json" style="flex:1"></label></div>
          <button class="ghost" id="sReset">Reset everything</button>
          <p class="note">Ratings here measure you against this app's bots and puzzles. They are separate from your chess.com rating.</p>${STANDALONE ? `<div class="row" style="justify-content:space-between"><span class="note">App version ${APP_VERSION}</span><button class="sm" id="sUpd">Check for updates</button></div>` : ''}</div>
        ${STANDALONE ? `<div class="card" id="engCard"><h2>Engine</h2><div id="engBody"><p class="note">Checking…</p></div></div>` : ''}
        ${STANDALONE ? `<div class="card"><h2>Sync across devices</h2>
          <p class="note">Optional. Your games, ratings and progress are stored in a private gist in your own GitHub account, so every device you connect sees the same data. Nobody else can read it.</p>
          ${Sync.on() ? `<p><b class="up">Sync is on.</b> <span class="note" id="sLast">${Sync.cfg().last ? 'Last synced ' + esc(new Date(Sync.cfg().last).toLocaleString()) : ''}</span></p><div class="row"><button class="pri" id="syNow">Sync now</button><button id="syOff">Turn off on this device</button></div>`
          : `<label class="f">GitHub token (classic, with only the "gist" permission)<input type="password" id="syTok" autocomplete="off" placeholder="ghp_..."></label><button class="pri" id="syOn">Turn on sync</button><p class="note">Use the same token on each device. The token stays on the device; it is never sent anywhere except GitHub.</p>`}
          ${installBtn()}</div>` : ''}
      </div></div>`;
    if (arg && arg.import) setTimeout(() => $('gPgn').focus(), 50);
    if (STANDALONE) engineCard();
    $('gF').onclick = e => { const b = e.target.closest('button'); if (b) { filter = b.dataset.f; show(); } };
    $('gQ').oninput = e => { q = e.target.value; clearTimeout(show.t); show.t = setTimeout(() => { show(); const i = $('gQ'); i.focus(); i.setSelectionRange(q.length, q.length); }, 250); };
    $('gFile').onchange = async e => { const f = e.target.files[0]; if (f) $('gPgn').value = await f.text(); };
    $('gCg').onclick = async () => {
      const u = $('gCu').value.trim().toLowerCase(); if (!/^[a-z0-9_-]{2,40}$/.test(u)) { $('gCm').textContent = 'Type your chess.com username first.'; return; }
      if (!Store.p.username) { Store.p.username = u; Store.touch(); }
      const d = new Date(), months = [[d.getFullYear(), d.getMonth() + 1], d.getMonth() ? [d.getFullYear(), d.getMonth()] : [d.getFullYear() - 1, 12]];
      const urls = months.map(([y, m]) => `https://api.chess.com/pub/player/${u}/games/${y}/${String(m).padStart(2, '0')}/pgn`);
      $('gCm').textContent = 'Fetching your games from chess.com…';
      try {
        let text = '';
        for (const url of urls.reverse()) { const r = await fetch(url); if (r.status === 404) throw new Error('nouser'); if (!r.ok) throw new Error('http ' + r.status); text += '\n\n' + await r.text(); }
        await Book.load(); const r = importPgn(text);
        show(); $('gCm').textContent = r.added ? `${r.added} new game${r.added === 1 ? '' : 's'} from the last two months added. Open one to review it.` : 'No new finished games in the last two months.';
      } catch (e) {
        const msg = e.message === 'nouser' ? `chess.com doesn't know the username "${u}".` : "This page isn't allowed to contact chess.com directly from here.";
        $('gCm').innerHTML = `${esc(msg)} ${e.message === 'nouser' ? '' : `Instead, open <a href="${urls[0]}" target="_blank" rel="noopener">this month's games file</a> (it downloads a .pgn file with every finished game of the month), then choose it with "Or open a .pgn file" below and press Import.`}`;
      }
    };
    $('gGo').onclick = async () => {
      const t = $('gPgn').value.trim(); if (!t) { $('gMsg').textContent = 'Paste a PGN first.'; return; }
      $('gMsg').textContent = 'Importing…'; await Book.load(); const r = importPgn(t);
      const msg = `${r.added} game${r.added === 1 ? '' : 's'} added.` + (r.skipped ? ` ${r.skipped} skipped (unfinished or already saved).` : '') + (r.bad ? ` ${r.bad} could not be read.` : '');
      show(); $('gMsg').textContent = msg; if (r.added === 1 && r.skipped + r.bad === 0) App.go('review', {id: Store.games.find(g => g.source === 'import' && !g.an)?.id || Store.games[0].id});
    };
    $('sUser').onchange = e => {
      Store.p.username = e.target.value.trim(); const u = Store.p.username.toLowerCase();
      Store.games.forEach(g => { if (g.source === 'import') { const y = u && g.white.toLowerCase() === u ? 'w' : u && g.black.toLowerCase() === u ? 'b' : null; if (y !== g.you) { g.you = y; g.score = y ? (g.result === '1/2-1/2' ? .5 : (g.result === '1-0') === (y === 'w') ? 1 : 0) : null; Store.dirty.add(g.id); } } });
      Store.touch(); toast('Username saved');
    };
    $('sBoard').onchange = e => { Store.p.settings.board = e.target.value; applyBoardTheme(); Store.touch(); };
    const on = (id, ev, f) => { const el = $(id); if (el) el[ev] = f; };
    on('sSnd', 'onchange', e => { Store.p.settings.soundOn = e.target.checked; Store.save(); syncMute(); });
    on('sVol', 'onchange', e => { Store.p.settings.volume = +e.target.value; Store.save(); Sound.play('capture'); });
    on('sTest', 'onclick', () => { ['move', 'capture', 'castle', 'check', 'promote'].forEach((s, i) => setTimeout(() => Sound.play(s), i * 420)); });
    on('sCopy', 'onclick', async () => { try { await navigator.clipboard.writeText(Store.backupJSON()); Store.p.lastBackup = now(); Store.save(); toast('Backup copied. Paste it somewhere safe.'); } catch (e) { toast('Copy was blocked by the browser'); } });
    on('sDown', 'onclick', () => { const blob = new Blob([Store.backupJSON()], {type: 'application/json'}); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `chess-studio-backup-${new Date().toLocaleDateString('en-CA')}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); Store.p.lastBackup = now(); Store.save(); toast('Backup file saved to your downloads'); });
    on('sFile', 'onchange', async e => { const f = e.target.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if (!d.p || !Array.isArray(d.games)) throw 0;
      const mode = await confirmBox('Restore this backup?', `It holds ${d.games.length} games. They are added to what is here; for ratings and progress, the newer copy wins.`, 'Restore');
      if (!mode) return; Store.merge(d); Store.games.forEach(g => Store.dirty.add(g.id)); Store.touch(); toast('Backup restored'); App.refresh(); } catch (err) { toast('That file is not a Chess Studio backup'); } });
    on('syOn', 'onclick', async () => { const t = $('syTok').value.trim(); if (!t) { toast('Paste your token first'); return; } Sync.setCfg({token: t}); toast('Connecting to GitHub…'); await Sync.pull(); App.refresh(); });
    on('syNow', 'onclick', async () => { await Sync.pull(); App.refresh(); });
    on('syOff', 'onclick', () => { Sync.setCfg(null); syncLabel('Saved on this device'); toast('Sync turned off on this device. Your data stays here and in the gist.'); App.refresh(); });
    on('sInstall', 'onclick', async () => { if (!window.__installEvt) return; window.__installEvt.prompt(); await window.__installEvt.userChoice; window.__installEvt = null; App.refresh(); });
    if ($('sUpd')) $('sUpd').onclick = async () => {
      $('sUpd').disabled = true; $('sUpd').textContent = 'Updating…';
      try { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r => r.unregister())); } catch (e) {}
      try { const ks = await caches.keys(); await Promise.all(ks.filter(k => !k.startsWith('cs-engine')).map(k => caches.delete(k))); } catch (e) {}
      sessionStorage.removeItem('cs-coi'); sessionStorage.removeItem('cs-upd'); location.reload();
    };
    $('sReset').onclick = async () => {
      if (!(await confirmBox('Reset everything?', 'This deletes all your games, ratings, puzzle history and drill progress. It cannot be undone. Copy a backup first if you might want it.', 'Delete everything'))) return;
      const ids = Store.games.map(g => g.id); ids.forEach(id => Store.dirty.add('del:' + id)); Store.games = []; Store.p = Store.fresh(); Store.p.deleted = ids; Store.p.updated = now(); Store.save(); try { localStorage.removeItem('chess-studio-live'); } catch (e) {} toast('Everything was reset'); App.refresh();
    };
    bindGames(root);
  }
  async function engineCard(){
    const el = $('engBody'); if (!el) return;
    const iso = FullEngine.isolated(), have = FullEngine.possible() && await FullEngine.have(), on = FullEngine.wanted();
    const cores = navigator.hardwareConcurrency || 1;
    let h = `<p>This device has <b>${cores} processor cores</b>. ${iso ? `Analysis uses <b>${coreCount()}</b> of them.` : '<span class="down">Only 1 core can be used here.</span> Multi-core needs the app opened from your own site (see the setup guide), not a file or a page that lacks the right settings.'}</p>`;
    if (!iso) { el.innerHTML = h; return; }
    if (have) h += `<p><b class="up">Strongest engine installed.</b> Full Stockfish 18 with its big neural network, the strongest version available, deeper and more accurate than the lite engine. Used for reviews and the analysis board; bots keep the light engine.</p>
      <div class="row"><label class="row" style="gap:8px;flex:none"><input type="checkbox" id="engUse" ${on ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--ind)"> Use it</label><button class="ghost sm" id="engDel">Remove (frees 113 MB)</button></div>`;
    else h += `<p>Get the <b>strongest engine</b>: full Stockfish 18 with its big neural network. It's a one-time 113 MB download (use Wi-Fi), then it works offline.</p>
      <button class="pri" id="engGet">Download strongest engine</button><div class="prog hid" id="engProg" style="margin-top:8px"><i id="engBar"></i></div><p class="note" id="engMsg"></p>`;
    el.innerHTML = h;
    if (have) {
      $('engUse').onchange = async e => { Store.p.settings.engine = e.target.checked ? 'full' : 'lite'; Store.save(); await restartEngines(); toast(e.target.checked ? 'Strongest engine on' : 'Lite engine on'); };
      $('engDel').onclick = async () => { if (!(await confirmBox('Remove the strongest engine?', 'You can download it again any time.', 'Remove'))) return; await FullEngine.remove(); Store.p.settings.engine = 'lite'; Store.save(); await restartEngines(); engineCard(); };
    } else $('engGet').onclick = async () => {
      $('engGet').disabled = true; $('engProg').classList.remove('hid');
      try {
        await FullEngine.download(f => { $('engBar').style.width = (100 * f).toFixed(1) + '%'; $('engMsg').textContent = `Downloading… ${Math.round(f * 113)} of 113 MB`; });
        Store.p.settings.engine = 'full'; Store.save(); await restartEngines();
        $('engMsg').textContent = 'Starting the engine…'; const E = AnaEng(); const ok = await E.ready;
        toast(ok && E.kind === 'full' ? 'Strongest engine ready' : 'Downloaded, but this browser could not start it'); engineCard();
      } catch (e) { $('engMsg').textContent = 'The download stopped: ' + (e.message || e) + '. Tap again to continue where it left off.'; $('engGet').disabled = false; }
    };
  }
  return {init, show, importPgn};
})());

const STANDALONE = !window.claude?.use;
function installBtn(){ return window.__installEvt ? '<button class="amb" id="sInstall">Install Chess Studio on this device</button>' : ''; }
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__installEvt = e; if (App.cur === 'games') App.refresh(); });
boot();
