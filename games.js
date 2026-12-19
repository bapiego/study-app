/* Study Den games: quiz race vs the computer, and head-to-head duels between phones */
'use strict';
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const app = $('#app');
  const ROUNDS = 10, SECS = 15;
  let timers = [];
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t };
  window.stopGame = () => { timers.forEach(clearTimeout); timers = []; if (duel.ch) { sb.removeChannel(duel.ch); duel.ch = null } };

  // Question pool from the child's own subjects: quiz questions plus Section A of each paper.
  function pool(subjectId) {
    const subs = mySubjects().filter(s => !subjectId || s.id === subjectId);
    const out = [];
    subs.forEach(s => {
      s.quiz.forEach(q => out.push({ s: s.id, q: q.q, right: q.o[0], opts: q.o }));
      s.paper.A.forEach(r => { const ri = typeof r[2] === 'string' ? 'ABCD'.indexOf(r[2].toUpperCase()) : r[2]; if (r[1][ri] != null) out.push({ s: s.id, q: r[0], right: r[1][ri], opts: r[1] }) });
    });
    return out;
  }
  function makeRounds(subjectId) { return shuffle(pool(subjectId)).slice(0, ROUNDS).map(q => ({ ...q, opts: shuffle(q.opts) })) }
  const points = (ok, ms) => ok ? 100 + Math.round(Math.max(0, SECS * 1000 - ms) / 150) : 0;

  function board(me, them) {
    return `<div class="vs"><div class="p" id="pMe"><div class="av">${esc(me.av)}</div>${esc(me.name)}<b id="sMe">0</b></div><div><b>VS</b></div><div class="p" id="pThem"><div class="av">${esc(them.av)}</div>${esc(them.name)}<b id="sThem">0</b></div></div>
    <div class="track" aria-hidden="true"><div class="lane me"><span class="car" id="carMe">${esc((me.car) || S.profile.car || '🏎️')}</span><span class="tag">${esc(me.name)}</span></div><div class="lane them"><span class="car" id="carThem">${esc(them.car || '🚙')}</span><span class="tag">${esc(them.name)}</span></div><div class="flag">🏁</div></div>`;
  }
  // Cars move by points: about 150 points a round gets you to the finish in 10 rounds.
  function setScores(me, them) {
    const a = $('#sMe'), b = $('#sThem'); if (a) a.textContent = me; if (b) b.textContent = them;
    const pos = x => Math.min(100, (x / (ROUNDS * 150)) * 100);
    const cm = $('#carMe'), ct = $('#carThem');
    if (cm) cm.style.left = `calc(${pos(me)}% * 0.86)`; if (ct) ct.style.left = `calc(${pos(them)}% * 0.86)`;
  }
  function questionHtml(q, i) {
    return `<div class="card"><div class="meta"><span>Round ${i + 1} / ${ROUNDS}</span><span id="secs">${SECS}s</span></div><div class="timer"><i id="tbar"></i></div>
    <div class="q">${q.q}</div><div class="opts" id="op">${q.opts.map(o => `<button>${o}</button>`).join('')}</div><div class="fb" id="fb"></div></div>`;
  }
  // cutTimer(ms) gives the player at most ms more (used once the other player has answered)
  let cutTimer = () => { };
  function runTimer(onEnd) {
    const t0 = Date.now(); let limit = SECS * 1000;
    cutTimer = ms => { limit = Math.min(limit, Date.now() - t0 + ms) };
    const tick = () => {
      const left = Math.max(0, limit - (Date.now() - t0));
      const bar = $('#tbar'), sc = $('#secs'); if (!bar) return;
      bar.style.width = (100 * left / (SECS * 1000)) + '%'; sc.textContent = Math.ceil(left / 1000) + 's';
      if (left <= 0) return onEnd(); later(tick, 200);
    };
    tick(); return t0;
  }

  /* ----- quiz race vs the computer ----- */
  const LEVELS = { easy: { acc: .55, min: 5, max: 12, name: 'Easy' }, medium: { acc: .72, min: 3.5, max: 9, name: 'Medium' }, hard: { acc: .88, min: 2, max: 6, name: 'Hard' } };
  window.cpuSetup = () => {
    window.stopGame();
    const subs = mySubjects();
    app.innerHTML = `<button class="btn ghost" id="back">⬅ Home</button><h1>Quiz race</h1><p class="muted">10 questions. Answer right and fast to beat Kofi the Robot 🤖.</p>
    <div class="card"><h3>Subject</h3><div class="chips" id="cs"><button class="on" data-v="">Mix of all</button>${subs.map(s => `<button data-v="${esc(s.id)}">${esc(s.title)}</button>`).join('')}</div>
    <h3>How clever is Kofi?</h3><div class="chips" id="cl">${Object.entries(LEVELS).map(([k, l]) => `<button data-v="${k}" class="${k === 'medium' ? 'on' : ''}">${l.name}</button>`).join('')}</div>
    <button class="btn" id="go" style="margin-top:10px">Start race</button></div>`;
    $('#back').onclick = home;
    const pick = id => e => { const b = e.target.closest('button'); if (b) [...$(id).children].forEach(x => x.classList.toggle('on', x === b)) };
    $('#cs').onclick = pick('#cs'); $('#cl').onclick = pick('#cl');
    $('#go').onclick = () => cpuGame($('#cs .on').dataset.v, $('#cl .on').dataset.v);
  };
  function cpuGame(subjectId, level) {
    const L = LEVELS[level], rounds = makeRounds(subjectId);
    if (!rounds.length) { app.innerHTML = '<p>No questions yet.</p>'; return }
    let i = 0, me = 0, bot = 0, right = 0;
    const draw = () => {
      if (i >= rounds.length) return cpuEnd();
      const q = rounds[i];
      app.innerHTML = board({ av: S.profile.avatar || '🙂', name: 'You' }, { av: '🤖', name: 'Kofi', car: '🚙' }) + questionHtml(q, i);
      setScores(me, bot);
      const botMs = (L.min + Math.random() * (L.max - L.min)) * 1000, botOk = Math.random() < L.acc;
      let myDone = false, botDone = false, myMs = 0, myOk = false;
      let botMs2 = botMs;
      const botGo = () => { if (botDone) return; botDone = true; $('#pThem') && $('#pThem').classList.add('done'); finish() };
      later(botGo, botMs);
      const t0 = runTimer(() => { if (!myDone) { myDone = true; myMs = SECS * 1000 } botDone = true; finish() });
      $('#op').onclick = e => {
        const b = e.target.closest('button'); if (!b || myDone) return; myDone = true; myMs = Date.now() - t0;
        myOk = b.innerHTML === $('#op').children[q.opts.indexOf(q.right)].innerHTML;
        b.classList.add(myOk ? 'ok' : 'no'); $('#pMe').classList.add('done');
        // don't keep the player waiting: Kofi answers within a second
        if (!botDone) { const left = Math.min(botMs - myMs, 900 + Math.random() * 600); botMs2 = myMs + Math.max(0, left); later(botGo, Math.max(0, left)) }
        finish();
      };
      let ended = false;
      function finish() {
        if (ended || !myDone || !botDone) return; ended = true;
        timers.forEach(clearTimeout); timers = [];
        const gm = points(myOk, myMs), gb = points(botOk, Math.min(botMs2, SECS * 1000));
        me += gm; bot += gb; if (myOk) right++;
        $('#op').children[q.opts.indexOf(q.right)].classList.add('ok');
        setScores(me, bot);
        $('#fb').textContent = `${myOk ? `✔ +${gm}` : '✘ +0'} for you · Kofi ${botOk ? `got it +${gb}` : 'missed it'}`;
        later(() => { i++; draw() }, 1200);
      }
    };
    function cpuEnd() {
      const won = me > bot, subj = subjectId || 'mix';
      saveAttempt(subjectId || 'games', 'game-cpu', right, rounds.length, null, { level, me, bot, won, mix: !subjectId });
      app.innerHTML = board({ av: S.profile.avatar || '🙂', name: 'You' }, { av: '🤖', name: 'Kofi', car: '🚙' }) + `<div class="card" style="text-align:center"><h1>${won ? 'You win! 🏆' : me === bot ? "It's a draw!" : 'Kofi wins this time'}</h1><p>${right} of ${rounds.length} right.</p>
      <div class="row" style="justify-content:center"><button class="btn" id="again">Play again</button><button class="btn ghost" id="home">Home</button></div></div>`;
      setScores(me, bot);
      $('#again').onclick = () => cpuGame(subjectId, level); $('#home').onclick = home;
    }
    draw();
  }

  /* ----- head-to-head duels (Supabase Realtime) ----- */
  const duel = { lobby: null, peers: {}, ch: null };
  window.joinLobby = () => {
    if (duel.lobby || !S.user || S.profile.role !== 'pupil') return;
    const ch = sb.channel('lobby', { config: { presence: { key: S.user.id } } });
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState(); duel.peers = {};
      for (const [k, v] of Object.entries(st)) if (k !== S.user.id && v[0]) duel.peers[k] = v[0];
      const n = Object.keys(duel.peers).length, el = $('#onlineTxt');
      if (el) el.innerHTML = n ? `<span class="online"><i></i>${Object.values(duel.peers).map(p => esc(p.name)).join(', ')} online now</span>` : 'Play head-to-head, phone vs phone.';
      const lb = $('#lobbyList'); if (lb) drawLobbyList();
    });
    ch.on('broadcast', { event: 'invite' }, ({ payload }) => { if (payload.to === S.user.id) gotInvite(payload) });
    ch.on('broadcast', { event: 'reply' }, ({ payload }) => { if (payload.to === S.user.id && duel.waiting === payload.game) { duel.waiting = null; $('#modal').hidden = true; payload.ok ? startDuel(payload.game, true, payload.fromInfo) : modal(`<h2>${esc(payload.fromInfo.name)} can't play right now.</h2><button class="btn" id="mok">OK</button>`, m => $('#mok', m).onclick = () => $('#modal').hidden = true) } });
    ch.subscribe(st => { if (st === 'SUBSCRIBED') ch.track({ name: S.profile.display_name, av: S.profile.avatar || '🙂', cls: S.profile.class_level }) });
    duel.lobby = ch;
  };
  window.leaveLobby = () => { if (duel.lobby) { sb.removeChannel(duel.lobby); duel.lobby = null } window.stopGame() };
  const meInfo = () => ({ id: S.user.id, name: S.profile.display_name, av: S.profile.avatar || '🙂', car: S.profile.car || '🏎️' });

  window.duelLobby = () => {
    window.stopGame(); window.joinLobby();
    app.innerHTML = `<button class="btn ghost" id="back">⬅ Home</button><h1>Challenge a friend</h1><p class="muted">You both need the app open on your own phones. Each of you gets questions from your own class, and the fastest right answers win.</p><div class="card" id="lobbyList"></div>`;
    $('#back').onclick = home; drawLobbyList();
  };
  function drawLobbyList() {
    const el = $('#lobbyList'); if (!el) return;
    const peers = Object.entries(duel.peers);
    el.innerHTML = peers.length ? `<h3>Online now</h3>${peers.map(([id, p]) => `<div class="row" style="justify-content:space-between;margin:8px 0"><span style="font-size:22px">${esc(p.av)} <b>${esc(p.name)}</b></span><button class="btn red" data-id="${esc(id)}">Challenge</button></div>`).join('')}`
      : `<p class="muted">Nobody else is online yet. Ask your brother to open Study Den on his phone. This list updates by itself.</p>`;
    el.onclick = e => { const b = e.target.closest('button[data-id]'); if (b) sendInvite(b.dataset.id) };
  }
  function sendInvite(to) {
    const game = Math.random().toString(36).slice(2, 10);
    duel.waiting = game;
    duel.lobby.send({ type: 'broadcast', event: 'invite', payload: { to, game, fromInfo: meInfo() } });
    const close = modal(`<h2>Waiting for ${esc(duel.peers[to]?.name || 'your friend')}…</h2><p class="muted">They need to tap Accept.</p><button class="btn ghost" id="mx">Cancel</button>`, m => $('#mx', m).onclick = () => { duel.waiting = null; close() });
    later(() => { if (duel.waiting === game) { duel.waiting = null; close(); modal(`<h2>No answer.</h2><p>Try again in a moment.</p><button class="btn" id="mok">OK</button>`, m => $('#mok', m).onclick = () => $('#modal').hidden = true) } }, 30000);
  }
  function gotInvite(p) {
    const close = modal(`<div style="font-size:50px">${esc(p.fromInfo.av)}</div><h2>${esc(p.fromInfo.name)} challenges you to a duel!</h2><div class="row" style="justify-content:center"><button class="btn ghost" id="mno">Not now</button><button class="btn red" id="myes">Accept</button></div>`, m => {
      $('#mno', m).onclick = () => { duel.lobby.send({ type: 'broadcast', event: 'reply', payload: { to: p.fromInfo.id, game: p.game, ok: false, fromInfo: meInfo() } }); close() };
      $('#myes', m).onclick = () => { duel.lobby.send({ type: 'broadcast', event: 'reply', payload: { to: p.fromInfo.id, game: p.game, ok: true, fromInfo: meInfo() } }); close(); startDuel(p.game, false, p.fromInfo) };
    });
  }

  function startDuel(game, host, them) {
    window.stopGame();
    const rounds = makeRounds(null);
    const st = { i: -1, me: 0, them: 0, right: 0, ans: {}, over: false };
    const ch = sb.channel('duel-' + game, { config: { broadcast: { self: false }, presence: { key: S.user.id } } });
    duel.ch = ch;
    app.innerHTML = board(meInfo(), them) + `<div class="card" style="text-align:center"><h2>Get ready…</h2></div>`;
    const send = (event, payload) => ch.send({ type: 'broadcast', event, payload });
    ch.on('broadcast', { event: 'round' }, ({ payload }) => playRound(payload.i));
    ch.on('broadcast', { event: 'answer' }, ({ payload }) => { gotAnswer(them.id, payload) });
    ch.on('broadcast', { event: 'end' }, () => endDuel());
    ch.on('presence', { event: 'leave' }, ({ key }) => { if (key === them.id && !st.over) { st.over = true; endDuel(`${them.name} left the game.`) } });
    let started = false;
    ch.on('presence', { event: 'sync' }, () => {
      if (!host || started) return;
      if (ch.presenceState()[them.id]) { started = true; later(() => nextRound(), 1200) }
    });
    ch.subscribe(s => { if (s === 'SUBSCRIBED') ch.track({ name: S.profile.display_name }) });

    function nextRound() { const i = st.i + 1; if (i >= ROUNDS) { send('end', {}); return endDuel() } send('round', { i }); playRound(i) }
    function playRound(i) {
      if (i <= st.i || st.over) return; st.i = i; st.ans[i] = st.ans[i] || {};
      const q = rounds[i % rounds.length];
      app.innerHTML = board(meInfo(), them) + questionHtml(q, i);
      setScores(st.me, st.them);
      if (st.ans[i][them.id]) $('#pThem').classList.add('done');
      let done = false;
      const t0 = runTimer(() => { if (!done) { done = true; answer(false, SECS * 1000) } });
      $('#op').onclick = e => {
        const b = e.target.closest('button'); if (!b || done) return; done = true;
        const ok = b.innerHTML === $('#op').children[q.opts.indexOf(q.right)].innerHTML;
        b.classList.add(ok ? 'ok' : 'no'); $('#op').children[q.opts.indexOf(q.right)].classList.add('ok');
        answer(ok, Date.now() - t0);
      };
      function answer(ok, ms) {
        const pts = points(ok, ms); if (ok) st.right++;
        send('answer', { i, pts, ok }); gotAnswer(S.user.id, { i, pts, ok });
        $('#fb').textContent = (ok ? `✔ +${pts}` : '✘ +0') + (st.ans[i][them.id] ? '' : ` · waiting for ${them.name}…`);
      }
      if (host) later(() => { if (st.i === i) nextRound() }, (SECS + 3) * 1000); // safety net if an answer is lost
    }
    function gotAnswer(who, p) {
      st.ans[p.i] = st.ans[p.i] || {}; if (st.ans[p.i][who]) return; st.ans[p.i][who] = p;
      if (who === S.user.id) st.me += p.pts; else st.them += p.pts;
      if (p.i === st.i) {
        setScores(st.me, st.them);
        if (who !== S.user.id && $('#pThem')) { $('#pThem').classList.add('done'); if (!st.ans[p.i][S.user.id]) { cutTimer(5000); const f = $('#fb'); if (f) f.textContent = `${them.name} has answered. 5 seconds left!` } }
        if (who === S.user.id && $('#pMe')) $('#pMe').classList.add('done');
        const both = st.ans[p.i][S.user.id] && st.ans[p.i][them.id];
        if (both) { const f = $('#fb'); if (f) f.textContent = `You +${st.ans[p.i][S.user.id].pts} · ${them.name} ${st.ans[p.i][them.id].ok ? '+' + st.ans[p.i][them.id].pts : 'missed'}`; if (host) later(() => { if (st.i === p.i) nextRound() }, 1000) }
      }
    }
    function endDuel(note) {
      if (st.done) return; st.done = true; st.over = true;
      const won = st.me > st.them;
      saveAttempt('games', 'duel', st.right, Math.max(1, st.i + 1), null, { against: them.name, me: st.me, them: st.them, won, mix: true });
      timers.forEach(clearTimeout); timers = [];
      app.innerHTML = board(meInfo(), them) + `<div class="card" style="text-align:center">${note ? `<p>${esc(note)}</p>` : ''}<h1>${won ? 'You win! 🏆' : st.me === st.them ? "It's a draw!" : `${esc(them.name)} wins!`}</h1><p>You got ${st.right} right.</p><div class="row" style="justify-content:center"><button class="btn" id="home">Home</button></div></div>`;
      setScores(st.me, st.them);
      $('#home').onclick = () => { if (duel.ch) { sb.removeChannel(duel.ch); duel.ch = null } home() };
    }
  }
})();
