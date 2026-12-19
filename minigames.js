/* Study Den mini-games: Santa's Sleigh Sums, Light the Tree, Snowball Number Line, Memory Match, Holiday Calendar */
'use strict';
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const app = $('#app');
  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const fmt = n => n.toLocaleString('en-GB').replace(/-/g, '–');
  let timers = [];
  const later = (f, ms) => { const t = setTimeout(f, ms); timers.push(t); return t };
  const stop = () => { timers.forEach(clearTimeout); timers = [] };
  const prevStop = window.stopGame;
  window.stopGame = () => { stop(); prevStop && prevStop() };
  const B5 = () => S.profile.class_level === 'B5';
  const mathsId = () => (mySubjects().find(s => /^maths/.test(s.id)) || {}).id || 'games';
  function shell(title, sub, inner) {
    window.stopGame();
    app.innerHTML = `<button class="btn ghost" id="back">⬅ Games</button><h1>${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}${inner}`;
    $('#back').onclick = window.miniHub; window.scrollTo(0, 0);
  }
  function chips(id, list, on) { return `<div class="chips" id="${id}">${list.map(([k, n]) => `<button data-k="${esc(k)}" class="${k === on ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>` }
  function bindChips(id) { const el = $('#' + id); el.onclick = e => { const b = e.target.closest('button'); if (b) [...el.children].forEach(x => x.classList.toggle('on', x === b)) }; return () => $('#' + id + ' .on').dataset.k }
  function done(html, again) {
    app.insertAdjacentHTML('beforeend', `<div class="card" style="text-align:center">${html}<div class="row" style="justify-content:center;margin-top:10px"><button class="btn" id="again">Play again</button><button class="btn ghost" id="hub">More games</button></div></div>`);
    $('#again').onclick = again; $('#hub').onclick = window.miniHub;
    $('#again').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ---------- hub ---------- */
  const GAMES = [
    ['sleigh', '🛷', "Santa's Sleigh Sums", 'Quick sums keep the sleigh flying. One level per concept.'],
    ['tree', '🎄', 'Light the Tree', 'Tap the baubles that fit the rule on the star.'],
    ['snow', '❄️', 'Snowball Number Line', 'Throw your snowball to the right spot on the line.'],
    ['memory', '🎁', 'Christmas Memory Match', 'Flip the gifts to match questions and answers.'],
    ['calendar', '📅', 'Holiday Calendar', 'A new door every day until school reopens.'],
  ];
  window.miniHub = () => {
    window.stopGame();
    app.innerHTML = `<button class="btn ghost" id="back">⬅ Home</button><h1>Christmas mini-games</h1><p class="muted">Every right answer earns 💎 gems. Badges are waiting for the best scores!</p>
    <div class="games">${GAMES.map(([k, i, n, d]) => `<button class="game xmas" data-g="${k}"><b>${i} ${esc(n)}</b><span>${esc(d)}</span></button>`).join('')}</div>`;
    $('#back').onclick = home;
    app.querySelector('.games').onclick = e => { const b = e.target.closest('[data-g]'); if (b) ({ sleigh, tree, snow, memory, calendar })[b.dataset.g]() };
  };

  /* ---------- 1. Santa's Sleigh Sums ---------- */
  // Concepts follow the NaCCA number strand for each class.
  const CONCEPTS = {
    B3: {
      add: ['Adding', () => { const a = R(100, 899), b = R(10, 999 - a); return [`${a} + ${b}`, a + b] }],
      sub: ['Taking away', () => { const a = R(200, 999), b = R(10, a - 1); return [`${a} – ${b}`, a - b] }],
      times: ['Times tables (2–10)', () => { const a = R(2, 10), b = R(1, 10); return [`${a} × ${b}`, a * b] }],
      div: ['Sharing (division)', () => { const b = R(2, 10), q = R(1, 10); return [`${b * q} ÷ ${b}`, q] }],
      place: ['Place value', () => { const n = R(1000, 9999), i = R(0, 3), d = +String(n)[3 - i]; return d ? [`Value of ${d} in ${fmt(n)}`, d * 10 ** i] : [`${fmt(n)} – ${fmt(n - 1)}`, 1] }],
      count: ['Counting in 10s and 100s', () => { const st = pick([10, 100]), s = R(1, 40) * st; return [`${fmt(s)}, ${fmt(s + st)}, ${fmt(s + 2 * st)}, ?`, s + 3 * st] }],
    },
    B5: {
      times: ['Times tables (to 12)', () => { const a = R(3, 12), b = R(3, 12); return [`${a} × ${b}`, a * b] }],
      tens: ['× and ÷ by 10, 100, 1,000', () => { const p = pick([10, 100, 1000]), a = R(3, 99); return Math.random() < .5 ? [`${a} × ${fmt(p)}`, a * p] : [`${fmt(a * p)} ÷ ${fmt(p)}`, a] }],
      div: ['Division facts', () => { const b = R(3, 12), q = R(3, 12); return [`${b * q} ÷ ${b}`, q] }],
      round: ['Rounding', () => { const u = pick([10, 100, 1000]), n = R(1000, 99999); return [`Round ${fmt(n)} to the nearest ${fmt(u)}`, Math.round(n / u) * u] }],
      place: ['Place value', () => { for (;;) { const n = R(100000, 999999), t = String(n), i = R(1, 5), d = t[5 - i]; if (d !== '0' && t.split(d).length === 2) return [`Value of ${d} in ${fmt(n)}`, +d * 10 ** i] } }],
      mental: ['Mental maths (× 5, × 9, doubles)', () => { const t = R(0, 2); if (t === 0) { const a = R(12, 60); return [`${a} × 5`, a * 5] } if (t === 1) { const a = R(3, 12); return [`${a} × 9`, a * 9] } const a = R(13, 99); return [`Double ${a}`, a * 2] }],
      frac: ['Fraction of a number', () => { const d = [2, 3, 4, 5, 8][R(0, 4)], n = R(1, d - 1), k = R(2, 12); return [`${n}/${d} of ${d * k}`, n * k] }],
      pct: ['Percent of a number', () => { const p = [10, 20, 25, 50, 75][R(0, 4)], q = [20, 40, 60, 80, 100, 120, 200][R(0, 6)]; return [`${p}% of ${q}`, p * q / 100] }],
      int: ['Integers', () => { const a = R(-9, 9), b = R(-9, 9); return b < 0 ? [`${fmt(a)} – ${fmt(-b)}`.replace('– –', '+ '), a + b] : [`${fmt(a)} + ${b}`, a + b] }],
    }
  };
  function options(ans) {
    const step = Math.abs(ans) >= 1000 ? pick([10, 100, 1000]) : Math.abs(ans) >= 100 ? pick([1, 10, 100]) : pick([1, 2, 10]);
    const set = new Set([ans]); let guard = 0;
    while (set.size < 4 && guard++ < 50) { const w = ans + pick([-3, -2, -1, 1, 2, 3]) * step; if (w !== ans && (ans < 0 || w >= 0)) set.add(w) }
    while (set.size < 4) set.add(ans + set.size);
    return shuffle([...set]);
  }
  function sleigh() {
    const cs = CONCEPTS[B5() ? 'B5' : 'B3'];
    shell("🛷 Santa's Sleigh Sums", '60 seconds. Every right answer pushes the sleigh forward. A wrong answer makes it dip!',
      `<div class="card"><h3>Choose a concept</h3>${chips('sc', [['mix', 'Mix of all'], ...Object.entries(cs).map(([k, [n]]) => [k, n])], 'mix')}<button class="btn" id="go">Start!</button></div>`);
    const get = bindChips('sc');
    $('#go').onclick = () => playSleigh(get());
  }
  function playSleigh(concept) {
    const cs = CONCEPTS[B5() ? 'B5' : 'B3'], keys = Object.keys(cs);
    let right = 0, wrong = 0, t0 = Date.now(), over = false;
    shell("🛷 Santa's Sleigh Sums", concept === 'mix' ? 'Mix of all' : cs[concept][0], `<div class="sky" id="sky"><span class="moon">🌙</span><span class="sled" id="sled">🛷🦌</span><span class="home">🏠</span></div>
      <div class="meta"><span id="sct">Score 0</span><span id="stime">60s</span></div><div class="card"><div class="q big-q" id="sq"></div><div class="opts grid2" id="sop"></div></div>`);
    let cur;
    const next = () => {
      const [q, a] = cs[concept === 'mix' ? pick(keys) : concept][1](); cur = { q, a, o: options(a) };
      $('#sq').textContent = q + ' = ?';
      $('#sop').innerHTML = cur.o.map(o => `<button>${fmt(o)}</button>`).join('');
    };
    $('#sop').onclick = e => {
      const b = e.target.closest('button'); if (!b || over) return;
      const v = cur.o[[...$('#sop').children].indexOf(b)];
      if (v === cur.a) { right++; b.classList.add('ok') } else { wrong++; b.classList.add('no'); $('#sop').children[cur.o.indexOf(cur.a)].classList.add('ok'); $('#sled').classList.add('dip'); later(() => $('#sled') && $('#sled').classList.remove('dip'), 400) }
      $('#sct').textContent = `Score ${right}`;
      $('#sled').style.left = `calc(${Math.min(100, right * 4)}% * .78)`;
      later(next, v === cur.a ? 250 : 900);
    };
    const tick = () => {
      const left = Math.max(0, 60 - Math.floor((Date.now() - t0) / 1000)); const el = $('#stime'); if (!el) return;
      el.textContent = left + 's';
      if (left <= 0) { over = true; finish(); return } later(tick, 250);
    };
    function finish() {
      const best = S.attempts.filter(a => a.user_id === S.user.id && a.activity === 'mini-sleigh').reduce((m, a) => Math.max(m, Number(a.score)), 0);
      saveAttempt(mathsId(), 'mini-sleigh', right, Math.max(right + wrong, 1), concept, { wrong });
      $('#sop').innerHTML = '';
      done(`<h2>${right >= 25 ? '🎅 Ho ho ho! Sleigh master!' : right > best ? '🎉 New best score!' : 'Well flown!'}</h2><div class="big-score">${right}</div><p>right answers in 60 seconds (${wrong} wrong). Best before: ${best}. Reach 25 for the 🛷 badge.</p>`, () => playSleigh(concept));
    }
    next(); tick();
  }

  /* ---------- 2. Light the Tree ---------- */
  const factors = n => { const f = []; for (let d = 1; d <= n; d++) if (n % d === 0) f.push(d); return f };
  const isPrime = n => n > 1 && factors(n).length === 2;
  const RULES = {
    B3: [
      ['even', 'Even numbers', () => ({ star: 'EVEN', ok: n => n % 2 === 0, nums: shuffle([...Array(12)].map(() => R(10, 99))) })],
      ['odd', 'Odd numbers', () => ({ star: 'ODD', ok: n => n % 2 === 1, nums: shuffle([...Array(12)].map(() => R(10, 99))) })],
      ['m', 'Multiples of 2, 5 or 10', () => { const m = pick([2, 5, 10]); return { star: `× ${m}`, label: `multiples of ${m}`, ok: n => n % m === 0, nums: shuffle([...[...Array(5)].map(() => m * R(2, 12)), ...[...Array(7)].map(() => R(11, 99))]) } }],
      ['gt', 'Bigger than…', () => { const t = R(3, 8) * 100; return { star: `> ${t}`, label: `numbers bigger than ${t}`, ok: n => n > t, nums: shuffle([...Array(12)].map(() => R(t - 300, t + 300))) } }],
    ],
    B5: [
      ['f', 'Factors', () => { const n = pick([12, 18, 20, 24, 30, 36, 40, 42, 48, 60]); const fs = factors(n); return { star: `${n}`, label: `factors of ${n}`, ok: x => n % x === 0, nums: shuffle([...shuffle(fs).slice(0, 7), ...shuffle([...Array(30)].map((_, i) => i + 2).filter(x => n % x))].slice(0, 12)) } }],
      ['m', 'Multiples', () => { const m = R(3, 9); return { star: `× ${m}`, label: `multiples of ${m}`, ok: n => n % m === 0, nums: shuffle([...[...Array(6)].map(() => m * R(2, 12)), ...[...Array(6)].map(() => { let x; do x = R(10, 99); while (x % m === 0); return x })]) } }],
      ['p', 'Prime numbers', () => ({ star: 'PRIME', label: 'prime numbers', ok: isPrime, nums: shuffle([...shuffle([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97]).slice(0, 5), ...shuffle([4, 6, 8, 9, 10, 12, 14, 15, 21, 25, 27, 33, 35, 39, 49, 51, 57, 63, 77, 91]).slice(0, 7)]) })],
      ['c', 'Composite numbers', () => ({ star: 'COMPOSITE', label: 'composite numbers', ok: n => n > 1 && !isPrime(n), nums: shuffle([...shuffle([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43]).slice(0, 6), ...shuffle([4, 6, 8, 9, 10, 12, 14, 15, 21, 25, 27, 33, 35, 39, 49, 51]).slice(0, 6)]) })],
    ]
  };
  function tree() {
    const rules = RULES[B5() ? 'B5' : 'B3'];
    shell('🎄 Light the Tree', 'Tap every bauble that fits the rule on the star. Then press "Light it up!". 5 trees.',
      `<div class="card">${chips('tr', rules.map(r => [r[0], r[1]]), rules[0][0])}<button class="btn" id="go">Start</button></div>`);
    const get = bindChips('tr'); $('#go').onclick = () => playTree(rules.find(r => r[0] === get()));
  }
  function playTree(rule) {
    let round = 0, score = 0, total = 0;
    const draw = () => {
      if (round >= 5) { saveAttempt(mathsId(), 'mini-tree', score, total, rule[0]); return done(`<h2>${score === total ? '✨ Every tree lit perfectly!' : 'Merry lighting!'}</h2><div class="big-score">${score}/${total}</div><p>baubles right.</p>`, () => playTree(rule)) }
      const r = rule[2](); r.nums = [...new Set(r.nums)].slice(0, 12);
      let i = 0; const shape = [1, 2, 3, 3, 3].map(n => r.nums.slice(i, i += n));
      shell('🎄 Light the Tree', `Tree ${round + 1} of 5: tap the ${esc(r.label || rule[1].toLowerCase())}.`, `<div class="tree"><div class="star">⭐<b>${esc(r.star)}</b></div>${shape.map(row => `<div class="trow">${row.map(n => `<button class="bauble" data-n="${n}">${n}</button>`).join('')}</div>`).join('')}<div class="trunk"></div></div>
        <div class="fb" id="tfb"></div><button class="btn gold" id="light">Light it up!</button>`);
      app.querySelector('.tree').onclick = e => { const b = e.target.closest('.bauble'); if (b && !b.disabled) b.classList.toggle('sel') };
      $('#light').onclick = () => {
        let ok = 0; const bs = [...app.querySelectorAll('.bauble')];
        bs.forEach(b => { const n = +b.dataset.n, should = r.ok(n), sel = b.classList.contains('sel'); b.disabled = true; if (should === sel) ok++; b.classList.add(should ? 'lit' : 'dark'); if (should !== sel) b.classList.add('miss') });
        score += ok; total += bs.length;
        $('#tfb').textContent = ok === bs.length ? '✨ Perfect! The tree is lit!' : `${ok} of ${bs.length} right. Glowing baubles are the right ones.`;
        $('#light').textContent = 'Next tree ➜'; $('#light').onclick = () => { round++; draw() };
      };
    };
    draw();
  }

  /* ---------- 3. Snowball Number Line ---------- */
  const LINES = {
    B3: [['c100', 'Numbers to 100', () => { const t = R(1, 99); return { lo: 0, hi: 100, t, ask: `${t}`, tick: 10 } }],
         ['c1000', 'Numbers to 1,000', () => { const t = R(1, 99) * 10; return { lo: 0, hi: 1000, t, ask: fmt(t), tick: 100 } }]],
    B5: [['int', 'Integers (–10 to 10)', () => { const t = R(-10, 10); return { lo: -10, hi: 10, t, ask: fmt(t), tick: 1, exact: true } }],
         ['round', 'Rounding to the nearest 1,000', () => { const n = R(10, 49) * 1000 + R(1, 999); const lo = Math.floor(n / 10000) * 10000; return { lo, hi: lo + 10000, t: Math.round(n / 1000) * 1000, ask: `${fmt(n)} rounded to the nearest 1,000`, tick: 1000, exact: true } }],
         ['big', 'Numbers to 100,000', () => { const t = R(1, 99) * 1000; return { lo: 0, hi: 100000, t, ask: fmt(t), tick: 10000 } }]]
  };
  function snow() {
    const ls = LINES[B5() ? 'B5' : 'B3'];
    shell('❄️ Snowball Number Line', 'Tap the line where the number belongs. Land close to score! 10 throws.', `<div class="card">${chips('sl', ls.map(l => [l[0], l[1]]), ls[0][0])}<button class="btn" id="go">Start</button></div>`);
    const get = bindChips('sl'); $('#go').onclick = () => playSnow(ls.find(l => l[0] === get()));
  }
  function playSnow(kind) {
    let i = 0, score = 0;
    const draw = () => {
      if (i >= 10) { saveAttempt(mathsId(), 'mini-snow', score, 10, kind[0]); return done(`<h2>${score === 10 ? '🎯 Perfect aim!' : 'Snowballs away!'}</h2><div class="big-score">${score}/10</div>`, () => playSnow(kind)) }
      const L = kind[2](), ticks = []; for (let v = L.lo; v <= L.hi; v += L.tick) ticks.push(v);
      shell('❄️ Snowball Number Line', `Throw ${i + 1} of 10 · Score ${score}`, `<div class="card"><div class="q">Where is <b>${esc(L.ask)}</b>?</div>
        <div class="nline" id="nl"><div class="axis"></div>${ticks.map((v, j) => `<span class="tk" style="left:${100 * (v - L.lo) / (L.hi - L.lo)}%"><i></i>${ticks.length <= 11 || j % 2 === 0 || j === ticks.length - 1 ? fmt(v) : ''}</span>`).join('')}<span class="ball" id="ball" hidden>⚪</span><span class="flag" id="tgt" hidden>🎯</span></div><div class="fb" id="nfb"></div></div>`);
      let thrown = false;
      $('#nl').onclick = e => {
        if (thrown) return; thrown = true;
        const box = $('#nl').getBoundingClientRect(), x = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
        let v = L.lo + x * (L.hi - L.lo); if (L.exact) v = Math.round(v / L.tick) * L.tick;
        const err = Math.abs(v - L.t) / (L.hi - L.lo), ok = L.exact ? v === L.t : err <= 0.04;
        const ball = $('#ball'); ball.hidden = false; ball.style.left = (x * 100) + '%';
        const tg = $('#tgt'); tg.hidden = false; tg.style.left = (100 * (L.t - L.lo) / (L.hi - L.lo)) + '%';
        if (ok) score++;
        $('#nfb').textContent = ok ? '✔ Splat! Right on target!' : `✘ ${fmt(L.t)} is at the 🎯.`;
        later(() => { i++; draw() }, ok ? 900 : 1800);
      };
    };
    draw();
  }

  /* ---------- 4. Christmas Memory Match ---------- */
  function memory() {
    const subs = mySubjects().filter(s => s.cards.length >= 6);
    shell('🎁 Christmas Memory Match', 'Find each question and its answer. Try to finish in as few moves as you can.', `<div class="card"><h3>Subject</h3>${chips('ms', subs.map(s => [s.id, s.title]), (subs[0] || {}).id)}<button class="btn" id="go">Start</button></div>`);
    if (!subs.length) return; const get = bindChips('ms'); $('#go').onclick = () => playMemory(subs.find(s => s.id === get()));
  }
  function playMemory(s) {
    const pairs = shuffle(s.cards).slice(0, 6);
    const cards = shuffle(pairs.flatMap(([f, b], i) => [{ i, t: f, k: 'q' }, { i, t: b, k: 'a' }]));
    let open = [], found = 0, moves = 0, lock = false;
    shell('🎁 Christmas Memory Match', s.title, `<div class="meta"><span id="mm">Moves 0</span><span id="mf">Pairs 0/6</span></div><div class="mem" id="mem">${cards.map((c, n) => `<button class="mc2" data-n="${n}"><span class="back">🎁</span><span class="face ${c.k}">${c.t}</span></button>`).join('')}</div>`);
    $('#mem').onclick = e => {
      const b = e.target.closest('.mc2'); if (!b || lock || b.classList.contains('up')) return;
      b.classList.add('up'); open.push(b);
      if (open.length < 2) return;
      moves++; $('#mm').textContent = `Moves ${moves}`;
      const [x, y] = open.map(o => cards[+o.dataset.n]);
      if (x.i === y.i && x.k !== y.k) { open.forEach(o => o.classList.add('got')); open = []; found++; $('#mf').textContent = `Pairs ${found}/6`; if (found === 6) { saveAttempt(s.id, 'mini-memory', 6, 6, null, { moves }); done(`<h2>${moves <= 10 ? '🧠 Memory master!' : '🎉 All gifts matched!'}</h2><p>You did it in <b>${moves}</b> moves.</p>`, () => playMemory(s)) } }
      else { lock = true; later(() => { open.forEach(o => o.classList.remove('up')); open = []; lock = false }, 1100) }
    };
  }

  /* ---------- 5. Holiday Calendar ---------- */
  const START = new Date(2026, 11, 19), END = new Date(2027, 0, 5);
  const dkey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  function calendar() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const days = []; for (let d = new Date(START); d <= END; d.setDate(d.getDate() + 1)) days.push(new Date(d));
    const doneSet = new Set(S.attempts.filter(a => a.user_id === S.user.id && a.activity === 'mini-calendar').map(a => a.topic));
    shell('📅 Holiday Calendar', `Open today's door for a 5-question challenge from the subject you need most. Missed a day? You can still open past doors. ${doneSet.size}/${days.length} opened.`,
      `<div class="cal">${days.map(d => { const k = dkey(d), fut = d > today, dn = doneSet.has(k), xmas = d.getMonth() === 11 && d.getDate() === 25; return `<button class="door ${dn ? 'open' : ''} ${xmas ? 'xm' : ''}" data-k="${k}" ${fut ? 'disabled' : ''}><b>${d.getDate()}</b><small>${d.toLocaleDateString('en-GB', { month: 'short' })}</small><span>${dn ? '✅' : fut ? '🔒' : xmas ? '🎄' : '🎁'}</span></button>` }).join('')}</div>`);
    app.querySelector('.cal').onclick = e => { const b = e.target.closest('.door'); if (b && !b.disabled) openDoor(b.dataset.k) };
  }
  function openDoor(k) {
    const rec = recommend(S.user.id); const s = rec ? rec.s : mySubjects()[0]; if (!s) return;
    const pool = rec && rec.topic ? s.quiz.filter(q => q.t === rec.topic) : s.quiz;
    const qs = shuffle(pool.length >= 5 ? pool : s.quiz).slice(0, 5).map(q => ({ ...q, opts: shuffle(q.o) }));
    let i = 0, score = 0;
    const draw = () => {
      if (i >= qs.length) {
        saveAttempt(s.id, 'mini-calendar', score, qs.length, k);
        return done(`<h2>${score === qs.length ? '🌟 Perfect door!' : '🎁 Door opened!'}</h2><div class="big-score">${score}/${qs.length}</div><p>Come back tomorrow for the next door.</p>`, calendar);
      }
      const q = qs[i];
      shell(`📅 Door ${+k.slice(8)}`, `${esc(s.title)}${rec && rec.topic ? ' · ' + esc(s.topics[rec.topic] || '') : ''} · question ${i + 1} of ${qs.length}`, `<div class="card"><div class="q">${q.q}</div><div class="opts" id="op">${q.opts.map(o => `<button>${o}</button>`).join('')}</div><div class="fb" id="fb"></div></div>`);
      $('#back').textContent = '⬅ Calendar'; $('#back').onclick = calendar;
      let lock = false;
      $('#op').onclick = e => {
        const b = e.target.closest('button'); if (!b || lock) return; lock = true;
        const ok = q.opts[[...$('#op').children].indexOf(b)] === q.o[0]; if (ok) score++;
        b.classList.add(ok ? 'ok' : 'no'); $('#op').children[q.opts.indexOf(q.o[0])].classList.add('ok');
        $('#fb').innerHTML = (ok ? '✔ ' : '✘ ') + (q.e || ''); later(() => { i++; draw() }, ok ? 900 : 2200);
      };
    };
    draw();
  }
})();
