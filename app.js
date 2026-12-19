/* Study Den: logins, subjects, scores, recommendations, parent view */
'use strict';
const sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true } });
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
const pct = (s, t) => t ? Math.round(100 * s / t) : 0;
const S = { user: null, profile: null, subjects: [], attempts: [], people: [] };
window.S = S; window.sb = sb; window.esc = esc; window.shuffle = shuffle;

/* ---------- modal ---------- */
function modal(html, bind) {
  const m = $('#modal'); m.innerHTML = `<div class="card">${html}</div>`; m.hidden = false;
  bind && bind(m); return () => { m.hidden = true; m.innerHTML = '' };
}
window.modal = modal;

/* ---------- login ---------- */
async function showLogin() {
  $('#who').innerHTML = '';
  app.innerHTML = `<div class="hero"><h1>Who is studying today?</h1><p class="muted">Tap your name, then type your PIN.</p></div><div class="who-grid" id="tiles"><p class="loading">Loading…</p></div>`;
  const { data, error } = await sb.rpc('login_names');
  if (error) { $('#tiles').innerHTML = `<p class="err">Can't reach the study server. Check the internet and try again.</p><button class="btn" onclick="location.reload()">Try again</button>`; return }
  $('#tiles').innerHTML = data.map(p => `<button class="who-tile ${p.role}" data-login="${esc(p.login)}" data-name="${esc(p.display_name)}"><span class="av">${esc(p.avatar || '🙂')}</span>${esc(p.display_name)}</button>`).join('');
  $('#tiles').onclick = e => { const b = e.target.closest('button'); if (b) pinPad(b.dataset.login, b.dataset.name) };
}
function pinPad(login, name) {
  let pin = '';
  app.innerHTML = `<div class="hero"><h1>Hi ${esc(name)}!</h1><p class="muted">Type your 4-number PIN</p></div>
  <div class="pin-dots" id="dots">${'<span></span>'.repeat(4)}</div><div class="err" id="perr"></div>
  <div class="pad" id="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button>${n}</button>`).join('')}<button data-k="back" aria-label="Back">⬅</button><button>0</button><button data-k="del" aria-label="Delete">⌫</button></div>`;
  const draw = () => [...$('#dots').children].forEach((d, i) => d.classList.toggle('on', i < pin.length));
  $('#pad').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k === 'back') return showLogin();
    if (b.dataset.k === 'del') { pin = pin.slice(0, -1); draw(); return }
    if (pin.length >= 4) return;
    pin += b.textContent; draw();
    if (pin.length === 4) {
      $('#perr').textContent = 'Checking…';
      const { error } = await sb.auth.signInWithPassword({ email: `${login}@${CFG.domain}`, password: `fs-${pin}-study` });
      if (error) { pin = ''; draw(); $('#perr').textContent = /fetch|network/i.test(error.message) ? 'No internet. Try again.' : 'Wrong PIN. Try again.'; return }
      start();
    }
  };
}

/* ---------- data ---------- */
async function loadAll() {
  const uid = S.user.id;
  const [p, ppl, subs] = await Promise.all([
    sb.from('profiles').select('*').eq('id', uid).single(),
    sb.from('profiles').select('id,display_name,class_level,role,avatar,daily_target,car'),
    sb.from('subjects').select('id,title,class_level,term,sort_order,data,updated_at').order('sort_order')
  ]);
  if (p.error) throw p.error;
  const [rep, pur, prz] = await Promise.all([sb.from('report_scores').select('*'), sb.from('purchases').select('*'), sb.from('prizes').select('*')]);
  S.reports = rep.data || []; S.purchases = pur.data || []; S.prizes = prz.data || [];
  S.profile = p.data; S.people = ppl.data || [];
  const rows = subs.data || [];
  let n = 0; const prog = () => { const el = $('.loading'); if (el) el.textContent = `Loading your subjects… ${n}/${rows.length}` };
  S.subjects = await Promise.all(rows.map(async s => { let d = {}; try { d = await loadPack(s.data.html || '') } catch (e) { console.error(s.id, e) } n++; prog(); return { ...s, ...d, data: undefined } }));
  await loadAttempts();
}
async function loadAttempts() {
  const { data } = await sb.from('attempts').select('*').order('created_at', { ascending: false }).limit(1000);
  S.attempts = data || [];
}
async function saveAttempt(subject_id, activity, score, total, topic = null, details = null) {
  const row = { user_id: S.user.id, subject_id, activity, score, total, topic, details };
  S.attempts.unshift({ ...row, created_at: new Date().toISOString() });
  const { error } = await sb.from('attempts').insert(row);
  if (error) console.warn('save failed', error);
}
window.saveAttempt = saveAttempt;

/* ---------- performance & recommendation ---------- */
function stats(userId, subjectId) {
  const list = S.attempts.filter(a => a.user_id === userId && a.subject_id === subjectId && a.total > 0 && !String(a.activity).startsWith('mini-'));
  const recent = list.slice(0, 8);
  const s = recent.reduce((x, a) => x + Number(a.score), 0), t = recent.reduce((x, a) => x + Number(a.total), 0);
  const last = list[0] ? new Date(list[0].created_at) : null;
  const days = last ? Math.floor((Date.now() - last) / 864e5) : null;
  // topic accuracy from quizzes
  const topics = {};
  list.filter(a => a.details && a.details.topics).slice(0, 15).forEach(a => {
    for (const [k, [r, n]] of Object.entries(a.details.topics)) { topics[k] = topics[k] || [0, 0]; topics[k][0] += r; topics[k][1] += n }
  });
  return { count: list.length, mastery: t ? s / t : null, days, topics };
}
function weakTopic(subj, st) {
  let worst = null;
  for (const [k, [r, n]] of Object.entries(st.topics)) { if (n >= 2 && subj.topics[k] && (!worst || r / n < worst.acc)) worst = { k, acc: r / n } }
  return worst && worst.acc < 0.8 ? worst : null;
}
// A topic is mastered after 100% in two topic quizzes in a row.
function topicState(userId, subj) {
  const out = {};
  for (const k of Object.keys(subj.topics)) {
    if (k === 'all') continue;
    const qs = S.attempts.filter(a => a.user_id === userId && a.subject_id === subj.id && a.activity === 'quiz' && a.topic === k && a.total > 0);
    const full = qs.slice(0, 2).filter(a => Number(a.score) === Number(a.total)).length;
    out[k] = { tries: qs.length, mastered: full === 2, last: qs[0] ? Number(qs[0].score) / Number(qs[0].total) : null };
  }
  return out;
}
window.topicState = topicState;
function reportFor(userId, subjectId) { return (S.reports || []).find(r => r.user_id === userId && r.subject_id === subjectId) }
window.reportFor = reportFor;
function recommend(userId) {
  const subs = S.subjects.filter(s => s.class_level === (S.people.find(p => p.id === userId) || S.profile).class_level);
  if (!subs.length) return null;
  const scored = subs.map(s => {
    const st = stats(userId, s.id), rp = reportFor(userId, s.id), ts = topicState(userId, s);
    const keys = Object.keys(ts), done = keys.filter(k => ts[k].mastered).length;
    let score, why;
    if (st.count === 0) { score = 2; why = `You haven't tried ${s.title} yet. Let's start!` }
    else {
      const m = st.mastery, d = Math.min(st.days, 7);
      score = (1 - m) * 0.7 + (d / 7) * 0.3;
      if (m < 0.6) why = `Your ${s.title} score is ${Math.round(m * 100)}%. Let's push it up!`;
      else if (st.days >= 3) why = `It's been ${st.days} days since you practised ${s.title}.`;
      else why = `${s.title} is at ${Math.round(m * 100)}%. A little more makes it perfect.`;
    }
    let timed = false;
    if (rp) {
      score += (100 - Number(rp.total)) / 30;  // the lower the report score, the more often it comes up
      if (keys.length && done === keys.length) score -= 0.5;
      why = `Report card: ${Number(rp.total)}% in ${s.title}. Target: 100%! ` + (st.count ? why.replace(/^You haven't.*$/, '') : '');
      if (Number(rp.class_score) - Number(rp.exam_score) >= 5 && (s.paper.A.length + s.paper.TF.length)) { timed = true; why += ' Your exam mark was lower than your classwork, so try a timed paper.' }
    }
    const wt = weakTopic(s, st);
    const next = keys.find(k => !ts[k].mastered && ts[k].tries) || keys.find(k => !ts[k].mastered);
    if (wt) why += ` Focus on: ${s.topics[wt.k]}.`;
    else if (!timed && next && st.count) why += ` Next topic to master: ${s.topics[next]}.`;
    return { s, score, why, wt, timed, topic: wt ? wt.k : (st.count ? next : null) };
  }).sort((a, b) => b.score - a.score);
  return scored[0];
}
function todayCount(userId) { const t = new Date().toDateString(); return S.attempts.filter(a => a.user_id === userId && new Date(a.created_at).toDateString() === t && a.activity !== 'cards').length }
function streak(userId) {
  const days = new Set(S.attempts.filter(a => a.user_id === userId).map(a => new Date(a.created_at).toDateString()));
  let n = 0; const d = new Date(); if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
  while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1) }
  return n;
}
window.streakOf = streak;
function mySubjects() { return S.subjects.filter(s => s.class_level === S.profile.class_level) }
window.mySubjects = mySubjects;
const barClass = m => m == null ? '' : m < 0.5 ? 'low' : m < 0.75 ? 'mid' : '';

