/* Study Den rewards: gems, badges, gem shop, puzzle pictures and prizes */
'use strict';
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const app = $('#app');

  // Gems are worked out from what the child has done, so they can't get out of step.
  function gemsEarned(userId) {
    let g = 0;
    for (const a of S.attempts) {
      if (a.user_id !== userId || !(a.total > 0)) continue;
      const sc = Math.max(0, Number(a.score) || 0), tot = Number(a.total);
      if (a.activity === 'cards') g += Math.round(sc / 2);
      else if (a.activity === 'duel' || a.activity === 'game-cpu') g += sc + (a.details && a.details.won ? 5 : 0);
      else g += Math.round(Math.min(sc, tot * 2));
      if (sc >= tot && a.activity !== 'cards') g += 10;
    }
    return g;
  }
  const spent = userId => (S.purchases || []).filter(p => p.user_id === userId).reduce((s, p) => s + p.cost, 0);
  const gems = userId => gemsEarned(userId) - spent(userId);
  const owned = (userId, item) => (S.purchases || []).some(p => p.user_id === userId && p.item === item);

  function mySubjectsOf(userId) { const p = S.people.find(x => x.id === userId) || S.profile; return S.subjects.filter(s => s.class_level === p.class_level) }
  function starsOf(userId) {
    let n = 0, total = 0;
    for (const s of mySubjectsOf(userId)) { const ts = topicState(userId, s); for (const k in ts) { total++; if (ts[k].mastered) n++ } }
    return { n, total };
  }
  function bestOf(userId, activity) { return S.attempts.filter(a => a.user_id === userId && a.activity === activity).reduce((m, a) => Math.max(m, Number(a.score)), 0) }

  const BADGES = [
    ['first-star', '⭐', 'First star', 'Master your first topic', u => starsOf(u).n >= 1],
    ['five-stars', '🌟', 'Star collector', 'Master 5 topics', u => starsOf(u).n >= 5],
    ['ten-stars', '💫', 'Superstar', 'Master 10 topics', u => starsOf(u).n >= 10],
    ['twentyfive-stars', '🏆', 'Champion', 'Master 25 topics', u => starsOf(u).n >= 25],
    ['streak3', '🔥', 'On fire', 'Practise 3 days in a row', u => window.streakOf(u) >= 3],
    ['streak5', '🔥', 'Hot streak', 'Practise 5 days in a row', u => window.streakOf(u) >= 5],
    ['streak10', '🌋', 'Unstoppable', 'Practise 10 days in a row', u => window.streakOf(u) >= 10],
    ['perfect-paper', '📜', 'Perfect paper', 'Score 100% on a practice paper', u => S.attempts.some(a => a.user_id === u && a.activity === 'paper' && Number(a.score) >= Number(a.total))],
    ['beat-kofi', '🤖', 'Robot beater', 'Beat Kofi on Hard', u => S.attempts.some(a => a.user_id === u && a.activity === 'game-cpu' && a.details && a.details.won && a.details.level === 'hard')],
    ['duel-win', '⚔️', 'Duel winner', 'Win a duel against your brother', u => S.attempts.some(a => a.user_id === u && a.activity === 'duel' && a.details && a.details.won)],
    ['sleigh', '🛷', 'Sleigh master', 'Score 25 in Santa\'s Sleigh Sums', u => bestOf(u, 'mini-sleigh') >= 25],
    ['tree', '🎄', 'Tree lighter', 'Light a whole tree with no mistakes', u => S.attempts.some(a => a.user_id === u && a.activity === 'mini-tree' && Number(a.score) >= Number(a.total))],
    ['snow', '❄️', 'Sharp shooter', 'Score 10/10 in Snowball Number Line', u => S.attempts.some(a => a.user_id === u && a.activity === 'mini-snow' && Number(a.score) >= 10)],
    ['memory', '🧠', 'Memory master', 'Finish Memory Match in 10 moves or fewer', u => S.attempts.some(a => a.user_id === u && a.activity === 'mini-memory' && a.details && a.details.moves <= 10)],
    ['calendar5', '📅', 'Door opener', 'Open 5 Holiday Calendar doors', u => new Set(S.attempts.filter(a => a.user_id === u && a.activity === 'mini-calendar').map(a => a.topic)).size >= 5],
    ['calendar-all', '🎅', 'Holiday hero', 'Open every Holiday Calendar door', u => new Set(S.attempts.filter(a => a.user_id === u && a.activity === 'mini-calendar').map(a => a.topic)).size >= 18],
    ['gems500', '💎', 'Gem collector', 'Earn 500 gems', u => gemsEarned(u) >= 500],
  ];
  const badgesOf = u => BADGES.filter(b => { try { return b[4](u) } catch (e) { return false } });

  const SHOP = [
    ['av:🐯', '🐯', 'Tiger', 40], ['av:🐼', '🐼', 'Panda', 40], ['av:🦊', '🦊', 'Fox', 40], ['av:🐸', '🐸', 'Frog', 40], ['av:🐧', '🐧', 'Penguin', 60],
    ['av:🦌', '🦌', 'Reindeer', 80], ['av:⛄', '⛄', 'Snowman', 80], ['av:🎅', '🎅', 'Father Christmas', 120], ['av:🦄', '🦄', 'Unicorn', 150], ['av:🐉', '🐉', 'Dragon', 200],
    ['car:🚓', '🚓', 'Police car', 50], ['car:🚕', '🚕', 'Taxi', 50], ['car:🚒', '🚒', 'Fire engine', 80], ['car:🛻', '🛻', 'Pick-up', 80], ['car:🛷', '🛷', 'Sleigh', 120], ['car:🚀', '🚀', 'Rocket', 200],
  ];

  // Puzzle pictures: one per subject, one piece per topic. A piece shows once the topic is mastered.
  const PICTURES = ['🎄', '🦁', '🏰', '🌍', '🚀', '🐘', '🎁', '⛵', '🏖️', '🎡', '🦒', '🌋', '🐬', '🎠', '🗺️'];
  const picFor = s => PICTURES[Math.abs([...s.id].reduce((h, c) => h * 31 + c.charCodeAt(0) | 0, 7)) % PICTURES.length];
  const prizeFor = (u, sid) => ((S.prizes || []).find(p => p.user_id === u && p.subject_id === sid) || {}).prize;

  function puzzleHtml(u, s, big) {
    const ts = topicState(u, s), keys = Object.keys(ts), n = keys.length; if (!n) return '';
    const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), done = keys.filter(k => ts[k].mastered).length;
    const cells = keys.map(k => `<span class="pc ${ts[k].mastered ? 'open' : ''}" title="${esc(s.topics[k])}">${ts[k].mastered ? '' : '?'}</span>`).join('') + '<span class="pc filler"></span>'.repeat(cols * rows - n);
    const prize = prizeFor(u, s.id);
    return `<div class="puzzle ${big ? 'big' : ''}"><div class="pic" style="--c:${cols};--r:${rows}"><span class="art">${picFor(s)}</span><div class="cover">${cells}</div></div>
      <div><b>${esc(s.title)}</b><div class="small muted">${done}/${n} pieces</div>${done === n ? `<div class="won">🎉 Picture complete!${prize ? ` Your prize: <b>${esc(prize)}</b>` : ' Ask your parent for your prize!'}</div>` : prize ? `<div class="small">🎟️ Prize: ${esc(prize)}</div>` : ''}</div></div>`;
  }

  window.rewards = { gems, gemsEarned, badgesOf, starsOf, BADGES, puzzleHtml };

  // Home strip
  window.rewardStrip = () => {
    const u = S.user.id, b = badgesOf(u), st = starsOf(u);
    return `<div class="rstrip"><button id="rGems"><b>💎 ${gems(u)}</b><span>gems</span></button><button id="rBadges"><b>🏅 ${b.length}</b><span>badges</span></button><button id="rPuzzle"><b>🧩 ${st.n}/${st.total}</b><span>pieces</span></button><button id="rShop"><b>🛍️</b><span>shop</span></button></div>`;
  };
  window.bindRewardStrip = () => {
    $('#rGems').onclick = $('#rShop').onclick = shop; $('#rBadges').onclick = badges; $('#rPuzzle').onclick = puzzles;
  };

  function shell(title, inner) {
    app.innerHTML = `<button class="btn ghost" id="back">⬅ Home</button><h1>${title}</h1>${inner}`; $('#back').onclick = home; window.scrollTo(0, 0);
  }
  function badges() {
    const u = S.user.id, have = new Set(badgesOf(u).map(b => b[0]));
    shell('My badges', `<p class="muted">${have.size} of ${BADGES.length} badges. Keep going to collect them all!</p><div class="badges">${BADGES.map(b => `<div class="badge ${have.has(b[0]) ? 'on' : ''}"><span>${b[1]}</span><b>${esc(b[2])}</b><small>${esc(b[3])}</small></div>`).join('')}</div>`);
  }
  function puzzles() {
    const u = S.user.id;
    shell('My puzzle pictures', `<p class="muted">Every topic you master (100% twice in a row) uncovers one piece. Finish a picture to win its prize!</p>${mySubjects().map(s => `<div class="card">${puzzleHtml(u, s, true)}</div>`).join('')}`);
  }
  function shop() {
    const u = S.user.id;
    const draw = () => {
      const g = gems(u);
      shell('Gem shop', `<p><b>💎 ${g} gems</b> to spend. You earn gems for every right answer, and 10 more for a perfect score.</p>
      <h2>Avatars</h2><div class="shop">${SHOP.filter(i => i[0].startsWith('av:')).map(item).join('')}</div>
      <h2>Race cars</h2><div class="shop">${SHOP.filter(i => i[0].startsWith('car:')).map(item).join('')}</div>`);
      app.querySelectorAll('.shop button').forEach(b => b.onclick = () => act(b.dataset.id));
      function item([id, icon, name, cost]) {
        const mine = owned(u, id) || (id === 'av:' + S.profile.avatar) || (id === 'car:🏎️');
        const using = id === 'av:' + S.profile.avatar || id === 'car:' + (S.profile.car || '🏎️');
        return `<div class="item ${using ? 'using' : ''}"><span>${icon}</span><b>${esc(name)}</b><button class="btn ${mine ? 'ghost' : 'gold'}" data-id="${esc(id)}" ${!mine && g < cost ? 'disabled' : ''}>${using ? 'Using' : mine ? 'Use' : `💎 ${cost}`}</button></div>`;
      }
    };
    async function act(id) {
      const it = SHOP.find(i => i[0] === id); if (!it) return;
      const [kind, icon] = [id.split(':')[0], it[1]];
      if (!owned(u, id)) {
        if (gems(u) < it[3]) return;
        const { error } = await sb.from('purchases').insert({ user_id: u, item: id, cost: it[3] });
        if (error) { modal(`<h2>Couldn't buy that</h2><p>Check the internet and try again.</p><button class="btn" id="mok">OK</button>`, m => $('#mok', m).onclick = () => $('#modal').hidden = true); return }
        S.purchases.push({ user_id: u, item: id, cost: it[3] });
      }
      const av = kind === 'av' ? icon : null, car = kind === 'car' ? icon : null;
      await sb.rpc('set_look', { p_avatar: av, p_car: car });
      if (av) S.profile.avatar = av; if (car) S.profile.car = car;
      window.drawWho && window.drawWho(); draw();
    }
    draw();
  }

  // Parent: prizes and totals
  window.parentRewards = k => {
    const subs = S.subjects.filter(s => s.class_level === k.class_level), b = badgesOf(k.id), st = starsOf(k.id);
    return `<div class="rstrip small-strip"><div><b>💎 ${gems(k.id)}</b><span>gems</span></div><div><b>🏅 ${b.length}</b><span>badges</span></div><div><b>🧩 ${st.n}/${st.total}</b><span>pieces</span></div></div>
    <details><summary><b>Prizes for finished puzzle pictures</b></summary><p class="small muted">Type a prize for each subject, e.g. "Beach trip", "China Mall", "Pizza", "Ice cream". ${esc(k.display_name)} sees it on that subject's puzzle.</p>
    ${subs.map(s => `<div class="prize-row"><label for="pz-${esc(k.id)}-${esc(s.id)}">${esc(s.title)}</label><input id="pz-${esc(k.id)}-${esc(s.id)}" data-u="${esc(k.id)}" data-s="${esc(s.id)}" value="${esc(prizeFor(k.id, s.id) || '')}" placeholder="No prize yet" maxlength="60"></div>`).join('')}
    <button class="btn" data-saveprizes="${esc(k.id)}">Save prizes</button> <span class="small" id="pzmsg-${esc(k.id)}"></span></details>`;
  };
  window.bindParentRewards = () => {
    app.querySelectorAll('[data-saveprizes]').forEach(btn => btn.onclick = async () => {
      const u = btn.dataset.saveprizes, rows = [...app.querySelectorAll(`.prize-row input[data-u="${CSS.escape(u)}"]`)];
      const up = rows.filter(r => r.value.trim()).map(r => ({ user_id: u, subject_id: r.dataset.s, prize: r.value.trim() }));
      const del = rows.filter(r => !r.value.trim()).map(r => r.dataset.s);
      let err = null;
      if (up.length) { const { error } = await sb.from('prizes').upsert(up); err = err || error }
      if (del.length) { const { error } = await sb.from('prizes').delete().eq('user_id', u).in('subject_id', del); err = err || error }
      const { data } = await sb.from('prizes').select('*'); S.prizes = data || S.prizes;
      $('#pzmsg-' + CSS.escape(u)).textContent = err ? "Couldn't save. Try again." : 'Saved ✔';
    });
  };
})();
