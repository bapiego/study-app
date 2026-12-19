// Turns one of our revision-pack HTML files into data the app can use.
// The pack runs in a hidden frame, then we read its data (notes, cards, quiz, sort sets, paper).
// Packs were made at different times, so several data layouts are understood here.
(() => {
  const isArr = Array.isArray;
  const str = x => typeof x === 'string';
  function marksIn(q) { const mm = String(q).match(/\((\d+)\s*marks?\)/g); return mm ? mm.reduce((s, x) => s + parseInt(x.match(/\d+/)[0]), 0) : 0 }

  function normalise(g, doc) {
    const out = { notes: '', style: '', cards: [], quiz: [], topics: {}, sort: {}, paper: { A: [], TF: [], F: [], D: [] } };
    const notesEl = doc.getElementById('notes');
    if (notesEl) { const c = notesEl.cloneNode(true); c.querySelectorAll('script').forEach(s => s.remove()); out.notes = c.innerHTML }
    out.style = [...doc.querySelectorAll('style')].map(s => s.textContent).join('\n')
      .replace(/:root/g, ':host').replace(/(^|[\s,}])(html|body)(?=[\s,{.:])/g, '$1:host');

    out.topics = g('TOP') || g('T') || {};
    if (out.topics && typeof out.topics !== 'object') out.topics = {};

    // flashcards: [front, back] or [topic, front, back]; else vocab sets
    let cards = g('cards');
    if (isArr(cards)) out.cards = cards.filter(isArr).map(r => r.length >= 3 && str(r[2]) ? [r[1], r[2]] : [r[0], r[1]]);
    if (!out.cards.length) {
      const sets = g('SETS');
      if (sets && typeof sets === 'object') Object.values(sets).forEach(v => { const arr = isArr(v) ? v[1] : null; isArr(arr) && arr.forEach(r => isArr(r) && out.cards.push([r[0], r[1]])) });
    }
    if (!out.cards.length && isArr(g('V'))) out.cards = g('V').map(r => [r[0], r[1]]);

    // quiz: rows [topic, q, options(right first), explain] or [topic, q, options, rightIndex, explain]
    // or an object of question makers {topic: [fn, ...]} (Maths)
    const Q = g('QB') || g('Q');
    if (isArr(Q)) out.quiz = Q.filter(isArr).map(r => {
      if (typeof r[3] === 'number') { const o = [...r[2]]; const right = o.splice(r[3], 1)[0]; return { t: r[0], q: r[1], o: [right, ...o], e: r[4] || '' } }
      return { t: r[0], q: r[1], o: r[2], e: r[3] || '' };
    }).filter(x => isArr(x.o) && x.o.length > 1);
    else if (Q && typeof Q === 'object') {
      for (const [t, fns] of Object.entries(Q)) {
        if (!isArr(fns)) continue;
        for (let n = 0; n < 24; n++) {
          const fn = fns[n % fns.length]; if (typeof fn !== 'function') continue;
          try { const x = fn(); if (x && x.q != null && isArr(x.o)) { const a = String(x.a); out.quiz.push({ t, q: x.q, o: [a, ...x.o.map(String).filter(o => o !== a)], e: x.w || '' }) } } catch (e) { }
        }
      }
    }

    // sort sets: {key: [title, bins, [[item, binIndex]]]} or [{n, b: {Bin: 'a|b|c'}}]
    const SS = g('SS'), G = g('G');
    if (SS && typeof SS === 'object' && !isArr(SS)) out.sort = SS;
    else if (isArr(G)) G.forEach((x, i) => {
      if (!x || !x.b) return; const bins = Object.keys(x.b), items = [];
      bins.forEach((b, bi) => String(x.b[b]).split('|').forEach(it => it.trim() && items.push([it.trim(), bi])));
      out.sort['g' + i] = [x.n || 'Sort it', bins, items];
    });

    // paper
    const A = g('A'), PA = g('PA'), TF = g('TF'), PB = g('PB'), F = g('F');
    if (isArr(A)) out.paper.A = A.filter(r => isArr(r) && isArr(r[1])).map(r => [r[0], r[1], r[2]]);
    else if (isArr(PA)) out.paper.A = PA.filter(isArr).map(r => [r[0], r[1], r[2]]);
    if (isArr(TF)) out.paper.TF = TF.filter(isArr).map(r => [r[0], r[1] === true ? 'True' : r[1] === false ? 'False' : r[1]]);
    else if (isArr(PB)) out.paper.TF = PB.filter(isArr).map(r => [r[0], r[1] ? 'True' : 'False']);
    if (isArr(F)) out.paper.F = F.filter(isArr).map(r => [r[0], r[1]]);
    const D = g('D') || g('PC') || g('B') || g('W');
    if (isArr(D)) out.paper.D = D.map(r => {
      if (isArr(r)) {
        if (typeof r[1] === 'number') return { q: r[0], m: r[1], a: r[2] };
        if (r.length >= 3 && str(r[2])) return { q: `<b>${r[0]}</b><br>${r[1]}`, m: marksIn(r[1]), a: r[2] };
        return { q: r[0], m: marksIn(r[0]), a: r[1] };
      }
      if (r && typeof r === 'object' && !r.h) return { q: r.t || r.q, m: r.m || 0, a: (r.a || '') + (r.how ? `<br><i>Marking: ${r.how}</i>` : '') };
      return null;
    }).filter(x => x && x.q);
    const D_ = out.paper.D;
    if (D_.length && D_.every(r => !r.m)) D_.forEach(r => r.m = Math.max(1, Math.round(20 / D_.length)));
    D_.forEach(r => { if (!r.m) r.m = 2 });
    return out;
  }

  window.loadPack = function (html, timeoutMs = 15000) {
    return new Promise(resolve => {
      const f = document.createElement('iframe');
      f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
      f.style.cssText = 'position:absolute;width:360px;height:640px;left:-9999px;top:0;border:0;visibility:hidden';
      let done = false;
      const finish = () => {
        if (done) return; done = true;
        let data;
        try {
          const w = f.contentWindow;
          const gs = w.__pgs || [];
          const g = n => { for (const fn of gs) { const v = fn(n); if (v !== undefined) return v } return undefined };
          data = normalise(g, f.contentDocument);
        } catch (e) { console.error('pack failed', e); data = normalise(() => undefined, new DOMParser().parseFromString(html, 'text/html')) }
        f.remove(); resolve(data);
      };
      f.onload = () => setTimeout(finish, 50);
      setTimeout(finish, timeoutMs);
      // stop packs from opening dialogs while they load
      const guard = '<script>window.alert=window.confirm=window.prompt=function(){};<\/script>';
      // Each pack keeps its data inside a { } block, so add a small reader at the end of each script.
      const reader = ';(window.__pgs=window.__pgs||[]).push(function(n){try{return eval("typeof "+n+"!==\'undefined\'?"+n+":undefined")}catch(e){}});';
      const src = html.replace(/<script>([\s\S]*?)<\/script>/g, (m, code) => {
        const t = code.trim();
        if (t.startsWith('{') && t.endsWith('}')) return '<script>' + t.slice(0, -1) + reader + '}<\/script>';
        return '<script>' + code + reader + '<\/script>';
      });
      f.srcdoc = src.replace(/<head[^>]*>/i, m => m + guard);
      document.body.appendChild(f);
    });
  };
})();
