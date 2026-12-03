(function () {

  const BASE = window.OCC;
  const O = Object.create(BASE);
  const memo = new Map();
  const mkey = (...a) => JSON.stringify(a);
  O.compute = (model, set, scen) => {
    if (model !== BASE.M) return BASE.compute(model, set, scen);
    const k = 'c' + mkey(set, scen || null);
    if (!memo.has(k)) memo.set(k, BASE.compute(model, set, scen));
    return memo.get(k);
  };
  O.cashPlan = (model, set, sc, scen) => {
    if (model !== BASE.M) return BASE.cashPlan(model, set, sc, scen);
    const k = 'p' + mkey(set, sc, scen || null);
    if (!memo.has(k)) memo.set(k, BASE.cashPlan(model, set, sc, scen));
    return memo.get(k);
  };
  const fresh = () => memo.clear();
  const { fmt, full, esc } = O;
  const $ = s => document.querySelector(s);
  let status = { docs: 0, claude: false };
  let profile = null;

  const css = `
  .oc-fab{position:fixed;right:20px;bottom:20px;z-index:40;width:56px;height:56px;border-radius:50%;border:0;padding:0;display:grid;place-items:center;background:var(--ink);box-shadow:0 10px 28px -8px rgba(0,0,0,.5);transition:transform .15s}
  .oc-fab:hover{transform:scale(1.07)}
  .oc-fab .oc-orb{width:30px;height:30px;border-radius:50%;background:conic-gradient(from 200deg,var(--funds),var(--fi),var(--directs),var(--funds));box-shadow:inset 0 0 0 3px var(--ink)}
  .oc-fab::after{content:"Ask the assistant";position:absolute;right:66px;white-space:nowrap;background:var(--ink);color:var(--card);font-size:12px;font-weight:600;padding:6px 10px;border-radius:8px;opacity:0;transform:translateX(6px);transition:.15s;pointer-events:none}
  .oc-fab:hover::after{opacity:1;transform:none}
  .oc-panel{position:fixed;top:0;right:0;bottom:0;width:min(560px,100vw);z-index:45;background:var(--card);border-left:1px solid var(--line);box-shadow:-20px 0 50px -30px rgba(0,0,0,.4);display:flex;flex-direction:column;transform:translateX(105%);transition:transform .28s cubic-bezier(.2,.8,.2,1),width .25s}
  .oc-panel.on{transform:none}
  .oc-panel.wide{width:min(900px,100vw)}
  .oc-update{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:70;display:flex;gap:12px;align-items:center;padding:10px 12px 10px 18px;border-radius:99px;background:var(--ink);color:var(--bg);font-size:13.5px;box-shadow:0 12px 30px -10px rgba(0,0,0,.4)}
  .oc-also{margin-top:12px;padding-top:10px;border-top:1px solid var(--line);font-size:13px}.oc-also p{margin:6px 0}.oc-also .oc-src{display:inline;margin:0 0 0 4px}
  .oc-head{display:flex;align-items:center;gap:8px;padding:14px 14px 12px 18px;border-bottom:1px solid var(--line)}
  .oc-head h3{margin:0;font-family:var(--serif);font-weight:500;font-size:20px}
  .oc-head .oc-st{font-size:11.5px;color:var(--ink-3)}
  .oc-hbtn{border:1px solid var(--line-2);background:transparent;color:var(--ink-2);border-radius:99px;padding:4px 10px;font-size:11.5px;cursor:pointer;white-space:nowrap}
  .oc-hbtn:hover{border-color:var(--accent);color:var(--ink)}
  .oc-menu-w{position:relative}.oc-menu[hidden]{display:none!important}.oc-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:5;min-width:210px;background:var(--card);border:1px solid var(--line-2);border-radius:12px;box-shadow:0 14px 40px -12px rgba(0,0,0,.3);padding:6px;display:flex;flex-direction:column}
  .oc-menu button,.oc-menu label{border:0;background:none;text-align:left;padding:8px 10px;border-radius:8px;font:inherit;font-size:13px;color:var(--ink);cursor:pointer}.oc-menu button:hover,.oc-menu label:hover{background:var(--accent-soft,rgba(29,78,137,.08))}.oc-menu button.on{color:var(--accent);font-weight:600}
  .oc-hbtn.on{background:var(--accent);border-color:var(--accent);color:var(--lime-ink,#fff)}
  .oc-msgs{flex:1;overflow-y:auto;padding:18px;display:flex;flex-direction:column;gap:16px;overscroll-behavior:contain}
  .oc-m{max-width:100%;font-size:13.5px;line-height:1.6;overflow-wrap:anywhere}
  .oc-m.u{align-self:flex-end;background:var(--ink);color:var(--card);padding:9px 13px;border-radius:14px 14px 4px 14px;max-width:85%;white-space:pre-wrap}
  .oc-m.a{align-self:stretch}
  .oc-m.a .oc-who{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-3);margin-bottom:4px;display:flex;align-items:center;gap:6px}
  .oc-m.a .oc-who i{width:10px;height:10px;border-radius:50%;background:conic-gradient(from 200deg,var(--funds),var(--fi),var(--directs),var(--funds))}
  .oc-m p{margin:0 0 8px}
  .oc-m ul,.oc-m ol{margin:4px 0 8px;padding-left:20px}.oc-m li{margin:2px 0}
  .oc-m h4,.oc-m h5{margin:10px 0 4px;font-size:14px}
  .oc-m table{font-size:12px;margin:6px 0 10px;border-collapse:collapse;display:block;overflow-x:auto;max-width:100%}
  .oc-m td,.oc-m th{padding:5px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
  .oc-m td.n,.oc-m th.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
  .oc-m code{font-size:12px;background:var(--bg-2,rgba(0,0,0,.05));padding:1px 5px;border-radius:5px}
  .oc-m pre{background:var(--bg-2,rgba(0,0,0,.05));padding:10px;border-radius:10px;overflow-x:auto}
  .oc-m blockquote{margin:6px 0;padding-left:10px;border-left:3px solid var(--line-2);color:var(--ink-2)}
  .oc-m a{color:var(--accent)}
  .oc-big{font-family:var(--serif);font-size:26px;letter-spacing:-.02em;line-height:1.2;margin:2px 0 6px}
  .oc-src{font-size:11.5px;color:var(--ink-3);border-top:1px dashed var(--line-2);margin-top:8px;padding-top:6px}
  .oc-snip{background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:8px 0;font-size:12.5px}
  .oc-chart{height:190px;position:relative;margin:8px 0}
  .oc-sugg{display:flex;flex-wrap:wrap;gap:6px;padding:0 18px 10px}
  .oc-sugg button,.oc-look button{border:1px solid var(--line-2);background:var(--bg);border-radius:99px;padding:6px 11px;font-size:12px;color:var(--ink-2);text-align:left;cursor:pointer}
  .oc-sugg button:hover,.oc-look button:hover{border-color:var(--accent);color:var(--ink)}
  .oc-look{display:flex;flex-direction:column;gap:6px;margin:6px 0 4px}.oc-look .oc-li{font-size:13px}.oc-look button{margin-top:3px}
  .oc-in{display:flex;gap:8px;padding:12px 14px 6px;border-top:1px solid var(--line);align-items:flex-end}
  .oc-in textarea{flex:1;resize:none;border:1px solid var(--line-2);border-radius:12px;background:var(--bg);padding:10px 12px;font:inherit;color:inherit;max-height:160px;outline:none}
  .oc-in textarea:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
  .oc-foot{font-size:11px;color:var(--ink-3);padding:0 16px 10px;min-height:6px}
  .oc-act{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
  .oc-dots span{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--ink-3);margin-right:4px;animation:ocb 1s infinite}
  .oc-dots span:nth-child(2){animation-delay:.15s}.oc-dots span:nth-child(3){animation-delay:.3s}
  @keyframes ocb{0%,80%,100%{opacity:.25}40%{opacity:1}}
  .oc-tools{display:flex;flex-wrap:wrap;gap:5px;margin:2px 0 8px}
  .oc-chip{font-size:11px;padding:3px 9px;border-radius:99px;border:1px solid var(--line-2);color:var(--ink-3)}
  .oc-chip.run::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--accent);margin-right:6px;animation:ocb 1s infinite}
  .oc-chip.ok{color:var(--ink-2)}.oc-chip.ok::before{content:"\\2713  ";color:var(--accent)}
  .oc-chip.err{color:var(--calls);border-color:color-mix(in srgb,var(--calls) 40%,transparent)}
  .oc-think{font-size:12px;color:var(--ink-3);margin:0 0 8px}.oc-think summary{cursor:pointer;list-style:none}.oc-think summary::before{content:"\\25B8  "}.oc-think[open] summary::before{content:"\\25BE  "}
  .oc-think div{white-space:pre-wrap;margin-top:4px;padding-left:10px;border-left:2px solid var(--line-2);max-height:220px;overflow:auto}
  .oc-card{border:1px solid var(--line-2);border-radius:14px;padding:12px 14px;margin:8px 0;background:var(--bg)}
  .oc-card-h{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3);margin-bottom:6px}
  .oc-card table{display:table;width:100%}.oc-card .arrow{white-space:nowrap}
  .oc-card .oc-eff{font-size:12.5px;margin-top:6px}.oc-card .oc-eff div{margin:2px 0}
  .oc-card.done{border-color:color-mix(in srgb,var(--accent) 45%,transparent)}.oc-card.void{opacity:.6}
  .oc-stopped{font-size:11.5px;color:var(--ink-3);font-style:italic}
  .oc-cursor::after{content:"";display:inline-block;width:7px;height:14px;background:var(--ink-3);margin-left:2px;vertical-align:-2px;animation:ocb 1s infinite}
  `;
  document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);
  document.body.insertAdjacentHTML('beforeend', `
    <button class="oc-fab" id="ocFab" aria-label="Ask the assistant" title="Ask the assistant"><span class="oc-orb"></span></button>
    <aside class="oc-panel" id="ocPanel" aria-label="Assistant chat">
      <div class="oc-head">
        <span class="oc-orb" style="width:28px;height:28px;flex:none;border-radius:50%;background:conic-gradient(from 200deg,var(--funds),var(--fi),var(--directs),var(--funds))"></span>
        <div style="min-width:0"><h3>Assistant</h3><div class="oc-st" id="ocSt">Connecting...</div></div>
        <div class="spacer" style="flex:1"></div>
        <button class="oc-hbtn" id="ocNew" title="Start a new conversation">New chat</button>
        <div class="oc-menu-w"><button class="oc-hbtn" id="ocMenuBtn" aria-label="More" title="More">&#x22EF;</button>
          <div class="oc-menu" id="ocMenu" hidden>
            <button id="ocMode" hidden title="Claude answers with full chat; Quick answers use the site's own calculator">Claude</button>
            <button id="ocMe">What you remember about me</button>
            <label>Add a document<input type="file" id="ocDoc" hidden accept=".pdf,.md,.txt,.csv,.docx,.xlsx,.xlsm"></label>
            <button id="ocWide">Wider panel</button>
          </div></div>
        <button class="icon-btn" id="ocClose" aria-label="Close">&times;</button>
      </div>
      <div class="oc-msgs" id="ocMsgs" aria-live="polite"></div>
      <div class="oc-sugg" id="ocSugg"></div>
      <div class="oc-in">
        <textarea id="ocText" rows="1" placeholder="Ask anything…"></textarea>
        <button class="btn primary" id="ocSend">Send</button>
      </div>
      <div class="oc-foot" id="ocFoot"></div>
    </aside>`);

  const lower = s => s.toLowerCase();
  const YEAR_RE = /\b(19[5-9]\d|20\d\d|21\d\d)\b/g;
  const YEAR_STRIP = /\b(19[5-9]\d|20\d\d|21\d\d)\b/g;
  const yearsIn = q => [...q.matchAll(YEAR_RE)].map(m => +m[1]);
  const BUCKETS = {
    fi: /(fixed[\s-]*income|\bfi\b|private credit|\bcredit\b)/,
    funds: /(\bfunds?\b(?! of)|fund commitments?|\blps?\b)/,
    directs: /(\bdirects?\b|direct investments?|direct deals?|companies|startups)/,
  };
  const MONEY = /(\$?\s*\d[\d,]*(?:\.\d+)?)\s*(m|mm|mn|million|k|thousand|b|bn|billion)?\b/i;
  function money(str) {
    const m = str.match(MONEY); if (!m) return null;
    let v = parseFloat(m[1].replace(/[$,\s]/g, ''));
    const u = (m[2] || '').toLowerCase();
    if (/^(m|mm|mn|million)$/.test(u)) v *= 1e6; else if (/^(k|thousand)$/.test(u)) v *= 1e3; else if (/^(b|bn|billion)$/.test(u)) v *= 1e9;
    else if (v < 1000 && m[1].includes('$')) v *= 1e6;
    else if (v < 1000) return null;
    return v;
  }

  function parseAllocation(q) {
    const s = lower(q).replace(/,(?=\d{3})/g, '');
    const amounts = {}, explicit = new Set(), notes = [];

    const re1 = /(\$?\s*\d[\d.]*\s*(?:m|mm|mn|million|k|thousand|b|bn|billion)?)\s*(?:(?:a|per|each|every)\s+year\s*)?(?:of|in|to|into|for|towards|on)?\s*(?:new\s+)?(fixed[\s-]*income|\bfi\b|private credit|funds?|fund commitments?|directs?|direct investments?)/g;
    for (const m of s.matchAll(re1)) { const v = money(m[1]); const b = bucketOf(m[2]); if (v != null && b) { amounts[b] = v; explicit.add(b); } }

    const re2 = /(fixed[\s-]*income|\bfi\b|funds?|directs?)\s*(?:at|of|=|:|to|gets?|with)\s*(\$?\s*\d[\d.]*\s*(?:m|mm|mn|million|k|thousand|b|bn|billion)?)/g;
    for (const m of s.matchAll(re2)) { const v = money(m[2]); const b = bucketOf(m[1]); if (v != null && b && !explicit.has(b)) { amounts[b] = v; explicit.add(b); } }

    const zre = /(zero|nothing|no new money|no money|\$?0\b|none|stop|cut)\s*(?:new\s+)?(?:investment\s+|money\s+)?(?:in|into|to|for|on)?\s*((?:(?:fixed[\s-]*income|\bfi\b|funds?|directs?)(?:\s*(?:,|and|or|&)\s*)?)+)/g;
    for (const m of s.matchAll(zre)) for (const [b, r] of Object.entries(BUCKETS)) if (r.test(m[2])) { amounts[b] = 0; explicit.add(b); }

    const are = /(everything|all of it|all the money|all\b|the rest|100%)\s*(?:else\s+)?(?:goes\s+)?(?:in|into|to|on)\s*(fixed[\s-]*income|\bfi\b|funds?|directs?)/;
    const am = s.match(are);
    if (am) {
      const b = bucketOf(am[2]);
      const total = totalMentioned(s) ?? (O.BUDGET_2025.fi + O.BUDGET_2025.funds + O.BUDGET_2025.directs);
      const others = Object.entries(amounts).filter(([k]) => k !== b).reduce((a, [, v]) => a + v, 0);
      amounts[b] = Math.max(0, total - others); explicit.add(b);
      for (const k of ['fi', 'funds', 'directs']) if (!explicit.has(k)) { amounts[k] = 0; explicit.add(k); }
      if (totalMentioned(s) == null) notes.push(`"Everything" means the 2025 budget total of ${fmt(total)}, since no total was given.`);
    }
    if (!explicit.size) return null;

    const keepRest = /(only|just)\b/.test(s) ? false : /(change|keep|rest|otherwise|budget)/.test(s);
    for (const k of ['fi', 'funds', 'directs']) if (!explicit.has(k)) {
      amounts[k] = keepRest ? O.BUDGET_2025[k] : 0;
      notes.push(`${label(k)} not mentioned, so set to ${keepRest ? 'the 2025 budget (' + fmt(O.BUDGET_2025[k]) + ')' : '$0'}.`);
    }
    return { amounts, notes };
  }
  function totalMentioned(s) { const m = s.match(/(?:total|budget|have|of)\s+(?:of\s+)?(\$?\s*\d[\d.]*\s*(?:m|mm|million|k|b|bn)?)/); return m ? money(m[1]) : null; }
  function bucketOf(t) { for (const [b, r] of Object.entries(BUCKETS)) if (r.test(t)) return b; return null; }
  const label = k => ({ fi: 'Fixed income', funds: 'Funds', directs: 'Directs' }[k]);

  function allocYears(q) {
    const yrs = O.years(O.SET), ys = yearsIn(q).filter(y => yrs.includes(y));
    const s = lower(q);
    const every = /(every|each|per)\s+year|annually|a year|going forward|from now on|onwards|onward|thereafter|starting|from\s+20/.test(s);
    if (ys.length >= 2 && /(to|through|until|-)/.test(s)) return yrs.filter(y => y >= Math.min(...ys) && y <= Math.max(...ys));
    if (ys.length && (every || /\bfrom\b|starting/.test(s))) return yrs.filter(y => y >= ys[0]);
    if (ys.length) return [ys[0]];
    return yrs;
  }

  const STOPN = new Set(['lp', 'l', 'p', 'llc', 'inc', 'ltd', 'fund', 'funds', 'the', 'aka', 'via', 'capital', 'ventures', 'venture', 'partners', 'vc', 'investments', 'co']);
  const ROMAN = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5 };
  const ntoks = s => lower(s).replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean);
  function findFund(q) {
    const qt = ntoks(q);
    for (const f of O.M.funds) if (qt.includes(f.code.toLowerCase())) return f;
    let best = null, bestS = 0;
    for (const f of O.M.funds) {
      const toks = ntoks(f.name).filter(t => !STOPN.has(t));
      const words = toks.filter(t => !(t in ROMAN)), num = ROMAN[toks.find(t => t in ROMAN)] || 1;
      if (!words.length) continue;
      const hit = words.filter(w => qt.includes(w) || qt.some(t => t.length > 4 && w.startsWith(t.slice(0, 5)) && t.slice(0, 5) === w.slice(0, 5)));
      if (!hit.length || !qt.includes(words[0]) && !hit.includes(words[0])) continue;
      let s = hit.length / words.length;
      const lastIdx = Math.max(...hit.map(w => qt.indexOf(w)).filter(i => i >= 0));
      const qn = ROMAN[qt[lastIdx + 1]];
      if (qn) s += qn === num ? 0.5 : -1;
      if (s > bestS) { best = f; bestS = s; }
    }
    return bestS >= 0.6 ? best : null;
  }
  function findCompany(q) {
    const s = ' ' + ntoks(q).join(' ') + ' ';
    const cos = [...new Set(O.M.directs.map(r => r.company))];
    let best = null, bestS = 0;
    for (const c of cos) {
      const toks = ntoks(c.replace(/\(.*?\)/g, ' ')).filter(t => !STOPN.has(t) && t.length > 2);
      const alias = (c.match(/\((.*?)\)/) || [])[1];
      const hit = toks.filter(t => s.includes(' ' + t + ' ')).length;
      let sc = toks.length ? hit / toks.length : 0;
      if (alias && s.includes(' ' + ntoks(alias).join(' ') + ' ')) sc = 1;
      if (toks[0] && !s.includes(' ' + toks[0] + ' ')) sc = Math.min(sc, 0.4);
      if (sc > bestS) { best = c; bestS = sc; }
    }
    return bestS >= 0.99 || (bestS >= 0.5 && best && ntoks(best)[0].length > 4) ? best : null;
  }
  function findFI(q) {
    const s = lower(q);
    if (/baobab|opportunity fund/.test(s)) return O.M.fi.funds.find(f => f.name === 'Baobab Opportunity Fund');
    if (/meridian\s*(credit\s*)?em|\bmcem\b|emerging/.test(s)) return O.M.fi.funds.find(f => f.name === 'Meridian Credit EM');
    if (/meridian\s*(credit\s*)?us|\bmeridian\b/.test(s)) return O.M.fi.funds.find(f => f.name === 'Meridian Credit US');
    return null;
  }

  function plan(alloc) { return O.cashPlan(O.M, O.SET, Object.assign({}, O.SC, { alloc })); }
  const yrsH = () => O.years(O.SET);
  function srcLine(t) { return `<div class="oc-src">${t}</div>`; }
  function miniChart(P, compare) {
    return d => {
      const c = document.createElement('div'); c.className = 'oc-chart'; const cv = document.createElement('canvas'); cv.id = 'oc' + Math.random().toString(36).slice(2); c.appendChild(cv);
      d.appendChild(c);
      const red = O.css('--calls');
      const ds = [
        { label: 'Net cash', data: P.net, backgroundColor: P.net.map(v => v < 0 ? red : O.css('--funds')), borderRadius: 3, type: 'bar' },
        { label: 'Cumulative', data: P.cum, type: 'line', borderColor: O.css('--net'), borderWidth: 2, pointRadius: 2, tension: .3 },
      ];
      if (compare) ds.push({ label: 'Committed only', data: compare.cum, type: 'line', borderColor: O.css('--ink-3'), borderDash: [4, 4], borderWidth: 1.5, pointRadius: 0, tension: .3 });
      O.chart(cv.id, { type: 'bar', data: { labels: P.yrs, datasets: ds } });
    };
  }
  function openScenarioBtn(alloc) {
    return d => { const a = document.createElement('div'); a.className = 'oc-act';
      a.innerHTML = `<button class="btn small">Open this in Scenarios</button>`;
      a.querySelector('button').onclick = () => { O.setAlloc(alloc, 'custom'); O.go('scen'); };
      d.appendChild(a); };
  }
  const chain = (...fs) => d => fs.forEach(f => f && f(d));

  const MAX_YEARS = 15;
  function ansCashAvailable(q) {

    const sq = lower(q), ask1 = yearsIn(q).filter(v => v > O.E.ANCHOR);
    if (!/(free[sd]? up|generate|throw off|release|produce)/.test(sq)) return ask1.length ? ansYearCash(Math.max(...ask1), sq) : ansCashNow();
    const asked = ask1;
    const last = O.E.ANCHOR + MAX_YEARS;
    if (asked.length && Math.max(...asked) > last)
      return { html: `<p>The models only run to <b>${last}</b> (15 years), so I can't give a number for ${Math.max(...asked)}. Ask about ${last} or earlier.</p>` };
    const set = asked.length && Math.max(...asked) > O.E.ANCHOR + O.SET.horizon ? Object.assign({}, O.SET, { horizon: Math.max(...asked) - O.E.ANCHOR }) : O.SET;
    const yrs = O.years(set);
    const y = asked.length ? Math.max(...asked) : yrs[1];
    const j = yrs.indexOf(y);
    const zero = O.cashPlan(O.M, set, Object.assign({}, O.SC, { alloc: O.presetAlloc('zero', set) }));
    const cur = O.cashPlan(O.M, set, O.SC);
    const R = zero.R;
    const scenarioDiffers = O.SC.preset !== 'zero';
    const start = O.SC.startCash || 0, carried = zero.cum[j] - zero.existNet[j];
    return { html: `<p>In <b>${y}</b> the portfolio we already own should free up about <b>${fmt(zero.existNet[j])}</b> of new cash to invest.</p>
      <div class="oc-big">${fmt(zero.existNet[j])}</div>
      <p>That's <b>${fmt(zero.existIn[j])}</b> coming back, minus <b>${fmt(zero.existOut[j])}</b> we still have to pay into funds we've committed to. Here's where it comes from:</p>
      <table><tbody>
        <tr><td>Funds distributions</td><td class="n">${full(R.fDist[j])}</td></tr>
        <tr><td>Direct exits</td><td class="n">${full(R.dArr[j])}</td></tr>
        <tr><td>Fixed income income</td><td class="n">${full(R.fiArr[j])}</td></tr>
        <tr><td>Capital calls on existing commitments</td><td class="n down">-${full(R.fCalls[j])}</td></tr>
        <tr class="total"><td>Net for ${y}</td><td class="n">${full(zero.existNet[j])}</td></tr>
      </tbody></table>
      ${carried ? `<p class="small">This is new cash for ${y} only. If nothing at all were invested before then, the bank balance at the end of ${y} would be ${fmt(zero.cum[j])}, ${start ? `of which ${fmt(start)} is the cash in the bank entered on the Scenarios page and the rest is` : 'which is'} cash freed up in earlier years.</p>` : ''}
      ${scenarioDiffers ? `<p>If you also put money to work the way the Scenarios page is set up right now, the bank balance at the end of ${y} would be <b>${fmt(cur.cum[j])}</b>.</p>` : ''}
      ${set !== O.SET ? `<p class="small muted">${y} is past the site's ${O.SET.horizon}-year view, so this ran the models out to ${y}. New money set on the Scenarios page only covers ${O.years(O.SET)[0]} to ${O.years(O.SET).slice(-1)[0]}.</p>` : ''}
      ${O.SC.startCash ? `<p class="small muted">Includes ${fmt(O.SC.startCash)} cash on hand at the start of ${yrs[0]} (set on the Scenarios page).</p>` : `<p class="small muted">Starting cash on hand is set to $0 because it is not in any of the models. Add it on the Scenarios page to see true available cash.</p>`}`
      + srcLine(`Worked out from the TA model (funds), the Directs Scenario Model and the fixed income engine at SOFR ${O.SET.sofr}%: ${O.SET.scenario} case, data as of ${O.SET.asOf}.`),
      after: miniChart(zero) };
  }

  function ansAllocation(q, parsed) {
    const ys = allocYears(q);
    const alloc = {};
    yrsH().forEach(y => alloc[y] = { fi: 0, funds: 0, directs: 0 });
    ys.forEach(y => alloc[y] = Object.assign({}, parsed.amounts));
    const P = plan(alloc), Z = plan(O.presetAlloc('zero', O.SET));
    const yr = ys.length === yrsH().length ? 'every year' : ys.length === 1 ? `in ${ys[0]} only` : `${ys[0]} to ${ys[ys.length - 1]}`;
    const a = parsed.amounts;
    const neg = P.firstNeg;
    return { html: `<p>Scenario: <b>${fmt(a.fi)}</b> fixed income, <b>${fmt(a.funds)}</b> new fund commitments, <b>${fmt(a.directs)}</b> directs, ${yr}.</p>
      ${parsed.notes.length ? `<ul class="small muted">${parsed.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      <div class="oc-big ${neg ? 'down' : ''}">${neg ? `Goes negative in ${neg}` : 'Never goes negative'}</div>
      <p>Lowest cumulative cash is <b>${fmt(P.minV)}</b> in ${P.minY}. By ${P.yrs[P.yrs.length - 1]} cumulative cash is <b>${fmt(P.cum[P.cum.length - 1])}</b>, against <b>${fmt(Z.cum[Z.cum.length - 1])}</b> if we invested nothing new.</p>
      <p>Over the window, new money out is <b>${fmt(P.sum(P.newOut))}</b> and new money back is <b>${fmt(P.sum(P.newIn))}</b>${P.nm.beyond ? `, with another <b>${fmt(P.nm.beyond)}</b> of direct exits landing after ${P.yrs[P.yrs.length - 1]}` : ''}. Existing commitments still call <b>${fmt(P.sum(P.existOut))}</b> regardless.</p>
      ${negTable(P)}`
      + srcLine(`New funds called over ${P.p.fundsIP} yrs from the commitment year, TA curve at ${(P.p.fundsGrowth * 100).toFixed(1)}% growth. New directs exit after ${P.p.directsHold} yrs at ${P.p.directsMult.toFixed(2)}x. New FI earns the book's blended return. Starting cash ${fmt(O.SC.startCash || 0)}.`),
      after: chain(miniChart(P, Z), openScenarioBtn(alloc)) };
  }
  function negTable(P) {
    return `<table><thead><tr><th>Year</th><th class="n">Existing net</th><th class="n">New money net</th><th class="n">Cumulative</th></tr></thead><tbody>${P.yrs.map((y, j) =>
      `<tr><td>${y}</td><td class="n">${fmt(P.existNet[j])}</td><td class="n">${fmt(P.newNet[j])}</td><td class="n ${P.cum[j] < 0 ? 'down' : ''}"><b>${fmt(P.cum[j])}</b></td></tr>`).join('')}</tbody></table>`;
  }

  function ansNegative(q) {
    const s = lower(q);
    let key = /2025 budget|budget|last year/.test(s) ? 'budget' : /everything|all/.test(s) && /direct/.test(s) ? 'directs' : null;
    const alloc = key ? O.presetAlloc(key, O.SET) : O.SC.alloc && Object.keys(O.SC.alloc).length ? O.SC.alloc : O.presetAlloc('zero', O.SET);
    const name = key ? O.PRESETS[key].label : O.SC.preset === 'custom' ? 'the custom allocation on the Scenarios page' : O.PRESETS[O.SC.preset || 'zero'].label;
    const P = plan(alloc), Z = plan(O.presetAlloc('zero', O.SET));
    const worst = P.yrs.map((y, j) => ({ y, calls: P.existOut[j] })).filter(r => r.calls > 0);
    return { html: `<p>Under <b>${esc(name.toLowerCase())}</b>:</p>
      <div class="oc-big ${P.firstNeg ? 'down' : ''}">${P.firstNeg ? `Yes, from ${P.firstNeg}` : 'No, it stays positive'}</div>
      <p>Lowest point <b>${fmt(P.minV)}</b> in ${P.minY}. Even investing nothing new, commitments already made still call <b>${fmt(P.sum(Z.existOut))}</b>${worst.length ? ` (${worst.map(r => `${r.y} ${fmt(r.calls)}`).join(', ')})` : ''}; with zero new money the lowest point would be <b>${fmt(Z.minV)}</b> in ${Z.minY}.</p>
      ${negTable(P)}` + srcLine(`Starting cash ${fmt(O.SC.startCash || 0)}. ${O.SET.scenario} case.`),
      after: chain(miniChart(P, Z), openScenarioBtn(alloc)) };
  }

  function ansBaseline(q) {
    const who = /\b(who|whom|whose)\b/i.test(q || '');
    const b = O.baseline2025(O.M);
    const sec = (t, items, budget, total) => `<p><b>${t}</b>: budget ${fmt(budget)}, recorded in the data ${fmt(total)}</p>${items.length ? `<ul>${items.map(i => `<li>${esc(i.name)}: ${fmt(i.amount)} <span class="muted small">(${esc(i.note)})</span></li>`).join('')}</ul>` : '<p class="small muted">Nothing dated 2025.</p>'}`;
    return { html: `<p>The 2025 baseline ${who ? 'the investment committee set and compares' : 'the team compares'} against is <b>${fmt(b.budget.fi)}</b> fixed income, <b>${fmt(b.budget.funds)}</b> funds and <b>${fmt(b.budget.directs)}</b> directs, ${fmt(b.budget.fi + b.budget.funds + b.budget.directs)} in all.</p>
      ${sec('Fixed income', b.fi, b.budget.fi, b.totals.fi)}${sec('Funds, 2025 vintage commitments', b.funds, b.budget.funds, b.totals.funds)}${sec('Directs, rounds dated 2025', b.directs, b.budget.directs, b.totals.directs)}
      <p class="small muted">The budget figures were given verbally, not in a source file. The itemised lists are what the models record as dated 2025, so the totals differ: fixed income shows the ${fmt(O.M.fi.funds.reduce((a, f) => a + f.principal, 0))} invested (the two Meridian Credit lines started 1 Jan 2025, Baobab Opportunity Fund topped up later in the year), and some 2025 fund and direct decisions sit under other vintages or dates.</p>`
      + srcLine('Budget: given by the team. Items: FI config inception dates, TA model vintages, Directs Settings dates.') };
  }

  function projFund(f) { const R = O.compute(O.M, O.SET); return R.perFund.find(p => p.f.code === f.code); }
  function ansFund(f, q) {
    const p = projFund(f), fa = f.facts, ys = yearsIn(q);
    const s = lower(q);
    const callYrs = p.r.years.map((y, i) => [y, p.r.calls[i]]).filter(x => x[1] > 0.5);
    const distTop = p.r.years.map((y, i) => [y, p.r.dists[i]]).sort((a, b) => b[1] - a[1]).slice(0, 3);
    let lead = '';
    if (ys.length) {
      lead = ys.map(y => { const i = p.r.years.indexOf(y); return i < 0 ? `<p>${y} is outside ${f.code}'s projection.</p>` :
        `<p>In <b>${y}</b>: distributions <b>${fmt(p.r.dists[i])}</b>, calls <b>${fmt(p.r.calls[i])}</b>, ending NAV ${fmt(p.r.endNAV[i])}.</p>`; }).join('');
    } else if (/(when|exit|pay(s|ing)? (us )?(out|back)|paid out|payout|distribut|wind(s|ing)? down|finish|money back|get (our )?money|liquidat|last (payment|distribution))/.test(s) && !/call/.test(s)) {

      const dy = p.r.years.map((y, i) => [y, p.r.dists[i]]).filter(x => x[1] >= 0.5), tot = dy.reduce((a, x) => a + x[1], 0);
      const top = dy.slice().sort((a, b) => b[1] - a[1])[0];
      lead = dy.length
        ? `<p>${f.code} is projected to pay out <b>${fmt(tot)}</b> ${dy.length === 1 ? `in <b>${dy[0][0]}</b>` : `between <b>${dy[0][0]}</b> and <b>${dy[dy.length - 1][0]}</b>, most of it in ${top[0]} (${fmt(top[1])})`}${dy.length > 1 && dy.length <= 6 ? ': ' + dy.map(x => `${x[0]} ${fmt(x[1])}`).join(', ') : ''}. After that it has nothing left in the model.${fa.vintage && O.E.ANCHOR + 1 - fa.vintage >= ((O.SET.old10 || {}).age || 10) ? ` As a ${O.E.ANCHOR + 1 - fa.vintage}-year-old fund it follows the 10+ year rule (today's NAV paid out, not the TA curve); to push the payout to another year, use "Move a payout" on the Funds page.` : ''}</p>`
        : `<p>${f.code} has no distributions left in the model${fa.dists ? `; it has paid back ${fmt(fa.dists)} to date` : ''}.</p>`;
    } else if (/call/.test(s)) {
      lead = `<p>${callYrs.length ? `${f.code} still calls <b>${fmt(callYrs.reduce((a, x) => a + x[1], 0))}</b>: ${callYrs.map(x => `${x[0]} ${fmt(x[1])}`).join(', ')}.` : `${f.code} has no capital calls left in the model.`}</p>`;
    }

    return { html: `${lead}<p><b>${esc(f.name)}</b> <span class="mono muted">${f.code}</span> is a ${fa.vintage} vintage fund${f.geography ? ` investing in ${esc(f.geography)}` : ''}, and it's currently ${esc(f.status)} in the model. Here's how it stands:</p>
      <table><tbody>
        <tr><td>Committed</td><td class="n">${full(fa.commitment)}</td></tr><tr><td>Paid-in to date</td><td class="n">${full(fa.paidIn)}</td></tr>
        <tr><td>Distributions to date</td><td class="n">${full(fa.dists)}</td></tr><tr><td>Starting NAV (model)</td><td class="n">${full(f.anchorNAV)}</td></tr>
        <tr><td>Still to be called</td><td class="n">${full(p.calls)}</td></tr><tr><td>Projected distributions, ${O.SET.horizon} yrs</td><td class="n"><b>${full(p.total)}</b></td></tr>
        <tr><td>Projected distributions, full life</td><td class="n">${full(p.lifetime)}</td></tr>
        <tr><td>Life / bow / growth</td><td class="n">${fa.life < 0.01 ? 'finished' : fa.life + ' yrs'} / ${fa.bow} / ${(fa.growth * 100).toFixed(2)}%</td></tr>
      </tbody></table>
      <p>Biggest projected years: ${distTop.map(x => `${x[0]} ${fmt(x[1])}`).join(', ')}.</p>
      ${f.overrides ? '<p class="small">Distributions for this fund are hard-typed in the workbook (known liquidation schedule), not a formula projection.</p>' : ''}`
      + srcLine(`TA model fund tab ${f.code}. Bear and bull move each fund's growth 3 points down or up.`) };
  }

  function findManager(q) {
    const qt = ntoks(q);
    const groups = {};
    for (const f of O.M.funds) { const w = ntoks(f.name).filter(t => !STOPN.has(t))[0]; if (w && w.length > 2 && qt.includes(w)) (groups[w] = groups[w] || []).push(f); }
    for (const f of O.M.funds) { const pre = f.code.replace(/\d+$/, '').toLowerCase(); if (pre.length > 2 && qt.includes(pre) && !(groups[pre] || []).includes(f)) (groups[pre] = groups[pre] || []).push(f); }
    const best = Object.values(groups).sort((a, b) => b.length - a.length)[0];
    return best && best.length > 1 ? best : null;
  }
  const DRAW = /(draw\s*-?\s*down|still (owe|have to (pay|draw|fund|call))|left to (pay|call|draw|fund)|uncalled|to be called|capital calls?|still call)/;
  function ansManager(fs, q) {
    const R = O.compute(O.M, O.SET);
    const rows = fs.map(f => { const p = R.perFund.find(x => x.f.code === f.code); return { f, model: p ? p.r.calls.reduce((a, b) => a + b, 0) : 0, books: Math.max(0, f.facts.uncalled || 0) }; });
    const tm = rows.reduce((a, r) => a + r.model, 0), tb = rows.reduce((a, r) => a + r.books, 0);
    return { html: `<p>We have <b>${fs.length}</b> funds with this manager. The model expects us to still pay in about:</p>
      <div class="oc-big">${fmt(tm)}</div>
      <table><thead><tr><th>Fund</th><th>Status</th><th class="n">Committed</th><th class="n">Paid in</th><th class="n">Uncalled on the books</th><th class="n">Model expects to be called</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(r.f.name)} <span class="mono muted">${r.f.code}</span></td><td>${esc(r.f.status)}</td><td class="n">${full(r.f.facts.commitment)}</td><td class="n">${full(r.f.facts.paidIn)}</td><td class="n">${full(r.books)}</td><td class="n"><b>${full(r.model)}</b></td></tr>`).join('')}
      <tr class="total"><td>Total</td><td></td><td></td><td></td><td class="n">${full(tb)}</td><td class="n">${full(tm)}</td></tr></tbody></table>
      ${tb - tm > 1 ? `<p class="small">${fmt(tb - tm)} of uncalled commitment is past its investment period, so the model does not expect it to be called. Check the manager's latest capital account before quoting it.</p>` : ''}`
      + srcLine(`TA model fund tabs (bear and bull move growth 3 points down or up), data as of ${O.SET.asOf}.`) };
  }
  function ansCompany(c, q) {
    const rows = O.M.directs.filter(r => r.company === c);
    const act = rows.filter(r => r.status === 'Active');
    const dep = rows.reduce((a, r) => a + r.deployed, 0), depA = act.reduce((a, r) => a + r.deployed, 0);
    const I = r => O.intOf(r), m = O.SET.directsMult;
    const base = act.reduce((a, r) => a + r.base + I(r), 0) * m, up = act.reduce((a, r) => a + r.up + I(r), 0) * m, int = act.reduce((a, r) => a + I(r), 0) * m;
    const bear = act.reduce((a, r) => a + (r.confirmed ? r.base : O.SET.directsBear === 'zero' ? 0 : O.SET.directsBear === 'half' ? (r.base + I(r)) * 0.5 : r.base + I(r)), 0) * m;
    const ex = [...new Set(act.map(r => r.exit).filter(Boolean))];
    const notes = rows.map(r => r.note).filter(Boolean);
    return { html: `<p>${act.length ? `We have ${act.length === 1 ? 'one active round' : act.length + ' active rounds'} in <b>${esc(c)}</b>, and the exit is expected in <b>${ex.join(' and ') || 'a year that is not set yet'}</b>.` : `There are no active rounds left in <b>${esc(c)}</b>; it's been written off or is inactive.`}</p>
      <table><tbody>
        <tr><td>Deployed, all rounds</td><td class="n">${full(dep)}</td></tr><tr><td>Deployed, active rounds</td><td class="n">${full(depA)}</td></tr>
        <tr><td>Base proceeds${int ? ` (incl. ${fmt(int)} accrued interest)` : ''}</td><td class="n"><b>${full(base)}</b> (${depA ? (base / depA).toFixed(2) : '0.00'}x)</td></tr>
        <tr><td>Upside proceeds</td><td class="n">${full(up)} (${depA ? (up / depA).toFixed(2) : '0.00'}x)</td></tr>
        <tr><td>Bear case (${O.SET.directsBear === 'zero' ? '$0' : O.SET.directsBear === 'half' ? 'half of base' : 'same as base'})</td><td class="n">${full(bear)}</td></tr>
      </tbody></table>
      <ul>${rows.map(r => `<li>${esc(r.investment)} (${esc(r.type || '')}${r.date ? ', ' + r.date : ''}): ${full(r.deployed)}, ${r.status}${r.status === 'Active' ? `, base ${full((r.base + I(r)) * m)}${I(r) ? ` incl. ${fmt(I(r) * m)} interest` : ''}${r.exit ? `, exit ${r.exit}` : ', no exit year set'}` : ''}</li>`).join('')}</ul>
      ${notes.length ? `<p class="small">${notes.map(esc).join(' ')}</p>` : ''}` + srcLine('Directs Scenario Model, Settings tab. Base multiples are derived from the NAV mark until they are reviewed them.') };
  }
  function ansFI(f) {
    const R = O.compute(O.M, O.SET), i = O.M.fi.funds.indexOf(f), r = R.fi.funds[i];
    return { html: `<p>We have <b>${full(f.principal)}</b> invested in <b>${esc(f.name)}</b> through ${esc(f.entity)}, against a ${full(f.committed)} commitment, since ${f.inception}.</p>
      <table><tbody>
        <tr><td>Latest statement yield</td><td class="n">${f.statementYield.toFixed(2)}% (${esc(f.statementAsOf)})</td></tr>
        <tr><td>SOFR on statement date</td><td class="n">${f.sofrAtStatement.toFixed(2)}%</td></tr>
        <tr><td>Effective spread</td><td class="n">${((f.statementYield - f.sofrAtStatement) * 100).toFixed(0)} bps</td></tr>
        <tr><td>Modelled return ${R.yrs[0]}</td><td class="n">${r.ret[0].toFixed(2)}%</td></tr>
        <tr><td>Income ${R.yrs[0]}</td><td class="n"><b>${full(r.income[0])}</b></td></tr>
        <tr><td>Income, ${O.SET.horizon} yrs</td><td class="n">${full(r.income.reduce((a, b) => a + b, 0))}</td></tr>
      </tbody></table>
      <p class="small">The back office records $0 cash paid out so far, so this is accrued income, not cash received.${f.principal > f.committed * 1.01 ? ` Invested at ${(f.principal / f.committed * 100).toFixed(0)}% of commitment.` : ''}</p>`
      + srcLine(`FI engine: SOFR ${O.SET.sofr}%, loss ${O.SET.lossBps} bps, ${O.SET.scenario} case.`) };
  }

  function ansAggregate(q) {
    const s = lower(q), R = O.compute(O.M, O.SET), yrs = R.yrs, ys = yearsIn(q).filter(y => yrs.includes(y));
    if (/(which|what|list)\b.*fund.*call|call.*(which|what) funds|funds.*(still )?call/.test(s)) {
      const y = ys[0];
      const list = R.perFund.map(p => ({ f: p.f, v: y ? p.c[yrs.indexOf(y)] : p.calls })).filter(x => x.v > 0.5).sort((a, b) => b.v - a.v);
      return { html: `<p>${list.length} fund${list.length === 1 ? '' : 's'} call capital${y ? ` in <b>${y}</b>` : ` over ${yrs[0]} to ${yrs[yrs.length - 1]}`}, <b>${fmt(list.reduce((a, x) => a + x.v, 0))}</b> in all:</p>
        <table><tbody>${list.map(x => `<tr><td>${esc(x.f.name)} <span class="mono muted">${x.f.code}</span></td><td class="n">${full(x.v)}</td></tr>`).join('')}</tbody></table>` + srcLine('TA model, Forecast Calls column (commitment window only).') };
    }
    if (/exit/.test(s) && /(which|what|list|biggest|largest|top|when)/.test(s) || /exits? in 20/.test(s)) {
      let per = R.directs.per.filter(p => p.value > 0);
      if (ys.length) per = per.filter(p => ys.includes(p.year));
      const byCo = {}; per.forEach(p => { byCo[p.company] = byCo[p.company] || { v: 0, y: p.year }; byCo[p.company].v += p.value; });
      const list = Object.entries(byCo).sort((a, b) => b[1].v - a[1].v).slice(0, 15);
      return { html: `<p>${ys.length ? `Direct exits in <b>${ys.join(', ')}</b>` : 'Largest direct exits'} (${O.SET.scenario} case), <b>${fmt(list.reduce((a, [, x]) => a + x.v, 0))}</b>:</p>
        <table><tbody>${list.map(([c, x]) => `<tr><td>${esc(c)}</td><td>${x.y}</td><td class="n">${full(x.v)}</td></tr>`).join('')}</tbody></table>` + srcLine('Directs Scenario Model.') };
    }
    if (ys.length && /(distribut|call|income|exit|cash|inflow|net|total)/.test(s)) {
      const rows = ys.map(y => { const j = yrs.indexOf(y); return `<tr><td><b>${y}</b></td><td class="n">${full(R.fDist[j])}</td><td class="n">${full(R.dArr[j])}</td><td class="n">${full(R.fiArr[j])}</td><td class="n down">-${full(R.fCalls[j])}</td><td class="n"><b>${full(R.net[j])}</b></td></tr>`; }).join('');
      return { html: `<p>Portfolio cash flows, ${caseTxt()}:</p><table><thead><tr><th>Year</th><th class="n">Funds</th><th class="n">Directs</th><th class="n">FI</th><th class="n">Calls</th><th class="n">Net</th></tr></thead><tbody>${rows}</tbody></table>` + srcLine('All three models.') };
    }
    if (/(tvpi|dpi|multiple|committed|commitment|paid[\s-]*in|nav|how many|total|portfolio|overview|summary)/.test(s)) {
      const act = O.M.funds.filter(f => f.status === 'active');
      const sum = k => act.reduce((a, f) => a + (f.facts[k] || 0), 0);
      const nav = act.reduce((a, f) => a + f.anchorNAV, 0), pi = sum('paidIn'), di = sum('dists');
      const dA = O.M.directs.filter(r => r.status === 'Active');
      const dpi = di / pi, tvpi = (di + nav) / pi;
      const lead = /tvpi/.test(s) ? `<p>Our funds are at <b>${tvpi.toFixed(2)}x TVPI</b> today: for every $1 paid in, ${fmt(di)} has come back and ${fmt(nav)} is still held, ${tvpi.toFixed(2)} dollars in all.</p><div class="oc-big">${tvpi.toFixed(2)}x</div>`
        : /dpi/.test(s) ? `<p>Our funds are at <b>${dpi.toFixed(2)}x DPI</b> today: ${dpi.toFixed(2)} dollars paid back for every $1 paid in.</p><div class="oc-big">${dpi.toFixed(2)}x</div>` : '';
      return { html: `${lead}<p>Portfolio at a glance (actuals to ${asOfCB()}, back office):</p><table><tbody>
        <tr><td>Funds: active positions</td><td class="n">${act.length} of ${O.M.funds.length}</td></tr>
        <tr><td>Funds: committed / paid-in</td><td class="n">${fmt(sum('commitment'))} / ${fmt(pi)}</td></tr>
        <tr><td>Funds: received / NAV</td><td class="n">${fmt(di)} / ${fmt(nav)}</td></tr>
        <tr><td>Funds: DPI / TVPI today</td><td class="n">${(di / pi).toFixed(2)}x / ${((di + nav) / pi).toFixed(2)}x</td></tr>
        <tr><td>Directs: active companies / rounds</td><td class="n">${new Set(dA.map(r => r.company)).size} / ${dA.length}</td></tr>
        <tr><td>Directs: deployed active / base proceeds</td><td class="n">${fmt(dA.reduce((a, r) => a + r.deployed, 0))} / ${fmt(dA.reduce((a, r) => a + r.base + O.intOf(r), 0) * O.SET.directsMult)}</td></tr>
        <tr><td>Fixed income: invested / committed</td><td class="n">${fmt(O.M.fi.funds.reduce((a, f) => a + f.principal, 0))} / ${fmt(O.M.fi.funds.reduce((a, f) => a + f.committed, 0))}</td></tr>
        <tr><td>${O.SET.horizon}-yr net cash (${O.SET.scenario})</td><td class="n"><b>${fmt(R.tot.net)}</b></td></tr>
      </tbody></table>` + srcLine('All three models.') };
    }
    return null;
  }

  const SITE_Q = /\b(who is|who's|whos|who are|what does \w+ do|team|staff|people|everyone|roles?|linkedin|socials?|managing director|md|founder|ceo|clients?|services|based|located|office|contact|email|bio|directors?|principal|associate|analysts?|interns?)\b/i;

  const linkify = h => h.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
    .replace(/(^|[\s(:])([\w.+-]+@[\w-]+\.[\w.]+)/g, '$1<a href="mailto:$2">$2</a>');
  async function ansSite(q) {
    let r = null;
    try { r = (await fetch('/api/site?q=' + encodeURIComponent(q)).then(x => x.json())).result; } catch (e) { return null; }
    if (!r) return null;
    const when = new Date(r.checked).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return { site: true, html: `<p>${linkify(esc(r.answer))}</p>` + (r.list.length ? `<ul>${r.list.map(i => `<li>${linkify(esc(i))}</li>`).join('')}</ul>` : '') +
      srcLine(`Source: <a href="${esc(r.source)}" target="_blank" rel="noopener">${esc(r.label || r.source)}</a> (checked ${esc(when)})`) };
  }

  function bestSentences(text, terms, n = 2) {

    const ss = text.split(/\n+|(?<=[.!?])\s+(?=[A-Z0-9$])/).map(t => t.replace(/\s+/g, ' ').trim()).filter(t => t.length > 2);
    const has = (t, w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(t);
    return ss.map((t, i) => ({ t, i, s: terms.filter(w => has(t, w)).length + (/\d/.test(t) ? 0.1 : 0) })).filter(x => x.s >= 1)
      .sort((a, b) => b.s - a.s).slice(0, n).sort((a, b) => a.i - b.i)

      .map(x => x.t.length < 60 && !/\$|\d[\d,]*\.\d|\d%/.test(x.t) && ss[x.i + 1] && /\d/.test(ss[x.i + 1]) ? x.t + ': ' + ss[x.i + 1] : x.t)
      .map(t => t.length > 300 ? t.slice(0, 300) + '...' : t).join(' · ');
  }

  async function findInFiles(q) {
    let res = [];
    try { res = (await fetch('/api/search?k=8&q=' + encodeURIComponent(q)).then(r => r.json())).results; } catch (e) { return []; }
    const terms = [...new Set(lower(q).match(/[a-z0-9]{3,}/g) || [])].filter(w => !FILLER.has(w));
    if (!terms.length) return [];
    const seen = new Set();
    return res.map(r => {

      const name = lower(r.source + ' ' + r.title);
      const rest = terms.filter(w => !name.includes(w));
      const t = bestSentences(r.text, rest.length ? rest : terms);
      const hit = terms.filter(w => name.includes(w) || new RegExp(`\\b${w}`, 'i').test(t)).length;
      return { r, t, cover: hit / terms.length, hit };
    }).filter(x => x.t && x.hit >= Math.min(2, terms.length) && x.cover >= 0.6 && !seen.has(x.t) && seen.add(x.t))
      .sort((a, b) => b.cover - a.cover || b.r.score - a.r.score).slice(0, 3);
  }
  const FILLER = new Set('the and for with what how much many does did who whom whose which when where why are was were been have has had will would can could should about tell give show from that this there their they them our left end whos'.split(' '));
  const srcName = s => s.replace(/^Working notes \/ /, 'notes: ');
  const srcHtml = r => r.link ? `<a href="${esc(r.link)}" target="_blank" rel="noopener">${esc(srcName(r.source))}</a>` : esc(srcName(r.source));

  function fileTitle(r) {
    let t = r.source.replace(/^Drive \/ /, '').replace(/^Working notes \/ /, '');
    const sheet = t.includes(' / ') && /\.xls[xm]?\b/i.test(t) ? t.split(' / ').pop() : null;
    t = t.split(' / ')[0].split('/').pop().replace(/\.(pdf|docx?|xlsx?|xlsm|txt|md|csv)$/i, '').replace(/\.(pdf|docx?|xlsx?)$/i, '');
    t = t.replace(/^[A-Z]{2,5}_[A-Za-z]+_[\dQ-]+ [—-] /, '').replace(/\s+/g, ' ').trim();
    if (t.length > 70) t = t.slice(0, 67).replace(/\s\S*$/, '') + '...';
    return sheet ? `the "${sheet}" tab of ${t}` : `"${t}"`;
  }
  const where = r => r.source.startsWith('Drive / ') ? 'in the Google Drive' : r.source.startsWith('Working notes') ? 'in my working notes' : /^[\w.-]+\.(com|org)/.test(r.source) ? 'on the website' : 'in the project files';
  const cite = d => `<a ${d.r.link ? `href="${esc(d.r.link)}" target="_blank" rel="noopener"` : ''}>${esc(fileTitle(d.r))}</a> ${where(d.r)}`;

  function readable(t) {
    const cells = (t.match(/\|/g) || []).length;
    if (cells > 4 || /(\s·\s*){2,}/.test(t)) return null;
    const words = t.split(/\s+/).filter(w => /[a-z]{2,}/i.test(w)).length;
    if (words < 4) return null;
    return t.replace(/\s*\|\s*/g, ', ').replace(/\s{2,}/g, '  ').trim();
  }
  function withFiles(a, docs) {
    const ok = docs.map(d => Object.assign({}, d, { t: readable(d.t) })).filter(d => d.t).slice(0, 1);
    if (!ok.length) return a;
    const d = ok[0];
    return Object.assign({}, a, { html: a.html + `<div class="oc-also"><p>I also found this in ${cite(d)}: \u201c${esc(d.t)}\u201d</p></div>` });
  }
  function docsAnswer(docs) {
    const ok = docs.map(d => Object.assign({}, d, { t: readable(d.t) })).filter(d => d.t).slice(0, 2);
    if (!ok.length) return { html: `<p>I looked through the live models, both websites${status.docs ? ` and all ${status.docs} files` : ''}, and I couldn't find anything that answers that. Try naming a fund, company, year or person, or ask about cash in a year ("how much will we have available in 2028?").${status.docs ? ' You can also add a document with <b>Add doc</b> above.' : ''}</p>` };
    const [a, b] = ok;
    let html = `<p>That isn't something the models calculate, but ${cite(a)} covers it: \u201c${esc(a.t)}\u201d</p>`;
    if (b) html += `<p>${cite(b).replace(/^/, '')} adds: \u201c${esc(b.t)}\u201d</p>`;
    return { html: html + srcLine('Quoted directly from the files, so check the original if the wording matters.') };
  }

  let loadedVersion = null;
  async function checkVersion() {
    try {
      const v = (await fetch('/api/version').then(r => r.json())).version;
      if (loadedVersion === null) { loadedVersion = v; return; }
      if (v > loadedVersion && !document.getElementById('ocUpdate')) {
        const b = document.createElement('div');
        b.id = 'ocUpdate'; b.className = 'oc-update';
        b.innerHTML = 'The site has been updated. <button class="btn primary small">Reload</button>';
        b.querySelector('button').onclick = () => location.reload();
        document.body.appendChild(b);
      }
    } catch (e) {   }
  }
  checkVersion(); setInterval(checkVersion, 60000);

  async function ansSearch(q) {
    let res = [];
    try { res = (await fetch('/api/search?k=4&q=' + encodeURIComponent(q)).then(r => r.json())).results; } catch (e) {   }
    const terms = [...new Set(lower(q).match(/[a-z0-9]{4,}/g) || [])];
    const hits = res.map(r => ({ r, t: bestSentences(r.text, terms) })).filter(x => x.t).slice(0, 2);
    if (!hits.length) return { html: `<p>I could not find that in the models${status.docs ? ` or in the ${status.docs} internal documents` : ''}. Try naming a fund, company, year or person, or ask about cash in a year ("how much will we have available in 2028?").</p>` };
    return { html: hits.map(h => `<p>${esc(h.t)}</p>`).join('') + srcLine('From ' + hits.map(h => esc(h.r.source.replace(/^Working notes \/ /, 'notes: '))).join(' and ')) };
  }

  const CB = () => O.CASH_BASIS;
  const BL = { funds: 'Funds', directs: 'Directs', fi: 'Fixed income', catalytic: 'Catalytic' };
  const asOfCB = () => new Date(CB().asOf + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const sheetSrc = () => srcLine(CB().sheetAvail
    ? `The source of numbers (${CB().sheetAsOf || 'the cash sheet'}, every investment in the CRM and the back office), brought up to the back-office book of ${asOfCB()}. ${fmt(CB().pool)} pool.`
    : `The source of numbers (${asOfCB()}): every investment in the CRM and the back-office book, ${fmt(CB().pool)} pool.`);
  const caseTxt = () => `${O.SET.scenario[0].toUpperCase() + O.SET.scenario.slice(1)} case (funds: growth -/+ 3 points in bear/bull)`;
  const modelSrc = () => srcLine(`TA model (funds), Directs Scenario Model and the fixed income engine. ${caseTxt()}. Actuals to ${asOfCB()} from the back office; ${O.E.ANCHOR + 1} counts July to December only.`);

  const fiLine = (R, j) => O.SET.fiCash ? full(R.fiArr[j]) : `$0 cash <span class="small muted">(${fmt(R.fiAccr[j])} builds up inside the funds)</span>`;
  const zeroPlan = (set) => O.cashPlan(O.M, set || O.SET, Object.assign({}, O.SC, { alloc: O.presetAlloc('zero', set || O.SET) }));
  const hasPlan = () => Object.values(O.SC.alloc || {}).some(a => (a.funds || 0) + (a.directs || 0) + (a.catalytic || 0) > 0);
  const planWithout = y => { const a = {}; Object.entries(O.SC.alloc || {}).forEach(([k, v]) => { if (+k !== y) a[k] = v; }); return a; };
  function setFor(y) { return y > O.E.ANCHOR + O.SET.horizon ? Object.assign({}, O.SET, { horizon: Math.min(25, y - O.E.ANCHOR) }) : O.SET; }
  function bucketsIn(s) { return Object.keys(BUCKETS).filter(b => BUCKETS[b].test(s)); }
  const row = (l, v, cls) => `<tr${cls ? ` class="${cls}"` : ''}><td>${l}</td><td class="n">${v}</td></tr>`;

  function ansInvestedSoFar(s) {
    const c = CB(), ys = yearsIn(s).filter(y => y <= 2026), bs = bucketsIn(s).filter(b => c.byBucket[b]);
    if (ys.length) {
      const y = ys[0], by = c.byYear[y] || {}, tot = Object.values(by).reduce((a, b) => a + b, 0);
      const b = bs[0];
      return { html: `<p>In <b>${y}</b> we put out${b ? ` into ${BL[b].toLowerCase()}` : ''}:</p><div class="oc-big">${fmt(b ? by[b] || 0 : tot)}</div>
        ${b ? '' : `<table><tbody>${Object.entries(by).map(([k, v]) => row(BL[k], full(v))).join('')}${row('Total', full(tot), 'total')}</tbody></table>`}
        ${y === 2026 ? `<p class="small">Only deals booked up to ${asOfCB()} are in the sheet.</p>` : ''}
        <p class="small muted">The sheet dates each investment when it was first made, so this counts new investments made in ${y}. Capital calls paid in ${y} on funds we joined in earlier years sit under those earlier years.</p>` + sheetSrc() };
    }
    if (bs.length === 1) {
      const b = bs[0], x = c.byBucket[b];
      return { html: `<p>So far we've put <b>${fmt(x.out)}</b> into ${BL[b].toLowerCase()} (${x.n} investments) and had <b>${fmt(x.in)}</b> back.</p>
        <div class="oc-big">${fmt(x.out)}</div>
        <table><tbody>${row('Committed', full(x.committed))}${row('Paid out so far', full(x.out))}${row('Received back so far', full(x.in))}${b === 'funds' ? row('Still to be called (model, from 2026)', full(O.compute(O.M, O.SET).tot.calls)) : ''}</tbody></table>` + sheetSrc() };
    }
    const rows = Object.entries(c.byBucket).sort((a, b) => b[1].out - a[1].out);
    return { html: `<p>We've invested <b>${fmt(c.out)}</b> of the ${fmt(c.pool)} so far, and <b>${fmt(c.in)}</b> has come back.</p>
      <div class="oc-big">${fmt(c.out)}</div>
      <table><thead><tr><th></th><th class="n">Paid out</th><th class="n">Received back</th></tr></thead><tbody>
      ${rows.map(([k, x]) => `<tr><td>${BL[k]}</td><td class="n">${full(x.out)}</td><td class="n">${full(x.in)}</td></tr>`).join('')}
      <tr class="total"><td>Total</td><td class="n">${full(c.out)}</td><td class="n">${full(c.in)}</td></tr></tbody></table>
      <p>That leaves <b>${fmt(c.avail)}</b> available to invest today.</p>` + sheetSrc() };
  }

  function ansReceived(s) {
    const c = CB(), bs = bucketsIn(s).filter(b => c.byBucket[b]);
    if (bs.length === 1) { const x = c.byBucket[bs[0]];
      return { html: `<p>${BL[bs[0]]} have paid back <b>${fmt(x.in)}</b> so far, on <b>${fmt(x.out)}</b> put in (${(x.in / x.out).toFixed(2)}x so far).</p><div class="oc-big">${fmt(x.in)}</div>${bs[0] === 'fi' ? '<p class="small">Fixed income has paid out no cash yet: the funds keep their income inside the fund.</p>' : ''}` + sheetSrc() }; }
    return { html: `<p>So far <b>${fmt(c.in)}</b> has come back to us, against <b>${fmt(c.out)}</b> paid out.</p><div class="oc-big">${fmt(c.in)}</div>
      <table><tbody>${Object.entries(c.byBucket).map(([k, x]) => row(BL[k], full(x.in))).join('')}${row('Total', full(c.in), 'total')}</tbody></table>` + sheetSrc() };
  }

  function ansCashNow() {
    const c = CB(), R = O.compute(O.M, O.SET), Z = zeroPlan(), y0 = Z.yrs[0];
    const calls = R.tot.calls;
    return { html: `<p>We have about <b>${fmt(c.avail)}</b> available to invest today.</p><div class="oc-big">${fmt(c.avail)}</div>
      <table><tbody>${row('Starting pool', full(c.pool))}${row('Paid out into investments so far', '-' + full(c.out), 'down')}${row('Received back so far', '+' + full(c.in))}${row(`Available (${asOfCB()})`, `<b>${full(c.avail)}</b>`, 'total')}</tbody></table>
      <p>Some of it is already spoken for: <b>${fmt(calls)}</b> of capital calls on funds we've committed to (${R.yrs.map((y, j) => R.fCalls[j] > 1 ? `${y} ${fmt(R.fCalls[j])}` : '').filter(Boolean).join(', ')}). If all of those were paid today, <b>${fmt(c.avail - calls)}</b> would be free. Money keeps coming back too: the portfolio frees up <b>${fmt(Z.existNet[0])}</b> over ${y0} after calls.</p>
      ${O.SC.startCash !== c.avail ? `<p class="small">The Scenarios page is set to start from ${fmt(O.SC.startCash || 0)} instead.</p>` : ''}` + sheetSrc() };
  }

  function ansYearCash(y, s) {
    if (y > O.E.ANCHOR + 25) return { html: `<p>The models only run to <b>${O.E.ANCHOR + 25}</b>, so I can't give a number for ${y}.</p>` };
    const set = setFor(y), plan = hasPlan(), P = O.cashPlan(O.M, set, O.SC), Z = plan ? zeroPlan(set) : P, j = P.yrs.indexOf(y);
    const Pw = O.cashPlan(O.M, set, Object.assign({}, O.SC, { alloc: planWithout(y) }));
    const safe = Math.max(0, Math.min(...Pw.cum.slice(j)));
    const before = j ? P.cum[j - 1] : P.start, end = P.cum[j], R = P.R;
    const cat = P.existIn[j] - P.fiIncExist[j] - R.fDist[j] - R.dArr[j];
    const inn = R.fDist[j] + R.dArr[j] + cat + P.fiInc[j] + P.newIn[j], out = P.existOut[j] + P.newOut[j];
    const askSpend = /(can we|could we|should we|afford|able to|budget|to invest|to spend|to allocate|to deploy|put to work)/.test(s);

    const hz = O.E.ANCHOR + O.SET.horizon, far = y > hz, jh = P.yrs.indexOf(hz);
    const comp = far && jh >= 0 ? P.fiInc.slice(jh + 1, j + 1).reduce((a, v) => a + v, 0) : 0;
    const warn = far ? ` <b>Treat this as an upper bound:</b> after ${hz} (the end of the Scenarios page) it assumes every dollar stays in fixed income at ${(P.rate * 100).toFixed(2)}% with nothing spent, and ${fmt(comp)} of it is fixed income interest earned after ${hz}.` : '';
    const where = plan ? ' with the plan on the Scenarios page' : ', if we invest nothing new';
    const lead = askSpend
      ? `<p>In <b>${y}</b> we could put up to about <b>${fmt(safe)}</b> into new investments without net cash ever dropping below zero afterwards${plan ? ', keeping the plan on the Scenarios page for the other years' : ''}.</p><div class="oc-big">${fmt(safe)}</div>`
      : `<p>Net cash at the end of <b>${y}</b> would be <b>${fmt(end)}</b>${where}.${warn || ` That is ${end - before >= 0 ? 'up' : 'down'} <b>${fmt(Math.abs(end - before))}</b> on ${j ? `the end of ${y - 1}` : `today (${asOfCB()})`}, the same figures as the Scenarios page.`}</p><div class="oc-big">${fmt(end)}</div>`;
    const r = (l, v, c) => Math.abs(v) >= 0.5 ? row(l, (v < 0 ? '-' : '') + full(Math.abs(v)), c) : '';
    return { html: lead + `<table><tbody>
        ${row(j ? `Net cash at the end of ${y - 1}` : `Net cash today (${asOfCB()}, incl. ${fmt(P.fiStart)} in fixed income)`, full(before))}
        ${r(`Back from funds in ${y}`, R.fDist[j])}${r(`Back from directs in ${y}`, R.dArr[j])}${r(`Back from catalytic in ${y}`, cat)}
        ${r(`Fixed income earned in ${y}${j === 0 ? ' (Jul-Dec)' : ''}`, P.fiInc[j])}${r(`New money back in ${y}`, P.newIn[j])}
        ${r(`Capital calls we owe in ${y}`, -P.existOut[j], 'down')}${r(`New money put in during ${y}`, -P.newOut[j], 'down')}
        ${row(`Net cash at the end of ${y}`, `<b>${full(end)}</b>`, 'total')}</tbody></table>
      <p class="small">${full(before)} + ${full(inn)} in - ${full(out)} out = <b>${full(end)}</b>. Net cash is cash plus fixed income: every spare dollar sits in fixed income and earns ${(P.rate * 100).toFixed(2)}% (${caseTxt()}).</p>
      <p>${plan ? `If we invested nothing new, it would be <b>${fmt(Z.cum[j])}</b>.` : ''}${askSpend || far ? '' : ` Investing up to <b>${fmt(safe)}</b> in ${y} keeps net cash above zero in every later year.`}</p>
      ${y > 2041 ? '<p class="small muted">Every fund has paid out by 2041 and the last company exit is in 2031, so after that only fixed income keeps earning.</p>' : ''}` + modelSrc(), after: miniChart(P, plan ? Z : undefined) };
  }

  function ansCallsLeft(s) {
    const R = O.compute(O.M, O.SET), ys = yearsIn(s).filter(y => R.yrs.includes(y));
    if (ys.length) {
      const y = ys[0], j = R.yrs.indexOf(y);
      const list = R.perFund.map(p => ({ f: p.f, v: p.c[j] })).filter(x => x.v > 0.5).sort((a, b) => b.v - a.v);
      return { html: `<p>In <b>${y}</b> we expect to pay <b>${fmt(R.fCalls[j])}</b> in capital calls to ${list.length} fund${list.length === 1 ? '' : 's'}:</p><div class="oc-big">${fmt(R.fCalls[j])}</div>
        <table><tbody>${list.map(x => row(`${esc(x.f.name)} <span class="mono muted">${x.f.code}</span>`, full(x.v))).join('')}</tbody></table>` + modelSrc() };
    }
    const act = O.M.funds.filter(f => f.status === 'active'), books = act.reduce((a, f) => a + Math.max(0, f.facts.uncalled || 0), 0);
    return { html: `<p>We still expect to pay <b>${fmt(R.tot.calls)}</b> into funds we've already committed to:</p><div class="oc-big">${fmt(R.tot.calls)}</div>
      <table><tbody>${R.yrs.map((y, j) => R.fCalls[j] > 1 ? row(y, full(R.fCalls[j])) : '').join('')}${row('Total', full(R.tot.calls), 'total')}</tbody></table>
      <p class="small">On paper ${fmt(books)} of our commitments is still uncalled, but ${fmt(books - R.tot.calls)} of that sits in funds past their investment period, so we don't expect it to be called.</p>` + modelSrc() };
  }

  function ansComingBack(ys) {
    const R = O.compute(O.M, O.SET), ok = ys.filter(y => R.yrs.includes(y));
    if (!ok.length) return null;
    const one = ok.length === 1, j = R.yrs.indexOf(ok[0]), b = bucketsIn(lower(lastQs || '')).filter(x => x !== 'fi')[0];
    const part = b === 'funds' ? R.fDist[j] : b === 'directs' ? R.dArr[j] : null;
    const lead = one && part != null
      ? `<p>In <b>${ok[0]}</b> we expect <b>${fmt(part)}</b> back from ${b === 'funds' ? 'the funds' : 'the companies'}${b === 'directs' && R.dInt[j] ? ` (${fmt(R.dInt[j])} of it accrued interest on the convertible notes)` : ''}. Across everything, ${fmt(R.gross[j])} comes back and ${fmt(R.fCalls[j])} goes out in fund calls.</p><div class="oc-big">${fmt(part)}</div>`
      : one ? `<p>In <b>${ok[0]}</b> we expect <b>${fmt(R.gross[j])}</b> to come back, and <b>${fmt(R.fCalls[j])}</b> to go out in capital calls.</p><div class="oc-big">${fmt(R.gross[j])}</div>` : `<p>Money coming back, ${caseTxt()}:</p>`;
    return { html: `${lead}
      <table><thead><tr><th>Year</th><th class="n">Funds</th><th class="n">Directs</th><th class="n">Fixed income</th><th class="n">Total back</th><th class="n">Calls</th></tr></thead><tbody>
      ${ok.map(y => { const k = R.yrs.indexOf(y); return `<tr><td>${y}</td><td class="n">${full(R.fDist[k])}</td><td class="n">${full(R.dArr[k])}</td><td class="n">${fiLine(R, k)}</td><td class="n"><b>${full(R.gross[k])}</b></td><td class="n down">-${full(R.fCalls[k])}</td></tr>`; }).join('')}</tbody></table>
      ${O.SET.scenario === 'bear' && O.SET.directsBear === 'zero' ? '<p class="small">Bear case: direct exits are set to zero.</p>' : ''}` + modelSrc() };
  }

  function ansRunOut(s, alloc, label, notes) {
    const P = plan(alloc), Z = plan(O.presetAlloc('zero', O.SET)), last = P.yrs[P.yrs.length - 1];
    return { html: `<p>${label}:</p><div class="oc-big ${P.firstNeg ? 'down' : ''}">${P.firstNeg ? `We run out of cash in ${P.firstNeg}` : `We don't run out before ${last + 1}`}</div>
      ${notes && notes.length ? `<ul class="small muted">${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      <p>Cash is lowest at <b>${fmt(P.minV)}</b> in ${P.minY}, and ends ${last} at <b>${fmt(P.cum[P.cum.length - 1])}</b> (against ${fmt(Z.cum[Z.cum.length - 1])} if we invest nothing new). We start from ${fmt(P.start)} net cash today (cash plus fixed income).</p>
      ${negTable(P)}` + modelSrc(), after: chain(miniChart(P, Z), openScenarioBtn(alloc)) };
  }

  function mixAlloc(total, ys) {
    const b = O.BUDGET_2025, t = b.fi + b.funds + b.directs, a = {};
    O.years(O.SET).forEach(y => a[y] = { fi: 0, funds: 0, directs: 0 });
    ys.forEach(y => a[y] = { fi: total * b.fi / t, funds: total * b.funds / t, directs: total * b.directs / t });
    return a;
  }

  let lastQs = '';
  function ansNumbers(q) {
    const s = lower(q); lastQs = q;
    if (findFI(q) || findFund(q) || findCompany(q) || findManager(q)) return null;
    const ys = yearsIn(q), fut = ys.filter(y => y > O.E.ANCHOR), past = /(so far|to date|already|till now|until now|in total|total|have we|did we|we have|we've)\b/.test(s);
    const whatIf = /(what if|if we|suppose|would happen|what happens)/.test(s);
    const amt = money(s.replace(/,(?=\d{3})/g, '').replace(YEAR_STRIP, ''));
    if (amt && parseAllocation(q)) return null;

    if (/(invest|put|deploy|spent|paid out|disburs)/.test(s) && !whatIf && !amt && (past || ys.some(y => y <= 2026)) && !/(can|could|should|will|available|left|have to|plan|scenario)\b/.test(s)) return ansInvestedSoFar(s);
    if (/(received|got back|returned|come back|came back|money back|distribut)/.test(s) && (past && !fut.length) && !whatIf) return ansReceived(s);

    if (/(still|left|remaining|outstanding|uncalled|owe|to be called|have to pay|unfunded)/.test(s) && /(fund|call|commit)/.test(s) || /capital calls?/.test(s) && !/(come back|inflow)/.test(s)) return ansCallsLeft(s);

    if (/(run out|go negative|below zero|lowest|hit zero|reach zero|go under|cash zero)/.test(s)) {
      if (amt && !parseAllocation(q)) {
        const every = !fut.length || /(a year|per year|each year|every year|annually|from)/.test(s);
        const yrsA = every ? O.years(O.SET).filter(y => !fut.length || y >= fut[0]) : fut;
        const b = O.BUDGET_2025, t = b.fi + b.funds + b.directs;
        return ansRunOut(s, mixAlloc(amt, yrsA), `Investing ${fmt(amt)} ${every ? 'a year' : 'in ' + fut.join(', ')}`,
          [`Split like the 2025 budget: ${Math.round(b.fi / t * 100)}% fixed income, ${Math.round(b.funds / t * 100)}% funds, ${Math.round(b.directs / t * 100)}% directs.`]);
      }
      if (!parseAllocation(q)) return ansRunOut(s, hasPlan() ? O.SC.alloc : O.presetAlloc('zero', O.SET), hasPlan() ? 'With the plan on the Scenarios page' : 'If we invest nothing new');
    }

    if (amt && !parseAllocation(q) && /(afford|can we|could we|is it ok|is it safe|enough)/.test(s)) {
      const y = fut[0] || O.years(O.SET)[0], set = setFor(y), j = O.years(set).indexOf(y);
      const Pw = O.cashPlan(O.M, set, Object.assign({}, O.SC, { alloc: planWithout(y) })), safe = Math.min(...Pw.cum.slice(j));
      const okay = amt <= safe, low = Math.min(...Pw.cum.slice(j)) - amt;
      return { html: `<p>${okay ? 'Yes.' : 'Not safely.'} Putting <b>${fmt(amt)}</b> to work in ${y} leaves our lowest cash at about <b>${fmt(low)}</b>.</p>
        <div class="oc-big ${okay ? '' : 'down'}">${okay ? `Yes, ${fmt(safe - amt)} to spare` : `${fmt(amt - safe)} short`}</div>
        <p>The most we can put in during ${y} without cash dropping below zero later is <b>${fmt(Math.max(0, safe))}</b>${hasPlan() ? ', keeping the Scenarios plan for the other years' : ''}. This treats the money as going out in ${y}; a fund commitment is paid over ${O.SC.p.fundsIP} years, which is easier on cash.</p>` + modelSrc() };
    }

    if (BUCKETS.fi.test(s) && /(how much|balance|in fixed income|have|hold|worth|earn|yield|returns?\b|make|generate|income)/.test(s) && !/(put|move|shift|allocate|invest \$|what if)/.test(s)) {

      const yrsP = O.years(O.SET), y = fut.find(x => x <= O.E.ANCHOR + 25) || yrsP[0], set = setFor(y), P = O.cashPlan(O.M, set, O.SC), j = P.yrs.indexOf(y);
      return { html: `<p>At the end of <b>${y}</b> fixed income would hold <b>${fmt(P.cum[j])}</b> and earn <b>${fmt(P.fiInc[j])}</b> during ${y}${j === 0 ? ' (July to December)' : ''}, at ${(P.rate * 100).toFixed(2)}% a year (${caseTxt()}, after loan losses).</p><div class="oc-big">${fmt(P.cum[j])}</div>
        <p>Fixed income is the output on the Scenarios page: the ${fmt(P.fiStart)} already invested plus every spare dollar sits there${hasPlan() ? ', after the new money planned on the Scenarios page' : ''}. So its balance is our net cash.</p>
        <table><tbody>${P.yrs.slice(0, Math.min(P.yrs.length, j + 4)).map((yy, k) => row(String(yy), `${full(P.cum[k])} <span class="muted small">(earns ${fmt(P.fiInc[k])})</span>`)).join('')}</tbody></table>` + modelSrc(), after: miniChart(P) };
    }
    if (false) {
      const R = O.compute(O.M, O.SET), prin = O.M.fi.funds.reduce((a, f) => a + f.principal, 0);
      const y = fut.find(x => R.yrs.includes(x)) || R.yrs[0], j = R.yrs.indexOf(y), yr = R.yrs[1] ? 1 : 0;
      const cashTxt = O.SET.fiCash ? `The site is set to count it as cash.` : `So in cash terms we expect <b>$0</b> from fixed income in ${y}: the back office shows nothing paid out since we invested, because these funds keep their income inside the fund. The site leaves it out of cash for that reason (a tick box on the update page puts it back in).`;
      return { html: `<p>Fixed income should earn about <b>${fmt(R.fiAccr[j])}</b> in ${y}${j === 0 ? ' (July to December)' : ''} on the ${fmt(prin)} we have in it, about ${(R.fiAccr[yr] / prin * 100).toFixed(1)}% a year.</p><div class="oc-big">${fmt(R.fiAccr[j])}</div>
        <p>${cashTxt}</p>
        <table><tbody>${O.M.fi.funds.map((f, i) => row(esc(f.name), `${full(R.fi.funds[i].income[j])} (${R.fi.funds[i].ret[j].toFixed(2)}%)`)).join('')}</tbody></table>` + modelSrc() };
    }

    if (fut.length && /(comes? back|coming back|inflow|receive|get back|distribut|returns?\b|bring in|exits?)/.test(s) && !/(which|what|list) (compan|fund)/.test(s)) return ansComingBack(fut);

    if (/(the plan|our plan|scenarios page|planned|according to)/.test(s) && !/(run out|lowest|negative|below zero)/.test(s)) {
      const a = O.SC.alloc || {}, yrs = Object.keys(a).filter(y => (a[y].fi || 0) + (a[y].funds || 0) + (a[y].directs || 0) > 0);
      return { html: yrs.length ? `<p>The plan on the Scenarios page puts in:</p><table><thead><tr><th>Year</th><th class="n">Fixed income</th><th class="n">Funds</th><th class="n">Directs</th></tr></thead><tbody>${yrs.map(y => `<tr><td>${y}</td><td class="n">${fmt(a[y].fi)}</td><td class="n">${fmt(a[y].funds)}</td><td class="n">${fmt(a[y].directs)}</td></tr>`).join('')}</tbody></table>` : '<p>The Scenarios page has no new money in it right now.</p>' };
    }

    if (!fut.length && (/(right now|today|currently|at the moment|\bnow\b|on hand|in the bank|of the 100|100 ?m|hundred million)/.test(s)
      || /(how much|what).*(cash|money).*(have|available|left)/.test(s) || /available to invest/.test(s))) return ansCashNow();

    if (fut.length && /(free[sd]? up|generate|throw off)/.test(s)) return ansCashAvailable(q);
    if (fut.length && /(cash|money|available|invest|have|left|spend|budget|afford|allocate|deploy)/.test(s) && !parseAllocation(q)) return ansYearCash(Math.max(...fut), s);
    return null;
  }

  function route(q) {
    const s = lower(q);
    if (/^(help|what can you do|\?|hi|hello|hey)\b/.test(s.trim())) return { html: `<p>I can answer, with exact numbers from the live models:</p><ul>
      <li>Cash available in any year from what is already committed</li><li>Any allocation by bucket and year, with the resulting curve</li>
      <li>Whether cumulative cash goes negative, counting calls on prior commitments</li><li>The 2025 baseline, budget and itemised</li>
      <li>Extremes, like everything into directs</li><li>Any fund, company or FI fund: commitments, calls, distributions, exits, yields</li>
      <li>Portfolio totals, calls or exits by year</li><li>Anything in the internal notes, IC memos and back-office book</li></ul>` };
    const num = ansNumbers(q); if (num) return num;
    const alloc = parseAllocation(q);
    const scen = /(what if|if we|suppose|scenario|allocate|allocation|put|invest|instead|push|curve|move)/.test(s);
    if (alloc && scen) return ansAllocation(q, alloc);
    if (/(negative|below zero|run out|shortfall|deficit|go under|underwater|enough cash|liquidity gap)/.test(s)) return ansNegative(q);
    if (/(2025|last year|baseline)/.test(s) && /(invest|budget|baseline|spent|deploy|went|allocat|put)/.test(s)) return ansBaseline(q);
    const mgr = findManager(q), fund1 = findFund(q);
    if (mgr && DRAW.test(s)) return ansManager(mgr, q);
    if (fund1 && DRAW.test(s)) return ansFund(fund1, 'calls ' + q);
    if (/(cash|money|liquidity|capital)\b.*\b(available|have|free|left|spare|to invest|deploy)|available to invest|how much (cash|money)|how much (will|would|do|did|can) we (have|end up with)|(have|left) (left )?(by|at) the end of/.test(s)) return ansCashAvailable(q);
    if (alloc) return ansAllocation(q, alloc);
    const fi = findFI(q); if (fi) return ansFI(fi);
    const f = findFund(q); if (f) return ansFund(f, q);
    const c = findCompany(q); if (c) return ansCompany(c, q);
    if (mgr) return ansManager(mgr, q);
    return ansAggregate(q);
  }

  const NOWY = new Date().getFullYear();
  const todayISO = () => new Date().toISOString().slice(0, 10);
  const r0 = v => Math.round(v || 0);
  const r2 = v => v == null || !isFinite(v) ? null : Math.round(v * 100) / 100;
  const sumBy = (a, f) => a.reduce((x, r) => x + (f(r) || 0), 0);
  function managerOf(f) {
    const pre = f.code.replace(/\d+$/, '');
    const word = f.name.replace(/\(.*?\)/g, '').split(/[\s,]+/).filter(Boolean)[0] || pre;
    return `${word} (${pre})`;
  }
  function fundRows() {
    const R = O.compute(O.M, O.SET);
    return O.M.funds.map(f => {
      const fa = f.facts, p = R.perFund.find(x => x.f.code === f.code);
      const pi = fa.paidIn || 0, d = fa.dists || 0, nav = f.anchorNAV || 0, age = NOWY - fa.vintage;
      const tvpi = pi ? (d + nav) / pi : null, dpi = pi ? d / pi : null;
      return { code: f.code, name: f.name, manager: managerOf(f), geography: f.geography || '', currency: f.currency || 'USD', vintage: fa.vintage, age,
        status: f.status, committed: r0(fa.commitment), paid_in: r0(pi), paid_back: r0(d), nav: r0(nav), uncalled_books: r0(Math.max(0, fa.uncalled || 0)),
        calls_expected: r0(p ? p.calls : 0), projected_back_in_view: r0(p ? p.total : 0), dpi: r2(dpi), tvpi: r2(tvpi),
        irr_proxy: tvpi && age > 0 ? r2(Math.pow(tvpi, 1 / age) - 1) : null, model_growth: r2(fa.growth) };
    });
  }
  function directRows() {
    return O.M.directs.map(r => {
      const base = ((r.base || 0) + O.intOf(r)) * O.SET.directsMult;
      const off = r.status !== 'Active' ? !(r.returned > 0) : (r.base === 0 && /written off/i.test(r.note || ''));
      return { company: r.company, round: r.investment, date: r.date || '', deployed: r0(r.deployed), returned: r0(r.returned), nav: r0(r.nav),
        base_exit_value: r0(r.status === 'Active' ? base : 0), multiple: r.deployed && r.status === 'Active' ? r2(base / r.deployed) : null,
        exit: r.exit || null, status: r.status, written_off: off, note: r.note || '' };
    });
  }
  function fiRows() {
    const R = O.compute(O.M, O.SET);
    return O.M.fi.funds.map((f, i) => ({ name: f.name, entity: f.entity, principal: r0(f.principal), committed: r0(f.committed), since: f.inception,
      statement_yield_pct: f.statementYield, income_first_year: r0(R.fi.funds[i].income[0]), paid_out_so_far: r0(f.distToDate || 0) }));
  }
  function breakdown(bucket) {
    const F = fundRows(), D = directRows(), I = fiRows(), out = {};
    const act = F.filter(f => f.status === 'active');
    const pi = sumBy(act, f => f.paid_in), back = sumBy(act, f => f.paid_back), nav = sumBy(act, f => f.nav);
    const dA = D.filter(d => d.status === 'Active');
    out.totals = {
      funds: { active: act.length, all: F.length, committed: sumBy(act, f => f.committed), paid_in: pi, paid_back: back, nav, dpi: r2(back / pi), tvpi: r2((back + nav) / pi), calls_expected: sumBy(act, f => f.calls_expected) },
      directs: { active_rounds: dA.length, companies: new Set(dA.map(d => d.company)).size, deployed_all: sumBy(D, d => d.deployed), deployed_active: sumBy(dA, d => d.deployed),
        returned: sumBy(D, d => d.returned), base_exit_value: sumBy(dA, d => d.base_exit_value), written_off_rounds: D.filter(d => d.written_off).length, written_off_deployed: sumBy(D.filter(d => d.written_off), d => d.deployed) },
      fi: { principal: sumBy(I, f => f.principal), income_first_year: sumBy(I, f => f.income_first_year), paid_out_so_far: sumBy(I, f => f.paid_out_so_far) },
      as_of: O.SET.asOf, case: O.SET.scenario,
    };
    if (!bucket || bucket === 'all' || bucket === 'funds') out.funds = F;
    if (!bucket || bucket === 'all' || bucket === 'directs') out.directs = D;
    if (!bucket || bucket === 'all' || bucket === 'fi') out.fi = I;
    return out;
  }
  function rank(by, bucket, n, minAge) {
    n = Math.max(1, Math.min(15, n || 5));
    if (bucket === 'directs') {
      const D = directRows().filter(d => d.status === 'Active' && d.deployed > 0 && d.multiple != null).sort((a, b) => b.multiple - a.multiple);
      return { by: 'base exit multiple (money back per $1 in the base case)', best: D.slice(0, n), worst: D.slice(-n).reverse() };
    }
    const age = minAge == null ? 5 : minAge;
    const k = by === 'nav_growth' ? 'model_growth' : by;
    const F = fundRows().filter(f => f.status === 'active' && f.paid_in > 0 && f.age >= age && f[k] != null).sort((a, b) => b[k] - a[k]);
    const pick = f => ({ code: f.code, name: f.name, vintage: f.vintage, paid_in: f.paid_in, paid_back: f.paid_back, nav: f.nav, dpi: f.dpi, tvpi: f.tvpi, irr_proxy: f.irr_proxy, model_growth: f.model_growth });
    return { by: k, min_age_years: age, count: F.length, best: F.slice(0, n).map(pick), worst: F.slice(-n).reverse().map(pick),
      note: by === 'irr_proxy' ? 'irr_proxy = TVPI^(1/age) - 1, a rough yearly rate: there are no dated cash flows for a true IRR.' : undefined };
  }
  function concentration() {
    const F = fundRows().filter(f => f.status === 'active'), D = directRows().filter(d => d.status === 'Active'), I = fiRows();
    const group = (rows, key, val) => { const g = {}; rows.forEach(r => { g[r[key]] = (g[r[key]] || 0) + (val(r) || 0); }); const tot = Object.values(g).reduce((a, b) => a + b, 0) || 1;
      return Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => ({ name: String(k), amount: r0(v), share: r2(v / tot) })); };
    const value = sumBy(F, f => f.nav) + sumBy(D, d => d.nav) + sumBy(I, f => f.principal);
    const pos = [...F.map(f => ({ name: `${f.name} (${f.code})`, bucket: 'funds', value: f.nav })), ...D.map(d => ({ name: `${d.company}: ${d.round}`, bucket: 'directs', value: d.nav })),
      ...I.map(f => ({ name: f.name, bucket: 'fi', value: f.principal }))].sort((a, b) => b.value - a.value).slice(0, 10).map(p => Object.assign(p, { value: r0(p.value), share: r2(p.value / value) }));
    return { current_value_total: r0(value),
      by_bucket: [{ name: 'funds (NAV)', amount: r0(sumBy(F, f => f.nav)) }, { name: 'directs (NAV)', amount: r0(sumBy(D, d => d.nav)) }, { name: 'fixed income (principal)', amount: r0(sumBy(I, f => f.principal)) }].map(x => Object.assign(x, { share: r2(x.amount / value) })),
      funds_by_manager_paid_in: group(F, 'manager', f => f.paid_in), funds_by_manager_nav: group(F, 'manager', f => f.nav),
      funds_by_geography_paid_in: group(F, 'geography', f => f.paid_in), funds_by_vintage_paid_in: group(F, 'vintage', f => f.paid_in), funds_by_currency_paid_in: group(F, 'currency', f => f.paid_in),
      directs_by_company_deployed: group(D, 'company', d => d.deployed), largest_positions: pos,
      note: 'No sector field exists in the data, so sector concentration cannot be measured.' };
  }
  function cashDrag() {
    const c = O.CASH_BASIS, R = O.compute(O.M, O.SET), Z = zeroPlan(), p = O.SC.p;
    const prin = O.M.fi.funds.reduce((a, f) => a + f.principal, 0), fiY = prin ? R.fiArr[0] / prin : 0;
    const books = O.M.funds.filter(f => f.status === 'active').reduce((a, f) => a + Math.max(0, f.facts.uncalled || 0), 0);
    const dm = p.directsMult ?? 1.5;
    return { cash_today: r0(c.avail), cash_sheet_date: c.asOf, starting_cash_on_scenarios_page: r0(O.SC.startCash || 0),
      available_after_this_years_calls: r0(typeof O.availNow === 'function' ? O.availNow(Z) : (O.SC.startCash || 0) - Z.existOut[0]),
      calls_expected_total: r0(R.tot.calls), calls_expected_by_year: Object.fromEntries(R.yrs.map((y, j) => [y, r0(R.fCalls[j])]).filter(x => x[1] > 0)),
      uncalled_on_books: r0(books), uncalled_not_expected_to_be_called: r0(Math.max(0, books - R.tot.calls)),
      cash_left_if_all_expected_calls_paid_now: r0(c.avail - R.tot.calls),
      fi_yield_first_year_pct: r2(fiY * 100), new_fund_growth_assumption_pct: r2(p.fundsGrowth * 100),
      new_direct_multiple_assumption: dm, new_direct_hold_years: p.directsHold, new_direct_yearly_rate_pct: r2((Math.pow(dm, 1 / p.directsHold) - 1) * 100),
      freed_up_by_existing_book_first_year: r0(Z.existNet[0]), first_year: R.yrs[0] };
  }
  function flags() {
    const F = fundRows(), D = directRows(), out = { written_off_directs: [], written_down_funds: [], flags: [] };
    D.filter(d => d.written_off).forEach(d => out.written_off_directs.push({ company: d.company, round: d.round, deployed: d.deployed, note: d.note }));
    F.filter(f => f.status === 'active' && f.age >= 5 && f.paid_back === 0 && f.paid_in > 0 && f.nav < f.paid_in * 0.8)
      .forEach(f => out.written_down_funds.push({ code: f.code, name: f.name, vintage: f.vintage, paid_in: f.paid_in, nav: f.nav, tvpi: f.tvpi }));
    F.filter(f => f.status === 'writeoff').forEach(f => out.written_down_funds.push({ code: f.code, name: f.name, vintage: f.vintage, paid_in: f.paid_in, nav: f.nav, status: 'written off' }));
    O.M.funds.forEach(f => { const fa = f.facts;
      if (fa.commitment && fa.paidIn > fa.commitment * 1.01) out.flags.push({ what: `${f.code} paid in ${fmt(fa.paidIn)}, more than its ${fmt(fa.commitment)} commitment`, kind: 'data' });
      if (f.overrides) out.flags.push({ what: `${f.code} distributions are typed in by hand (known liquidation schedule), not projected`, kind: 'info' }); });
    const R = O.compute(O.M, O.SET);
    R.perFund.forEach(p => { const u = Math.max(0, p.f.facts.uncalled || 0); if (p.f.status === 'active' && u - p.calls > 50000) out.flags.push({ what: `${p.f.code}: ${fmt(u)} uncalled on the books, but the model expects only ${fmt(p.calls)} to be called (past its investment period)`, kind: 'check' }); });
    D.filter(d => d.status === 'Active' && d.exit && d.exit < NOWY && !d.written_off).forEach(d => out.flags.push({ what: `${d.company} ${d.round}: exit year ${d.exit} is already past due`, kind: 'past due' }));
    D.filter(d => d.status === 'Active' && !d.exit && !d.written_off).forEach(d => out.flags.push({ what: `${d.company} ${d.round}: no exit year set`, kind: 'data' }));
    (window.DECISIONS || []).filter(x => /confirm/i.test(x.text) && (O.M.decisions || []).includes(x.id)).forEach(x => out.flags.push({ what: x.text, kind: 'pending confirmation', since: x.date }));
    O.M.fi.funds.filter(f => !(f.distToDate > 0)).forEach(f => out.flags.push({ what: `${f.name}: no cash paid out yet, income stays in the fund`, kind: 'info' }));
    const pri = ['pending confirmation', 'past due', 'data', 'check', 'info'];
    out.flags.sort((a, b) => pri.indexOf(a.kind) - pri.indexOf(b.kind));
    return out;
  }
  function compareAllocs(list) {
    const yrs = O.years(O.SET);
    return (list || []).slice(0, 8).map((a, i) => {
      let alloc;
      if (a.preset && O.PRESETS[a.preset]) alloc = O.presetAlloc(a.preset, O.SET);
      else { alloc = {}; const ys = a.years && a.years.length ? a.years : yrs; yrs.forEach(y => alloc[y] = { fi: 0, funds: 0, directs: 0 });
        ys.forEach(y => { if (alloc[y]) alloc[y] = { fi: +a.fi || 0, funds: +a.funds || 0, directs: +a.directs || 0 }; }); }
      const P = plan(alloc);
      return { label: a.label || (a.preset ? O.PRESETS[a.preset].label : `option ${i + 1}`), ending_cash: r0(P.cum[P.cum.length - 1]), last_year: P.yrs[P.yrs.length - 1],
        lowest_cash: r0(P.minV), lowest_year: P.minY, first_year_below_zero: P.firstNeg, new_money_out: r0(P.sum(P.newOut)), new_money_back: r0(P.sum(P.newIn)),
        direct_exits_after_view: r0(P.nm.beyond || 0) };
    });
  }

  const INSIGHT_Q = /(more|better|higher|improve|boost|increase|grow)\b.{0,30}\b(returns?|performance|irr|multiple)|returns?\b.{0,20}\b(improv|better|higher|boost)|going wrong|doing wrong|what('?s| is) wrong|suggest|recommend|advice|advise|what should we|how (can|do|could|should) we (do better|improve|get more)|under-?perform|over-?perform|best (fund|performer|investment|compan)|worst (fund|performer|investment|compan)|top performers?|laggards?|lagging|strategy|insights?|analy[sz]e (the )?(portfolio|returns|performance)|where .{0,20}(losing|lose) money|biggest (risk|problem|issue)s?/i;
  function ansInsights() {
    const F = fundRows().filter(f => f.status === 'active' && f.paid_in > 0 && f.age > 5);
    const byT = F.filter(f => f.tvpi != null).sort((a, b) => b.tvpi - a.tvpi);
    const top = byT.slice(0, 5), bot = byT.slice(-5).reverse();
    const D = directRows(), off = D.filter(d => d.written_off), offAmt = sumBy(off, d => d.deployed);
    const old0F = fundRows().filter(f => f.status === 'active' && f.age > 6 && f.paid_back === 0 && f.paid_in > 0);
    const old0D = D.filter(d => d.status === 'Active' && !d.written_off && d.returned === 0 && d.date && NOWY - parseInt(d.date) > 6);
    const capAll = sumBy(fundRows().filter(f => f.status === 'active'), f => f.paid_in) + sumBy(D.filter(d => d.status === 'Active'), d => d.deployed);
    const cap0 = sumBy(old0F, f => f.paid_in) + sumBy(old0D, d => d.deployed);
    const cd = cashDrag(), cmp = compareAllocs(['zero', 'budget', 'fi', 'funds', 'directs'].map(k => ({ preset: k })));
    const tbl = rows => `<table><thead><tr><th>Fund</th><th class="n">Vintage</th><th class="n">Paid in</th><th class="n">Paid back</th><th class="n">DPI</th><th class="n">TVPI</th></tr></thead><tbody>${rows.map(f =>
      `<tr><td>${esc(f.name)} <span class="mono muted">${f.code}</span></td><td class="n">${f.vintage}</td><td class="n">${fmt(f.paid_in)}</td><td class="n">${fmt(f.paid_back)}</td><td class="n">${f.dpi.toFixed(2)}x</td><td class="n"><b>${f.tvpi.toFixed(2)}x</b></td></tr>`).join('')}</tbody></table>`;
    const safe = cmp.filter(x => !x.first_year_below_zero && x.label !== O.PRESETS.zero.label).sort((a, b) => b.ending_cash - a.ending_cash)[0];
    const neg = cmp.filter(x => x.first_year_below_zero);

    const sug = [];
    const weak = bot.filter(f => f.tvpi < 1);
    if (weak.length) sug.push(`Ask the managers of ${weak.slice(0, 3).map(f => `${f.name} (${f.code}, ${f.tvpi.toFixed(2)}x)`).join(', ')} for a clear plan to return money. They hold ${fmt(sumBy(weak, f => f.nav))} of value on paper against ${fmt(sumBy(weak, f => f.paid_in))} paid in.`);
    if (off.length) sug.push(`${off.length} direct rounds have been written off (${fmt(offAmt)} put in). Before the next direct deals, it is worth a short look at what those had in common.`);
    if (cd.fi_yield_first_year_pct > cd.new_fund_growth_assumption_pct) sug.push(`Fixed income is earning about ${cd.fi_yield_first_year_pct}% a year, more than the ${cd.new_fund_growth_assumption_pct}% growth the Scenarios page assumes for new funds. New fund commitments should be expected to beat that, otherwise cash waiting to be called could sit in fixed income.`);
    else sug.push(`New funds are assumed to grow ${cd.new_fund_growth_assumption_pct}% a year against about ${cd.fi_yield_first_year_pct}% from fixed income, so money parked in fixed income has a cost. Keep only what the next calls need there (${fmt(cd.calls_expected_total)} expected in all).`);
    if (cap0 > 0 && sug.length < 3) sug.push(`${fmt(cap0)} (${Math.round(cap0 / capAll * 100)}% of the money in active positions) sits in positions more than six years old that have paid nothing back. Those are the ones to push for an exit.`);
    if (safe && sug.length < 4) sug.push(`Of the ready-made plans, "${safe.label.toLowerCase()}" ends with the most cash (${fmt(safe.ending_cash)} by ${safe.last_year}) without going below zero${neg.length ? `, while "${neg[0].label.toLowerCase()}" runs out in ${neg[0].first_year_below_zero}` : ''}.`);
    const html = `<p>Here's where returns look strong and where they lag, from the live models. These are suggestions to talk through with the team, not instructions.</p>
      <h4>Funds doing best (older than 5 years, by TVPI: paid back plus still held, per $1 paid in)</h4>${tbl(top)}
      <h4>Funds lagging</h4>${tbl(bot)}
      <h4>Where money has not come back</h4><ul>
        <li><b>${off.length}</b> direct rounds written off or closed with nothing paid back, <b>${fmt(offAmt)}</b> put in.</li>
        <li><b>${fmt(cap0)}</b> (${capAll ? Math.round(cap0 / capAll * 100) : 0}% of active capital) is in ${old0F.length} funds and ${old0D.length} direct rounds older than six years that have paid back nothing yet.</li>
        <li>Fixed income earns about <b>${cd.fi_yield_first_year_pct}%</b> in ${cd.first_year}; new funds are assumed to grow <b>${cd.new_fund_growth_assumption_pct}%</b> and new directs to return <b>${cd.new_direct_multiple_assumption}x</b> over ${cd.new_direct_hold_years} years (about ${cd.new_direct_yearly_rate_pct}% a year).</li>
        <li>We still expect to pay <b>${fmt(cd.calls_expected_total)}</b> into funds, against <b>${fmt(cd.cash_today)}</b> of cash today; ${fmt(cd.uncalled_not_expected_to_be_called)} more is uncalled on paper but past its investment period.</li></ul>
      <h4>Ready-made plans compared</h4>
      <table><thead><tr><th>Plan</th><th class="n">Cash at the end</th><th class="n">Lowest</th><th class="n">New money back</th></tr></thead><tbody>${cmp.map(x =>
        `<tr><td>${esc(x.label)}</td><td class="n">${fmt(x.ending_cash)}</td><td class="n ${x.first_year_below_zero ? 'down' : ''}">${fmt(x.lowest_cash)} (${x.lowest_year})</td><td class="n">${fmt(x.new_money_back)}</td></tr>`).join('')}</tbody></table>
      <h4>Suggestions</h4><ol>${sug.slice(0, 3).map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      <p class="small muted">There are no dated cash flows in the data, so these use multiples (DPI, TVPI) rather than IRR.</p>`
      + srcLine(`TA model (funds), Directs Scenario Model, fixed income engine and the source of numbers. ${O.SET.scenario[0].toUpperCase() + O.SET.scenario.slice(1)} case, models as of ${O.SET.asOf}.`);
    return { html };
  }

  function changedToday() {
    return (window.DECISIONS || []).filter(d => d.date === todayISO() && (O.M.decisions || []).includes(d.id));
  }
  function ansChangesToday() {
    const ch = changedToday();
    if (!ch.length) return { html: '<p>No meeting decisions were applied to the numbers today. The history log on the Update page lists every edit and who made it.</p>' };
    return { html: `<p>${ch.length === 1 ? 'One change' : ch.length + ' changes'} to the numbers today:</p><ul>${ch.map(d => `<li>${esc(d.text)}${d.funds ? ` <span class="small muted">(${d.funds.map(f => f.code).join(', ')})</span>` : ''}</li>`).join('')}</ul>` + srcLine(ch.map(d => esc(d.source)).join('; ')) };
  }

  const BUCKET_NAME = { fi: 'fixed income', funds: 'funds', directs: 'directs' };
  const PARAMS = {
    fundsIP: { label: 'Years for a new fund to call our money', min: 1, max: 10, int: true, show: v => `${v} yrs` },
    fundsGrowth: { label: 'Yearly growth of a new fund', min: -0.5, max: 0.5, pct: true, show: v => `${(v * 100).toFixed(1)}%` },
    directsHold: { label: 'Years until a new company exits', min: 1, max: 20, int: true, show: v => `${v} yrs` },
    directsMult: { label: 'Money back per $1 in a new direct', min: 0, max: 20, show: v => `${(+v).toFixed(2)}x` },
    startCash: { label: 'Cash in the bank at the start', min: -1e9, max: 1e10, show: v => full(v) },
  };
  const SETTINGS = {
    scenario: { label: 'Case', opts: ['base', 'bear', 'bull'] }, horizon: { label: 'Years shown', opts: [5, 10, 15] },
    sofr: { label: 'SOFR', min: 0, max: 15, show: v => `${v}%` }, sofrDelta: { label: 'SOFR shift', min: -500, max: 500, show: v => `${v} bps` },
    sofrHorizon: { label: 'Years for the SOFR shift', min: 0, max: 15, int: true, show: v => `${v} yrs` }, lossBps: { label: 'Fixed income loss rate', min: 0, max: 2000, show: v => `${v} bps` },
    growthUniform: { label: 'One growth rate for all funds', min: -0.5, max: 0.5, pct: true, show: v => `${(v * 100).toFixed(2)}%` },
    growthMode: { label: 'Fund growth', opts: ['calibrated', 'uniform'] }, directsMult: { label: 'Directs exit values, % of model', min: 0, max: 5, pct: true, show: v => `${Math.round(v * 100)}%` },
    directsBear: { label: 'Directs in the bear case', opts: ['zero', 'half', 'base'] }, rollPast: { label: 'Move past-due exits to the as-of year', bool: true },
    navRoll: { label: 'Starting NAV after new calls', opts: ['roll', 'keep'] }, fiPrincipal: { label: 'Fixed income principal', opts: ['evergreen', 'return'] },
  };
  const FUND_FIELDS = { commitment: 'commitment', paidIn: 'paid in to date', dists: 'paid back to date', navIn: 'reported NAV' };
  const pctIn = v => Math.abs(v) > 1 ? v / 100 : v;
  const showVal = v => v === null || v === undefined || v === '' ? 'blank' : String(v);

  function prepare(raw) {
    const ch = Object.assign({}, raw);
    if (ch.kind === 'alloc') {
      const y = +ch.year, b = ch.bucket, v = +ch.value;
      if (!O.years(O.SET).includes(y)) return { error: `${y} is outside the years shown on the Scenarios page (${O.years(O.SET)[0]} to ${O.years(O.SET).slice(-1)[0]}).` };
      if (!BUCKET_NAME[b]) return { error: 'The bucket must be fixed income, funds or directs.' };
      if (!isFinite(v) || v < 0) return { error: 'The amount must be zero or more.' };
      const old = ((O.SC.alloc || {})[y] || {})[b] || 0;
      return Object.assign(ch, { year: y, value: v, old, rows: [{ label: `New money into ${BUCKET_NAME[b]} in ${y}`, from: full(old), to: full(v) }] });
    }
    if (ch.kind === 'param') {
      const P = PARAMS[ch.name]; if (!P) return { error: `I can't change "${ch.name}".` };
      let v = +ch.value; if (!isFinite(v)) return { error: 'That value is not a number.' };
      if (P.pct) v = pctIn(v);
      if (P.int) v = Math.round(v);
      if (v < P.min || v > P.max) return { error: `${P.label} must be between ${P.show(P.min)} and ${P.show(P.max)}.` };
      const old = ch.name === 'startCash' ? (O.SC.startCash || 0) : (ch.name === 'directsMult' ? (O.SC.p.directsMult ?? 1.5) : O.SC.p[ch.name]);
      return Object.assign(ch, { value: v, old, rows: [{ label: P.label, from: P.show(old), to: P.show(v) }] });
    }
    if (ch.kind === 'setting') {
      const S = SETTINGS[ch.name]; if (!S) return { error: `I can't change the "${ch.name}" setting.` };
      let v = ch.value;
      if (S.opts) { v = typeof S.opts[0] === 'number' ? +v : String(v).toLowerCase().trim(); if (!S.opts.includes(v)) return { error: `${S.label} must be one of ${S.opts.join(', ')}.` }; }
      else if (S.bool) v = v === true || /^(true|yes|on|1)$/i.test(String(v));
      else { v = +v; if (!isFinite(v)) return { error: 'That value is not a number.' }; if (S.pct) v = pctIn(v); if (S.int) v = Math.round(v); if (v < S.min || v > S.max) return { error: `${S.label} must be between ${S.show(S.min)} and ${S.show(S.max)}.` }; }
      const old = O.SET[ch.name], sh = S.show || showVal;
      return Object.assign(ch, { value: v, old, rows: [{ label: S.label, from: sh(old), to: sh(v) }] });
    }
    if (ch.kind === 'fund') {
      const f = O.M.funds.find(x => x.code.toLowerCase() === String(ch.code || '').toLowerCase()) || findFund(String(ch.code || ''));
      if (!f) return { error: `I couldn't find a fund called "${ch.code}".` };
      if (!FUND_FIELDS[ch.field]) return { error: 'For a fund I can change the commitment, paid in, paid back or NAV.' };
      const v = +ch.value; if (!isFinite(v) || v < 0) return { error: 'The amount must be zero or more.' };
      const old = f.facts[ch.field];
      return Object.assign(ch, { code: f.code, value: v, old, items: [{ model: 'funds', key: f.code, field: ch.field, old, new: v }],
        rows: [{ label: `${f.name} (${f.code}): ${FUND_FIELDS[ch.field]}`, from: full(old || 0), to: full(v) }] });
    }
    if (ch.kind === 'direct') {
      const c = O.M.directs.some(r => r.company.toLowerCase() === String(ch.company || '').toLowerCase()) ? O.M.directs.find(r => r.company.toLowerCase() === String(ch.company).toLowerCase()).company : findCompany(String(ch.company || ''));
      if (!c) return { error: `I couldn't find a direct investment called "${ch.company}".` };
      const all = O.M.directs.filter(r => r.company === c), inv = String(ch.investment || '').toLowerCase().trim();
      let rows = inv ? all.filter(r => r.investment.toLowerCase() === inv) : [];
      if (inv && !rows.length) rows = all.filter(r => r.investment.toLowerCase().includes(inv) || inv.includes(r.investment.toLowerCase()));
      if (!inv) rows = all.filter(r => r.status === 'Active');
      if (!rows.length) return { error: inv ? `${c} has no round called "${ch.investment}". Rounds: ${all.map(r => r.investment).join(', ')}.` : `${c} has no active rounds.` };
      const items = [], show = [];
      for (const r of rows) {
        const key = `${r.company}|${r.investment}`;
        if (ch.field === 'exit') {
          const v = Math.round(+ch.value); if (!(v >= 2025 && v <= 2060)) return { error: 'The exit year must be between 2025 and 2060.' };
          items.push({ model: 'directs', key, field: 'exit', old: r.exit, new: v }); show.push({ label: `${c} ${r.investment}: exit year`, from: showVal(r.exit), to: String(v) });
        } else if (ch.field === 'multiple') {
          const v = +ch.value; if (!(v >= 0 && v <= 50)) return { error: 'The multiple must be between 0x and 50x.' };
          if (!r.deployed) return { error: `${c} ${r.investment} has nothing deployed, so a multiple can't be set.` };
          const nb = v * r.deployed, k = r.base ? nb / r.base : 1, nu = r.up * (isFinite(k) && nb ? k : 1);
          items.push({ model: 'directs', key, field: 'base', old: r.base, new: nb }, { model: 'directs', key, field: 'up', old: r.up, new: nu });
          show.push({ label: `${c} ${r.investment}: base-case money back per $1`, from: `${(r.base / r.deployed).toFixed(2)}x`, to: `${v.toFixed(2)}x (${fmt(nb)})` });
        } else if (ch.field === 'status') {
          const v = /^in/i.test(String(ch.value)) || /off/i.test(String(ch.value)) ? 'Inactive' : 'Active';
          items.push({ model: 'directs', key, field: 'status', old: r.status, new: v }); show.push({ label: `${c} ${r.investment}: status`, from: r.status, to: v });
        } else return { error: 'For a direct investment I can change the exit year, the multiple or the status.' };
      }
      return Object.assign(ch, { company: c, items, rows: show });
    }
    return { error: 'I do not know how to make that change.' };
  }

  function mutate(ch, st, undo, src) {
    if (ch.kind === 'alloc') { st.SC.alloc = st.SC.alloc || {}; st.SC.alloc[ch.year] = st.SC.alloc[ch.year] || { fi: 0, funds: 0, directs: 0 };
      st.SC.alloc[ch.year][ch.bucket] = undo ? ch.old : ch.value; if (!undo) { ch.oldPreset = ch.oldPreset || st.SC.preset; st.SC.preset = 'custom'; } else if (ch.oldPreset) st.SC.preset = ch.oldPreset; }
    else if (ch.kind === 'param') { if (ch.name === 'startCash') st.SC.startCash = undo ? ch.old : ch.value; else st.SC.p[ch.name] = undo ? ch.old : ch.value; }
    else if (ch.kind === 'setting') st.SET[ch.name] = undo ? ch.old : ch.value;
    else if (ch.items) {
      const its = ch.items.map(it => undo ? Object.assign({}, it, { old: it.new, new: it.old }) : it);
      if (typeof O.applyItems === 'function') O.applyItems(st.M, its, st.SET, src || 'Assistant chat');
      else throw new Error('The site needs the updated app.js (applyItems) to change fund or direct numbers.');
    }
  }
  const clone = x => JSON.parse(JSON.stringify(x));
  function simulate(changes) {
    const needM = changes.some(c => c.items);
    const st = { M: needM ? clone(BASE.M) : BASE.M, SET: clone(BASE.SET), SC: clone(BASE.SC) };
    changes.forEach(c => mutate(c, st, false, 'preview'));
    return { before: BASE.cashPlan(BASE.M, BASE.SET, BASE.SC), after: BASE.cashPlan(st.M, st.SET, st.SC), sc0: BASE.SC, sc1: st.SC,
      newMoneyOnly: changes.every(c => c.kind === 'param' && c.name !== 'startCash') };
  }
  function effectLines(sim) {
    const { before: A, after: B } = sim, out = [];
    const at = (P, y) => P.cum[P.yrs.indexOf(y)];
    const ys = B.yrs.filter(y => A.yrs.includes(y));
    const av0 = (sim.sc0.startCash || 0) - A.existOut[0], av1 = (sim.sc1.startCash || 0) - B.existOut[0];
    if (Math.abs(av1 - av0) > 1) out.push(`Available cash in ${A.yrs[0]}: ${fmt(av0)} → ${fmt(av1)}`);
    const first = ys.find(y => Math.abs(at(B, y) - at(A, y)) > 1);
    const diff = (a, b) => fmt(a) !== fmt(b);
    if (first != null && diff(at(A, first), at(B, first))) out.push(`Cash at the end of ${first}: ${fmt(at(A, first))} → ${fmt(at(B, first))}`);
    const la = A.yrs[A.yrs.length - 1], lb = B.yrs[B.yrs.length - 1];
    if (lb !== first && (la !== lb || diff(at(A, lb), at(B, lb)))) out.push(`Cash at the end of ${lb}: ${la === lb ? fmt(at(A, lb)) + ' → ' : ''}${fmt(at(B, lb))}`);
    if (diff(A.minV, B.minV) || A.minY !== B.minY) out.push(`Lowest cash: ${fmt(A.minV)} in ${A.minY} → ${fmt(B.minV)} in ${B.minY}`);
    if (!out.length && first != null) out.push(`Cash moves by less than ${fmt(Math.max(...ys.map(y => Math.abs(at(B, y) - at(A, y)))) + 1)} in any year.`);
    if (!out.length) out.push(hasPlan() || !sim.newMoneyOnly ? 'No change to the cash projection.' : 'No change to the cash projection right now: this only affects new money, and the Scenarios page has none planned.');
    if (A.firstNeg !== B.firstNeg) out.push(B.firstNeg ? `Cash now goes below zero in ${B.firstNeg}` : `Cash no longer goes below zero${A.firstNeg ? ` (was ${A.firstNeg})` : ''}`);
    return out;
  }
  let lastApplied = null;
  const canWrite = () => typeof O.save === 'function' && typeof O.addLog === 'function' && typeof O.render === 'function';
  function commit(changes, undo) {
    fresh();
    const st = { M: BASE.M, SET: BASE.SET, SC: BASE.SC };
    const before = BASE.cashPlan(st.M, st.SET, st.SC), sc0 = clone(st.SC);
    const list = undo ? changes.slice().reverse() : changes;
    list.forEach(c => mutate(c, st, undo, undo ? 'Assistant chat (undo)' : 'Assistant chat'));
    const rows = changes.flatMap(c => c.rows.map(r => undo ? `${r.label}: ${r.to} back to ${r.from}` : `${r.label}: ${r.from} to ${r.to}`));
    O.addLog({ what: `Assistant chat${undo ? ', undo' : ''}: ${rows.length === 1 ? rows[0] : rows.length + ' changes'}`, details: rows });
    O.save(); O.render(); fresh();
    const after = BASE.cashPlan(BASE.M, BASE.SET, BASE.SC);
    chatNotes.push(`(Site note: ${ME_NAME()} ${undo ? 'undid' : 'applied'} these changes: ${rows.join('; ')}.)`);
    return effectLines({ before, after, sc0, sc1: BASE.SC });
  }
  const ME_NAME = () => (profile && profile.first) || 'the user';

  function changeCard(host, changes, intro) {
    const card = document.createElement('div'); card.className = 'oc-card';
    const sim = simulate(changes);
    card.innerHTML = `<div class="oc-card-h">${esc(intro || (changes.length === 1 ? 'Proposed change' : 'Proposed changes'))}</div>
      <table><tbody>${changes.flatMap(c => c.rows).map(r => `<tr><td>${esc(r.label)}</td><td class="n arrow">${esc(r.from)} → <b>${esc(r.to)}</b></td></tr>`).join('')}</tbody></table>
      <div class="oc-eff"><div class="small muted">If applied:</div>${effectLines(sim).map(l => `<div>${esc(l)}</div>`).join('')}</div>
      <div class="oc-act"><button class="btn primary small" data-a="apply">Apply</button><button class="btn small" data-a="cancel">Cancel</button></div>`;
    const act = card.querySelector('.oc-act');
    act.querySelector('[data-a=cancel]').onclick = () => { card.classList.add('void'); act.innerHTML = '<span class="small muted">Cancelled. Nothing was changed.</span>'; chatNotes.push(`(Site note: ${ME_NAME()} cancelled the proposed change.)`); };
    act.querySelector('[data-a=apply]').onclick = () => {
      if (!canWrite()) { act.innerHTML = '<span class="small">The site needs the updated app.js before the chat can change numbers. Nothing was changed.</span>'; return; }

      const fresh2 = changes.map(c => prepare(Object.assign({}, c, { rows: undefined, items: undefined, old: undefined })));
      const bad = fresh2.find(c => c.error);
      if (bad) { act.innerHTML = `<span class="small">${esc(bad.error)}</span>`; return; }
      let eff;
      try { eff = commit(fresh2, false); } catch (e) { act.innerHTML = `<span class="small">Could not apply: ${esc(e.message)}</span>`; return; }
      lastApplied = fresh2;
      card.classList.add('done');
      act.innerHTML = `<div style="width:100%"><b>Applied and saved.</b> ${eff.map(esc).join('. ')}.<div class="small muted">Logged on the Update page as a change by ${esc((profile && profile.user) || 'you')} via the assistant.</div></div><button class="btn small" data-a="undo">Undo</button>`;
      act.querySelector('[data-a=undo]').onclick = () => undoLast(act);
      scrollEnd();
    };
    host.appendChild(card); scrollEnd();
  }
  function undoLast(act) {
    if (!lastApplied) { if (act) act.innerHTML = '<span class="small muted">Nothing to undo.</span>'; return null; }
    const eff = commit(lastApplied, true); lastApplied = null;
    if (act) act.innerHTML = `<span class="small"><b>Undone.</b> ${eff.map(esc).join('. ')}.</span>`;
    return eff;
  }

  const CMD = /^\s*(?:please\s+|can you\s+|could you\s+|let'?s\s+|i want to\s+|go ahead and\s+)*(set|change|make|update|mark|move|shift|switch|use|raise|lower|increase|decrease|reduce|bump|cut|write off)\b/i;
  const UNIT = /^(-?)\$?\s*(\d[\d,]*(?:\.\d+)?)\s*(%|percent|pct|bps|basis points|x\b|times|mm\b|m\b|mn\b|million|k\b|thousand|bn\b|b\b|billion|years?|yrs?)?/i;
  function valueIn(s) {

    const after = s.split(/\s(?:to|=|at|as|of)\s/i).pop();
    const m = after.match(/-?\$?\s*\d[\d,]*(?:\.\d+)?\s*(?:%|percent|pct|bps|basis points|x\b|times|mm\b|m\b|mn\b|million|k\b|thousand|bn\b|b\b|billion|years?|yrs?)?/gi);
    const all = s.match(/-?\$?\s*\d[\d,]*(?:\.\d+)?\s*(?:%|percent|pct|bps|basis points|x\b|times|mm\b|m\b|mn\b|million|k\b|thousand|bn\b|b\b|billion|years?|yrs?)?/gi);
    const t = (m && m[m.length - 1]) || (all && all[all.length - 1]); if (!t) return null;
    const u = t.trim().match(UNIT); if (!u) return null;
    let v = parseFloat(u[2].replace(/,/g, '')) * (u[1] ? -1 : 1); const unit = (u[3] || '').toLowerCase();
    if (/^(m|mm|mn|million)$/.test(unit)) v *= 1e6; else if (/^(k|thousand)$/.test(unit)) v *= 1e3; else if (/^(b|bn|billion)$/.test(unit)) v *= 1e9;
    return { v, unit: /%|percent|pct/.test(unit) ? '%' : /bps|basis/.test(unit) ? 'bps' : /x|times/.test(unit) ? 'x' : /year|yr/.test(unit) ? 'yrs' : unit ? '$' : '', dollar: /\$/.test(t) };
  }
  const dollars = x => x && (x.unit === '$' || x.dollar || x.v >= 1000 ? x.v : x.v * 1e6);
  function parseCommand(q) {
    const s = q.toLowerCase().replace(/[’']/g, "'"), sNoYear = s.replace(YEAR_STRIP, ' ');
    if (!CMD.test(s)) return null;
    const ys = yearsIn(q), bucketWord = /(fixed[\s-]*income|\bfi\b|\bfunds?\b|\bdirects?\b)/g;

    let m = s.match(/(?:move|shift)\s+(\$?\s*[\d.,]+\s*(?:m|mm|million|k|thousand)?)\s+(?:of\s+)?(?:the\s+)?(?:20\d\d\s+)?(fixed[\s-]*income|fi|funds?|directs?)\b.*?\b(?:to|into)\s+(?:the\s+)?(fixed[\s-]*income|fi|funds?|directs?)\b/);
    if (m) {
      const amt = money(m[1].includes('$') || /[mk]/.test(m[1]) ? m[1] : '$' + m[1]), from = bucketOf(m[2]), to = bucketOf(m[3]);
      if (!ys.length) return { error: 'Which year should I move it in? For example "move $2M of 2027 funds to directs".' };
      const out = [];
      for (const y of ys) { const cur = (O.SC.alloc || {})[y] || { fi: 0, funds: 0, directs: 0 };
        if ((cur[from] || 0) < amt) return { error: `The ${y} plan only has ${fmt(cur[from] || 0)} in ${BUCKET_NAME[from]}, so I can't move ${fmt(amt)} out of it.` };
        out.push({ kind: 'alloc', year: y, bucket: from, value: (cur[from] || 0) - amt }, { kind: 'alloc', year: y, bucket: to, value: (cur[to] || 0) + amt }); }
      return { changes: out };
    }

    const fund = findFund(q);
    const ff = /paid[\s-]*in/.test(s) ? 'paidIn' : /\bcommit/.test(s) ? 'commitment' : /(distribution|\bdists?\b|paid back)/.test(s) ? 'dists' : /\bnav\b/.test(s) ? 'navIn' : null;
    if (fund && ff) { const v = valueIn(s.replace(new RegExp(`\\b${fund.code.toLowerCase()}\\b`), ' ')); if (!v) return { error: `What should ${fund.code}'s ${FUND_FIELDS[ff]} be?` };
      return { changes: [{ kind: 'fund', code: fund.code, field: ff, value: dollars(v) }] }; }

    const co = findCompany(q);
    if (co && /(exit|multiple|\d\s*x\b|write off|written off|inactive|reactivate|\bactive\b)/.test(s)) {
      const rows = O.M.directs.filter(r => r.company === co);
      const round = rows.map(r => r.investment).sort((a, b) => b.length - a.length).find(n => s.includes(n.toLowerCase())) || '';
      if (/exit/.test(s) && !/multiple/.test(s)) { const y = ys.filter(y => y >= 2025).pop(); if (!y) return { error: `Which year should ${co} exit?` }; return { changes: [{ kind: 'direct', company: co, investment: round, field: 'exit', value: y }] }; }
      if (/multiple|\d\s*x\b/.test(s)) { const v = valueIn(sNoYear); if (!v) return { error: `What multiple should ${co} have?` }; return { changes: [{ kind: 'direct', company: co, investment: round, field: 'multiple', value: v.v }] }; }
      return { changes: [{ kind: 'direct', company: co, investment: round, field: 'status', value: /reactivate|\bactive\b/.test(s) && !/inactive/.test(s) ? 'Active' : 'Inactive' }] };
    }
    if (/\bexit\b/.test(s) && ys.length && !/(new|hold|years until)/.test(s)) return { error: `I couldn't tell which investment you mean. Name the company as it appears on the Directs page, for example "set Quillmark exit to 2032".` };
    const v = valueIn(sNoYear);
    const p = (name, value) => ({ changes: [{ kind: 'param', name, value }] }), st = (name, value) => ({ changes: [{ kind: 'setting', name, value }] });
    if (/(starting|start|opening|initial)\s+cash|cash (in the bank|on hand|today)|cash we (have|start)/.test(s)) return v ? p('startCash', dollars(v)) : { error: 'How much starting cash?' };
    if (/(call|calling)\s*(period|years|window)|investment period|years for a new fund|new funds? call/.test(s)) return v ? p('fundsIP', v.v) : { error: 'How many years should a new fund take to call our money?' };
    if (/growth/.test(s) && /(new|fund)/.test(s) && !/(shift|bear|bull|uniform|all funds|every fund)/.test(s)) return v ? p('fundsGrowth', v.v) : { error: 'What growth rate for new funds?' };
    if (/(hold|holding)\b|years (until|to|before) (an? )?(new )?(company )?exit/.test(s)) return v ? p('directsHold', v.v) : { error: 'How many years until a new company exits?' };
    if (/(multiple|money back per)/.test(s) && /(new|direct)/.test(s)) return v ? p('directsMult', v.v) : { error: 'What multiple for new directs?' };
    m = s.match(/\b(base|bear|bull)\b/); if (m && /(case|scenario|switch|use)/.test(s)) return st('scenario', m[1]);
    if (/(horizon|years? (view|shown)|show \d+ years)/.test(s)) return v ? st('horizon', v.v) : { error: 'How many years: 5, 10 or 15?' };
    if (/sofr/.test(s)) { if (/(shift|delta|move|by)\b/.test(s) && v) return st('sofrDelta', v.unit === '%' ? v.v * 100 : v.v); return v ? st('sofr', v.v) : { error: 'What SOFR rate?' }; }
    if (/loss/.test(s)) return v ? st('lossBps', v.unit === '%' ? v.v * 100 : v.v) : { error: 'What loss rate, in bps?' };

    const bks = [...new Set((s.match(bucketWord) || []).map(bucketOf).filter(Boolean))];
    if (bks.length === 1 && v && (ys.length || /(every|each) year|all years/.test(s))) {
      const yrs = ys.length ? ys : O.years(O.SET);
      return { changes: yrs.map(y => ({ kind: 'alloc', year: y, bucket: bks[0], value: dollars(v) })) };
    }
    return null;
  }

  const REMEMBER = /^\s*(?:please\s+)?(?:remember|note|keep in mind)\s+(?:that\s+)?(.+)/i;
  const ABOUT_ME = /(what do you know about me|what have you (remembered|saved)|my profile|what do you remember|who am i)\b/i;
  const FORGET = /^\s*(?:please\s+)?(?:forget|clear|delete|reset)\s+(?:everything|all|my profile|what you know|what you remember|my notes|my history|my topics|about me)/i;
  async function profilePost(body) {
    try { return await fetch('/api/profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()); } catch (e) { return { error: 'server not reachable' }; }
  }
  async function loadProfile() { try { profile = await fetch('/api/profile').then(r => r.json()); } catch (e) { profile = null; } return profile; }
  function profileHtml() {
    const p = profile || {};
    return `<p>Here's what I keep about you, ${esc(p.first || '')}. It's work context only, and only you see it here.</p><table><tbody>
      <tr><td>Name</td><td>${esc(p.name || p.user || '')} <span class="muted small">(account ${esc(p.user || '')})</span></td></tr>
      <tr><td>Role</td><td>${esc((p.roles || []).join('; ') || 'not on the team pages')}</td></tr>
      <tr><td>Answers</td><td>${esc(p.detail === 'short' ? 'short' : p.detail === 'detailed' ? 'detailed' : 'normal length')}</td></tr>
      <tr><td>You asked me to remember</td><td>${(p.notes || []).length ? `<ul>${p.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '<span class="muted">nothing yet</span>'}</td></tr>
      <tr><td>Recent questions</td><td>${(p.topics || []).length ? `<ul>${p.topics.slice(-6).reverse().map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '<span class="muted">none yet</span>'}</td></tr></tbody></table>
      <p class="small muted">Say "remember that ..." to add something. Role and name come from your profile in this browser.</p>`
      + srcLine('Your profile on this site, kept in this browser.');
  }
  function profileButtons(d) {
    const a = document.createElement('div'); a.className = 'oc-act';
    a.innerHTML = '<button class="btn small" data-w="notes">Clear what you remembered</button><button class="btn small" data-w="topics">Clear recent questions</button><button class="btn small" data-w="all">Clear everything</button>';
    a.querySelectorAll('button').forEach(b => b.onclick = async () => { const r = await profilePost({ action: 'clear', what: b.dataset.w }); if (r.profile) profile = Object.assign(profile || {}, r.profile); a.innerHTML = '<span class="small muted">Cleared.</span>'; });
    d.appendChild(a);
  }

  const msgs = $('#ocMsgs'), ta = $('#ocText'), sendBtn = $('#ocSend');
  let stick = true;
  msgs.addEventListener('scroll', () => { stick = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 60; });
  const scrollEnd = (force) => { if (stick || force) msgs.scrollTop = msgs.scrollHeight; };
  function bubble(cls, html) {
    const d = document.createElement('div'); d.className = 'oc-m ' + cls;
    d.innerHTML = cls === 'a' ? `<div class="oc-who"><i></i>Assistant</div>` : html;
    msgs.appendChild(d);
    if (cls === 'a') { const b = document.createElement('div'); b.className = 'oc-body'; b.innerHTML = html || ''; d.appendChild(b); d.body = b; }
    scrollEnd(cls === 'u'); return d;
  }
  function say(html, after) { const d = bubble('a', html); if (after) after(d.body); scrollEnd(); return d; }

  function inline(t) {
    return t.replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*)\*(?=[\s).,;:!?]|$)/g, '$1<i>$2</i>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>')
      .replace(/(^|[\s(:])([\w.+-]+@[\w-]+\.[\w.]+)/g, '$1<a href="mailto:$2">$2</a>');
  }
  function md(src) {
    const L = esc(src).split('\n'), out = [];
    let i = 0;
    const isRow = l => /^\s*\|.*\|\s*$/.test(l), isSep = l => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
    const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
    const num = c => /^[-+(]?\$?[\d,.]+(\.\d+)?\s*(%|x|[kmb]|bps|m\b)?\)?$/i.test(c.replace(/<[^>]+>/g, ''));
    while (i < L.length) {
      const l = L[i];
      if (/^\s*```/.test(l)) { const buf = []; i++; while (i < L.length && !/^\s*```/.test(L[i])) buf.push(L[i++]); i++; out.push(`<pre><code>${buf.join('\n')}</code></pre>`); continue; }
      if (isRow(l) && i + 1 < L.length && isSep(L[i + 1])) {
        const head = cells(l); i += 2; const body = [];
        while (i < L.length && isRow(L[i])) body.push(cells(L[i++]));
        const numCol = head.map((_, k) => body.length && body.every(r => !r[k] || num(r[k])));
        out.push(`<table><thead><tr>${head.map((h, k) => `<th${numCol[k] ? ' class="n"' : ''}>${inline(h)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${head.map((_, k) => `<td${numCol[k] ? ' class="n"' : ''}>${inline(r[k] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
        continue;
      }
      let m;
      if ((m = l.match(/^\s*(#{1,6})\s+(.*)/))) { out.push(`<h4>${inline(m[2])}</h4>`); i++; continue; }
      if (/^\s*([-*_])\s*\1\s*\1\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
      if (/^\s*&gt;\s?/.test(l)) { const buf = []; while (i < L.length && /^\s*&gt;\s?/.test(L[i])) buf.push(L[i++].replace(/^\s*&gt;\s?/, '')); out.push(`<blockquote>${inline(buf.join('<br>'))}</blockquote>`); continue; }
      if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
        const ordered = /^\s*\d+[.)]\s+/.test(l), items = [];
        while (i < L.length && /^\s*([-*+]|\d+[.)])\s+/.test(L[i])) {
          let it = L[i++].replace(/^\s*([-*+]|\d+[.)])\s+/, '');
          while (i < L.length && /^\s{2,}\S/.test(L[i]) && !/^\s*([-*+]|\d+[.)])\s+/.test(L[i])) it += ' ' + L[i++].trim();
          items.push(`<li>${inline(it)}</li>`);
        }
        out.push(ordered ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`); continue;
      }
      if (!l.trim()) { i++; continue; }
      const buf = [l]; i++;
      while (i < L.length && L[i].trim() && !/^\s*(```|#{1,6}\s|&gt;|([-*+]|\d+[.)])\s+)/.test(L[i]) && !(isRow(L[i]) && i + 1 < L.length && isSep(L[i + 1]))) buf.push(L[i++]);
      out.push(`<p>${inline(buf.join('<br>'))}</p>`);
    }
    return out.join('');
  }

  function splitSource(t) {
    const m = t.match(/\n\s*(?:\*\*|_)?(Sources?:)(?:\*\*|_)?\s*([\s\S]+?)\s*$/i);
    return m && m[2].length < 600 ? { body: t.slice(0, m.index), src: m[2].replace(/\*\*/g, '') } : { body: t, src: null };
  }

  const TOOL_LABEL = {
    site_answer: i => 'Checking the site calculator', cash_today: () => 'Cash today (source of numbers)', cash_in_year: i => `Cash in ${i && i.year || 'a year'}`,
    portfolio_cash_flows: () => 'Cash flows by year', calls_left: () => 'Capital calls still due', lookup: i => `Looking up ${i && i.query ? '"' + i.query + '"' : 'a position'}`,
    run_allocation: () => 'Trying a what-if', current_plan: () => 'Reading the Scenarios plan', baseline_2025: () => '2025 baseline',
    portfolio_breakdown: () => 'Portfolio breakdown', performance_rank: i => `Ranking by ${i && i.by || 'performance'}`, concentration: () => 'Concentration',
    cash_drag: () => 'Idle cash check', writeoffs_and_flags: () => 'Write-offs and flags', scenario_compare: () => 'Comparing plans',
    set_scenario_allocation: () => 'Preparing a change', set_scenario_param: () => 'Preparing a change', set_setting: () => 'Preparing a change', set_fund_fact: () => 'Preparing a change', set_direct_field: () => 'Preparing a change',
    search_files: i => `Searching files${i && i.query ? ': "' + i.query + '"' : ''}`, site_lookup: () => 'Checking the websites', people_directory: () => 'Team directory', remember_about_user: () => 'Saving to your profile',
  };
  function streamView() {
    const d = bubble('a', '');
    const tools = document.createElement('div'); tools.className = 'oc-tools'; tools.hidden = true;
    const think = document.createElement('details'); think.className = 'oc-think'; think.hidden = true; think.innerHTML = '<summary>Thinking</summary><div></div>';
    const text = document.createElement('div'); text.className = 'oc-text oc-cursor'; text.innerHTML = '<div class="oc-dots"><span></span><span></span><span></span></div>';
    const extra = document.createElement('div');
    d.body.append(tools, think, text, extra);
    let raw = '', pend = false, t0 = Date.now(), thought = '';
    const chips = {};
    const render = () => { pend = false; text.innerHTML = raw ? md(raw) : text.innerHTML; scrollEnd(); };
    return {
      el: d, extra,
      text(t) { if (!raw) text.innerHTML = ''; raw += t; if (!pend) { pend = true; requestAnimationFrame(render); } },
      breakText() { if (raw && !/\n\n$/.test(raw)) raw += '\n\n'; },
      thinking(t) { think.hidden = false; thought += t; think.querySelector('div').textContent = thought; },
      status() { },
      tool(id, name, input) {
        tools.hidden = false;
        let c = chips[id]; if (!c) { c = chips[id] = document.createElement('span'); c.className = 'oc-chip run'; tools.appendChild(c); }
        c.textContent = (TOOL_LABEL[name] || (() => name))(input); scrollEnd();
      },
      toolDone(x) { const c = chips[x.id]; if (!c) return; c.classList.remove('run'); c.classList.add(x.error ? 'err' : 'ok'); if (x.error) c.title = x.error; else if (x.summary) c.title = x.summary; },
      card(changes) { changeCard(extra, changes); },
      finish(info, sources) {
        text.classList.remove('oc-cursor');
        if (thought) think.querySelector('summary').textContent = `Thought for ${Math.max(1, Math.round((Date.now() - t0) / 1000))}s`; else think.remove();
        const sp = splitSource(raw);
        text.innerHTML = sp.body.trim() ? md(sp.body) : (info && info.stop_reason === 'refusal' ? '<p>Claude declined to answer that one. Try rephrasing it, or ask about the numbers directly.</p>' : (extra.childElementCount ? '' : '<p>(No answer came back.)</p>'));
        if (info && info.stop_reason === 'max_tokens') text.insertAdjacentHTML('beforeend', '<p class="small muted">The answer hit the length limit. Ask me to continue.</p>');
        const src = sp.src ? esc(sp.src) : (sources && sources.length ? 'Source: ' + sources.map(esc).join('; ') : '');
        if (src) d.body.insertAdjacentHTML('beforeend', srcLine(/^source/i.test(src) ? src : 'Source: ' + src));
        scrollEnd();
      },
      stopped() { text.classList.remove('oc-cursor'); if (!raw) text.innerHTML = ''; else render(); think.hidden = !thought; text.insertAdjacentHTML('beforeend', '<p class="oc-stopped">Stopped.</p>'); },
      fail(msg) { text.classList.remove('oc-cursor'); text.innerHTML = (raw ? md(raw) : '') + `<p>${esc(msg)}</p>`; },
      remove() { d.remove(); },
    };
  }

  let mode = (() => { try { return localStorage.getItem('occ-chat-mode') || 'claude'; } catch (e) { return 'claude'; } })();
  const useClaude = () => status.claude && mode !== 'quick';
  function paintStatus() {
    $('#ocSt').textContent = status.offline ? 'Quick answers' : useClaude() ? 'Live numbers + files' : 'Quick answers';
    const mb = $('#ocMode'); mb.hidden = !status.claude;
    mb.textContent = mode === 'quick' ? 'Switch to full chat (Claude)' : 'Switch to quick answers';
    $('#ocFoot').innerHTML = '';
  }
  async function refreshStatus() {
    try { status = await fetch('/api/status').then(r => r.json()); } catch (e) { status = { docs: 0, claude: false, offline: true }; }
    paintStatus();
  }
  $('#ocMode').onclick = () => { mode = mode === 'quick' ? 'claude' : 'quick'; try { localStorage.setItem('occ-chat-mode', mode); } catch (e) {   } paintStatus(); };
  $('#ocWide').onclick = () => { $('#ocPanel').classList.toggle('wide'); $('#ocMenu').hidden = true; };
  $('#ocMenuBtn').onclick = e => { e.stopPropagation(); $('#ocMenu').hidden = !$('#ocMenu').hidden; };
  document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('.oc-menu-w')) $('#ocMenu').hidden = true; });

  const SUGG = {
    leader: ['Where are we going wrong on returns?', 'How long does our cash last with the current plan?', 'How much can we invest in 2027 without running out of cash?', 'Which funds are lagging?'],
    operations: ['What data flags are open?', 'How much do we still have to pay into funds?', 'What changed in the funds numbers today?', 'How much have we invested so far?'],
    analyst: ['How is cash available in 2027 worked out?', 'What data flags are open?', 'What changed in the funds numbers today?', 'Which funds still call capital in 2027?'],
    general: ['How much cash do we have available to invest today?', 'How much can we invest in 2027 without running out of cash?', 'How much do we still have to pay into funds?', 'Where are we going wrong on returns?'],
  };

  const CHIPS = [['Cash today', 'How much cash do we have available to invest today?'], ['Recent changes', 'Summarize the last 5 versions'],
                 ['Invest in 2027?', 'How much can we invest in 2027 without running out of cash?']];
  function paintSugg() {
    $('#ocSugg').innerHTML = CHIPS.map((c, i) => `<button data-i="${i}" title="${esc(c[1])}">${esc(c[0])}</button>`).join('');
    $('#ocSugg').querySelectorAll('button').forEach(b => b.onclick = () => ask(CHIPS[+b.dataset.i][1]));
    $('#ocSugg').style.display = '';
  }

  function lookItems() {
    const kind = (profile && profile.role_kind) || 'general', items = [];
    const asg = (profile && profile.assigned) || [];
    if (asg.length) items.push({ k: 'comments', t: `${asg.length} open comment${asg.length === 1 ? '' : 's'} assigned to you${asg[0].text ? `, e.g. "${asg[0].text.slice(0, 80)}"` : ''}.` });
    const ch = changedToday();
    if (ch.length) items.push({ k: 'today', t: `The numbers changed today: ${ch.map(d => d.text.split(/[.:]/)[0]).join('; ')}.`, q: 'What changed in the funds numbers today?' });
    try {
      fresh(); const P = O.cashPlan(O.M, O.SET, O.SC), Z = zeroPlan();
      if (P.firstNeg) items.push({ k: 'runway', t: `With the plan on the Scenarios page, cash goes below zero in ${P.firstNeg}.`, q: 'How long does our cash last with the current plan?' });
      else items.push({ k: 'runway', t: `Cash stays above zero through ${P.yrs[P.yrs.length - 1]} with the current plan; the lowest point is ${fmt(P.minV)} in ${P.minY}.`, q: `How much can we invest in ${Z.yrs[1] || Z.yrs[0]} without running out of cash?` });
      const fl = flags().flags.filter(f => /past due|pending/.test(f.kind));
      if (fl.length) items.push({ k: 'flags', t: `${fl.length} open data flag${fl.length === 1 ? '' : 's'}, like ${fl.slice(0, 2).map(f => f.what.replace(/\.$/, '')).join(' and ')}.`, q: 'What data flags are open?' });
    } catch (e) {   }
    const order = { leader: ['runway', 'comments', 'today', 'flags'], operations: ['flags', 'comments', 'today', 'runway'], analyst: ['today', 'flags', 'comments', 'runway'], general: ['runway', 'comments', 'flags', 'today'] }[kind] || [];
    items.forEach(x => { if (x.t.length > 170) x.t = x.t.slice(0, 167).replace(/\s\S*$/, '') + '...'; });
    return items.sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k)).slice(0, 3);
  }
  function welcome() {
    const name = profile && profile.first ? `, ${esc(profile.first)}` : '';
    if (true) { say(`<p>Hi${name}, what do you want to know?</p>`); return; }
    const look = lookItems();
    const d = say(`<p>Hi${name}. I'm the assistant. I work from the same live numbers as this site (${O.M.funds.length} fund positions, ${new Set(O.M.directs.map(r => r.company)).size} direct companies and ${O.M.fi.funds.length} fixed income funds), plus the internal files and both websites.</p>
      <p>Ask me anything about cash, returns, a fund or a company, ask for suggestions, or tell me to change something ("set starting cash to 25M"); I'll show you the change before anything is saved.</p>
      ${look.length ? `<p><b>Things you may want to look at</b></p><div class="oc-look">${look.map((x, i) => `<div class="oc-li">${esc(x.t)}${x.q ? `<br><button data-i="${i}">${esc(x.q)}</button>` : ''}</div>`).join('')}</div>` : ''}`);
    d.querySelectorAll('.oc-look button').forEach(b => b.onclick = () => ask(look[+b.dataset.i].q));
  }

  let booted = false;
  async function boot() { if (booted) return; booted = true; await Promise.all([refreshStatus(), loadProfile()]); paintStatus(); paintSugg(); welcome(); }
  function open() { $('#ocPanel').classList.add('on'); $('#ocFab').style.display = 'none'; boot(); setTimeout(() => ta.focus(), 250); }
  function close() { $('#ocPanel').classList.remove('on'); $('#ocFab').style.display = ''; }
  $('#ocFab').onclick = open; $('#ocClose').onclick = close;
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#ocPanel').classList.contains('on') && !busy) close(); });
  let conv = [], cid = Math.random().toString(36).slice(2), chatNotes = [], lastQ = null;
  function newChat() {
    if (busy) stop();
    conv = []; chatNotes = []; lastQ = null; cid = Math.random().toString(36).slice(2);
    msgs.innerHTML = ''; paintSugg(); loadProfile().then(() => { paintStatus(); welcome(); });
    ta.focus();
  }
  $('#ocNew').onclick = newChat;
  $('#ocMe').onclick = () => { if (!busy) ask('What do you know about me?'); };
  $('#ocDoc').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const r = await fetch('/api/upload?name=' + encodeURIComponent(f.name), { method: 'POST', body: await f.arrayBuffer() }).then(r => r.json()).catch(() => ({ error: 'server not reachable' }));
    say(r.error ? `<p>Could not add <b>${esc(f.name)}</b>: ${esc(r.error)}</p>` : `<p>Added <b>${esc(f.name)}</b>. I can now search it along with ${r.docs} other documents.</p>`);
    refreshStatus();
  };
  ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight) + 'px'; });
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!busy) ask(ta.value); } });
  sendBtn.onclick = () => busy ? stop() : ask(ta.value);
  let busy = false, ctrl = null;
  function setBusy(b) { busy = b; sendBtn.textContent = b ? 'Stop' : 'Send'; sendBtn.classList.toggle('primary', !b); }
  function stop() { if (ctrl) ctrl.abort(); }

  function ctxText() {
    const yrs = O.years(O.SET), c = O.CASH_BASIS, page = (document.querySelector('#tabs button.on') || {}).dataset;
    return `Today: ${todayISO()}. Page open: ${(page && page.p) || 'unknown'}. Case: ${O.SET.scenario}. Years shown: ${yrs[0]} to ${yrs[yrs.length - 1]}. Models as of ${O.SET.asOf}. `
      + `Cash today from the source of numbers (${c.asOf}): ${full(c.avail)}. Starting cash on the Scenarios page: ${full(O.SC.startCash || 0)}. `
      + `Scenarios plan has new money: ${hasPlan() ? 'yes' : 'no'}. SOFR ${O.SET.sofr}%. Write tools available: ${canWrite() ? 'yes' : 'no (site needs updating)'}.`;
  }
  function htmlText(html) {
    const d = document.createElement('div'); d.innerHTML = html;
    d.querySelectorAll('tr').forEach(tr => { tr.textContent = [...tr.children].map(c => c.textContent.trim()).join(' | ') + '\n'; });
    d.querySelectorAll('p,li,div,h4,table').forEach(e => e.append('\n'));
    return d.textContent.replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  }
  const MODEL_SRC = 'the live models (TA model for funds, Directs Scenario Model, fixed income engine)';
  const isInt = v => Number.isInteger(v), isNum = v => typeof v === 'number' && isFinite(v);
  const CLIENT_CHECK = {
    site_answer: i => typeof i.question === 'string', cash_today: () => true, cash_in_year: i => isInt(i.year), portfolio_cash_flows: () => true,
    calls_left: i => i.year == null || isInt(i.year), lookup: i => typeof i.query === 'string', current_plan: () => true, baseline_2025: () => true,
    run_allocation: i => isNum(i.fi) && isNum(i.funds) && isNum(i.directs) && (i.years == null || Array.isArray(i.years) && i.years.every(isInt)),
    portfolio_breakdown: () => true, performance_rank: i => typeof i.by === 'string', concentration: () => true, cash_drag: () => true, writeoffs_and_flags: () => true,
    scenario_compare: i => Array.isArray(i.allocs) && i.allocs.length > 0,
    set_scenario_allocation: i => isInt(i.year) && typeof i.bucket === 'string' && isNum(i.amount), set_scenario_param: i => typeof i.name === 'string' && isNum(i.value),
    set_setting: i => typeof i.name === 'string' && i.value != null, set_fund_fact: i => typeof i.code === 'string' && typeof i.field === 'string' && isNum(i.value),
    set_direct_field: i => typeof i.company === 'string' && typeof i.field === 'string' && i.value != null,
    version_history: i => (i.person == null || typeof i.person === 'string') && (i.n == null || isInt(i.n)),
  };
  async function runClientTool(name, inp, proposals) {
    const ok = CLIENT_CHECK[name];
    if (!ok) return { error: `unknown tool ${name}` };
    if (!inp || typeof inp !== 'object' || !ok(inp)) return { error: 'invalid input: check the required fields and their types' };
    const R = O.compute(O.M, O.SET), yrs = R.yrs;
    const res = (content, sources, summary) => ({ content, sources: sources || [MODEL_SRC], summary });
    switch (name) {
      case 'version_history': {
        if (!(window.CFVersions && window.CFVersions.history)) return { error: 'Version history is not available on this page.' };
        const h = await window.CFVersions.history({ person: inp.person, n: inp.n || 5 });
        h.versions.forEach(v => { if (v.changes.length > 40) { v.more_changes = v.changes.length - 40; v.changes = v.changes.slice(0, 40); } });
        return res(h, ['Version history'], `${h.found} version${h.found === 1 ? '' : 's'}${inp.person ? ' by ' + inp.person : ''}`);
      }
      case 'site_answer': {
        const a = route(inp.question) || (INSIGHT_Q.test(inp.question) ? ansInsights() : null);
        return a ? res({ answer: htmlText(a.html) }) : res({ answer: null, note: 'The calculator has no worked answer for that wording. Use the other model tools.' });
      }
      case 'cash_today': { const c = O.CASH_BASIS, Z = zeroPlan();
        return res({ as_of: c.asOf, pool: r0(c.pool), paid_out: r0(c.out), received: r0(c.in), available_today: r0(c.avail), by_bucket: c.byBucket, by_year: c.byYear,
          available_after_this_years_fund_calls: r0(typeof O.availNow === 'function' ? O.availNow(Z) : c.avail - Z.existOut[0]), this_years_fund_calls: r0(Z.existOut[0]) }, ['Source of numbers']); }
      case 'cash_in_year': { const y = inp.year; if (y > O.E.ANCHOR + 15) return { error: `The models run to ${O.E.ANCHOR + 15}.` };
        const set = setFor(y), Z = zeroPlan(set), j = Z.yrs.indexOf(y); if (j < 0) return { error: `Years available: ${Z.yrs[0]} to ${Z.yrs[Z.yrs.length - 1]}` };
        const P = O.cashPlan(O.M, set, O.SC), Pw = O.cashPlan(O.M, set, Object.assign({}, O.SC, { alloc: planWithout(y) })), Rz = Z.R;
        return res({ year: y, cash_at_start_of_year: r0(j ? Z.cum[j - 1] : O.SC.startCash || 0), back_from_funds: r0(Rz.fDist[j]), back_from_directs: r0(Rz.dArr[j]), fixed_income_income: r0(Rz.fiArr[j]),
          capital_calls_owed: r0(Rz.fCalls[j]), freed_up_this_year: r0(Z.existNet[j]), cash_end_of_year_nothing_new: r0(Z.cum[j]), cash_end_of_year_with_scenarios_plan: r0(P.cum[j]),
          most_that_can_be_newly_invested_this_year_without_going_below_zero: r0(Math.max(0, Math.min(...Pw.cum.slice(j)))), note: 'Fixed income income builds up inside the funds; it is not paid out as cash yet.' }); }
      case 'portfolio_cash_flows': return res({ case: O.SET.scenario, years: yrs, back_from_funds: R.fDist.map(r0), back_from_directs: R.dArr.map(r0), fixed_income_income: R.fiArr.map(r0), capital_calls: R.fCalls.map(r0), net: R.net.map(r0) });
      case 'calls_left': { const books = O.M.funds.filter(f => f.status === 'active').reduce((a, f) => a + Math.max(0, f.facts.uncalled || 0), 0);
        const out = { total_expected: r0(R.tot.calls), by_year: Object.fromEntries(yrs.map((y, j) => [y, r0(R.fCalls[j])]).filter(x => x[1] > 0)), uncalled_on_books: r0(books) };
        if (inp.year) { const j = yrs.indexOf(inp.year); out.by_fund_in_year = j < 0 ? 'outside the years shown' : R.perFund.map(p => ({ code: p.f.code, name: p.f.name, calls: r0(p.c[j]) })).filter(x => x.calls > 0).sort((a, b) => b.calls - a.calls); }
        return res(out); }
      case 'lookup': { const f = findFund(inp.query) || O.M.funds.find(x => x.code.toLowerCase() === inp.query.toLowerCase()), c = findCompany(inp.query), fi = findFI(inp.query), mgr = findManager(inp.query);
        if (fi) { const i = O.M.fi.funds.indexOf(fi); return res(Object.assign({}, fi, { income_by_year: R.fi.funds[i].income.map(r0), return_pct_by_year: R.fi.funds[i].ret.map(r2), years: yrs })); }
        if (f) { const p = R.perFund.find(x => x.f.code === f.code); const fr = fundRows().find(x => x.code === f.code);
          return res(Object.assign(fr, { years: p.r.years, distributions: p.r.dists.map(r0), calls: p.r.calls.map(r0), ending_nav: p.r.endNAV.map(r0), hand_typed_distributions: !!f.overrides, changes: f.updated || [] })); }
        if (c) return res({ company: c, rounds: directRows().filter(r => r.company === c) });
        if (mgr) return res({ manager: mgr.length + ' funds', funds: fundRows().filter(x => mgr.some(m => m.code === x.code)) });
        return { error: 'no fund, company or fixed income fund matches that name' }; }
      case 'run_allocation': { const ys = inp.years && inp.years.length ? inp.years : yrs; const alloc = {}; yrs.forEach(y => alloc[y] = { fi: 0, funds: 0, directs: 0 });
        ys.forEach(y => { if (alloc[y]) alloc[y] = { fi: inp.fi, funds: inp.funds, directs: inp.directs }; });
        const P = plan(alloc); return res({ years: P.yrs, existing_net: P.existNet.map(r0), new_money_net: P.newNet.map(r0), cash_end_of_year: P.cum.map(r0), first_year_below_zero: P.firstNeg, lowest: r0(P.minV), lowest_year: P.minY,
          existing_calls_total: r0(P.sum(P.existOut)), new_money_back_total: r0(P.sum(P.newIn)), assumptions: { funds_call_years: P.p.fundsIP, funds_growth: P.p.fundsGrowth, directs_hold: P.p.directsHold, directs_multiple: P.p.directsMult }, starting_cash: r0(O.SC.startCash || 0) }); }
      case 'current_plan': { const a = O.SC.alloc || {};
        return res({ new_money_by_year: Object.fromEntries(Object.entries(a).filter(([, v]) => (v.fi || 0) + (v.funds || 0) + (v.directs || 0) > 0)), preset: O.SC.preset, starting_cash: r0(O.SC.startCash || 0),
          assumptions: { fundsIP: O.SC.p.fundsIP, fundsGrowth: O.SC.p.fundsGrowth, directsHold: O.SC.p.directsHold, directsMult: O.SC.p.directsMult ?? 1.5 },
          settings: { case: O.SET.scenario, horizon: O.SET.horizon, years: yrs, sofr: O.SET.sofr, sofrDelta: O.SET.sofrDelta, lossBps: O.SET.lossBps, directsMult_pct_of_model: Math.round(O.SET.directsMult * 100), directsBear: O.SET.directsBear } }, ['the Scenarios page']); }
      case 'baseline_2025': return res(O.baseline2025(O.M), ['2025 budget given by the team; items from the models']);
      case 'portfolio_breakdown': return res(breakdown(inp.bucket || 'all'), [MODEL_SRC]);
      case 'performance_rank': return res(rank(inp.by, inp.bucket || 'funds', inp.n, inp.min_age));
      case 'concentration': return res(concentration());
      case 'cash_drag': return res(cashDrag(), [MODEL_SRC, 'Source of numbers']);
      case 'writeoffs_and_flags': return res(flags(), [MODEL_SRC, 'meeting decisions (decisions.js)']);
      case 'scenario_compare': return res({ results: compareAllocs(inp.allocs) });
      default: {
        const raw = name === 'set_scenario_allocation' ? { kind: 'alloc', year: inp.year, bucket: inp.bucket, value: inp.amount }
          : name === 'set_scenario_param' ? { kind: 'param', name: inp.name, value: inp.value }
          : name === 'set_setting' ? { kind: 'setting', name: inp.name, value: inp.value }
          : name === 'set_fund_fact' ? { kind: 'fund', code: inp.code, field: inp.field, value: inp.value }
          : { kind: 'direct', company: inp.company, investment: inp.investment || '', field: inp.field, value: inp.value };
        const ch = prepare(raw);
        if (ch.error) return { error: ch.error };
        if (!canWrite()) return { error: 'The site cannot apply changes from the chat yet (app.js needs updating). Tell the person to make this change on the page instead.' };
        proposals.push(ch);
        return res({ status: 'proposed, not applied', change: ch.rows.map(r => `${r.label}: ${r.from} -> ${r.to}`), effect_if_applied: effectLines(simulate([ch])),
          note: 'The person sees a confirmation card and must click Apply. Nothing has changed yet.' }, [], 'proposed');
      }
    }
  }
  async function readSSE(body, cb) {
    const rd = body.getReader(), dec = new TextDecoder(); let buf = '';
    for (;;) {
      const { value, done } = await rd.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      let k;
      while ((k = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, k); buf = buf.slice(k + 2);
        let ev = 'message', data = '';
        block.split('\n').forEach(l => { if (l.startsWith('event:')) ev = l.slice(6).trim(); else if (l.startsWith('data:')) data += l.slice(5).trim(); });
        if (data) cb(ev, JSON.parse(data));
      }
    }
  }
  async function claudeAsk(q, view) {
    const start = conv.length, notes = chatNotes.splice(0);
    conv.push({ role: 'user', content: notes.length ? [...notes.map(t => ({ type: 'text', text: t })), { type: 'text', text: q }] : q });
    const used = [];
    const addSrc = s => (s || []).forEach(x => { if (x && !used.includes(x)) used.push(x); });
    try {
      for (let hop = 0; hop < 16; hop++) {
        const res = await fetch('/api/claude', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: conv, context: ctxText(), cid }), signal: ctrl.signal });
        if (res.status === 401) { location.href = '/login.html'; return; }
        if (!res.ok || !res.body) throw new Error(`The server answered ${res.status}. If it was just updated, it may need a restart.`);
        let pending = null, done = null;
        await readSSE(res.body, (ev, d) => {
          if (ev === 'text') view.text(d.text);
          else if (ev === 'thinking') view.thinking(d.text);
          else if (ev === 'tool') view.tool(d.id, d.name, d.input);
          else if (ev === 'tool_done') { view.toolDone(d); addSrc(d.sources); }
          else if (ev === 'append') conv.push(d.message);
          else if (ev === 'client_tools') pending = d;
          else if (ev === 'done') done = d;
          else if (ev === 'error') throw Object.assign(new Error(d.message), { code: d.code });
        });
        if (pending) {
          fresh();
          const out = {}, proposals = [];
          for (const u of pending.uses) {
            let r; try { r = await runClientTool(u.name, u.input, proposals); } catch (e) { r = { error: e.message }; }
            out[u.id] = r; view.toolDone({ id: u.id, name: u.name, summary: r.summary, error: r.error }); addSrc(r.sources);
          }
          const byId = {}; pending.results.forEach(r => { byId[r.tool_use_id] = r; });
          conv.push({ role: 'user', content: pending.order.map(id => byId[id] || (out[id].error
            ? { type: 'tool_result', tool_use_id: id, content: out[id].error, is_error: true }
            : { type: 'tool_result', tool_use_id: id, content: JSON.stringify(out[id].content) })) });
          if (proposals.length) view.card(proposals);
          view.breakText();
          continue;
        }
        if (!done) throw new Error('The answer was cut off. Try again.');
        view.finish(done, used);
        return true;
      }
      throw new Error('That took too many steps. Try a narrower question.');
    } catch (e) {
      conv.length = start;
      chatNotes.unshift(...notes);
      if (e.name === 'AbortError') { view.stopped(); return true; }
      if (e.code === 'no_key') { status.claude = false; paintStatus(); return false; }

      if (/rejected|not allowed|api key/i.test(e.message || '')) { status.claude = false; status.claudeError = e.message; paintStatus(); }
      return false;
    }
  }

  function followUp(q) {
    if (!lastQ || q.length > 70) return null;
    const s = lower(q).trim(), ys = yearsIn(q);
    if (!(ys.length || /^(and|what about|how about|same for|same but|and for|for|in|what if)\b/.test(s))) return null;
    let q2;
    if (ys.length && yearsIn(lastQ).length) q2 = lastQ.replace(YEAR_RE, () => String(ys[0]));
    else q2 = lastQ.replace(/[?.!]\s*$/, '') + ' ' + q.replace(/^(and|what about|how about|same for|same but|and for)\s+/i, '');
    if (ys.length && !yearsIn(lastQ).length) q2 = lastQ.replace(/\s*\b(today|right now|now|currently|at the moment|so far)\b/gi, '').replace(/[?.!]\s*$/, '') + ` in ${ys[0]}?`;
    const a = route(q2);
    return a ? Object.assign({}, a, { html: `<p class="small muted">Reading that as: “${esc(q2)}”</p>` + a.html }) : null;
  }
  const NAMED = q => findFund(q) || findCompany(q) || findFI(q) || findManager(q);

  function personal(a) {
    if (!a || !a.html || a.personal) return a;
    const box = document.createElement('div'); box.innerHTML = a.html;
    const first = box.querySelector('p');
    const name = profile && profile.first;
    if (first && name && !first.textContent.trim().startsWith(name)) {
      const t = first.innerHTML.trim();
      first.innerHTML = `${esc(name)}, ${/^(The|In|At|On|That|This|These|There|It|Its|Net|Fixed|Yes|No|Not|Here|We|Our|If|By|For|From|Over|Each|Every|All|Cash|Money|Putting|Investing|Funds?|Directs?|Between|After|Before|Since|With|As|To|A|An|One|Nothing|Most|Some|About|Just|Changed|Undone|Done|Got|OK|Sorry)\b/.test(first.textContent.trim()) ? t.charAt(0).toLowerCase() + t.slice(1) : t}`;
    }
    const src = [...box.querySelectorAll('.oc-src')], read = box.querySelector('.oc-read');
    src.forEach(n => n.remove()); if (read) read.remove();
    let rest = [...box.childNodes].filter(n => n !== first && !(n.nodeType === 3 && !n.textContent.trim()));

    if (first && /:\s*$/.test(first.textContent) && rest[0] && rest[0].nodeType === 1) rest = rest.slice(1);
    if (first && rest.length && !box.querySelector('canvas, .oc-card, button') && box.textContent.length - first.textContent.length > 140) {
      const det = document.createElement('details'); det.className = 'oc-more';
      det.innerHTML = '<summary>More</summary>';
      rest.forEach(n => det.appendChild(n));
      box.appendChild(det);
    }
    src.forEach(n => box.appendChild(n));
    if (read) box.insertBefore(read, box.firstChild);
    return Object.assign({}, a, { html: box.innerHTML, personal: true });
  }

  const VER_Q = /\b(version|versions|update|updates|change|changes|edit|edits|save|saves|saved)\b/i;
  const VER_ASK = /\b(summar\w*|recap|what (did|has|have)|show|list|last|latest|recent)\b/i;
  const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  function parseVerQ(q) {
    if (!VER_Q.test(q) || !VER_ASK.test(q) || !(window.CFVersions && window.CFVersions.history)) return null;
    const m = q.match(/\b(?:last|latest|recent)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i);
    const n = m ? (+m[1] || NUMW[m[1].toLowerCase()]) : 5;
    const p = q.match(/\b(?:from|by|of|for)\s+([A-Za-z][\w.'-]*)(?:'s)?/i) || q.match(/\b([A-Z][a-z]+)'s\s+(?:last|latest|recent|changes|updates|versions|edits)/);
    let person = p ? p[1] : null;
    if (person && /^(the|last|latest|recent|everyone|all|anyone|today|this|me|my|funds?|directs?|versions?|changes?|updates?)$/i.test(person)) person = /^(me|my)$/i.test(person) ? (ME_NAME() || null) : null;
    return { n, person };
  }
  async function ansVersions(o) {
    const h = await window.CFVersions.history(o), M = window.CFVersions.money;
    const who = o.person ? esc(o.person[0].toUpperCase() + o.person.slice(1)) : 'everyone';
    if (!h.found) return { html: `<p>I couldn't find any saves by ${who}. People with saves: ${Object.keys(h.people).map(esc).join(', ') || 'none yet'}.</p>` };
    const all = h.versions.flatMap(v => v.changes), areas = {};
    all.forEach(c => { const a = c.p.split(' › ')[0] || 'Other'; areas[a] = (areas[a] || 0) + 1; });
    const net = h.versions.reduce((t, v) => t + (v.net_cash_change || 0), 0), yr = h.versions[0].net_cash_year;
    const head = `<p><b>${who === 'everyone' ? 'The last' : who + '’s last'} ${h.found} save${h.found === 1 ? '' : 's'}</b> changed ${all.length} number${all.length === 1 ? '' : 's'}` +
      (all.length ? ` (${Object.entries(areas).sort((a, b) => b[1] - a[1]).map(([a, n]) => `${n} in ${esc(a)}`).join(', ')})` : '') +
      (Math.abs(net) >= 1 ? `, moving net cash in ${yr} by <b>${net > 0 ? '+' : ''}${M(net)}</b>` : '') + '.</p>';
    const rows = h.versions.map(v => `<li><b>${esc(v.when)}</b>${who === 'everyone' ? ' · ' + esc(v.by) : ''}: ` +
      (v.changes.length ? v.changes.slice(0, 3).map(c => `${esc(c.p)} ${esc(c.f)} → ${esc(c.t)}`).join('; ') + (v.changes.length > 3 ? ` (+${v.changes.length - 3} more)` : '') : 'no numbers changed') +
      (v.net_cash_change ? ` <span class="${v.net_cash_change < 0 ? 'down' : 'up'}">${v.net_cash_change > 0 ? '+' : ''}${M(v.net_cash_change)}</span>` : '') + '</li>').join('');
    return { html: head + `<ul>${rows}</ul>` + srcLine('Version history (Versions button): every save compared with the one before it.') };
  }

  const TYPO = [[/\bfin(e|n)?d\s+income\b/g, 'fixed income'], [/\bfix(e)?d?\s*incom(e)?\b/g, 'fixed income'], [/\bfixed\s+icome\b/g, 'fixed income'],
    [/\bmon(e)?y\b/g, 'money'], [/\bmoeny\b/g, 'money'], [/\bcahs\b|\bcsah\b/g, 'cash'], [/\bfunsd?\b/g, 'funds'], [/\bdirect(s)? invest(ment)?s?\b/g, 'directs'],
    [/\b(\d+(?:\.\d+)?)\s*(mil|mill|mln)\b/g, '$1 million'], [/\b(\d+(?:\.\d+)?)\s*(bil|bln)\b/g, '$1 billion'], [/\bcapitol\b/g, 'capital'], [/\bscenerio/g, 'scenario']];
  const NUMWORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20 };
  function normalize(q) {
    let t = q.replace(/[’']/g, "'");
    const lo = t.toLowerCase(); let s2 = lo;
    TYPO.forEach(([re, to]) => { s2 = s2.replace(re, to); });
    const now = new Date().getFullYear();
    s2 = s2.replace(/\b(in |for |by )?(this|the current) year\b/g, (m, p) => (p || 'in ') + now).replace(/\b(in |for |by )?(the )?year after next\b/g, (m, p) => (p || 'in ') + (now + 2)).replace(/\b(in |for |by )?next year\b/g, (m, p) => (p || 'in ') + (now + 1))
      .replace(/\b(in|after|within)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty)\s+years?('s)?(\s+time)?\b/g, (m, w, n) => `in ${now + (+n || NUMWORD[n])}`)
      .replace(/\b(by\s+)?(the\s+)?end of (the|this) decade\b/g, 'in 2030');
    return s2 === lo ? q : s2;
  }
  const MONEYQ = /(cash|money|net|balance|have|available|worth|spend|invest|left|budget|afford|liquid)/;
  function outOfRange(q) {
    const s = lower(q), ys = yearsIn(q);
    if (!ys.length || !MONEYQ.test(s) || NAMED(q)) return null;
    const first = O.E.ANCHOR + 1, last = O.E.ANCHOR + 25;
    const past = ys.filter(y => y < first || (y === first && /(start|beginning|begin|january|jan\b|first half|h1)/.test(s)));
    const far = ys.filter(y => y > last);
    if (past.length && !/(invest|spent|put|deploy|budget|baseline|went|allocat)/.test(s)) {
      const now = ansCashNow(), st = O.cashPlan(O.M, O.SET, O.SC).start;
      return { html: `<p>I don't have a cash balance for <b>${past.includes(first) ? 'the start of ' + first : past.join(', ')}</b>: the models start on 30 June ${first}, the last close in the back-office book. The earliest figure is net cash on that date, <b>${fmt(st)}</b>.</p>` + now.html +
        `<p class="small muted">For what went out the door in ${O.E.ANCHOR}, ask "what did we invest in ${O.E.ANCHOR}?".</p>`, after: now.after };
    }
    if (far.length) {
      const a = ansYearCash(last, s), P = O.cashPlan(O.M, setFor(last), O.SC), v = P.cum[P.yrs.indexOf(last)];
      return Object.assign({}, a, { html: `<p>The models run to <b>${last}</b>, so I can't give a figure for ${far.join(', ')}. The furthest I can go is the end of ${last}: <b>${fmt(v)}</b>, but treat that as an upper bound. By then every fund has paid out and the last company has exited, so almost all of it is fixed income compounding at ${(P.rate * 100).toFixed(2)}% with nothing spent.</p>` + a.html.replace(/<p>Net cash at the end of[\s\S]*?<\/p>/, '') });
    }
    return null;
  }

  const PEOPLE = '(?:Dana(?: Whitfield)?|Marcus(?: Reyes)?|Leo(?: Park)?|Alex(?: Moreno)?|Nina)';
  const ASKS_PEOPLE = new RegExp(`\\b(who|whom|whose|name[sd]?|person|people|staff|team|contact|email|${PEOPLE.replace(/\(\?:| [A-Z][a-z]+\)\?/g, '').replace(/[()?]/g, '')})\\b`, 'i');
  function scrubNames(html) {
    const P = PEOPLE;
    return html
      .replace(new RegExp(`\\s*\\((?:[^()]*?\\b${P}\\b[^()]*?)\\)`, 'g'), '')
      .replace(new RegExp(`\\b${P}(?:,\\s*${P})*\\s+(?:and|&)\\s+${P}\\b`, 'g'), 'the team')
      .replace(new RegExp(`\\b${P}'s\\s+(10\\+ year )?rule`, 'g'), 'the 10+ year rule')
      .replace(new RegExp(`\\b${P}'s\\b`, 'g'), "the team's")
      .replace(new RegExp(`\\b(?:by|from|with|per|asked by|set by|confirmed by)\\s+${P}\\b`, 'g'), m => m.split(/\s+/)[0] + ' the team')
      .replace(new RegExp(`\\b${P}\\b`, 'g'), 'the team');
  }
  async function quickAnswer(q0) {
    const a0 = await quickAnswer0(q0);
    return a0 && a0.html && !a0.site && !ASKS_PEOPLE.test(q0) ? Object.assign({}, a0, { html: scrubNames(a0.html) }) : a0;
  }
  async function quickAnswer0(q0) {
    const q = normalize(q0), shown = q !== q0 ? `<div class="small muted oc-read" style="margin-bottom:6px">Reading that as: \u201c${esc(q)}\u201d</div>` : '';
    const a = await quickAnswer1(q);
    return a && shown && !a.site ? Object.assign({}, a, { html: shown + a.html }) : a;
  }
  async function quickAnswer1(q) {
    const oor = outOfRange(q); if (oor) return oor;
    const vq = parseVerQ(q); if (vq) return ansVersions(vq);
    if (/changed? (today|in the (funds )?numbers today)|what changed/i.test(q)) return ansChangesToday();
    if (/(data )?flags?\b.*(open|any)|open (data )?flags|data (quality|issues|gaps)|what needs fixing|what('s| is) (broken|wrong with the data)/i.test(q)) {
      const f = flags();
      return { html: `<p>${f.flags.length} things to check in the data, plus ${f.written_off_directs.length} written-off direct rounds and ${f.written_down_funds.length} written-down funds:</p><ul>${f.flags.filter(x => x.kind !== 'info').map(x => `<li><b>${esc(x.kind)}:</b> ${esc(x.what)}</li>`).join('')}</ul>`
        + srcLine('Live models and the meeting decisions log (decisions.js).') };
    }
    if (INSIGHT_Q.test(q) && !NAMED(q)) return ansInsights();
    const [site, docs] = await Promise.all([SITE_Q.test(q) ? ansSite(q) : null, findInFiles(q)]);
    let a = site || route(q) || followUp(q) || await ansSite(q);
    if (!a && /(return|perform|irr|tvpi|dpi|multiple|strategy|risk|improve|better|worse|wrong)/i.test(q)) a = ansInsights();
    if (!a) return docsAnswer(docs);
    return a.site ? a : withFiles(a, docs);
  }

  const CE_PAGES = [['fixed income', 'fi'], ['consolidated', 'overview'], ['overview', 'overview'], ['scenarios', 'scen'], ['scenario', 'scen'],
    ['funds', 'funds'], ['fund', 'funds'], ['directs', 'directs'], ['direct', 'directs'], ['update', 'update'], ['fi', 'fi']];
  const CE_LABEL = { overview: 'Consolidated', funds: 'Funds', directs: 'Directs', fi: 'Fixed Income', scen: 'Scenarios', update: 'Update' };
  const CE_NUM = String.raw`-?\$?\s*\d[\d,]*(?:\.\d+)?\s*(?:mm|m|million|k|thousand|bn|b|billion|%|x)?`;
  function ceNum(t) {
    const m = String(t).toLowerCase().replace(/\s+/g, '').match(/^(-?)\$?([\d,]*\.?\d+)(mm|m|million|k|thousand|bn|b|billion|%|x)?$/); if (!m) return null;
    let v = parseFloat(m[2].replace(/,/g, '')) * (m[1] ? -1 : 1), u = m[3] || '';
    if (/^(m|mm|million)$/.test(u)) v *= 1e6; else if (/^(k|thousand)$/.test(u)) v *= 1e3; else if (/^(b|bn|billion)$/.test(u)) v *= 1e9;
    return v;
  }
  function parseCellEdit(q) {
    const s = lower(q).replace(/[’']/g, "'");
    if (!/\b(change|set|update|make|edit|replace|correct|fix|put)\b/.test(s)) return null;
    const m = s.match(new RegExp(`(?:from\\s+)?(${CE_NUM})\\s+(?:to|into|->|→)\\s+(${CE_NUM})`));
    if (!m) return null;
    const from = ceNum(m[1]), to = ceNum(m[2]); if (from == null || to == null) return null;
    const pg = CE_PAGES.find(([w]) => new RegExp(`\\b${w}\\b(?!\\s+col)`).test(s.replace(m[0], ' ')));
    const cm = s.match(/(?:under|in|for|on)\s+(?:the\s+)?["“]?([a-z0-9 .%()\-/]+?)["”]?\s+col(?:umn)?s?\b/) || s.match(/\bcol(?:umn)?\s+["“]?([a-z0-9 .%()\-/]+?)["”]?(?:\s+(?:in|on|for|under|of|row)\b|[?.!]?$)/);
    const rm = s.match(/(?:for|in|on)\s+(?:the\s+)?["“]?([a-z0-9 .&'\-]+?)["”]?\s+row\b/) || s.match(/\brow\s+(?:for\s+)?["“]?([a-z0-9 .&'\-]+?)["”]?(?:\s+(?:in|on|under|of|col)\b|[?.!]?$)/);
    const yr = (s.replace(m[0], ' ').match(/\b(20[2-5]\d)\b/) || [])[1];
    const tail = t => t.split(/\b(?:under|in|for|on|of)\s+(?:the\s+)?/).pop().replace(/^(?:the\s+)/, '').trim();
    return { from, to, toTxt: m[2].trim(), page: pg ? pg[1] : null, col: cm ? tail(cm[1]) : null, row: rm ? tail(rm[1]) : (yr || null) };
  }
  function ceCells(page) {
    const secs = page ? [document.getElementById('p-' + page)].filter(Boolean) : [...document.querySelectorAll('section.page')];
    const out = [];
    secs.forEach(sec => sec.querySelectorAll('input').forEach(inp => {
      if (inp.type === 'checkbox' || inp.type === 'radio' || inp.type === 'file' || inp.type === 'hidden' || inp.disabled || inp.readOnly) return;
      const v = ceNum(inp.value); if (v == null) return;
      const td = inp.closest('td, th'), tr = inp.closest('tr'), tb = inp.closest('table');
      let col = '', row = '';
      if (td && tr && tb) {
        const hr = tb.tHead && tb.tHead.rows.length ? tb.tHead.rows[tb.tHead.rows.length - 1] : null;
        let idx = 0; for (const c of tr.cells) { if (c === td) break; idx += c.colSpan || 1; }
        if (hr) { let k = 0; for (const c of hr.cells) { if (idx < k + (c.colSpan || 1)) { col = c.innerText.trim(); break; } k += c.colSpan || 1; } }
        if (tr.cells[0] && tr.cells[0] !== td) { const c0 = tr.cells[0].cloneNode(true); c0.querySelectorAll('.badge').forEach(b => b.remove()); row = (c0.innerText || c0.textContent).trim().split('\n')[0]; }
      } else {
        const lab = inp.closest('label, .field, div'); const sp = lab && lab.parentElement && lab.parentElement.querySelector('span');
        col = (inp.closest('.row') && inp.closest('.row').querySelector('span') || sp || {}).innerText || inp.placeholder || inp.name || '';
        const card = inp.closest('.fu-detail, details, .card'); row = card ? ((card.querySelector('b, h3, summary') || {}).innerText || '').trim() : '';
      }
      out.push({ inp, v, col: col.replace(/\s+/g, ' '), row: row.replace(/\s+/g, ' ').slice(0, 80), page: sec.id.slice(2) });
    }));
    return out;
  }
  const ceHas = (hay, needle) => { const h = lower(hay); return lower(needle).split(/\s+/).filter(w => w.length > 1).every(w => h.includes(w)); };
  const ceSame = (a, b) => Math.abs(a - b) <= Math.max(0.005, Math.abs(b) * 0.0005) || Math.abs(a - b) < 1 && Math.abs(b) >= 100;
  function ceFmt(inp, v) { return /money-in/.test(inp.className) || Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US') : String(+v.toFixed(4)); }
  function ceApply(c, to) {
    const old = c.inp.value, nv = ceFmt(c.inp, to);
    c.inp.value = nv; c.inp.dispatchEvent(new Event('input', { bubbles: true })); c.inp.dispatchEvent(new Event('change', { bubbles: true }));
    return { old, nv };
  }
  const ceTick = () => new Promise(r => setTimeout(r, 150));
  const ceCur = () => ((document.querySelector('section.page.on') || {}).id || 'p-overview').slice(2);
  function ceFind(ce, page) {
    const all = ceCells(page);
    let hits = all.filter(c => ceSame(c.v, ce.from));
    if (ce.col) hits = hits.filter(c => ceHas(c.col, ce.col));
    if (ce.row) hits = hits.filter(c => ceHas(c.row, ce.row));
    return { all, hits };
  }
  async function cellEdit(ce) {

    const start = ceCur(), go = p => { if (ceCur() !== p && window.OCC && OCC.go) OCC.go(p); };
    let all, hits;
    if (ce.page) { go(ce.page); await ceTick(); ({ all, hits } = ceFind(ce, ce.page)); }
    else {
      ({ all, hits } = ceFind(ce, start));
      for (const p of ['scen', 'directs', 'funds', 'fi', 'update', 'overview']) { if (hits.length || p === start) continue; go(p); await ceTick(); const r = ceFind(ce, p); if (r.hits.length) { all = r.all; hits = r.hits; } }
      if (!hits.length) go(start); else go(hits[0].page);
    }
    document.querySelectorAll('.oc-ce-hl').forEach(x => { x.classList.remove('oc-ce-hl'); x.style.outline = ''; });
    hits.slice(0, 8).forEach(c => { c.inp.classList.add('oc-ce-hl'); c.inp.style.outline = '3px solid var(--gold, #B08B4F)'; });
    if (hits[0]) hits[0].inp.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const where = `${ce.page ? 'on the <b>' + CE_LABEL[ce.page] + '</b> page' : 'on any page'}${ce.col ? ` under <b>${esc(ce.col)}</b>` : ''}${ce.row ? ` in the <b>${esc(ce.row)}</b> row` : ''}`;
    if (!hits.length) {
      const cols = [...new Set(all.map(c => c.col).filter(Boolean))].slice(0, 8);
      say(`<p>I couldn't find a box you can type in that shows <b>${full(ce.from)}</b> ${where}, so I haven't changed anything.</p>` +
        `<p class="small">Numbers the site works out (totals, net cash, fixed income) can't be typed over: change the input that drives them. ${cols.length ? `Boxes you can edit ${ce.page ? 'here' : ''}: ${cols.map(esc).join(', ')}.` : ''} Check the number as it shows on the page, then try again, e.g. "change 25,000 to 30,000 on Directs under Bear in the Quillmark row".</p>`);
      return;
    }
    const d = say(hits.length === 1
      ? `<p>Just to check this is what you meant:</p>`
      : `<p>${hits.length} boxes show <b>${full(ce.from)}</b> ${where}. Which one should become <b>${esc(ce.toTxt)}</b>?</p>`);
    const list = document.createElement('div');
    hits.slice(0, 8).forEach(c => {
      const box = document.createElement('div'); box.className = 'oc-card';
      box.onmouseenter = () => { if (document.body.contains(c.inp)) c.inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); }; box.style.cssText = 'border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin:6px 0';
      const nv = ceFmt(c.inp, ce.to);
      box.innerHTML = `<div><b>${esc(CE_LABEL[c.page] || c.page)}</b>${c.row ? ' › ' + esc(c.row) : ''}${c.col ? ' › ' + esc(c.col) : ''}</div>
        <div style="margin:4px 0">${esc(c.inp.value)} → <b>${esc(nv)}</b></div>
        <button class="btn primary small" data-a="ok">Yes, change it</button> <button class="btn small" data-a="no">${hits.length === 1 ? 'No' : 'Not this one'}</button>`;
      box.querySelector('[data-a=no]').onclick = () => { c.inp.style.outline = ''; box.remove(); if (!list.querySelector('.oc-card')) say('<p>OK, nothing changed.</p>'); };
      box.querySelector('[data-a=ok]').onclick = () => {
        if (!document.body.contains(c.inp)) { say('<p>That box has been redrawn since I found it (the page refreshed). Ask again and I\u2019ll find it fresh.</p>'); return; }
        const r = ceApply(c, ce.to);
        document.querySelectorAll('.oc-ce-hl').forEach(x => { x.classList.remove('oc-ce-hl'); x.style.outline = ''; });
        list.querySelectorAll('button').forEach(b => b.disabled = true);
        const done = say(`<p><b>Changed.</b> ${esc(CE_LABEL[c.page] || c.page)}${c.row ? ' › ' + esc(c.row) : ''}${c.col ? ' › ' + esc(c.col) : ''}: ${esc(r.old)} → <b>${esc(r.nv)}</b>. It's saved for everyone and logged under your name in Versions.</p>`);
        const u = document.createElement('button'); u.className = 'btn small'; u.textContent = 'Undo';
        u.onclick = async () => { if (ceCur() !== c.page && window.OCC && OCC.go) { OCC.go(c.page); await ceTick(); } const fresh = ceCells(c.page).find(x => x.col === c.col && (!c.row || ceHas(x.row, c.row)) && ceSame(x.v, ce.to)); if (!fresh) { say('<p>I can\u2019t find that box any more; use Versions to restore.</p>'); return; } ceApply(fresh, ceNum(r.old)); u.disabled = true; say(`<p>Undone: back to ${esc(r.old)}.</p>`); };
        done.body.appendChild(u);
      };
      list.appendChild(box);
    });
    d.body.appendChild(list);
    if (hits.length > 8) d.body.insertAdjacentHTML('beforeend', `<p class="small muted">and ${hits.length - 8} more: name the column or the row to narrow it down.</p>`);
  }

  async function ask(q) {
    q = (q || '').trim(); if (!q || busy) return;
    $('#ocMenu').hidden = true;
    if (!booted) await boot();
    ta.value = ''; ta.style.height = 'auto';
    $('#ocSugg').style.display = 'none';
    bubble('u', esc(q));
    stick = true;
    fresh();
    profilePost({ action: 'topic', text: q });

    let m;
    if ((m = q.match(REMEMBER)) && !/^remember (what|when|how|who|the)\b/i.test(q)) {
      const r = await profilePost({ action: 'remember', note: m[1] });
      if (r.profile) profile = Object.assign(profile || {}, r.profile);
      chatNotes.push(`(Site note: ${ME_NAME()} asked the assistant to remember: ${m[1]})`);
      say(`<p>${r.saved ? 'Got it, I’ll remember that: ' + esc(m[1]) : esc(r.message || r.error || 'I could not save that.')}</p>` + (r.saved ? srcLine('Saved to your profile on this site (work context only). Say "what do you know about me" to see or clear it.') : ''));
      return;
    }
    if (ABOUT_ME.test(q)) { await loadProfile(); const d = say(profileHtml()); profileButtons(d.body); return; }
    if (FORGET.test(q)) { const r = await profilePost({ action: 'clear', what: /topic|history/i.test(q) ? 'topics' : /note/i.test(q) ? 'notes' : 'all' }); if (r.profile) profile = Object.assign(profile || {}, r.profile); say('<p>Done, I’ve cleared that from your profile.</p>'); return; }
    if (/^\s*(undo|undo (that|the last change|it)|revert (that|it|the last change))\s*[.!]?\s*$/i.test(q)) {
      if (!lastApplied) { say('<p>There is no chat change to undo.</p>'); return; }
      const eff = undoLast(null); say(`<p><b>Undone.</b> ${eff.map(esc).join('. ')}.</p>` + srcLine('Logged on the Update page.')); return;
    }
    { const ce = parseCellEdit(q), c0 = ce && parseCommand(q);
      if (ce && (ce.page || ce.col || ce.row || !c0 || c0.error)) { cellEdit(ce); lastQ = q; fresh(); scrollEnd(); return; } }
    setBusy(true); ctrl = new AbortController();
    try {
      if (useClaude()) {
        const view = streamView();
        const handled = await claudeAsk(q, view);
        if (handled) return;
        view.remove();
      }
      const cmd = parseCommand(q);
      if (cmd && cmd.error) { say(`<p>${esc(cmd.error)}</p>`); return; }
      if (cmd && cmd.changes) {
        const prepared = cmd.changes.map(prepare), bad = prepared.find(c => c.error);
        if (bad) { say(`<p>${esc(bad.error)}</p>`); return; }
        const d = say(`<p>Here's the change. Nothing is saved until you click <b>Apply</b>.</p>`);
        changeCard(d.body, prepared);
        return;
      }
      const wait = say('<div class="oc-dots"><span></span><span></span><span></span></div>');
      let a;
      try { a = personal(await quickAnswer(q)); } catch (e) { a = { html: `<p>Something went wrong: ${esc(e.message)}</p>` }; }
      wait.remove();
      say(a.html, a.after);
      lastQ = q;
    } finally { setBusy(false); ctrl = null; fresh(); scrollEnd(); }
  }
  window.Assistant = { ask, route, parseAllocation, parseCommand, findFund, findCompany, findFI, open, md, prepare, insights: ansInsights, newChat };
  refreshStatus();
})();