/* ---------- header ---------- */
function drawWho() {
  $('#who').innerHTML = `<span>${esc(S.profile.avatar || '')} ${esc(S.profile.display_name)}</span><button id="out">Switch</button>`;
  $('#out').onclick = async () => { window.leaveLobby && window.leaveLobby(); await sb.auth.signOut(); S.user = null; showLogin() };
}
window.drawWho = drawWho;
$('#homeBtn').onclick = () => { if (S.profile) home() };

/* ---------- home ---------- */
function home() {
  window.stopGame && window.stopGame();
  if (S.profile.role === 'parent') return parentView();
  const rec = recommend(S.user.id);
  const subs = mySubjects();
  const today = todayCount(S.user.id), goal = S.profile.daily_target || 1, stk = streak(S.user.id);
  app.innerHTML = `
  <h1>Hello, ${esc(S.profile.display_name)}!</h1>
  ${window.rewardStrip ? window.rewardStrip() : ''}
  <div class="goal"><div><b>Today's goal:</b> ${Math.min(today, goal)} of ${goal} done ${today >= goal ? '✅' : ''}</div><div class="bar"><i style="width:${Math.min(100, Math.round(100 * today / goal))}%"></i></div><div class="small muted">${stk ? `🔥 ${stk}-day streak` : 'Start a streak today!'} · A topic gets a ⭐ when you score 100% twice in a row.</div></div>
  ${rec ? `<section class="pick"><span class="lab">Today's pick for you</span><h2>${esc(rec.s.title)}</h2><p style="margin:0">${esc(rec.why)}</p>
    <button class="btn" id="goPick">${rec.timed ? 'Start a timed paper' : rec.topic ? 'Start quiz' : 'Start now'}</button></section>` : ''}
  <h2>My subjects</h2>
  ${subs.length ? `<div class="grid" id="subs">${subs.map(s => { const st = stats(S.user.id, s.id); const m = st.mastery; const ts = topicState(S.user.id, s), tk = Object.keys(ts), ms = tk.filter(k => ts[k].mastered).length; return `<button class="subj" data-id="${esc(s.id)}"><b>${esc(s.title)}</b><span class="muted small">${st.count ? `${Math.round(m * 100)}% recently` : 'Not started'}${tk.length ? ` · ⭐ ${ms}/${tk.length} topics` : ''}</span><div class="bar"><i class="${barClass(m)}" style="width:${m == null ? 0 : Math.round(m * 100)}%"></i></div></button>` }).join('')}</div>` : '<p class="muted">No subjects yet. Ask your parent to add some.</p>'}
  <h2 style="margin-top:22px">Games</h2>
  <div class="games">
    <button class="game xmas" id="gMini"><b>🎄 Christmas mini-games</b><span>Sleigh Sums, Light the Tree, Snowballs, Memory Match and the Holiday Calendar.</span></button>
    <button class="game" id="gCpu"><b>Quiz race</b><span>Beat Kofi the Robot. Fastest right answer wins.</span></button>
    <button class="game duel" id="gDuel"><b>Challenge a friend</b><span id="onlineTxt">Play head-to-head, phone vs phone.</span></button>
  </div>`;
  if (rec) $('#goPick').onclick = () => rec.timed ? openSubject(rec.s.id, 'paper') : openSubject(rec.s.id, rec.topic ? 'quiz' : null, rec.topic || null);
  const sg = $('#subs'); if (sg) sg.onclick = e => { const b = e.target.closest('.subj'); if (b) openSubject(b.dataset.id) };
  $('#gCpu').onclick = () => window.cpuSetup();
  $('#gMini').onclick = () => window.miniHub();
  window.bindRewardStrip && window.bindRewardStrip();
  $('#gDuel').onclick = () => window.duelLobby();
  window.joinLobby && window.joinLobby();
}
window.home = home;

/* ---------- subject ---------- */
const TABS = [['notes', 'Notes'], ['cards', 'Flashcards'], ['quiz', 'Quiz'], ['sort', 'Sort it!'], ['paper', 'Practice paper'], ['watch', 'Watch & learn']];
function openSubject(id, tab, topic) {
  app.onclick = null;
  const s = S.subjects.find(x => x.id === id); if (!s) return home();
  const st = stats(S.user.id, s.id);
  const avail = TABS.filter(([k]) => k === 'notes' ? s.notes : k === 'cards' ? s.cards.length : k === 'quiz' ? s.quiz.length : k === 'watch' ? true : k === 'sort' ? Object.keys(s.sort).length : (s.paper.A.length + s.paper.TF.length + s.paper.F.length + s.paper.D.length));
  tab = tab || (st.count ? 'quiz' : 'notes');
  app.innerHTML = `<button class="btn ghost" id="back">⬅ My subjects</button><h1>${esc(s.title)}</h1>
  <nav class="tabs" id="tabs">${avail.map(([k, n]) => `<button data-k="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</nav><div id="pane"></div>`;
  $('#back').onclick = home;
  $('#tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return;[...$('#tabs').children].forEach(x => x.classList.toggle('on', x === b)); show(b.dataset.k) };
  function show(k, t) { const p = $('#pane'); ({ notes: notesView, cards: cardsView, quiz: quizView, sort: sortView, paper: paperView, watch: watchView })[k](s, p, t); window.scrollTo(0, 0) }
  show(tab, topic);
}
window.openSubject = openSubject;

/* ---------- watch & learn ---------- */
// Search links only (no fixed video ids), so nothing goes stale. Khan Academy for Maths, Science and Computing.
const WATCH = {
  science: [['🧪', 'experiment for kids'], ['🔎', 'explained for kids']],
  maths: [['✏️', 'for kids explained'], ['🧮', 'real life examples for kids']],
  english: [['📖', 'for kids lesson'], ['🎵', 'song for kids']],
  history: [['🇬🇭', 'Ghana history for kids'], ['🎭', 'Ghana documentary for children']],
  rme: [['🙏', 'Ghana for kids'], ['📖', 'story for kids']],
  'creative-arts': [['🥁', 'Ghana cultural performance'], ['🎨', 'for kids how to']],
  ict: [['💻', 'for kids'], ['🖱️', 'computer basics for kids']],
  computing: [['💻', 'for kids'], ['🖱️', 'computer basics for kids']],
  french: [['🇫🇷', 'French for kids'], ['🎵', 'French song for kids']]
};
const KHAN = ['maths', 'science', 'computing', 'ict'];
function watchTopics(s) {
  let t = Object.values(s.topics || {}).filter(x => typeof x === 'string');
  if (!t.length && s.notes) { const d = document.createElement('div'); d.innerHTML = s.notes; t = [...d.querySelectorAll('h2,h3')].map(h => h.textContent.trim()).filter(x => x && x.length < 60) }
  return [...new Set(t)].slice(0, 14);
}
function watchView(s, p) {
  const kind = Object.keys(WATCH).find(k => s.id.startsWith(k)) || 'english';
  const base = s.title.replace(/\(.*?\)|B\d|Basic \d/gi, '').trim();
  const lvl = s.class_level === 'B3' ? 'grade 3' : 'grade 5';
  const yt = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
  const ka = q => 'https://www.khanacademy.org/search?page_search_query=' + encodeURIComponent(q);
  const topics = watchTopics(s);
  p.innerHTML = `<div class="card" style="background:var(--gold2)"><b>👀 Watch with a grown-up.</b> These links search YouTube${KHAN.includes(kind) ? ' and Khan Academy' : ''} for short lessons, experiments and real-life demonstrations. Pick a video from a trusted channel, and ask your parent before watching.</div>
  ${(topics.length ? topics : [base]).map(t => `<div class="card"><h3>${esc(t)}</h3><div class="watch">
    ${WATCH[kind].map(([i, suf]) => `<a class="w" target="_blank" rel="noopener" href="${yt(`${t} ${suf}`)}"><span>${i}</span><div>YouTube: ${esc(t)} <small>${esc(suf)}</small></div></a>`).join('')}
    ${KHAN.includes(kind) ? `<a class="w" target="_blank" rel="noopener" href="${ka(t)}"><span>🎓</span><div>Khan Academy: ${esc(t)} <small>free lessons and practice (${lvl})</small></div></a>` : ''}
  </div></div>`).join('')}`;
}

function notesView(s, p) {
  p.innerHTML = '<div id="nhost"></div>';
  const root = $('#nhost').attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${s.style}\n:host{display:block;background:transparent}.wrap{max-width:none;padding:0}.panel{display:block}</style><div class="wrap">${s.notes}</div>`;
  root.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    e.preventDefault(); const t = root.getElementById(a.getAttribute('href').slice(1)); t && t.scrollIntoView({ behavior: 'smooth' });
  });
}

function cardsView(s, p) {
  let deck = shuffle(s.cards), i = 0, know = 0, back = false;
  const draw = () => {
    if (i >= deck.length) {
      know = Math.min(know, s.cards.length); saveAttempt(s.id, 'cards', know, s.cards.length);
      p.innerHTML = `<div class="card"><div class="big-score">${know}/${s.cards.length}</div><h2 style="text-align:center">cards you knew</h2><div class="row" style="justify-content:center"><button class="btn" id="again">Go again</button></div></div>`;
      $('#again').onclick = () => cardsView(s, p); return;
    }
    const [f, b] = deck[i];
    p.innerHTML = `<div class="meta"><span>Tap the card to flip it</span><span>${i + 1} / ${deck.length}</span></div>
    <div class="flash"><button id="fc" class="${back ? 'back' : ''}">${back ? b : f}</button></div>
    <div class="row" style="justify-content:center">${back ? '<button class="btn red" id="no">Not yet</button><button class="btn" id="yes">I knew it!</button>' : '<button class="btn gold" id="flip">Show answer</button>'}</div>`;
    $('#fc').onclick = () => { back = !back; draw() };
    if (back) { $('#yes').onclick = () => { know++; i++; back = false; draw() }; $('#no').onclick = () => { if (deck.length < s.cards.length * 2) deck.push(deck[i]); i++; back = false; draw() } }
    else $('#flip').onclick = () => { back = true; draw() };
  };
  // "Not yet" puts the card at the end of the deck, but stops repeating once the deck doubles
  draw();
}

function quizView(s, p, topic) {
  const st = stats(S.user.id, s.id);
  const topicKeys = Object.keys(s.topics).filter(k => k === 'all' || s.quiz.some(q => q.t === k));
  if (!topicKeys.length) topicKeys.push('all');
  let tk = topic && topicKeys.includes(topic) ? topic : null;
  const label = k => s.topics[k] || 'Mix of everything';
  const weak = k => { const t = st.topics[k]; return t && t[1] >= 2 && t[0] / t[1] < 0.7 };
  const tstate = topicState(S.user.id, s);
  if (!tk) {
    p.innerHTML = `<div class="card"><h2>Pick a topic</h2><p class="muted small">⭐ = mastered (100% twice in a row). Red dot = needs more practice.</p>
    <div class="chips" id="tp">${topicKeys.map(k => `<button data-k="${esc(k)}">${tstate[k] && tstate[k].mastered ? '⭐ ' : ''}${esc(label(k))}${weak(k) ? ' <span class="w">●</span>' : ''}</button>`).join('')}</div></div>`;
    $('#tp').onclick = e => { const b = e.target.closest('button'); if (b) quizView(s, p, b.dataset.k) };
    return;
  }
  const pool = tk === 'all' ? s.quiz : s.quiz.filter(q => q.t === tk);
  const qs = shuffle(pool).slice(0, 10).map(q => ({ ...q, opts: shuffle(q.o) }));
  let i = 0, score = 0; const tops = {};
  const draw = () => {
    if (i >= qs.length) {
      saveAttempt(s.id, 'quiz', score, qs.length, tk, { topics: tops });
      const nowM = tk !== 'all' && (topicState(S.user.id, s)[tk] || {}).mastered;
      p.innerHTML = `<div class="card"><div class="big-score">${score}/${qs.length}</div><h2 style="text-align:center">${nowM ? '⭐ Topic mastered! 100% twice in a row!' : score === qs.length ? (tk !== 'all' ? 'Perfect! Get 100% once more to master this topic.' : 'Perfect! 🏆') : score >= qs.length * .7 ? 'Great work! Aim for 100%.' : 'Good try! Practise again.'}</h2>
      <div class="row" style="justify-content:center"><button class="btn" id="again">Same topic again</button><button class="btn ghost" id="other">Other topic</button></div></div>`;
      $('#again').onclick = () => quizView(s, p, tk); $('#other').onclick = () => quizView(s, p); return;
    }
    const q = qs[i];
    p.innerHTML = `<div class="card"><div class="meta"><span>${esc(label(tk))}</span><span>${i + 1} / ${qs.length} · Score ${score}</span></div>
    <div class="q">${q.q}</div><div class="opts" id="op">${q.opts.map(o => `<button>${o}</button>`).join('')}</div><div class="fb" id="fb"></div></div>`;
    let done = false;
    $('#op').onclick = e => {
      const b = e.target.closest('button'); if (!b || done) return; done = true;
      const idx = [...$('#op').children].indexOf(b), ok = q.opts[idx] === q.o[0];
      tops[q.t] = tops[q.t] || [0, 0]; tops[q.t][1]++; if (ok) { score++; tops[q.t][0]++ }
      b.classList.add(ok ? 'ok' : 'no');
      if (!ok) $('#op').children[q.opts.indexOf(q.o[0])].classList.add('ok');
      $('#fb').innerHTML = (ok ? '✔ Correct! ' : '✘ Not quite. ') + (q.e || '');
      const nx = document.createElement('button'); nx.className = 'btn'; nx.style.marginTop = '12px'; nx.textContent = i + 1 < qs.length ? 'Next ➜' : 'See my score';
      nx.onclick = () => { i++; draw() }; $('#fb').after(nx);
    };
  };
  draw();
}

function sortView(s, p, key) {
  const sets = Object.entries(s.sort);
  if (!key) {
    p.innerHTML = `<div class="card"><h2>Sort it!</h2><p class="muted small">Put each thing in the right group.</p><div class="chips" id="ss">${sets.map(([k, [n]]) => `<button data-k="${esc(k)}">${esc(n)}</button>`).join('')}</div></div>`;
    $('#ss').onclick = e => { const b = e.target.closest('button'); if (b) sortView(s, p, b.dataset.k) }; return;
  }
  const [title, bins, items] = s.sort[key];
  const q = shuffle(items); let i = 0, score = 0;
  const draw = () => {
    if (i >= q.length) {
      saveAttempt(s.id, 'sort', score, q.length, key);
      p.innerHTML = `<div class="card"><div class="big-score">${score}/${q.length}</div><h2 style="text-align:center">${score === q.length ? 'Perfect sorting! 🏆' : 'Well done!'}</h2><div class="row" style="justify-content:center"><button class="btn" id="again">Again</button><button class="btn ghost" id="other">Another set</button></div></div>`;
      $('#again').onclick = () => sortView(s, p, key); $('#other').onclick = () => sortView(s, p); return;
    }
    const [item, ans] = q[i];
    p.innerHTML = `<div class="card"><div class="meta"><span>${esc(title)}</span><span>${i + 1} / ${q.length} · Score ${score}</span></div><div class="sitem">${item}</div>
    <div class="bins" id="bn">${bins.map(b => `<button>${b}</button>`).join('')}</div><div class="fb" id="fb"></div></div>`;
    let done = false;
    $('#bn').onclick = e => {
      const b = e.target.closest('button'); if (!b || done) return; done = true;
      const ok = [...$('#bn').children].indexOf(b) === ans; if (ok) score++;
      b.classList.add(ok ? 'ok' : 'no'); if (!ok) $('#bn').children[ans].classList.add('ok');
      $('#fb').textContent = ok ? '✔ Correct!' : `It goes in "${bins[ans].replace(/<[^>]+>/g, '')}".`;
      setTimeout(() => { i++; draw() }, ok ? 700 : 1600);
    };
  };
  draw();
}

/* ---------- practice paper ---------- */
const norm = x => String(x).toLowerCase().replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\b(the|a|an)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
function lev(a, b) { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++)d[0][j] = j; for (let i = 1; i <= m; i++)for (let j = 1; j <= n; j++)d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n] }
function fillOk(given, ans) {
  const g = norm(given); if (!g) return false;
  return String(ans).split(/\/|\bor\b|,|;/i).map(norm).filter(Boolean).some(a => a === g || (a.length > 4 && lev(a, g) <= 1) || (a.length > 3 && g.includes(a)));
}
function paperView(s, p) {
  const P = s.paper, key = `paper_${S.user.id}_${s.id}`;
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(key) || '{}') } catch (e) { }
  const ans = saved.ans || {}; const dMarks = saved.d || {}; let timer = saved.timer || null;
  const letters = 'ABCD';
  const Aright = r => typeof r[2] === 'string' ? letters.indexOf(r[2].toUpperCase()) : r[2];
  const dTotal = P.D.reduce((x, r) => x + r.m, 0);
  const total = P.A.length + P.TF.length + P.F.length + dTotal;
  p.innerHTML = `<div class="paper card" id="pp"><h2>Practice paper</h2><p class="muted small">${total} marks. Your answers are kept on this phone until you submit.</p>
  <div class="card" id="tmode" style="margin:8px 0"><b>Exam practice:</b> do it against the clock, like the real exam. <div class="row" style="margin-top:8px">${[30, 45, 60].map(m => `<button class="btn ghost" data-min="${m}">${m} min</button>`).join('')}</div></div>
  ${P.A.length ? `<h3>Section A: choose the right answer</h3><ol>${P.A.map((r, i) => `<li>${r[0]}<div class="mc" data-k="A${i}">${r[1].map((o, j) => `<button data-v="${j}">${letters[j]}. ${o}</button>`).join('')}</div><span class="mark" id="mA${i}"></span></li>`).join('')}</ol>` : ''}
  ${P.TF.length ? `<h3>Section B: True or False</h3><ol>${P.TF.map((r, i) => `<li>${r[0]}<div class="mc" data-k="T${i}"><button data-v="True">True</button><button data-v="False">False</button></div><span class="mark" id="mT${i}"></span></li>`).join('')}</ol>` : ''}
  ${P.F.length ? `<h3>Section C: fill in the gap</h3><ol>${P.F.map((r, i) => `<li>${r[0]}<input data-k="F${i}" autocomplete="off" aria-label="Answer ${i + 1}"><span class="mark" id="mF${i}"></span><div class="key">Answer: ${r[1]}</div></li>`).join('')}</ol>` : ''}
  ${P.D.length ? `<h3>Section D: write your answers</h3><p class="muted small">After you submit, compare with the answer and give yourself marks. A parent can check.</p><ol>${P.D.map((r, i) => `<li>${r.q} <span class="muted small">(${r.m} mark${r.m > 1 ? 's' : ''})</span><textarea data-k="D${i}" rows="3" aria-label="Answer ${i + 1}"></textarea><div class="key">Answer: ${r.a}</div><div class="step" data-d="${i}" hidden><button data-s="-1" aria-label="Less">−</button><b id="dv${i}">0</b>/${r.m}<button data-s="1" aria-label="More">+</button></div></li>`).join('')}</ol>` : ''}
  <div class="sticky-total"><span id="tot">Answered <b id="cnt">0</b></span><button class="btn gold" id="sub">Submit my paper</button></div></div>`;
  const pp = $('#pp');
  const persist = () => { try { localStorage.setItem(key, JSON.stringify({ ans, d: dMarks, timer })) } catch (e) { } $('#cnt').textContent = Object.values(ans).filter(v => v !== '' && v != null).length };
  pp.querySelectorAll('.mc').forEach(mc => { const v = ans[mc.dataset.k]; if (v != null) [...mc.children].forEach(b => b.classList.toggle('sel', b.dataset.v == v)) });
  pp.querySelectorAll('input,textarea').forEach(el => { el.value = ans[el.dataset.k] || ''; el.oninput = () => { ans[el.dataset.k] = el.value; persist() } });
  pp.onclick = e => {
    const b = e.target.closest('.mc button');
    if (b && !pp.classList.contains('done')) { const mc = b.parentNode; ans[mc.dataset.k] = b.dataset.v;[...mc.children].forEach(x => x.classList.toggle('sel', x === b)); persist() }
    const st = e.target.closest('.step button');
    if (st) { const i = st.parentNode.dataset.d, r = P.D[i]; dMarks[i] = Math.max(0, Math.min(r.m, (dMarks[i] || 0) + Number(st.dataset.s))); $('#dv' + i).textContent = dMarks[i]; persist(); tally() }
  };
  persist();
  let tick = null;
  const runClock = () => {
    const tm = $('#tmode'); if (!timer) return;
    tm.innerHTML = `<b>Timed paper:</b> <span class="timer-chip" id="clock"></span> <span class="muted small">It marks itself when time runs out.</span>`;
    const step = () => {
      if (!document.body.contains(pp)) return clearInterval(tick);
      const left = timer.start + timer.mins * 60000 - Date.now(), el = $('#clock');
      if (el) el.textContent = left > 0 ? `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')} left` : "Time's up";
      if (left <= 0) { clearInterval(tick); if (!pp.classList.contains('done')) { $('#sub').click(); modal(`<h2>Time's up! ⏰</h2><p>Your paper has been marked. Check Section D and save your score.</p><button class="btn" id="mok2">OK</button>`, m => $('#mok2', m).onclick = () => $('#modal').hidden = true) } }
    };
    step(); tick = setInterval(step, 1000);
  };
  $('#tmode').onclick = e => { const b = e.target.closest('button[data-min]'); if (!b || timer) return; timer = { start: Date.now(), mins: Number(b.dataset.min) }; persist(); runClock(); window.scrollTo(0, 0) };
  if (timer) runClock();
  let auto = 0;
  function tally() { const d = Object.values(dMarks).reduce((x, v) => x + v, 0); $('#tot').innerHTML = `Score <b>${auto + d}</b> / ${total}`; return auto + d }
  $('#sub').onclick = () => {
    if (pp.classList.contains('done')) {
      const sc = tally();
      saveAttempt(s.id, 'paper', sc, total, timer ? 'timed' : null, { auto, d: dMarks, timed: timer ? { mins: timer.mins, used: Math.round((Math.min(Date.now(), timer.start + timer.mins * 60000) - timer.start) / 60000) } : null });
      clearInterval(tick);
      try { localStorage.removeItem(key) } catch (e) { }
      modal(`<div class="big-score">${sc}/${total}</div><h2>${pct(sc, total)}%</h2><p>Your score is saved.</p><button class="btn" id="mok">Done</button>`, m => $('#mok', m).onclick = () => { $('#modal').hidden = true; openSubject(s.id, 'paper') });
      return;
    }
    auto = 0;
    const mark = (id, ok, right) => { const el = $('#' + id); el.className = 'mark ' + (ok ? 'ok' : 'no'); el.textContent = ok ? ' ✔' : ' ✘ ' + (right || '') ; if (ok) auto++ };
    P.A.forEach((r, i) => { const ri = Aright(r); mark('mA' + i, Number(ans['A' + i]) === ri && ans['A' + i] != null, `Answer: ${letters[ri]}`); const mc = pp.querySelector(`[data-k="A${i}"]`); mc.children[ri] && mc.children[ri].classList.add('right') });
    P.TF.forEach((r, i) => mark('mT' + i, ans['T' + i] === r[1], `Answer: ${r[1]}`));
    P.F.forEach((r, i) => mark('mF' + i, fillOk(ans['F' + i] || '', r[1])));
    pp.classList.add('done'); pp.querySelectorAll('.step').forEach(x => x.hidden = false);
    pp.querySelectorAll('input,textarea').forEach(x => x.readOnly = true);
    tally();
    $('#sub').textContent = P.D.length ? 'Save my score' : 'Save my score';
    if (P.D.length) modal(`<h2>Sections A to C marked: ${auto}/${P.A.length + P.TF.length + P.F.length}</h2><p>Now look at the answers in Section D and give yourself marks with + and −. Then tap <b>Save my score</b>.</p><button class="btn" id="mok">OK</button>`, m => $('#mok', m).onclick = () => { $('#modal').hidden = true; const d = pp.querySelector('.step'); d && d.scrollIntoView({ behavior: 'smooth', block: 'center' }) });
  };
}

/* ---------- parent view ---------- */
function parentView() {
  const kids = S.people.filter(p => p.role === 'pupil');
  const subName = id => id === 'games' ? 'Games (mix)' : (S.subjects.find(s => s.id === id) || {}).title || id;
  const act = { quiz: 'Quiz', cards: 'Flashcards', sort: 'Sort it', paper: 'Practice paper', 'game-cpu': 'Quiz race', duel: 'Duel', 'mini-sleigh': 'Sleigh Sums', 'mini-tree': 'Light the Tree', 'mini-snow': 'Snowball Number Line', 'mini-memory': 'Memory Match', 'mini-calendar': 'Holiday Calendar' };
  app.innerHTML = `<h1>Parent view</h1><p class="muted">Each subject shows the Term 1 report score, the recent average in the app, and the 100% target (the end of each bar). Subjects are listed with the lowest report score first.</p>` + kids.map(k => {
    const rs = id => { const r = reportFor(k.id, id); return r ? Number(r.total) : 101 };
    const subs = S.subjects.filter(s => s.class_level === k.class_level).sort((a, b) => rs(a.id) - rs(b.id));
    const mine = S.attempts.filter(a => a.user_id === k.id);
    const week = mine.filter(a => Date.now() - new Date(a.created_at) < 7 * 864e5).length;
    const saveS = S.profile; S.profile = k; const rec = recommend(k.id); S.profile = saveS;
    return `<section class="card"><h2>${esc(k.avatar || '')} ${esc(k.display_name)} <span class="muted small">(${esc(k.class_level)})</span></h2>
    <p>${week} activities this week · 🔥 ${streak(k.id)}-day streak · today ${todayCount(k.id)} of ${k.daily_target || 1} done. ${rec ? `Suggested next: <b>${esc(rec.s.title)}</b>. ${esc(rec.why)}` : ''}</p>
    ${subs.map(s => { const st = stats(k.id, s.id), m = st.mastery, wt = weakTopic(s, st), rp = reportFor(k.id, s.id), ts = topicState(k.id, s), tk = Object.keys(ts), todo = tk.filter(x => !ts[x].mastered), app = m == null ? null : Math.round(m * 100);
      return `<div class="prow"><div class="row" style="justify-content:space-between"><b>${esc(s.title)}</b><span class="muted small">${st.count ? `${st.count} tries · last ${st.days === 0 ? 'today' : st.days + 'd ago'}` : 'not started in the app'}</span></div>
      <div class="cmp"><span>Report</span><div class="bar t100"><i class="rep" style="width:${rp ? Number(rp.total) : 0}%"></i></div><b>${rp ? Number(rp.total) + '%' : '–'}</b></div>
      <div class="cmp"><span>App now</span><div class="bar t100"><i class="${barClass(m)}" style="width:${app || 0}%"></i></div><b>${app == null ? '–' : app + '%'}</b></div>
      ${rp ? `<div class="small muted">Class ${Number(rp.class_score)}/50 · Exam ${Number(rp.exam_score)}/50 · ${esc(rp.position || '')} · target 100%</div>` : ''}
      <div class="small">⭐ ${tk.length - todo.length}/${tk.length} topics mastered${todo.length && todo.length <= 6 ? ': still to do: ' + todo.map(x => esc(s.topics[x])).join(', ') : ''}</div>
      ${wt ? `<div class="small" style="color:var(--red)">Weak topic: ${esc(s.topics[wt.k])} (${Math.round(wt.acc * 100)}%)</div>` : ''}</div>` }).join('')}
    ${window.parentRewards ? window.parentRewards(k) : ''}
    <h3>Recent activity</h3>${mine.length ? `<div class="scroll"><table class="t"><tr><th>When</th><th>Subject</th><th>Activity</th><th>Score</th></tr>${mine.slice(0, 12).map(a => `<tr><td>${new Date(a.created_at).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</td><td>${esc(subName(a.subject_id))}</td><td>${esc(act[a.activity] || a.activity)}</td><td>${esc(a.score)}/${esc(a.total)}</td></tr>`).join('')}</table></div>` : '<p class="muted">Nothing yet.</p>'}
    </section>`;
  }).join('') + `<section class="card"><h2>Subjects in the app</h2>${S.subjects.map(s => `<div class="row" style="justify-content:space-between"><span>${esc(s.title)} <span class="muted small">${esc(s.class_level)} · ${esc(s.term)}</span></span><button class="btn ghost" data-id="${esc(s.id)}">Open</button></div>`).join('')}</section>`;
  app.onclick = e => { const b = e.target.closest('button[data-id]'); if (b && S.profile.role === 'parent') openSubject(b.dataset.id) };
  window.bindParentRewards && window.bindParentRewards();
}

/* ---------- start ---------- */
async function start() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return showLogin();
  S.user = session.user;
  app.innerHTML = '<p class="loading">Loading your subjects…</p>';
  try { await loadAll() } catch (e) { console.error(e); await sb.auth.signOut(); return showLogin() }
  drawWho(); home();
}
window.addEventListener('DOMContentLoaded', start);
