(function () {
  const KEY = 'cashflow-sample-v1';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const clone = o => JSON.parse(JSON.stringify(o));
  const B = window.BASELINE;

  const TBC = { TMF3: [500000, 151831, 151831], PCO3: [2000000, 602473, 602473], RLV1: [500000, 149717, 149717], AAF3: [500000, 0, 0],
    MGV2: [300000, 24566, 24566], PMV2: [500000, 56213, 56213], ASG3: [978913, 0, 0], HVS2: [1000000, 0, 0] };
  function applyTBC(funds) {
    for (const f of funds) { const t = TBC[f.code]; if (!t) continue;
      f.facts.commitment = t[0]; f.facts.paidIn = t[1]; f.facts.uncalled = t[0] - t[1]; f.facts.navIn = t[2];
      f.anchorNAV = E.ANCHOR - f.facts.vintage < f.facts.young ? t[1] : t[2];
      if (f.code === 'HVS2') f.status = 'active';

      const cs = window.BACKOFFICE_SYNC && window.BACKOFFICE_SYNC.funds.find(x => x.code === f.code);
      if (cs && cs.set && cs.set.paidIn > f.facts.paidIn) { f.facts.paidIn = cs.set.paidIn; f.facts.uncalled = Math.max(0, f.facts.commitment - f.facts.paidIn);
        if (E.ANCHOR - f.facts.vintage < f.facts.young) f.anchorNAV = f.facts.paidIn; } }
  }
  const E = window.Engine;

  const fmt = v => {
    if (v == null || isNaN(v)) return '';
    const a = Math.abs(v), s = v < 0 ? '-' : '';
    if (a >= 1e9) return `${s}$${(a / 1e9).toFixed(2)}B`;
    if (a >= 1e6) return `${s}$${(a / 1e6).toFixed(2)}M`;
    if (a >= 1e3) return `${s}$${(a / 1e3).toFixed(0)}K`;
    return `${s}$${a.toFixed(0)}`;
  };
  const full = v => v == null || isNaN(v) ? '' : (v < 0 ? '-$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-US');
  const pct = (v, d = 1) => v == null ? '' : `${(v * 100).toFixed(d)}%`;
  const mult = v => v == null || !isFinite(v) ? '' : `${v.toFixed(2)}x`;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fieldVal = (field, v) => v == null ? '' : typeof v === 'string' ? v
    : ['growth', 'yield'].includes(field) ? pct(v, 2) : ['statementYield', 'sofrAtStatement'].includes(field) ? `${v.toFixed(2)}%`
    : ['vintage', 'exit', 'life', 'bow', 'invPeriod'].includes(field) ? String(v) : full(v);

  const DEFAULTS = {
    asOf: B.built, targets: { funds: true, directs: true, fi: true }, scenario: 'base', horizon: 10,
    sofr: B.fi.sofr, sofrAsOf: B.fi.sofrAsOf, sofrDelta: 0, sofrHorizon: 4,
    lossBps: B.fi.baseLossBps, fiPrincipal: 'evergreen',
    growthMode: 'calibrated', growthUniform: 0.045, growthShift: 0.03,
    old10: { age: 10, paper: 0.5, losing: 0.25, endAge: 14 },
    navRoll: 'roll', directsBear: 'half', directsMult: 1, rollPast: true, view: 'net', accrual: true, fiCash: true,
  };

  const FUNDS_AS_TA = true;
  const FI_RATE_DEFAULT = 975000 / 12500000;

  const LOSS_CASE = { bear: 2, base: 1, bull: 0.6 };
  const lossFor = (set, sc) => Math.round((set.lossBps ?? 125) * (LOSS_CASE[sc] ?? 1));
  const CAT_HOLD = 10, DONE_2026_FUNDS = 1000000;

  const CAT_SEED = [{ name: 'Harbor Light Fund', date: '2026-01', deployed: 180000 }, { name: 'Riverbend Commons', date: '2026-01', deployed: 220000 }]
    .map(c => Object.assign(c, { exit: 2026 + CAT_HOLD, bear: 0, base: c.deployed / 2, up: c.deployed }));

  const DATA_AS_OF = 'June 30, 2026';
  const DATA_AS_OF_ISO = '2026-06-30';
  function freshModel() {
    const M = clone({ funds: B.funds, directs: B.directs, fi: B.fi });
    M.funds.forEach(f => { f.overrides = E.detectOverrides(f); });
    applyTBC(M.funds);
    applyDecisions(M, true);
    setCases(M.directs);
    M.catalytic = clone(CAT_SEED);
    return M;
  }

  const BUDGET_2025 = { fi: 8e6, funds: 5e6, directs: 3.5e6, source: 'investment committee, 2025 budget' };

  const CS = window.CASH_SHEET;

  const CY = window.BACKOFFICE_SYNC ? window.BACKOFFICE_SYNC.cash : null;
  const CASH_BASIS = CY
    ? { asOf: window.BACKOFFICE_SYNC.asOf, pool: CS.pool, out: CY.out, in: CY.in, avail: CY.avail, byYear: CS.byYear, sheetAvail: CS.avail, sheetAsOf: CS.asOf,

        byBucket: Object.assign({}, CS.byBucket, { funds: Object.assign({}, CS.byBucket.funds, { out: CS.byBucket.funds.out + CY.calls, in: CS.byBucket.funds.in + CY.received }) }),
        calls: CY.calls, received: CY.received,
        source: `the cash sheet (${CS.asOf}) $${(CS.avail / 1e6).toFixed(2)}M, rolled to the back-office book of ${window.BACKOFFICE_SYNC.asOf}: less $${(CY.calls / 1e6).toFixed(2)}M of fund calls, plus $${(CY.received / 1e6).toFixed(2)}M received` }
    : { asOf: CS.asOf, pool: CS.pool, out: CS.out, in: CS.in, avail: CS.avail, byBucket: CS.byBucket, byYear: CS.byYear,
        source: `the source of numbers (${CS.asOf}): $${(CS.pool / 1e6).toFixed(0)}M - $${(CS.out / 1e6).toFixed(2)}M paid out + $${(CS.in / 1e6).toFixed(2)}M received` };
  const SC_DEFAULT = { preset: 'zero', startCash: CASH_BASIS.avail, alloc: {},
    p: { fiIncomeLag: 1, fiPrincipalBack: false, fundsLife: 15, fundsBow: 8, fundsGrowth: 0.045, fundsIP: 3, fundsFirstCallLag: 0, directsHold: 7, directsMult: 1 } };
  let M, SET, LOG, SC, REV = 0, SAVED = null, ORIG_MIGRATED = 0; let TBC_MIGRATED = false;

  function serverState() {
    try {
      const x = new XMLHttpRequest();
      x.open('GET', '/api/state', false); x.send();
      if (x.status === 401) { location.href = '/login.html'; return null; }
      return x.status === 200 ? JSON.parse(x.responseText).state : null;
    } catch (e) { return null; }
  }
  function use(s) {
    M = s.M; SET = Object.assign({}, DEFAULTS, s.SET); LOG = s.LOG || []; SC = Object.assign(clone(SC_DEFAULT), s.SC || {});

    if (!SC.v20261006) { SC.p = Object.assign({}, SC.p, { directsMult: 1.5 }); SC.v20261006 = true; }

    if (!SC.v20261008cash) { SC.startCash = CASH_BASIS.avail; SC.v20261008cash = true; }

    if (!SC.v20261016cash) { SC.startCash = CASH_BASIS.avail; SC.v20261016cash = true; }

    if (!SET.v20261016accr) { SET.accrual = true; SET.v20261016accr = true; }

    if (!SET.v20261016fi) { SET.fiCash = true; SET.v20261016fi = true; }

    if (!SET.v20261024orig) {
      const keep = M.funds.map(f => f.code);
      M.funds = clone(B.funds); M.funds.forEach(f => { f.overrides = E.detectOverrides(f); });
      SC.startCash = CASH_BASIS.avail; SET.sofr = B.fi.sofr; SET.sofrAsOf = B.fi.sofrAsOf; SET.sofrDelta = 0;
      SET.directsBear = 'zero';
      SET.v20261024orig = true; ORIG_MIGRATED = keep.length;
    }

    if (!SET.v20261024live) { M.funds = clone(B.funds); M.funds.forEach(f => { f.overrides = E.detectOverrides(f); }); SET.v20261024live = true; ORIG_MIGRATED = M.funds.length; }
    if (!SET.v20261027tbc3) { M.funds = clone(B.funds); M.funds.forEach(f => { f.overrides = E.detectOverrides(f); }); applyTBC(M.funds); SET.v20261027tbc3 = true; TBC_MIGRATED = true; }

    if (!SET.v20261027bear) { SET.directsBear = 'half'; SET.v20261027bear = true; }

    if (!SET.v20261104cases) { setCases(M.directs); SET.v20261104cases = true; }
    if (!SET.v20261104jun30) { M.funds = clone(B.funds); M.funds.forEach(f => { f.overrides = E.detectOverrides(f); }); applyTBC(M.funds); SC.startCash = CASH_BASIS.avail; SET.v20261104jun30 = true; }

    if (!SET.v20261112old) { SET.old10 = { age: 10, paper: 0.5, losing: 0.25, endAge: 14 }; SET.v20261112old = true; }

    if (!SET.v20261112y14) { SET.old10 = Object.assign({}, SET.old10, { endAge: 14 }); delete SET.old10.spread; SET.v20261112y14 = true; }
    if (!M.catalytic) M.catalytic = clone(CAT_SEED);
    if (!SET.v20261104catbase) { M.catalytic.forEach(c => { if (!c.updated) c.base = c.deployed / 2; }); SET.v20261104catbase = true; }

    if (!SET.v20261029) {
      SET.fiCash = true;
      const lf = M.fi.funds.find(f => f.name === 'Baobab Opportunity Fund'); if (lf) lf.committed = 4000000;
      SC.p = Object.assign({}, SC.p, { directsMult: 1, fundsGrowth: 0.045 });
      SET.v20261029 = true;
    }
    if (!SET.v20261008) { SET.scenario = 'base'; if (SET.directsBear === 'zero') SET.directsBear = 'half'; SET.view = 'net'; SET.v20261008 = true; }
    REV = s.rev || 0; SAVED = s.saved_at ? { at: s.saved_at, by: s.saved_by } : SAVED;
  }
  function load() {
    let s = serverState(), fromBrowser = false;
    if (!s) { try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); fromBrowser = !!s; } catch (e) {   } }
    if (s && s.M) use(s);
    else { M = freshModel(); SET = clone(DEFAULTS); LOG = []; SC = clone(SC_DEFAULT); }
    if (ORIG_MIGRATED) LOG.push({ when: new Date().toLocaleString(), by: ME, what: `Matched the original sources: funds reset to the live TA Model sheet (${ORIG_MIGRATED} positions), full-year ${E.ANCHOR + 1}, starting cash ${fmt(CASH_BASIS.avail)} (source of numbers), SOFR ${B.fi.sofr}% as in the FI dashboard` });
    if (TBC_MIGRATED) LOG.push({ when: new Date().toLocaleString(), by: ME, what: 'Vintage 2024-2026 funds set to the To be Called list ($6,278,913 incl. HVS2 $1,000,000, with its NAV seed), 2023 funds unchanged' });
    if (applyDecisions(M) || fromBrowser || ORIG_MIGRATED || TBC_MIGRATED) save();
  }

  function applyDecisions(model, quiet) {
    model.decisions = model.decisions || [];
    let n = 0;
    for (const d of window.DECISIONS || []) {
      if (model.decisions.includes(d.id)) continue;
      const details = [];
      for (const a of d.directsAdd || []) {
        if (model.directs.some(x => x.company === a.company && x.investment === a.investment)) continue;
        model.directs.push(Object.assign({ decision: d.id }, a));
        details.push(`${a.company} ${a.investment}: added (deployed ${Math.round(a.deployed).toLocaleString()})`);
      }
      for (const c of d.directs || []) {
        const r = model.directs.find(x => x.company === c.company && x.investment === c.investment);
        if (!r) { details.push(`${c.company} ${c.investment}: not found, skipped`); continue; }
        for (const [k, v] of Object.entries(c.set)) { if (r[k] !== v) details.push(`${c.company} ${c.investment} ${k}: ${r[k] ?? 'blank'} to ${v}`); r[k] = v; }
        if (c.note) r.note = c.note;
        r.decision = d.id;
      }

      for (const c of FUNDS_AS_TA ? [] : d.funds || []) {
        const f = model.funds.find(x => x.code === c.code);
        if (!f) { details.push(`${c.code}: not found, skipped`); continue; }
        const fa = f.facts;
        const was = { paidIn: fa.paidIn || 0, dists: fa.dists || 0 };
        for (const [k, v] of Object.entries(c.set)) {
          if (fa[k] !== v) details.push(`${c.code} ${k}: ${fa[k] == null ? 'blank' : Math.round(fa[k]).toLocaleString()} to ${Math.round(v).toLocaleString()}`);
          fa[k] = v;
          if (k === 'paidIn' || k === 'commitment') fa.uncalled = Math.max(0, fa.commitment - fa.paidIn);
          if (k === 'paidIn' && E.ANCHOR - fa.vintage < fa.young) f.anchorNAV = fa.paidIn;
          if (k === 'navIn') f.anchorNAV = v;
        }

        if (c.roll && E.ANCHOR - fa.vintage >= fa.young && !('navIn' in c.set))
          f.anchorNAV = Math.max(0, f.anchorNAV + ((fa.paidIn || 0) - was.paidIn) - ((fa.dists || 0) - was.dists));
        if (c.note) f.note = c.note;
        (f.updated = f.updated || []).push({ field: Object.keys(c.set).join(', '), src: `Meeting decision ${d.date}`, at: d.date });
      }
      model.decisions.push(d.id); n++;
      if (!quiet && LOG) LOG.push({ when: new Date().toLocaleString(), by: ME, what: `Meeting decision (${d.date}): ${d.text}`, details });
    }
    return n;
  }
  function save() {
    REV = Math.max(REV + 1, Date.now());
    const body = JSON.stringify({ built: B.built, M, SET, LOG, SC, rev: REV });
    try { localStorage.setItem(KEY, body); } catch (e) {   }
    fetch('/api/state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: body.length < 60000 })
      .then(r => r.status === 401 ? (location.href = '/login.html') : r.json())
      .then(j => { if (j && j.saved_at) { SAVED = { at: j.saved_at, by: j.saved_by }; savedLabel(); } })
      .catch(() => toast('Saved in this browser only: the server did not answer'));
  }
  function savedLabel() {
    const el = document.getElementById('savedLabel');
    if (el) el.textContent = SAVED ? `Saved ${SAVED.at.replace('T', ' ').slice(0, 16)}${SAVED.by ? ' by ' + SAVED.by : ''}` : '';
  }
  let ME = null;
  fetch('/api/me').then(r => r.json()).then(j => { ME = j.user; const u = document.getElementById('meLabel'); if (u) u.textContent = ME || ''; }).catch(() => {});
  function addLog(entry) { LOG.push(Object.assign({ when: new Date().toLocaleString(), by: ME }, entry)); }
  load();

  function stubYear() {

    const d = new Date((CASH_BASIS.asOf || '') + 'T12:00:00');
    if (isNaN(d) || d.getFullYear() !== E.ANCHOR + 1) return 1;
    const start = new Date(d.getFullYear(), 0, 1), end = new Date(d.getFullYear() + 1, 0, 1);
    return Math.round((end - d) / (end - start) * 1000) / 1000;
  }

  const ACCR = window.ACCRUAL || { rows: [] };
  const ACCR_MAP = Object.fromEntries(ACCR.rows.filter(a => a.interest).map(a => [a.company + '|' + a.investment, a.interest]));
  const FUNDS_SHIFT = 0.03;
  function years(set) { return Array.from({ length: set.horizon }, (_, i) => E.ANCHOR + 1 + i); }
  function setCases(rows) {
    rows.forEach(r => {
      if (r.status !== 'Active') { r.bear = 0; return; }
      if (r.confirmed) { r.bear = r.base; r.up = r.base; return; }
      if (/^Tidewater/i.test(r.company)) { r.bear = 2000000; r.base = 2400000; r.up = 2400000; return; }
      if (/^Ledgerly/i.test(r.company)) { r.bear = 0; r.up = r.base; return; }
      r.bear = r.base * 0.5; r.up = r.base * 1.5;
    });
  }
  function compute(model, set, scenario) {
    const sc = scenario || set.scenario;
    const yrs = years(set);
    const idx = y => yrs.indexOf(y);

    const shift = sc === 'bear' ? -FUNDS_SHIFT : sc === 'bull' ? FUNDS_SHIFT : 0;
    const go = set.growthMode === 'uniform' ? set.growthUniform : null;
    const fDist = yrs.map(() => 0), fCalls = yrs.map(() => 0);
    const stub = stubYear();
    const perFund = model.funds.map(f => {
      const r = E.runFund(f, { growthShift: shift, growthOverride: go, stub, old: set.old10 });
      const d = yrs.map(() => 0), c = yrs.map(() => 0);
      r.years.forEach((y, i) => { const j = idx(y); if (j >= 0) { d[j] += r.dists[i]; c[j] += r.calls[i]; } });
      d.forEach((v, j) => { fDist[j] += v; fCalls[j] += c[j]; });
      const lifetime = r.dists.reduce((a, b) => a + b, 0);
      return { f, d, c, r, total: d.reduce((a, b) => a + b, 0), calls: c.reduce((a, b) => a + b, 0), lifetime };
    });
    const asOfYear = parseInt((set.asOf || '').slice(0, 4)) || E.ANCHOR + 1;
    const dr = E.runDirects(model.directs, { scenario: sc, bearMode: set.directsBear, mult: set.directsMult, asOfYear, rollPast: set.rollPast,
      accrual: set.accrual ? ACCR_MAP : null });
    const dArr = yrs.map(y => dr.byYear[y] || 0);
    const dInt = yrs.map(y => dr.interestByYear[y] || 0);
    const beyond = Object.entries(dr.byYear).filter(([y]) => +y > yrs[yrs.length - 1]).reduce((a, [, v]) => a + v, 0);
    const fi = E.runFI(model.fi, { sofr: set.sofr, deltaBps: set.sofrDelta, horizon: set.sofrHorizon, years: yrs.length,
      lossBps: lossFor(set, sc), bandBps: model.fi.bandBps, scenario: sc });
    fi.total = fi.total.map((v, j) => j === 0 ? v * stub : v);
    fi.funds.forEach(x => { x.income = x.income.map((v, j) => j === 0 ? v * stub : v); });
    const fiAccr = fi.total.slice();
    const fiArr = set.fiCash ? fi.total.slice() : yrs.map(() => 0);
    if (set.fiPrincipal === 'return') fiArr[fiArr.length - 1] += model.fi.funds.reduce((a, f) => a + f.principal, 0);
    const gross = yrs.map((_, j) => fDist[j] + dArr[j] + fiArr[j]);
    const net = gross.map((g, j) => g - fCalls[j]);
    const sum = a => a.reduce((x, y) => x + y, 0);
    return { yrs, sc, stub, fDist, fCalls, dArr, dInt, fiArr, fiAccr, gross, net, perFund, directs: dr, fi, beyond,
      tot: { funds: sum(fDist), calls: sum(fCalls), directs: sum(dArr), directsInt: sum(dInt), fiAccr: sum(fiAccr), fi: sum(fiArr), gross: sum(gross), net: sum(net) } };
  }

  function applyItems(model, items, set, src) {
    const touched = new Set();
    for (const it of items) {
      if (it.model === 'funds') {
        const f = model.funds.find(x => x.code === it.key); if (!f) continue;
        const fa = f.facts, old = fa[it.field];
        fa[it.field] = it.new;
        const age = E.ANCHOR - fa.vintage;
        if (it.field === 'paidIn' || it.field === 'dists') {
          if (age < fa.young) f.anchorNAV = fa.paidIn;
          else if (set.navRoll === 'roll') f.anchorNAV = Math.max(0, f.anchorNAV + (it.field === 'paidIn' ? 1 : -1) * ((it.new || 0) - (old || 0)));
        }
        if (it.field === 'navIn' && age >= fa.young) f.anchorNAV = it.new;
        if (['commitment', 'paidIn'].includes(it.field)) fa.uncalled = Math.max(0, fa.commitment - fa.paidIn);
        (f.updated = f.updated || []).push({ field: it.field, old, new: it.new, src, at: set.asOf });
        touched.add(f.code);
      } else if (it.model === 'fi') {
        const f = model.fi.funds.find(x => x.name === it.key); if (!f) continue;
        const old = f[it.field]; f[it.field] = it.new;
        (f.updated = f.updated || []).push({ field: it.field, old, new: it.new, src, at: set.asOf });
        touched.add(f.name);
      } else if (it.model === 'directs') {
        if (it.field === 'deployedScale') {
          const k = it.old ? it.new / it.old : 1;
          model.directs.filter(r => r.company === it.key && r.status === 'Active').forEach(r => {
            r.deployed *= k; r.base *= k; r.up *= k; r.updated = true; });
        } else if (it.field === 'newRow') {
          model.directs.push(Object.assign({ updated: true }, it.payload));
        } else {
          const [c, inv] = it.key.split('|');
          const r = model.directs.find(d => d.company === c && d.investment === inv); if (!r) continue;
          r[it.field] = it.new; r.updated = true;
        }
        touched.add(it.key.split('|')[0]);
      }
    }
    return touched.size;
  }

  function go(p) {
    $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.p === p));
    $$('.page').forEach(s => s.classList.toggle('on', s.id === 'p-' + p));
    $('#scenarioSeg').style.display = ['doc'].includes(p) ? 'none' : '';
    $('#docBtn').classList.toggle('on', p === 'doc');
    if (p === 'bd' || p === 'sheet') $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.p === 'overview'));
    renderPage(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  $$('#tabs button').forEach(b => b.onclick = () => go(b.dataset.p));
  const curPage = () => ($$('#tabs button.on')[0] || {}).dataset.p;
  function setScenario(s) {
    SET.scenario = s; save();
    $$('#scenarioSeg button').forEach(b => b.classList.toggle('on', b.dataset.s === s));
    renderPage(curPage());
  }
  $$('#scenarioSeg button').forEach(b => b.onclick = () => setScenario(b.dataset.s));
  $('#themeBtn').onclick = () => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem(KEY + '-theme', root.dataset.theme); } catch (e) {}
    renderPage(curPage());
  };
  try { const t = localStorage.getItem(KEY + '-theme'); if (t) document.documentElement.dataset.theme = t; } catch (e) {}
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600); }
  function header() {
    $('#asofLabel').textContent = `Updated from the back-office book · ${DATA_AS_OF_ISO}`;
    $('#asofLabel').title = `SOFR ${(+SET.sofr).toFixed(2)}% (${SET.sofrAsOf}${window.SOFR_LIVE && window.SOFR_LIVE.as_of === SET.sofrAsOf ? ', live from FRED' : ''})`;
    savedLabel();
    $$('#scenarioSeg button').forEach(b => b.classList.toggle('on', b.dataset.s === SET.scenario));
  }

  const charts = {};
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  function chart(id, cfg) {
    if (charts[id]) charts[id].destroy();
    const ink2 = css('--ink-3'), line = css('--line');
    Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
    Chart.defaults.color = ink2;
    const o = cfg.options || {};
    const tip = Object.assign({ backgroundColor: css('--ink'), titleColor: css('--card'), bodyColor: css('--card'), padding: 10, cornerRadius: 8,
      callbacks: { label: c => ` ${c.dataset.label}: ${full(c.parsed.y ?? c.parsed)}` } }, (o.plugins || {}).tooltip || {});
    cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false, animation: { duration: 350 },
      interaction: { mode: 'index', intersect: false },
      scales: { x: { grid: { display: false }, border: { color: line } },
                y: { grid: { color: line }, border: { display: false }, ticks: { callback: v => fmt(v) } } } }, o);
    cfg.options.plugins = Object.assign({ legend: { display: false } }, o.plugins || {}, { tooltip: tip });
    charts[id] = new Chart(document.getElementById(id), cfg);
  }

  let pending = null;

  function cashAt(y) {
    const set2 = Object.assign({}, SET, { horizon: y - E.ANCHOR });
    const P = cashPlan(M, set2, SC), Z = cashPlan(M, set2, Object.assign({}, SC, { alloc: {} }));
    const j = P.yrs.indexOf(y), sum = (a, n) => a.slice(0, n + 1).reduce((x, v) => x + v, 0);
    const prev = j > 0 ? P.cum[j - 1] : P.start;
    return { y, have: P.cum[j], prev, avail: P.cum[j] - prev, yBack: P.existIn[j], yCalls: P.existOut[j], yNewOut: P.newOut[j], yNewIn: P.newIn[j], none: Z.cum[j], back: sum(P.existIn, j), calls: sum(P.existOut, j), newOut: sum(P.newOut, j), newIn: sum(P.newIn, j),
      fiAccr: P.R.fiAccr.slice(0, j + 1).reduce((x, v) => x + v, 0), fiEarn: sum(P.fiInc, j), yFiEarn: P.fiInc[j], yFiExist: P.fiIncExist[j], start: P.start, fiStart: P.fiStart, firstNeg: P.firstNeg, minV: P.minV, minY: P.minY, planned: Object.values(SC.alloc || {}).some(a => (a.funds || 0) + (a.directs || 0) + (a.catalytic || 0) > 0) };
  }
  function cashAnswer() {
    const y = SET.askYear || 2030, A = cashAt(y);
    const plan = A.planned ? `, after the new investments in the Scenarios plan (${fmt(A.newOut)} out, ${fmt(A.newIn)} back)` : '';

    const prevLabel = y === E.ANCHOR + 1 ? 'on Jun 30' : `at the end of ${y - 1}`;
    return `<div class="oc-big ${A.avail < 0 ? 'down' : ''}" style="font-size:30px;font-weight:600;margin:4px 0">${A.avail >= 0 ? '+' : ''}${fmt(A.avail)}</div>
      <div class="small">Net cash added in ${y}, ${SET.scenario} case: ${fmt(A.have)} at the end of ${y} minus ${fmt(A.prev)} ${prevLabel}.</div>
      <div class="small muted">In ${y}: ${fmt(A.yBack - A.yFiExist)} back from funds and companies, ${fmt(A.yFiEarn)} earned in fixed income, ${fmt(A.yCalls)} paid in fund calls${A.planned ? `, ${fmt(A.yNewOut)} of new investments out and ${fmt(A.yNewIn)} back` : ''}.</div>
      ${A.planned ? `<div class="small muted">If we invest nothing new: ${fmt(A.none)}.</div>` : ''}
      ${A.firstNeg && A.firstNeg <= y ? `<div class="small down">Careful: cash goes below zero in ${A.firstNeg} (lowest ${fmt(A.minV)} in ${A.minY}).</div>` : ''}
      ${y > 2041 ? '<div class="small muted ex">The fund projections end by 2041, when every fund has paid out, so after that only fixed income and company exits add cash.</div>' : ''}
      <div class="small muted ex">Net cash = cash plus fixed income. Every spare dollar sits in fixed income and earns ${((SC.p.fiRate ?? FI_RATE_DEFAULT) * 100).toFixed(2)}% a year on last year's balance; money put into funds, directs or catalytic comes out of it.</div>
      <div class="small muted ex">Everything starts from cash on Jun 30, 2026 (${fmt(CASH_BASIS.avail)}, the cash sheet figure rolled forward with the back-office book), and ${E.ANCHOR + 1} counts only Jul-Dec.</div>`;
  }
  const Q = [
    { b: 'all', t: 'What date are these numbers as of?', h: 'Usually the back-office statement date. It is stamped on every number the file changes and decides which direct exits count as already past.',
      a: () => `<div class="field"><input type="date" id="q-asOf" value="${SET.asOf}"></div>` },
    { b: 'all', t: 'What are you updating?', h: 'Pick one and only its options show below; the file can only change that model. Picked for you from what an uploaded file contains.',
      a: () => `<div class="pills">${[['all', 'All three'], ['funds', 'Funds'], ['directs', 'Directs'], ['fi', 'Fixed income']].map(([k, l]) => `<button class="pill ${focus() === k ? 'on' : ''}" data-focus="${k}">${l}</button>`).join('')}</div>` },
    { b: ['directs', 'fi'], t: 'Which case should the site open on?', h: 'Bear and bull move every bucket: funds grow 3 points slower or faster, directs exit lower or higher, fixed income follows a lower or higher SOFR path. You can flip cases from the top bar.',
      a: () => `<div class="pills">${['bear', 'base', 'bull'].map(s => `<button class="pill ${SET.scenario === s ? 'on' : ''}" data-scen="${s}">${s[0].toUpperCase() + s.slice(1)}</button>`).join('')}</div>` },
    { b: 'all', t: 'How many years should the forecast run?', h: 'The target is a 10-year cash distribution view.',
      a: () => `<div class="pills">${[5, 10, 15].map(n => `<button class="pill ${SET.horizon === n ? 'on' : ''}" data-hz="${n}">${n} years</button>`).join('')}</div>` },
    { b: 'fi', t: 'What is SOFR today?', h: `Latest FRED reading: ${(+SET.sofr).toFixed(2)}% on ${SET.sofrAsOf} (updated daily). Check at fred.stlouisfed.org/series/SOFR.`,
      a: () => `<div class="field"><input type="number" step="0.01" id="q-sofr" value="${SET.sofr}"><span class="u">%</span></div>` },
    { b: 'fi', t: 'Where do you think SOFR is heading?', h: 'The change from today and how many years it takes to get there. Bull and bear shift this path by the FI band.',
      a: () => `<div class="row"><div class="field" style="flex:1"><input type="number" step="25" id="q-sofrDelta" value="${SET.sofrDelta}"><span class="u">bps</span></div>
                <div class="field" style="flex:1"><input type="number" min="0" step="1" id="q-sofrHorizon" value="${SET.sofrHorizon}"><span class="u">years</span></div></div>` },
    { b: 'fi', t: 'What credit loss should fixed income carry, and does principal come back?', h: 'Model default is 125 bps. Statement yields are already net of loss, so 0 avoids double counting (an open question). Evergreen funds keep principal invested.',
      a: () => `<div class="field"><input type="number" step="5" id="q-lossBps" value="${SET.lossBps}"><span class="u">bps loss</span></div>
                <label class="check"><input type="checkbox" id="q-fiCash" ${SET.fiCash ? 'checked' : ''}> Count fixed income income as cash (off: the back office shows $0 paid out since inception; the income stays inside the funds)</label>
                <div class="pills"><button class="pill ${SET.fiPrincipal === 'evergreen' ? 'on' : ''}" data-fip="evergreen">Income only</button><button class="pill ${SET.fiPrincipal === 'return' ? 'on' : ''}" data-fip="return">Principal back in final year</button></div>` },
    { b: 'funds', t: 'How should fund NAVs grow?', h: 'Calibrated uses each fund\'s realised rate from the TA workbook (4.50% benchmark for funds with under 3 years of history). Bear and bull move it 3 points down or up.',
      a: () => `<div class="pills"><button class="pill ${SET.growthMode === 'calibrated' ? 'on' : ''}" data-gm="calibrated">Per fund (calibrated)</button><button class="pill ${SET.growthMode === 'uniform' ? 'on' : ''}" data-gm="uniform">One rate for all</button></div>
                <div class="field"><input type="number" step="0.5" id="q-growthUniform" value="${(SET.growthUniform * 100).toFixed(2)}" ${SET.growthMode === 'uniform' ? '' : 'disabled'}><span class="u">% uniform</span></div>` },
    { b: 'funds', t: 'When the file shows new calls or distributions, what happens to a fund\'s starting NAV?', h: 'Roll forward adds new paid-in at cost and takes new distributions out. Young funds always seed at paid-in, as the workbook does.',
      a: () => `<div class="pills"><button class="pill ${SET.navRoll === 'roll' ? 'on' : ''}" data-nav="roll">Roll it forward</button><button class="pill ${SET.navRoll === 'keep' ? 'on' : ''}" data-nav="keep">Keep reported NAV</button></div>` },
    { b: 'directs', t: 'How should direct investments behave?', h: 'What the bear case means for directs, a multiplier on every base and upside value, whether past-due exits move to the as-of year, and whether the convertible notes count their accrued interest (on by default).',
      a: () => `<div class="pills">${[['zero', 'Bear = $0 (sheet)'], ['half', 'Bear = half of base'], ['base', 'Bear = base']].map(([k, l]) => `<button class="pill ${SET.directsBear === k ? 'on' : ''}" data-db="${k}">${l}</button>`).join('')}</div>
                <div class="field"><input type="number" step="5" id="q-directsMult" value="${Math.round(SET.directsMult * 100)}"><span class="u">% of model multiples</span></div>
                <label class="check"><input type="checkbox" id="q-rollPast" ${SET.rollPast ? 'checked' : ''}> Move unrealised past exits to the as-of year</label>
                <label class="check"><input type="checkbox" id="q-accrual" ${SET.accrual ? 'checked' : ''}> Count accrued interest on the convertible notes</label>` },
  ];

  function focus() { const on = ['funds', 'directs', 'fi'].filter(k => SET.targets[k]); return on.length === 1 ? on[0] : 'all'; }
  const showQ = q => q.b === 'all' || focus() === 'all' || [].concat(q.b).includes(focus());
  function renderQuestions() {
    $('#questions').innerHTML = Q.filter(showQ).map(q => `<div class="q"><div><div class="t">${q.t}</div><div class="h">${q.h}</div></div><div class="a">${q.a()}</div></div>`).join('');
    const re = () => { renderQuestions(); };
    $$('[data-focus]').forEach(b => b.onclick = () => { const k = b.dataset.focus; SET.targets = { funds: k === 'all' || k === 'funds', directs: k === 'all' || k === 'directs', fi: k === 'all' || k === 'fi' }; re(); if (pending) renderReview(); });
    $$('[data-scen]').forEach(b => b.onclick = () => { SET.scenario = b.dataset.scen; re(); header(); });
    $$('[data-hz]').forEach(b => b.onclick = () => { SET.horizon = +b.dataset.hz; re(); if (pending) renderImpact(); });
    $$('[data-fip]').forEach(b => b.onclick = () => { SET.fiPrincipal = b.dataset.fip; re(); });
    $$('[data-gm]').forEach(b => b.onclick = () => { SET.growthMode = b.dataset.gm; re(); });
    $$('[data-nav]').forEach(b => b.onclick = () => { SET.navRoll = b.dataset.nav; re(); if (pending) renderImpact(); });
    $$('[data-db]').forEach(b => b.onclick = () => { SET.directsBear = b.dataset.db; re(); });
    const bind = (id, fn) => { const el = $('#' + id); if (el) el.onchange = () => { fn(el); if (pending) renderImpact(); }; };
    bind('q-asOf', el => SET.asOf = el.value || SET.asOf);
    bind('q-sofr', el => SET.sofr = parseFloat(el.value) || SET.sofr);
    bind('q-sofrDelta', el => SET.sofrDelta = parseFloat(el.value) || 0);
    bind('q-sofrHorizon', el => SET.sofrHorizon = Math.max(0, parseInt(el.value) || 0));
    bind('q-lossBps', el => SET.lossBps = parseFloat(el.value) || 0);
    bind('q-growthUniform', el => SET.growthUniform = (parseFloat(el.value) || 0) / 100);
    bind('q-directsMult', el => SET.directsMult = (parseFloat(el.value) || 0) / 100);
    bind('q-rollPast', el => SET.rollPast = el.checked);
    bind('q-accrual', el => SET.accrual = el.checked);
    bind('q-fiCash', el => { SET.fiCash = el.checked; });
  }

  function logHtml() {
    return LOG.length ? LOG.slice().reverse().map(l => `<li data-by="${esc(l.by || '')}"><b>${esc(l.when)}</b>${l.by ? ` &middot; <span class="muted">${esc(l.by)}</span>` : ''} &middot; ${esc(l.what)}${l.details && l.details.length
      ? `<details class="log-d"><summary>${l.details.length} change${l.details.length === 1 ? '' : 's'}</summary><ul>${l.details.map(d => `<li>${esc(d)}</li>`).join('')}</ul></details>` : ''}</li>`).join('')
      : '<li class="muted">Nothing applied yet. The site is showing the baseline built on ' + B.built + ' from the three live models.</li>';
  }
  function renderLog() { const el = $('#log'); if (el) el.innerHTML = logHtml(); }
  function steps(n) { [1, 2, 3, 4].forEach(i => { const s = $('#st' + i); s.classList.toggle('on', i === n); s.classList.toggle('done', i < n); }); }
  function renderUpdate() { renderQuestions(); renderLog(); }

  const drop = $('#drop');
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));

  let queue = [], qt = null;
  const enqueue = list => { queue.push(...list); clearTimeout(qt); qt = setTimeout(() => { const f = queue; queue = []; readFiles(f); }, 250); };
  drop.addEventListener('drop', e => { if (e.dataTransfer.files.length) enqueue([...e.dataTransfer.files]); });
  $('#fileInput').onchange = e => { if (e.target.files.length) enqueue([...e.target.files]); e.target.value = ''; };

  async function readFiles(files) {
    const all = { kind: 'multi', label: '', items: [], unmatched: [], notes: [], asOf: null };
    const labels = [], forClaude = [];
    for (const file of files) {
      try {
        if (/\.json$/i.test(file.name)) {
          const j = JSON.parse(await file.text());
          if (j.M && j.SET) { M = j.M; SET = Object.assign({}, DEFAULTS, j.SET); LOG = j.LOG || []; addLog({ what: `Restored backup ${file.name}` }); save(); header(); renderUpdate(); toast('Backup restored'); continue; }
          throw new Error('JSON is not a site backup');
        }
        const buf = await file.arrayBuffer();

        const ext = ((file.name.match(/\.([a-z0-9]+)$/i) || [])[1] || '').toLowerCase();
        let res, text = null;
        if (ext === 'pdf') { text = await SmartParse.pdfText(buf); res = SmartParse.parseTextSmart(text, M, file.name, 'PDF'); }
        else if (ext === 'docx') { text = SmartParse.docxText(new Uint8Array(buf)); res = SmartParse.parseTextSmart(text, M, file.name, 'Word document'); }
        else if (ext === 'doc') throw new Error('old-style .doc files cannot be read in the browser; save it as .docx or PDF and drop it again');
        else {
          const wb = XLSX.read(buf, { type: 'array', cellDates: false });
          res = Parsers.parseWorkbook(wb, M, file.name);
          if (res.smart || res.kind === 'unknown') text = SmartParse.workbookText(wb);
        }
        if (text != null && text.trim()) forClaude.push({ fileName: file.name, text });
        res.items.forEach(it => it.file = file.name);
        all.items.push(...res.items); all.unmatched.push(...res.unmatched); all.notes.push(...(res.notes || []).map(n => files.length > 1 ? `${file.name}: ${n}` : n));
        all.asOf = all.asOf || res.asOf; all.sheets = res.sheets;
        labels.push(`${file.name}: ${res.label}`);
        all.kinds = (all.kinds || []).concat(res.kind);
      } catch (err) {
        labels.push(`${file.name}: could not be read (${err.message})`);
        all.kinds = (all.kinds || []).concat('unknown');
      }
    }
    if (!labels.length) return;
    all.label = labels.join(' | ');
    pending = { result: all, fileName: [...files].map(f => f.name).join(', ') };
    if (all.asOf) SET.asOf = all.asOf;
    const has = m => all.items.some(i => i.model === m);
    if (all.items.length) SET.targets = { funds: has('funds'), directs: has('directs'), fi: has('fi') };
    renderReview(); renderQuestions(); steps(all.items.length ? 2 : 1);
    askClaude(forClaude, pending);
  }

  let CLAUDE_ON = null;
  async function claudeOn() {
    if (window.STATIC_SITE) return false;
    if (CLAUDE_ON != null) return CLAUDE_ON;
    try { CLAUDE_ON = !!(await (await fetch('/api/status')).json()).claude; } catch (e) { CLAUDE_ON = false; }
    return CLAUDE_ON;
  }
  const CLAUDE_FIELDS = { funds: ['commitment', 'paidIn', 'dists', 'navIn'], fi: ['principal', 'committed', 'statementYield', 'distToDate'], directs: ['deployed', 'returned', 'nav', 'base', 'up', 'exit'] };
  function mergeClaude(r, j, fileName) {
    let added = 0, agreed = 0, differ = 0;
    for (const c of j.items || []) {
      if (!CLAUDE_FIELDS[c.model] || !CLAUDE_FIELDS[c.model].includes(c.field) || typeof c.value !== 'number' || !isFinite(c.value)) continue;
      let tgt, name;
      if (c.model === 'funds') { const f = M.funds.find(x => x.code === c.key); if (!f) continue; tgt = f.facts; name = f.name; }
      else if (c.model === 'fi') { tgt = M.fi.funds.find(x => x.name === c.key); name = c.key; if (!tgt) continue; }
      else { const [co, inv] = String(c.key).split('|'); tgt = M.directs.find(d => d.company === co && d.investment === inv); name = `${co}: ${inv}`; if (!tgt) continue; }
      const v = SmartParse.fitValue(c.field, c.value), old = tgt[c.field];
      const conf = Math.round(Math.max(0, Math.min(1, +c.confidence || 0)) * 100);
      const why = `Suggested by Claude (${conf}% sure)${c.note ? ': ' + c.note : '.'}`;
      const twin = r.items.find(it => it.model === c.model && it.key === c.key && it.field === c.field && !it.claude);
      if (r.items.some(it => it.claude && it.model === c.model && it.key === c.key && it.field === c.field && !SmartParse.differs(c.field, it.new, SmartParse.fitValue(c.field, c.value)))) continue;
      if (twin) {
        if (!SmartParse.differs(c.field, twin.new, v)) { twin.src = (twin.src ? twin.src + ' · ' : '') + 'Claude read the same figure'; agreed++; continue; }
        twin.checked = false; twin.flag = [twin.flag, `Claude read ${fieldVal(c.field, v)} for this instead; check which is right.`].filter(Boolean).join(' ');
        differ++;
      } else if (!SmartParse.differs(c.field, old, v)) continue;
      r.items.push({ model: c.model, key: c.key, name, field: c.field, label: SmartParse.LABEL[c.field] || c.field, old, new: v, file: fileName, claude: true,
        checked: !twin && conf >= 80, flag: twin ? `${why} The free reader found ${fieldVal(c.field, twin.new)} instead.` : why, src: c.evidence ? `"${String(c.evidence).slice(0, 200)}"` : null });
      added++;
    }
    (j.unmatched || []).forEach(u => { if (u) r.unmatched.push(`${u} (Claude, ${fileName})`); });
    return { added, agreed, differ };
  }
  async function askClaude(jobs, token) {
    if (!jobs.length || !token) return;
    const r = token.result;
    if (!(await claudeOn())) {
      r.claudeNote = window.STATIC_SITE ? 'Read with the free in-browser reader (Claude is only on the local site).'
        : 'Read with the free in-browser reader. Claude can read files too once an API key is set (python3 server.py setkey).';
      if (pending === token) renderReview(); return;
    }
    r.claudeNote = 'Claude is also reading the file; its suggestions will appear here.';
    if (pending === token) renderReview();
    const tot = { added: 0, agreed: 0, differ: 0 }, errs = [];
    for (const job of jobs) {
      try {
        const resp = await fetch('/api/claude-parse', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileName: job.fileName, text: job.text, model: SmartParse.modelCatalogue(M) }) });
        const j = await resp.json();
        if (!resp.ok || j.error) throw new Error(j.error || 'HTTP ' + resp.status);
        if (pending !== token) return;
        const m = mergeClaude(r, j, job.fileName); tot.added += m.added; tot.agreed += m.agreed; tot.differ += m.differ;
        if (j.truncated) errs.push(`Claude read the first ${j.read_chars.toLocaleString()} of ${j.total_chars.toLocaleString()} characters of ${job.fileName}`);
      } catch (e) { errs.push(`Claude could not read ${job.fileName} (${e.message})`); }
    }
    if (pending !== token) return;
    r.claudeNote = `Claude also read the file: ${tot.added} suggestion${tot.added === 1 ? '' : 's'} added (marked "Suggested by Claude")` +
      `${tot.agreed ? `, ${tot.agreed} figure${tot.agreed === 1 ? '' : 's'} confirmed` : ''}${tot.differ ? `, ${tot.differ} disagreement${tot.differ === 1 ? '' : 's'} left unticked` : ''}.` + (errs.length ? ' ' + errs.join('. ') + '.' : '');
    const has = m => r.items.some(i => i.model === m);
    SET.targets = { funds: SET.targets.funds || has('funds'), directs: SET.targets.directs || has('directs'), fi: SET.targets.fi || has('fi') };
    if (tot.added) r.kinds = r.kinds.map(k => k === 'unknown' ? 'claude' : k);
    renderReview();
  }

  function renderReview() {
    const r = pending.result;
    $('#fileResult').classList.add('on');
    const ok = !r.kinds.every(k => k === 'unknown');
    const counts = ['funds', 'directs', 'fi'].map(m => [m, r.items.filter(i => i.model === m).length]).filter(x => x[1]);
    $('#detectBox').className = 'detect' + (ok ? '' : ' warn');
    $('#detectBox').innerHTML = `<div class="ic">${ok ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="color:var(--accent)"><path d="M20 6 9 17l-5-5"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" style="color:var(--warn)"><path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="10"/></svg>'}</div>
      <div><b>${esc(r.label)}</b><span>${ok ? `${r.items.length} number${r.items.length === 1 ? '' : 's'} differ from the current model${counts.length ? ': ' + counts.map(([m, n]) => `${n} ${{ funds: 'funds', directs: 'directs', fi: 'fixed income' }[m]}`).join(', ') : ''}.${r.asOf ? ` Statement date ${r.asOf}.` : ''}
      ${r.unmatched.length ? ` ${r.unmatched.length} line${r.unmatched.length === 1 ? '' : 's'} had no match in any model: ${esc(r.unmatched.slice(0, 8).join(', '))}${r.unmatched.length > 8 ? ', ...' : ''}.` : ''}`
      : 'Nothing in the file could be matched to a fund, a company or a fixed income line. Try one of the CSV templates below the box; the headers tell the site what each column means.'}
      ${r.claudeNote ? `<div class="small muted" style="margin-top:6px">${esc(r.claudeNote)}</div>` : ''}
      ${r.unmatched.length > 8 ? `<details class="log-d"><summary>All ${r.unmatched.length} unmatched lines</summary><ul>${r.unmatched.map(u => `<li>${esc(u)}</li>`).join('')}</ul></details>` : ''}
      ${r.notes && r.notes.length ? `<details class="log-d"><summary>How the file was read (${r.notes.length} note${r.notes.length === 1 ? '' : 's'})</summary><ul>${r.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></details>` : ''}</span></div>`;
    $('#reviewCard').style.display = r.items.length ? '' : 'none';
    if (!r.items.length) { $('#applyHint').textContent = ok ? 'Everything in the file already matches the model. Answers below will still recalculate.' : 'Nothing to apply from this file.'; return; }
    const groups = { funds: 'Funds', directs: 'Directs', fi: 'Fixed income' };
    let html = '<thead><tr><th style="width:34px"></th><th>Position</th><th>Field</th><th class="n">Current</th><th class="n">From file</th><th class="n">Change</th><th>Note</th></tr></thead><tbody>';
    for (const [m, g] of Object.entries(groups)) {
      const its = r.items.map((it, i) => [it, i]).filter(([it]) => it.model === m);
      if (!its.length) continue;
      html += `<tr class="grp"><td colspan="7">${g}${SET.targets[m] ? '' : ' (not being updated: see question 2)'}</td></tr>`;
      for (const [it, i] of its) {
        const d = typeof it.new === 'number' && typeof it.old === 'number' ? it.new - it.old : null;
        html += `<tr style="${SET.targets[m] ? '' : 'opacity:.4'}"><td><input type="checkbox" data-i="${i}" ${it.checked ? 'checked' : ''} ${SET.targets[m] ? '' : 'disabled'}></td>
          <td><b>${esc(it.name)}</b> <span class="muted mono">${esc(m === 'funds' ? it.key : '')}</span></td><td>${esc(LBL[it.label] || it.label)}</td>
          <td class="n muted">${fieldVal(it.field, it.old)}</td><td class="n">${fieldVal(it.field, it.new)}</td>
          <td class="n ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d == null ? '' : (d > 0 ? '+' : '') + (['growth', 'yield'].includes(it.field) ? pct(d, 2) : ['exit', 'vintage', 'life', 'invPeriod'].includes(it.field) ? d + ' yr' : it.field === 'bow' ? d.toFixed(1) : ['statementYield', 'sofrAtStatement'].includes(it.field) ? (d * 100).toFixed(0) + ' bps' : fmt(d))}</td>
          <td>${it.flag ? `<span class="badge warn">${it.claude ? 'Claude' : 'check'}</span> <span class="small">${esc(it.flag)}</span>` : ''}${it.src ? `<div class="small muted">${esc(it.src)}</div>` : ''}</td></tr>`;
      }
    }
    $('#reviewTbl').innerHTML = html + '</tbody>';
    $$('#reviewTbl input[data-i]').forEach(cb => cb.onchange = () => { r.items[+cb.dataset.i].checked = cb.checked; renderImpact(); });
    renderImpact();
  }
  const LBL = { principal: 'Capital invested', committed: 'Commitment', statementYield: 'Statement yield', sofrAtStatement: 'SOFR on statement date',
    commitment: 'Commitment', paidIn: 'Paid-in to date', dists: 'Distributions to date', navIn: 'Reported NAV', vintage: 'Vintage', life: 'Fund life',
    bow: 'Bow factor', growth: 'NAV growth', yield: 'Yield', invPeriod: 'Investment period', deployed: 'Deployed', base: 'Base proceeds', up: 'Upside proceeds' };
  const chosen = () => pending ? pending.result.items.filter(i => i.checked && SET.targets[i.model]) : [];
  function renderImpact() {
    if (!pending) return;
    const before = compute(M, SET), m2 = clone(M);
    const its = chosen();
    applyItems(m2, its, SET, 'preview');
    const after = compute(m2, SET);
    const dd = after.tot.net - before.tot.net;
    $('#impact').innerHTML = `<div><div class="small muted">${SET.horizon}-year net cash, ${SET.scenario} case</div><div class="big">${fmt(before.tot.net)} <span class="muted">&rarr;</span> ${fmt(after.tot.net)}</div></div>
      <div class="${dd >= 0 ? 'up' : 'down'}" style="font-weight:600">${dd >= 0 ? '+' : ''}${fmt(dd)}</div>
      <div class="small muted">Funds ${fmt(after.tot.funds - before.tot.funds)} &middot; Calls ${fmt(after.tot.calls - before.tot.calls)} &middot; Directs ${fmt(after.tot.directs - before.tot.directs)} &middot; FI ${fmt(after.tot.fi - before.tot.fi)}</div>
      <div class="spacer"></div><span class="small"><b>${its.length}</b> of ${pending.result.items.length} selected</span>`;
    $('#applyHint').textContent = `${its.length} change${its.length === 1 ? '' : 's'} from ${pending.fileName} will be applied, then everything recalculates.`;
  }
  $('#selAll').onclick = () => { pending.result.items.forEach(i => i.checked = true); renderReview(); };
  $('#selNone').onclick = () => { pending.result.items.forEach(i => i.checked = false); renderReview(); };

  function currentValue(it) {
    if (it.model === 'funds') { const f = M.funds.find(x => x.code === it.key); return f ? f.facts[it.field] : undefined; }
    if (it.model === 'fi') { const f = M.fi.funds.find(x => x.name === it.key); return f ? f[it.field] : undefined; }
    if (it.field === 'newRow') return M.directs.some(d => d.company === it.payload.company && d.investment === it.payload.investment) ? 'exists' : undefined;
    if (it.field === 'deployedScale') return it.old;
    const [c, inv] = it.key.split('|'); const r = M.directs.find(d => d.company === c && d.investment === inv); return r ? r[it.field] : undefined;
  }
  const same = (a, b) => a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 0.5) || (a == null && b == null);
  function describe(it) {
    if (it.field === 'newRow') return `${it.name}: new round added (${full(it.payload.deployed)} deployed)`;
    return `${it.name}${it.model === 'funds' ? ' (' + it.key + ')' : ''}, ${LBL[it.label] || it.label}: ${fieldVal(it.field, it.old) || 'blank'} to ${fieldVal(it.field, it.new) || 'blank'}`;
  }
  function recheck(its) {
    const rows = its.map(it => {
      const now = currentValue(it);
      let issue = '';
      if (it.field === 'newRow') { if (now === 'exists') issue = 'This round is already in the model'; }
      else if (now === undefined) issue = 'Position no longer in the model';
      else if (!same(now, it.old)) issue = `Changed since the file was read: now ${fieldVal(it.field, now) || 'blank'}`;
      if (!issue && it.field !== 'newRow' && same(now, it.new)) issue = 'Already this value';
      return { it, issue };
    });
    const bad = rows.filter(r => r.issue).length;
    const box = document.createElement('div');
    box.className = 'rc-back';
    box.innerHTML = `<div class="rc card" role="dialog" aria-modal="true" aria-labelledby="rcT">
      <h3 id="rcT">Re-check before applying</h3>
      <p class="sub">${its.length} change${its.length === 1 ? '' : 's'} from <b>${esc(pending.fileName)}</b>. Each one was compared again with the model as it is now.
      ${bad ? `<b style="color:var(--warn)">${bad} need${bad === 1 ? 's' : ''} a look</b>; they are unticked and will be skipped unless you tick them.` : 'Everything still lines up.'}</p>
      <div class="tbl-wrap" style="max-height:52vh;overflow:auto"><table><thead><tr><th style="width:34px"></th><th>Change</th><th>Re-check</th></tr></thead><tbody>
      ${rows.map((r, i) => `<tr><td><input type="checkbox" data-rc="${i}" ${r.issue ? '' : 'checked'}></td><td>${esc(describe(r.it))}</td>
        <td>${r.issue ? `<span class="badge warn">check</span> <span class="small">${esc(r.issue)}</span>` : '<span class="badge upd">ok</span>'}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="row" style="margin-top:16px"><span class="small muted" id="rcN"></span><div class="spacer"></div>
        <button class="btn ghost" id="rcBack">Back to review</button><button class="btn primary" id="rcGo">Apply</button></div></div>`;
    document.body.appendChild(box);
    const picked = () => rows.filter((r, i) => box.querySelector(`[data-rc="${i}"]`).checked);
    const count = () => { const n = picked().length; box.querySelector('#rcN').textContent = `${n} of ${rows.length} will be applied`; box.querySelector('#rcGo').textContent = `Apply ${n} change${n === 1 ? '' : 's'}`; box.querySelector('#rcGo').disabled = !n; };
    box.querySelectorAll('[data-rc]').forEach(cb => cb.onchange = count); count();
    const shut = () => box.remove();
    box.querySelector('#rcBack').onclick = shut;
    box.addEventListener('click', e => { if (e.target === box) shut(); });
    box.querySelector('#rcGo').onclick = () => { const ok = picked().map(r => r.it); shut(); commit(ok, rows.length - ok.length); };
    box.querySelector('#rcGo').focus();
  }
  function commit(its, skipped) {
    steps(4);
    const n = applyItems(M, its, SET, pending.fileName);
    addLog({ what: `${pending.fileName}: applied ${its.length} change(s) across ${n} position(s), as of ${SET.asOf}${skipped ? `; ${skipped} skipped at re-check` : ''}`, details: its.map(describe) });
    const msg = `Applied ${its.length} change(s) from ${pending.fileName}`;
    pending = null; $('#fileResult').classList.remove('on');
    save(); header(); toast(msg); steps(1); go('overview');
  }
  $('#applyBtn').onclick = () => {
    if (pending && chosen().length) { steps(3); return recheck(chosen()); }
    steps(4);
    if (pending) { pending = null; $('#fileResult').classList.remove('on'); }
    addLog({ what: `Answers updated (${SET.scenario} case, ${SET.horizon} yrs, SOFR ${SET.sofr}% ${SET.sofrDelta >= 0 ? '+' : ''}${SET.sofrDelta} bps over ${SET.sofrHorizon} yrs, loss ${SET.lossBps} bps)` });
    save(); header(); toast('Answers saved and models recalculated'); steps(1); go('overview');
  };
  $('#resetBtn').onclick = () => {
    if (!window.confirm('Reset every number and answer back to the baseline built from the live models?')) return;
    M = freshModel(); SET = clone(DEFAULTS); SC = clone(SC_DEFAULT); LOG = []; addLog({ what: 'Reset to baseline (meeting decisions re-applied)' }); pending = null;
    $('#fileResult').classList.remove('on'); save(); header(); renderUpdate(); toast('Back to baseline');
  };
  function download(name, content, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type })); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  $('#exportStateBtn').onclick = () => download(`cashflow-sample-backup-${SET.asOf}.json`, JSON.stringify({ built: B.built, M, SET, LOG }), 'application/json');
  const csv = rows => rows.map(r => r.map(v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n');
  $$('[data-tpl]').forEach(b => b.onclick = () => {
    const t = b.dataset.tpl;
    if (t === 'funds') download('funds_template.csv', csv([['code', 'name', 'commitment', 'paid_in', 'distributions', 'nav', 'vintage', 'life', 'bow', 'growth', 'inv_period'],
      ...M.funds.map(f => [f.code, f.name, f.facts.commitment, f.facts.paidIn, f.facts.dists, f.facts.navIn, f.facts.vintage, f.facts.life, f.facts.bow, f.facts.growth.toFixed(4), f.facts.invPeriod])]), 'text/csv');
    if (t === 'directs') download('directs_template.csv', csv([['company', 'investment', 'status', 'exit_year', 'deployed', 'base_proceeds', 'up_case'],
      ...M.directs.map(r => [r.company, r.investment, r.status, r.exit, r.deployed, r.base, r.up])]), 'text/csv');
    if (t === 'fi') download('fi_template.csv', csv([['fund', 'principal', 'committed', 'statement_yield', 'sofr_at_statement'],
      ...M.fi.funds.map(f => [f.name, f.principal, f.committed, f.statementYield, f.sofrAtStatement])]), 'text/csv');
  });

  function kpi(l, v, d, color, hero, bd) { return `<div class="kpi ${hero ? 'hero' : ''}">${color ? `<div class="bar" style="background:${color}"></div>` : ''}<div class="l">${l}</div><div class="v">${v}</div>${d ? `<div class="d">${d}</div>` : ''}${bd ? `<button class="kpi-bd" data-bd="${bd}">Tap to see the breakdown &rarr;</button>` : ''}</div>`; }

  function runwayChart(id, P, Z) {

    const red = css('--calls'), net = css('--net'), labels = P.yrs.slice();
    const start = P.cum[0] - P.net[0];
    let o = 0, i = 0;
    const out = [start, ...P.yrs.map((_, j) => start - (o += P.existOut[j] + P.newOut[j]))];
    const back = [0, ...P.yrs.map((_, j) => i += P.existIn[j] + P.newIn[j])];
    const pts = P.net.slice(), zpts = Z.net.slice();

    const tags = { id: 'runTags', afterDatasetsDraw(c) {
      const meta = c.getDatasetMeta(0), ctx = c.ctx, n = pts.length;
      let lowJ = pts.indexOf(Math.min(...pts));
      const area = c.chartArea;
      ctx.save(); ctx.textAlign = 'center'; ctx.font = '500 11px Inter, system-ui, sans-serif';
      meta.data.forEach((pt, j) => {
        if (j > 0 && j < n - 1 && n > 11 && (j % 2 || j === n - 2) && j !== lowJ) return;
        const v = pts[j], box = j === lowJ;
        const txt = j === lowJ ? `Lowest: ${fmt(v)}` : fmt(v);
        ctx.font = (box ? '600 12px' : '500 11px') + ' Inter, system-ui, sans-serif';
        const y = pt.y - (box ? 18 : 11), half = ctx.measureText(txt).width / 2 + 7;
        pt = { x: Math.min(Math.max(pt.x, area.left + half), area.right - half), y: pt.y };
        if (box) { const w = ctx.measureText(txt).width + 12; ctx.fillStyle = css('--card'); ctx.strokeStyle = v < 0 ? red : net; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(pt.x - w / 2, y - 13, w, 19, 6) : ctx.rect(pt.x - w / 2, y - 13, w, 19); ctx.fill(); ctx.stroke(); }
        ctx.fillStyle = v < 0 ? red : net; ctx.fillText(txt, pt.x, y);
      });
      ctx.restore();
    } };
    chart(id, { type: 'line', plugins: [tags], data: { labels, datasets: [
      { label: 'Net cash', data: pts, borderColor: net, backgroundColor: net, borderWidth: 3, tension: .25,
        pointRadius: 3, pointBackgroundColor: pts.map(v => v < 0 ? red : net), segment: { borderColor: c => (c.p1.parsed.y < 0 ? red : undefined) } },

      { label: 'Zero cash', data: labels.map(() => 0), borderColor: red, borderWidth: 1.2, borderDash: [2, 3], pointRadius: 0 },
    ] }, options: { layout: { padding: { top: 26 } }, plugins: { tooltip: { filter: c => c.dataset.label !== 'Zero cash' } },
      scales: { x: { grid: { display: false } }, y: { grid: { color: css('--line') }, border: { display: false }, ticks: { callback: v => fmt(v) } } } } });
  }
  const asOfText = () => { const d = new Date((SET.asOf || '') + 'T12:00:00'); return isNaN(d) ? SET.asOf : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };

  function investedSoFar(model) {
    const funds = model.funds.reduce((a, f) => a + (f.facts.paidIn || 0), 0);
    const directs = model.directs.reduce((a, r) => a + (r.deployed || 0), 0);
    const fi = model.fi.funds.reduce((a, f) => a + f.principal, 0);
    return { funds, directs, fi, total: funds + directs + fi };
  }

  function availNow(Z) { return (SC.startCash || 0) - Z.existOut[0]; }
  function renderOverview() {
    const R = compute(M, SET);
    const y0 = R.yrs[0], last = R.yrs[R.yrs.length - 1];
    $('#ovSub').textContent = `${y0} to ${last}, ${SET.scenario} case (funds: growth -/+ 3 points in bear/bull; directs: exit values; fixed income: SOFR path). Funds from the TA model, directs from the Directs Scenario Model, fixed income from the FI engine. Numbers as of ${asOfText()}.`;
    const Z = cashPlan(M, SET, Object.assign({}, SC, { alloc: presetAlloc('zero', SET) }));
    const inv = investedSoFar(M);

    $('#ovDataAsOf').innerHTML = `Data as of <b>${DATA_AS_OF}</b> <span>(latest quarterly back-office book)</span>`;
    const start = SC.startCash || 0;
    $('#ovKpis').innerHTML =

      kpi(`Available cash in ${y0}`, fmt(availNow(Z)), start
        ? `${fmt(start)} available today${start === CASH_BASIS.avail ? (CASH_BASIS.sheetAvail ? ` on Jun 30 (the cash sheet's ${fmt(CASH_BASIS.sheetAvail)}, less ${fmt(CASH_BASIS.calls)} of calls and plus ${fmt(CASH_BASIS.received)} received per the back-office book)` : ' (source of numbers)') : ''} minus ${fmt(Z.existOut[0])} of fund calls due in ${y0}. The ${fmt(Z.existIn[0])} expected back in ${y0} is not counted until it arrives`
        : `Cash in the bank not entered yet: this is only the ${fmt(Z.existOut[0])} of fund calls due in ${y0}`, null, true, 'avail') +

      kpi('Called', fmt(CASH_BASIS.out), `Capital actually paid out (called, not committed) from the ${fmt(CASH_BASIS.pool)} pool, with ${fmt(CASH_BASIS.in)} received back. Commitments are ${fmt(CASH_BASIS.committed || CS.committed)}. Source of numbers, ${CASH_BASIS.asOf}`, 'var(--funds)', false, 'invested') +
      kpi('Uncalled', fmt(R.tot.calls), `Capital calls still to come on funds we already committed to, from ${y0}. As of ${asOfText()}`, 'var(--calls)', false, 'calls');

    const fy = j => `<b>${R.yrs[j]}</b>: ${fmt(R.fDist[j])} from the funds, ${fmt(R.dArr[j])} from the companies ${SET.fiCash ? `and ${fmt(R.fiArr[j])} from fixed income` : `(fixed income: ${fmt(R.fiAccr[j])} building up inside the funds, not cash)`}, so ${fmt(R.gross[j])} coming back; ${fmt(R.fCalls[j])} still to pay into funds`;
    $('#ovSimple').innerHTML = `<b>Year by year, in plain numbers (${SET.scenario} case).</b> ${fy(0)}. ${fy(1)}. ${fy(2)}. ${R.stub < 1 ? `${R.yrs[0]} counts only what is still ahead after the Jun 30 actuals (calls already paid and money already received are in today's cash). ` : ''}Every year is in the table above.`;

    const endTags = { id: 'endTags', afterDatasetsDraw(c) {
      const ctx = c.ctx, red = css('--calls');
      ctx.save(); ctx.textAlign = 'center'; ctx.font = '600 10.5px Inter, system-ui, sans-serif';
      R.yrs.forEach((_, j) => {
        const tops = [0, 1, 2].map(k => c.getDatasetMeta(k).data[j]).filter((b, k) => b && c.data.datasets[k].data[j] > 0).map(b => b.y);
        const y = tops.length ? Math.min(...tops) : c.scales.y.getPixelForValue(0), x = c.getDatasetMeta(0).data[j].x;
        ctx.fillStyle = R.net[j] < 0 ? red : css('--ink'); ctx.fillText(fmt(R.net[j]), x, y - 6);
      });
      ctx.restore();
    } };
    chart('ovChart', { type: 'bar', plugins: [endTags], data: { labels: R.yrs, datasets: [
      { label: 'Funds', data: R.fDist, backgroundColor: css('--funds'), stack: 's', borderRadius: 3 },
      { label: 'Directs', data: R.dArr, backgroundColor: css('--directs'), stack: 's', borderRadius: 3 },
      { label: 'Fixed income', data: R.fiArr, backgroundColor: css('--fi'), stack: 's', borderRadius: 3 },
      { label: 'Capital calls', data: R.fCalls.map(v => -v), backgroundColor: css('--calls'), stack: 's', borderRadius: 3 },
    ] }, options: { layout: { padding: { top: 22 } }, plugins: { tooltip: { callbacks: { footer: it => `Net cash ${it[0].label}: ${full(R.net[it[0].dataIndex])}` } } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, grid: { color: css('--line') }, border: { display: false }, ticks: { callback: v => fmt(v) } } } } });

    const CBk = CASH_BASIS.byBucket, mix = [['Funds', CBk.funds.out, '--funds'], ['Directs', CBk.directs.out, '--directs'], ['Fixed income', CBk.fi.out, '--fi']]
      .concat(CBk.catalytic ? [['Catalytic', CBk.catalytic.out, '--ink-3']] : []);
    const mixTot = mix.reduce((a, m) => a + m[1], 0);
    $('#ovMixSub').textContent = `Capital paid out to date by asset class, ${fmt(mixTot)} in total. Source of numbers, ${CASH_BASIS.asOf}.`;

    chart('ovMix', { type: 'bar', data: { labels: mix.map(m => m[0]), datasets: [{ data: mix.map(m => m[1]),
      backgroundColor: mix.map(m => css(m[2])), borderRadius: 4, barPercentage: 0.7 }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => ` ${full(c.parsed.x)} (${pct(c.parsed.x / mixTot, 1)})` } } },
        scales: { x: { grid: { color: css('--line') }, border: { display: false }, ticks: { callback: v => fmt(v) } }, y: { grid: { display: false }, border: { display: false } } } } });
    $('#ovMixList').innerHTML = mix.map(([l, v, c]) =>
      `<div class="row" style="padding:6px 0;border-top:1px solid var(--line)"><i class="dot" style="background:var(${c})"></i>${l}<div class="spacer"></div><b>${fmt(v)}</b><span class="muted small" style="width:44px;text-align:right">${pct(v / mixTot, 0)}</span></div>`).join('');
    let t = `<thead><tr><th>Year</th><th class="n">Funds</th><th class="n">Directs</th><th class="n">Fixed income</th><th class="n">Total coming back</th><th class="n">Capital calls</th><th class="n">Net cash</th></tr></thead><tbody>`;
    R.yrs.forEach((y, j) => { t += `<tr><td><b>${y}</b></td><td class="n">${full(R.fDist[j])}</td><td class="n">${full(R.dArr[j])}</td><td class="n">${full(R.fiArr[j])}</td><td class="n">${full(R.gross[j])}</td><td class="n down">${R.fCalls[j] ? '-' + full(R.fCalls[j]) : ''}</td><td class="n"><b>${full(R.net[j])}</b></td></tr>`; });
    t += `<tr class="total"><td>Total</td><td class="n">${full(R.tot.funds)}</td><td class="n">${full(R.tot.directs)}</td><td class="n">${full(R.tot.fi)}</td><td class="n">${full(R.tot.gross)}</td><td class="n">-${full(R.tot.calls)}</td><td class="n">${full(R.tot.net)}</td></tr></tbody>`;
    $('#ovTbl').innerHTML = t;
  }

  let BD = 'avail';
  $('#ovKpis').addEventListener('click', e => { const b = e.target.closest('[data-bd]'); if (b) { BD = b.dataset.bd; go('bd'); } });
  $('#bdBack').onclick = () => go('overview');
  function renderBreakdown() {
    const R = compute(M, SET), y0 = R.yrs[0];
    const Z = cashPlan(M, SET, Object.assign({}, SC, { alloc: presetAlloc('zero', SET) }));
    const start = SC.startCash || 0, CB = CASH_BASIS.byBucket, BN = { funds: 'Funds', directs: 'Directs', fi: 'Fixed income', catalytic: 'Catalytic' };
    const tbl = (head, rows, foot) => `<div class="tbl-wrap"><table><thead><tr>${head.map((h, i) => `<th class="${i ? 'n' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td class="${i ? 'n' : ''}">${c}</td>`).join('')}</tr>`).join('')}${foot ? `<tr class="total">${foot.map((c, i) => `<td class="${i ? 'n' : ''}">${c}</td>`).join('')}</tr>` : ''}</tbody></table></div>`;
    const callers = R.perFund.filter(p => p.calls > 0).sort((a, b) => b.calls - a.calls);

    const SRCF = { ta: ['#', 'TA model (sample)'],
      di: ['#', 'Directs scenario model (sample)'],
      fi: ['#', 'Fixed income dashboard (sample)'] };

    const src = (k, tab) => k === 'cash' ? `<a href="#" data-sheet="book:${tab || 'Calculation'}">Source of numbers${tab ? ` · ${tab}` : ''}</a>`
      : `<a href="${SRCF[k][0]}" target="_blank" rel="noopener">${SRCF[k][1]}</a>`;
    const fsrc = f => `<a href="#" data-sheet="fund:${f.code}">${f.code} tab (TA model)</a>`;
    const sec = {
      avail: [`Available cash in ${y0}: ${full(start - Z.existOut[0])}`, tbl(['Line', 'Amount', 'Source'], [
        ['Starting pool', full(CASH_BASIS.pool), src('cash', 'Calculation')],
        ...Object.entries(CB).map(([k, b]) => [`Paid out: ${BN[k] || k} (${b.n} investments)`, '-' + full(b.out), src('cash', 'Cashflow Consolidated')]),
        ...Object.entries(CB).filter(([, b]) => b.in).map(([k, b]) => [`Received back: ${BN[k] || k}`, full(b.in), src('cash', 'Cashflow Consolidated')]),
        [`<b>Cash today</b> (${CASH_BASIS.asOf})`, `<b>${full(CASH_BASIS.avail)}</b>`, src('cash', 'Calculation')],
        ...(start !== CASH_BASIS.avail ? [['Typed in on the Scenarios page instead', full(start), 'Scenarios page']] : []),
        ...callers.filter(p => p.c[0] > 0).map(p => [`Fund call ${y0}: ${esc(p.f.name)} (${p.f.code})`, '-' + full(p.c[0]), fsrc(p.f)]),
      ], [`Available cash in ${y0}`, full(start - Z.existOut[0]), '']) + `<p class="small muted" style="margin-top:8px">Money expected back in ${y0} (${full(Z.existIn[0])}) is not counted until it arrives.</p>`],
      invested: ['Called: ' + full(CASH_BASIS.out), tbl(['Bucket', 'Investments', 'Committed', 'Paid out', 'Received back', 'Source'],
        Object.entries(CB).map(([k, b]) => [BN[k] || k, b.n, full(b.committed), full(b.out), full(b.in), src('cash', 'Cashflow Consolidated')]),
        ['Total', Object.values(CB).reduce((a, b) => a + b.n, 0), full(Object.values(CB).reduce((a, b) => a + (b.committed || 0), 0)), full(CASH_BASIS.out), full(CASH_BASIS.in), ''])],
      calls: ['Uncalled: ' + full(R.tot.calls), tbl(['Fund', ...R.yrs.filter((_, j) => R.fCalls[j]), 'Total', 'Source'],
        callers.map(p => [`${esc(p.f.name)} <span class="muted small">${p.f.code}</span>`, ...R.yrs.map((_, j) => j).filter(j => R.fCalls[j]).map(j => p.c[j] ? full(p.c[j]) : ''), `<b>${full(p.calls)}</b>`, fsrc(p.f)]),
        ['Total', ...R.yrs.map((_, j) => j).filter(j => R.fCalls[j]).map(j => full(R.fCalls[j])), full(R.tot.calls), ''])],
      lasts: [Z.firstNeg ? `Cash runs out in ${Z.firstNeg}` : `Cash lasts past ${R.yrs[R.yrs.length - 1]}`, tbl(['Year', 'Cash at start', 'Funds', 'Directs', 'Fixed income', 'Capital calls', 'Cash at end'],
        R.yrs.map((y, j) => [y, full(j ? Z.cum[j - 1] : start), full(R.fDist[j]), full(R.dArr[j]), full(R.fiArr[j]), R.fCalls[j] ? '-' + full(R.fCalls[j]) : '', `<b class="${Z.cum[j] < 0 ? 'down' : ''}">${full(Z.cum[j])}</b>`]))
        + `<p class="small muted" style="margin-top:8px">No new investments. Lowest point ${full(Z.minV)} in ${Z.minY}. Sources: cash at start ${src('cash', 'Calculation')}; funds and capital calls ${src('ta')}; directs ${src('di')}; fixed income ${src('fi')} (${SET.fiCash ? 'counted as cash' : 'accrued inside the funds, $0 cash so far, so not counted'}).</p>`],
    };
    $('#bdPills').innerHTML = [['avail', `Available cash in ${y0}`], ['invested', 'Called'], ['calls', 'Uncalled']]
      .map(([k, l]) => `<button class="pill ${k === BD ? 'on' : ''}" data-k="${k}">${l}</button>`).join('');
    $$('#bdPills [data-k]').forEach(b => b.onclick = () => { BD = b.dataset.k; renderBreakdown(); });
    $('#bdBody').innerHTML = `<div class="card"><h3>${sec[BD][0]}</h3>${sec[BD][1]}</div>`;
  }

  let SHEET = 'book:Calculation';
  document.addEventListener('click', e => { const a = e.target.closest('[data-sheet]'); if (!a) return; e.preventDefault(); SHEET = a.dataset.sheet; go('sheet'); });
  $('#shBack').onclick = () => go('bd');
  const colName = i => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);

  function tbcSheet(F, f) {
    const fa = f.facts, H = F.header, col = n => H.indexOf(n), r = E.runFund(f);
    const set = (row, n, v) => { const j = col(n); if (j >= 0) row[j] = v; };
    const anchor = (F.grid.find(x => x[0] === E.ANCHOR) || new Array(H.length).fill(null)).slice();
    set(anchor, 'Beginning NAV', f.anchorNAV); set(anchor, 'Ending NAV', f.anchorNAV); set(anchor, 'Actual Paid-In (reported)', fa.paidIn); set(anchor, 'Cumulative (Actual + Forecast)', fa.paidIn);
    const grid = [anchor]; let nav = f.anchorNAV, unc = Math.max(0, fa.uncalled), cumD = fa.dists, cumPaid = fa.paidIn, cumNet = fa.dists - fa.paidIn;
    r.years.forEach((y, i) => {
      const row = new Array(H.length).fill(null), age = E.ANCHOR - fa.vintage + i + 1, c = r.calls[i], d = r.dists[i];
      cumD += d; cumPaid += c; cumNet += d - c;
      set(row, 'Calendar Year', y); set(row, 'Fund Age', age); set(row, 'Beginning NAV', nav); set(row, 'Beginning Uncalled', unc);
      set(row, 'Call Fraction', fa.uncalled > 0 ? c / fa.uncalled : 0); set(row, 'Actual Paid-In (reported)', fa.paidIn); set(row, 'Forecast Calls', c);
      set(row, 'Cumulative (Actual + Forecast)', cumPaid); set(row, 'NAV Growth', nav * fa.growth);
      set(row, 'Dist. Rate', Math.min(1, Math.max(fa.yield || 0, Math.pow(age / fa.life, fa.bow)))); set(row, 'Distributions', d);
      set(row, 'Cumulative Distributions', cumD); set(row, 'Ending NAV', r.endNAV[i]); set(row, 'Net CF to LP', d - c); set(row, 'Cumulative Net CF', cumNet);
      set(row, 'DPI', cumPaid ? cumD / cumPaid : 0); set(row, 'TVPI', cumPaid ? (cumD + r.endNAV[i]) / cumPaid : 0);
      grid.push(row); nav = r.endNAV[i]; unc -= c;
    });
    return Object.assign({}, F, { facts: Object.assign({}, F.facts, { commitment: fa.commitment, paidIn: fa.paidIn, navIn: fa.navIn, uncalled: fa.uncalled }), grid });
  }
  function renderSheet() {
    const [kind, key] = [SHEET.slice(0, SHEET.indexOf(':')), SHEET.slice(SHEET.indexOf(':') + 1)];
    const ext = $('#shExt');
    if (kind === 'fund') {
      let F = (window.FUND_SHEETS || {})[key];
      if (!F) { $('#shBody').innerHTML = '<div class="card">This fund has no tab in the TA model.</div>'; return; }

      const mf0 = M.funds.find(x => x.code === key), fc = F.header.indexOf('Forecast Calls');
      const moved = mf0 && fc >= 0 && E.runFund(mf0).calls.some((c, i) => Math.abs(c - ((F.grid[i + 1] || [])[fc] || 0)) > 1);
      const mf = mf0 && (TBC[key] || moved) ? mf0 : null;
      if (mf) F = tbcSheet(F, mf);
      $('#shTitle').textContent = `${key} · ${F.name}`; $('#shTabs').innerHTML = '';
      ext.style.display = 'none'; ext.href = '#';
      const fa = F.facts, money = v => v == null ? '' : full(v);
      const facts = [['Commitment', money(fa.commitment)], ['Vintage', fa.vintage], ['Paid-in', money(fa.paidIn)], ['Distributions to date', money(fa.dists)],
        ['NAV', money(fa.navIn)], ['Uncalled', money(fa.uncalled)], ['Life / bow', `${fa.life} / ${fa.bow}`], ['NAV growth', pct(fa.growth, 2)], ['Investment period', `${fa.invPeriod} yrs`]];
      const cell = (h, v) => v == null || v === '' || typeof v === 'string' ? (v === 'f' ? '' : esc(v ?? '')) : /Year|Age/.test(h) ? Math.round(v)
        : /Fraction|Rate/.test(h) ? pct(v, 2) : /DPI|TVPI/.test(h) ? v.toFixed(2) + 'x' : full(v);
      $('#shBody').innerHTML = `<div class="card" style="margin-bottom:16px"><div class="sh-facts">${facts.map(([l, v]) => `<div><div class="l">${l}</div><b>${v}</b></div>`).join('')}</div></div>
        ${F.fx && F.fx.length ? `<div class="card" style="margin-bottom:16px"><h3>Currency conversion (from this tab in the TA model)</h3><div class="tbl-wrap"><table><tbody>
          ${F.fx.map(r => `<tr>${r.map((v, j) => `<td class="${j ? 'n' : ''}">${v == null ? '' : typeof v === 'number' ? (Math.abs(v) < 1000 && v % 1 ? v.toLocaleString('en-US', { maximumFractionDigits: 4 }) : Math.round(v).toLocaleString('en-US')) : esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
          <p class="small muted" style="margin-top:8px">Commitment converted at the ECB rate on the investment date; paid-in and distributions are the back office's own USD figures. Every number on this page is in USD.</p></div>` : ''}
        <div class="card"><div class="tbl-wrap sh-grid"><table><thead><tr>${F.header.map(h => `<th class="n">${esc(h)}</th>`).join('')}</tr></thead><tbody>
        ${F.grid.map((r, i) => `<tr class="${i === 0 ? 'sh-actual' : ''}">${r.map((v, j) => `<td class="n">${cell(F.header[j], v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <p class="small muted" style="margin-top:8px">${F.currency && F.currency !== 'USD' ? `Fund currency ${esc(F.currency)}, shown in USD. ` : ''}First row is the ${E.ANCHOR} actuals; the rest is the TA projection.</p>${mf ? `<div class="note" style="margin-top:8px">Differs from the workbook: ${TBC[key] ? "this fund uses the To be Called list: commitment, paid-in and NAV seed, and " : ''}calls follow the 3-year investment period starting in the vintage year (the sheet starts the year after). Distributions are recalculated with the same TA formulas.</div>` : ''}</div>`;
      return;
    }
    const SS = window.SOURCE_SHEET, T = SS.tabs.find(t => t.name === key) || SS.tabs[0];
    $('#shTitle').textContent = 'Source of numbers'; ext.style.display = 'none';
    $('#shTabs').innerHTML = SS.tabs.map(t => `<button class="pill ${t === T ? 'on' : ''}" data-sheet="book:${esc(t.name)}">${esc(t.name)}</button>`).join('');
    const fmtCell = x => { const [v, k] = Array.isArray(x) ? x : [x, null]; return v == null ? '' : k === 'num' ? full(v) : k === 'pct' ? pct(v, 1) : esc(v); };
    const w = Math.max(...T.rows.map(r => r.length), 1);
    $('#shBody').innerHTML = `<div class="card"><div class="tbl-wrap sh-grid sh-book"><table><thead><tr><th></th>${Array.from({ length: w }, (_, i) => `<th>${colName(i)}</th>`).join('')}</tr></thead><tbody>
      ${T.rows.map((r, i) => `<tr><th>${i + 1}</th>${Array.from({ length: w }, (_, j) => { const x = r[j], num = Array.isArray(x) && x[1]; return `<td class="${num ? 'n' : ''}">${fmtCell(x)}</td>`; }).join('')}</tr>`).join('')}
      </tbody></table></div><p class="small muted" style="margin-top:8px">${esc(SS.file)}, tab ${esc(T.name)}.</p></div>`;
  }
  $('#dlXlsx').onclick = () => {
    const R = compute(M, SET), wb = XLSX.utils.book_new();
    const add = (name, rows) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
    add('Consolidated', [[`Consolidated cash forecast, ${SET.scenario} case, data as of ${SET.asOf}`], [],
      ['Year', 'Funds distributions', 'Direct exits', 'Fixed income', 'Total coming back', 'Capital calls', 'Net cash'],
      ...R.yrs.map((y, j) => [y, R.fDist[j], R.dArr[j], R.fiArr[j], R.gross[j], -R.fCalls[j], R.net[j]]),
      ['Total', R.tot.funds, R.tot.directs, R.tot.fi, R.tot.gross, -R.tot.calls, R.tot.net]]);
    add('Funds', [['Code', 'Fund', 'Status', ...R.yrs.map(y => `Dist ${y}`), ...R.yrs.map(y => `Calls ${y}`)],
      ...R.perFund.map(p => [p.f.code, p.f.name, p.f.status, ...p.d, ...p.c])]);
    add('Directs', [['Company', 'Investment', 'Status', 'Exit year', 'Deployed', 'Base proceeds', 'Up case', 'Scenario value', 'Lands in'],
      ...M.directs.map(r => { const p = R.directs.per.find(x => x.company === r.company && x.investment === r.investment); return [r.company, r.investment, r.status, r.exit, r.deployed, r.base, r.up, p ? p.value : 0, p ? p.year : '']; })]);
    add('Fixed income', [['Fund', 'Principal', ...R.yrs.map(y => `Income ${y}`)], ...R.fi.funds.map((f, i) => [f.name, M.fi.funds[i].principal, ...f.income]), ['SOFR path', '', ...R.fi.sofr]]);
    add('Answers', Object.entries(SET).map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : v]));
    add('Update log', [['When', 'What'], ...LOG.map(l => [l.when, l.what])]);
    XLSX.writeFile(wb, `Consolidated cash flow ${SET.asOf} ${SET.scenario}.xlsx`);
  };

  let openFund = null;
  function renderFunds() {
    const R = compute(M, SET);
    const fs = M.funds, sum = (a, k) => a.reduce((s, f) => s + (f.facts[k] || 0), 0);
    const active = fs.filter(f => f.status === 'active');
    const navNow = active.reduce((s, f) => s + f.anchorNAV, 0);
    const paid = sum(active, 'paidIn'), dists = sum(active, 'dists');
    const lifetime = R.perFund.reduce((s, p) => s + p.lifetime, 0);

    const ap = fs.filter(f => f.status !== 'writeoff' && f.status !== 'pipeline');
    const lifeCalls = R.perFund.reduce((s, p) => s + p.r.calls.reduce((a, b) => a + b, 0), 0);
    $('#fuKpis').innerHTML = kpi('Total commitment', fmt(sum(ap, 'commitment')), `${ap.length} active and planned funds`, 'var(--funds)') +
      kpi('Distributions to date', fmt(sum(ap, 'dists')), 'cash received, per the model', 'var(--funds)') +
      kpi('Reported NAV', fmt(sum(ap, 'navIn')), 'NAV seed carried in the model', 'var(--funds)') +
      kpi('Capital calls still to fund', fmt(lifeCalls), `incl. ${fmt(R.fCalls[0])} in ${R.yrs[0]}, ${fmt(R.fCalls[1])} in ${R.yrs[1]}, ${fmt(R.fCalls[2])} in ${R.yrs[2]}`, 'var(--calls)') +

      kpi('Net cash from today', fmt(lifetime - lifeCalls), `${fmt(lifetime)} still to come back (${R.yrs[0]} to the end of each fund's life) less ${fmt(lifeCalls)} still to call. The ${fmt(sum(ap, 'paidIn'))} already paid in is not counted again. Lifetime: ${fmt(sum(ap, 'dists') + lifetime)} back on ${fmt(sum(ap, 'paidIn') + lifeCalls)} paid in`, 'var(--funds)', true);
    const shTxt = SET.scenario === 'base' ? 'Base case: each fund grows at its own rate from its TA tab' : `${SET.scenario === 'bear' ? 'Bear' : 'Bull'} case: each fund's growth ${SET.scenario === 'bear' ? 'minus' : 'plus'} ${FUNDS_SHIFT * 100} points; calls are the same in every case`;
    $('#fuChartSub').textContent = `TA model. ${SET.growthMode === 'uniform' ? `Uniform growth ${pct(SET.growthUniform, 2)}` : shTxt}. Growth comes from each fund's track record ((NAV + distributions) / paid-in, per year); funds with under 3 years of history use the 4.50% portfolio benchmark.`;
    chart('fuChart', { type: 'bar', data: { labels: R.yrs, datasets: [
      { label: 'Distributions', data: R.fDist, backgroundColor: css('--funds'), borderRadius: 4 },
      { label: 'Capital calls', data: R.fCalls.map(v => -v), backgroundColor: css('--calls'), borderRadius: 4 }] },
      options: { scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, grid: { color: css('--line') }, border: { display: false }, ticks: { callback: v => fmt(v) } } } } });
    drawFundTable(R);
  }

  let FU_SORT = { k: 'vintage', dir: -1 };
  function fuKey(p, k) { const fa = p.f.facts;
    return k === 'name' ? p.f.name.toLowerCase() : k === 'nav' ? p.f.anchorNAV : k === 'growth' ? (SET.growthMode === 'uniform' ? SET.growthUniform : fa.growth)
      : k === 'calls' ? p.calls : k === 'total' ? p.total : fa[k] || 0; }
  function drawFundTable(R) {
    const q = ($('#fuSearch').value || '').toLowerCase();
    const rows = R.perFund.filter(p => !q || p.f.name.toLowerCase().includes(q) || p.f.code.toLowerCase().includes(q))
      .sort((a, b) => FU_SORT.dir * (fuKey(a, FU_SORT.k) < fuKey(b, FU_SORT.k) ? -1 : fuKey(a, FU_SORT.k) > fuKey(b, FU_SORT.k) ? 1 : b.total - a.total));
    const th = (k, l, n) => `<th class="${n ? 'n ' : ''}sortable" data-sort="${k}" style="cursor:pointer">${l}${FU_SORT.k === k ? (FU_SORT.dir < 0 ? ' ▾' : ' ▴') : ''}</th>`;
    let t = `<thead><tr>${th('name', 'Fund')}${th('vintage', 'Vintage')}${th('commitment', 'Committed', 1)}${th('paidIn', 'Paid-in', 1)}${th('dists', 'Received', 1)}${th('nav', 'Start NAV', 1)}${th('growth', SET.scenario === 'base' ? 'Growth' : `Growth (${SET.scenario})`, 1)}${th('calls', `Calls ${R.yrs[0]}+`, 1)}${th('total', `Dist ${R.yrs[0]}-${R.yrs[R.yrs.length - 1]}`, 1)}<th class="n" title="(received to date + every projected distribution) / (paid-in + every call). Each fund pays out its whole NAV by the end of its life, so this is DPI and TVPI at the end">DPI proj. (end of life)</th></tr></thead><tbody>`;
    for (const p of rows) {
      const f = p.f, fa = f.facts;
      const g = (SET.growthMode === 'uniform' ? SET.growthUniform : fa.growth) + (SET.scenario === 'bear' ? -FUNDS_SHIFT : SET.scenario === 'bull' ? FUNDS_SHIFT : 0);
      const tv = (fa.paidIn + p.calls) ? (fa.dists + p.lifetime) / (fa.paidIn + p.r.calls.reduce((a, b) => a + b, 0)) : null;
      const badges = (f.status !== 'active' ? `<span class="badge">${f.status}</span> ` : '') + (f.updated ? `<span class="badge upd">updated</span> ` : '') + (f.moves && f.moves.length ? `<span class="badge upd" title="${f.moves.map(m => m.from + ' payout paid in ' + m.to).join('; ')}">payout moved</span> ` : '') + (f.overrides && !p.r.old ? `<span class="badge warn">hard-typed</span>` : '') + (p.r.old ? `<span class="badge" title="10+ years old: DPI ${p.r.old.dpi.toFixed(2)}x, TVPI ${p.r.old.tvpi.toFixed(2)}x. Counts ${Math.round(p.r.old.share * 100)}% of today's NAV, no growth, paid evenly ${p.r.old.spread > 1 ? `${E.ANCHOR + 2}-${p.r.old.lastYear}` : `in ${E.ANCHOR + 2}`} (by year ${SET.old10.endAge})">10+ yrs: ${p.r.old.bucket}, ${Math.round(p.r.old.share * 100)}%</span>` : '');
      t += `<tr class="click" data-code="${f.code}"><td><b>${esc(f.name)}</b> <span class="mono muted">${f.code}</span> ${badges}</td><td>${fa.vintage}</td>
        <td class="n">${fmt(fa.commitment)}</td><td class="n">${fmt(fa.paidIn)}</td><td class="n">${fmt(fa.dists)}</td><td class="n">${fmt(f.anchorNAV)}</td>
        <td class="n">${pct(g, 2)}</td><td class="n">${p.calls ? fmt(p.calls) : ''}</td><td class="n"><b>${fmt(p.total)}</b></td><td class="n">${mult(tv)}</td></tr>`;
      if (openFund === f.code) {
        const facts = [['Investment period', fa.invPeriod + ' yrs'], ['Uncalled', full(fa.uncalled)],
          ['Reported NAV', full(fa.navIn)], ['Geography', f.geography || ''], ['Currency', f.currency]];

        const ed = (k, v, step) => `<div><span>${k === 'life' ? 'Life (yrs)' : 'Bow'}</span><input class="cell-in fu-ed" style="width:70px" type="number" step="${step}" data-code="${f.code}" data-k="${k}" value="${v}"></div>`;
        const payYears = p.r.years.filter((y, i) => p.r.dists[i] >= 1 && i < p.r.years.length - 1);
        const mv = (f.moves || []).map((m, i) => `<span class="pill" style="margin-right:6px">${m.from} payout → ${m.to} <button type="button" class="cm-link fu-mvx" data-code="${f.code}" data-i="${i}" title="Undo this move">×</button></span>`).join('');
        const moveBox = `<div class="note fu-move" style="margin-bottom:10px"><b>Move a payout</b> <span class="small muted ex">e.g. a sale that will slip a year. The fund keeps the money in its NAV until then.</span>
          <div class="row" style="gap:8px;margin-top:6px;align-items:center;flex-wrap:wrap">${mv}
          <select class="fu-mvf" data-code="${f.code}">${payYears.map(y => `<option value="${y}">${y} (${fmt(p.r.dists[p.r.years.indexOf(y)])})</option>`).join('')}</select>
          <span>to</span><select class="fu-mvt" data-code="${f.code}">${p.r.years.slice(1).map(y => `<option>${y}</option>`).join('')}</select>
          <button type="button" class="pill fu-mva" data-code="${f.code}">Move</button></div></div>`;
        t += `<tr class="detail"><td colspan="10"><div class="detail-grid">${fa.life < 0.01 ? '<div><span>Life</span>finished</div>' : p.r.old ? `<div title="10+ year fund: the 10+ year rule sets its payouts, so life and bow do not apply. Use Move a payout."><span>Life</span>${fa.life} yrs (not used)</div><div><span>Bow</span>${fa.bow} (not used)</div>` : ed('life', fa.life, 1) + ed('bow', fa.bow, 0.5)}${facts.map(([k, v]) => `<div><span>${k}</span>${esc(v)}</div>`).join('')}</div>
          ${moveBox}
          ${p.r.old ? `<div class="note" style="margin-bottom:10px"><b>10+ years old (the 10+ year rule):</b> DPI ${p.r.old.dpi.toFixed(2)}x, TVPI ${p.r.old.tvpi.toFixed(2)}x, so <b>${p.r.old.bucket}</b>. Counts ${Math.round(p.r.old.share * 100)}% of today's NAV (${full(p.r.old.counted)}), no growth, paid evenly ${p.r.old.spread > 1 ? `${E.ANCHOR + 2}-${p.r.old.lastYear}` : `in ${E.ANCHOR + 2}`} (by year ${SET.old10.endAge}, or next year if the fund is already past it). Not the TA curve.</div>` : ''}
          ${f.overrides && !p.r.old ? `<div class="note" style="margin-bottom:10px"><b>Hard-typed distributions kept from the workbook:</b> ${Object.entries(f.overrides).filter(([, v]) => v).map(([y, v]) => `${y} ${full(v)}`).join(', ')}. This is not a formula projection.</div>` : ''}
          ${f.updated ? `<div class="note" style="margin-bottom:10px"><b>Updated:</b> ${f.updated.map(u => `${u.field} ${fieldVal(u.field, u.old)} to ${fieldVal(u.field, u.new)} (${esc(u.src)}, ${u.at})`).join('; ')}</div>` : ''}
          <div class="tbl-wrap"><table><thead><tr><th>Year</th>${p.r.years.map(y => `<th class="n">${y}</th>`).join('')}</tr></thead><tbody>
          <tr><td>Calls</td>${p.r.calls.map(v => `<td class="n">${v ? fmt(v) : ''}</td>`).join('')}</tr>
          <tr><td>Distributions</td>${p.r.dists.map(v => `<td class="n">${fmt(v)}</td>`).join('')}</tr>
          <tr><td>Ending NAV</td>${p.r.endNAV.map(v => `<td class="n muted">${fmt(v)}</td>`).join('')}</tr></tbody></table></div></td></tr>`;
      }
    }
    $('#fuTbl').innerHTML = t + '</tbody>';
    $$('#fuTbl tr.click').forEach(tr => tr.onclick = () => { openFund = openFund === tr.dataset.code ? null : tr.dataset.code; drawFundTable(R); });
    const fuOf = c => M.funds.find(x => x.code === c);
    const stamp = (f, field, o, nv) => { f.updated = (f.updated || []).concat([{ field, old: o, new: nv, src: 'edited on the Funds page', at: new Date().toISOString().slice(0, 10) }]); };
    $$('#fuTbl .fu-ed').forEach(inp => { inp.onclick = e => e.stopPropagation(); inp.onchange = () => {
      const f = fuOf(inp.dataset.code), k = inp.dataset.k, v = parseFloat(inp.value);
      if (!(v > 0) || (k === 'life' && v > 60)) { inp.value = f.facts[k]; toast(k === 'life' ? 'Life must be between 1 and 60 years' : 'Bow must be above 0'); return; }
      addLog({ what: `${f.name} (${f.code}): ${k} ${f.facts[k]} to ${v}` }); stamp(f, k, f.facts[k], v); f.facts[k] = v;
      save(); renderFunds(); toast('Saved and recalculated'); }; });
    $$('#fuTbl .fu-move select').forEach(el => el.onclick = e => e.stopPropagation());
    $$('#fuTbl .fu-mva').forEach(b => b.onclick = e => { e.stopPropagation();
      const f = fuOf(b.dataset.code), box = b.closest('.fu-move'), from = +box.querySelector('.fu-mvf').value, to = +box.querySelector('.fu-mvt').value;
      if (!from || !(to > from)) { toast('Pick a later year to move it to'); return; }
      const r = compute(M, SET).perFund.find(x => x.f.code === f.code).r, amt = r.dists[r.years.indexOf(from)];
      f.moves = (f.moves || []).concat([{ from, to }]);
      addLog({ what: `${f.name} (${f.code}): ${from} payout (${full(amt)}) moved to ${to}` }); save(); renderFunds(); toast('Saved and recalculated'); });
    $$('#fuTbl .fu-mvx').forEach(b => b.onclick = e => { e.stopPropagation();
      const f = fuOf(b.dataset.code), m = f.moves[+b.dataset.i];
      f.moves = f.moves.filter((_, i) => i !== +b.dataset.i); if (!f.moves.length) delete f.moves;
      addLog({ what: `${f.name} (${f.code}): undid moving the ${m.from} payout to ${m.to}` }); save(); renderFunds(); toast('Saved and recalculated'); });
    $$('#fuTbl th[data-sort]').forEach(h => h.onclick = () => { const k = h.dataset.sort;
      FU_SORT = FU_SORT.k === k ? { k, dir: -FU_SORT.dir } : { k, dir: k === 'name' ? 1 : -1 }; drawFundTable(R); });
  }
  $('#fuSearch').oninput = () => drawFundTable(compute(M, SET));

  function renderDirects() {
    const R = compute(M, SET);
    const act = M.directs.filter(r => r.status === 'Active');
    const inact = M.directs.filter(r => r.status !== 'Active');
    const s = (a, k) => a.reduce((x, r) => x + (r[k] || 0), 0);
    const companies = new Set(act.map(r => r.company)).size;
    const intOf = r => SET.accrual && !r.confirmed ? (ACCR_MAP[r.company + '|' + r.investment] || 0) : 0;
    const accrTot = act.filter(r => r.exit).reduce((a, r) => a + intOf(r), 0);
    const base = (s(act.filter(r => r.exit), 'base') + accrTot) * SET.directsMult, up = (s(act.filter(r => r.exit), 'up') + accrTot) * SET.directsMult;
    $('#diAccr').checked = !!SET.accrual;
    const allInt = ACCR.rows.reduce((a, x) => a + x.interest, 0), nNotes = ACCR.rows.filter(x => x.interest).length;
    $('#diAccrHint').innerHTML = SET.accrual
      ? `On by default: +${fmt(allInt)} across ${nNotes} notes at the loan-agreement rates (SOFR ${ACCR.sofr.rate.toFixed(2)}% as of ${ACCR.sofr.as_of} + 8%, or fixed 12%), paid at each note's exit. Untick to see the sheet values only.`
      : `Off: the base case uses the Directs sheet values. Ticking adds ${fmt(allInt)} of interest to exit on ${nNotes} notes.`;

    const proj = act.filter(r => r.exit), dep = s(proj, 'deployed'), crm = M.directs;
    const caseTot = sc => Object.values(E.runDirects(M.directs, { scenario: sc, bearMode: SET.directsBear, mult: SET.directsMult, accrual: SET.accrual ? ACCR_MAP : null }).byYear).reduce((a, v) => a + v, 0);
    $('#diKpis').innerHTML = kpi('Deployed, active', fmt(dep), `${proj.length} investments, ${new Set(proj.map(r => r.company)).size} companies`, 'var(--directs)') +
      kpi('NAV', fmt(s(proj, 'nav')), `${mult(s(proj, 'nav') / dep)} on cost`, 'var(--directs)') +

      kpi('Bear case', fmt(caseTot('bear')), mult(caseTot('bear') / dep), 'var(--calls)', SET.scenario === 'bear') +
      kpi('Base case', fmt(caseTot('base')), mult(caseTot('base') / dep) + (accrTot ? ' · with accrual' : ''), 'var(--directs)', SET.scenario === 'base') +
      kpi('Bull case', fmt(caseTot('bull')), mult(caseTot('bull') / dep), 'var(--directs)', SET.scenario === 'bull') +
      kpi('Deployed since inception', fmt(s(crm, 'deployed')), `${crm.length} investments in the CRM`, null);
    const ys = [...new Set(act.filter(r => r.exit).map(r => r.exit))].sort();
    const by = k => ys.map(y => act.filter(r => r.exit === y).reduce((a, r) => a + r[k] + intOf(r), 0) * SET.directsMult);
    chart('diChart', { type: 'bar', data: { labels: ys, datasets: [
      { label: 'Base', data: by('base'), backgroundColor: SET.scenario === 'bull' ? css('--line-2') : css('--directs'), borderRadius: 4 },
      { label: 'Bull', data: by('up'), backgroundColor: SET.scenario === 'bull' ? css('--directs') : css('--line-2'), borderRadius: 4 }] } });
    drawDirectsTable(R);
    drawCatalytic();
    drawAccrual(act);
    drawBackoffice();
  }
  function drawCatalytic() {
    const C = M.catalytic || [];
    const money = (i, k, v) => `<input class="cell-in money-in" style="width:96px" type="text" inputmode="numeric" data-ci="${i}" data-k="${k}" value="${commas(Math.round(v || 0))}">`;
    $('#diCatTbl').innerHTML = `<thead><tr><th>Investment</th><th>Date</th><th>Exit</th><th class="n">Invested</th><th class="n">Bear</th><th class="n">Base</th><th class="n">Bull</th></tr></thead><tbody>` +
      C.map((c, i) => `<tr><td><b>${esc(c.name)}</b>${c.updated ? ' <span class="badge upd">updated</span>' : ''}</td><td>${esc(c.date || '')}</td><td><input class="cell-in" style="width:64px" type="number" data-ci="${i}" data-k="exit" value="${c.exit || ''}"></td><td class="n">${full(c.deployed)}</td><td class="n">${money(i, 'bear', c.bear)}</td><td class="n">${money(i, 'base', c.base)}</td><td class="n">${money(i, 'up', c.up)}</td></tr>`).join('') +
      `<tr class="total"><td colspan="3">Total</td><td class="n">${full(C.reduce((a, c) => a + c.deployed, 0))}</td><td class="n">${full(C.reduce((a, c) => a + c.bear, 0))}</td><td class="n">${full(C.reduce((a, c) => a + c.base, 0))}</td><td class="n">${full(C.reduce((a, c) => a + c.up, 0))}</td></tr></tbody>`;
    $$('#diCatTbl input').forEach(inp => inp.onchange = () => {
      const c = M.catalytic[+inp.dataset.ci], k = inp.dataset.k;
      if (k === 'exit') { const v = parseInt(inp.value); if (!(v >= 2026 && v <= 2060)) { inp.value = c.exit; toast('Exit year must be between 2026 and 2060'); return; } addLog({ what: `Catalytic ${c.name}: exit ${c.exit} to ${v}` }); c.exit = v; }
      else { const v = Math.max(0, unComma(inp.value)), nm = { bear: 'bear', base: 'base', up: 'bull' }[k]; addLog({ what: `Catalytic ${c.name}: ${nm} ${full(c[k])} to ${full(v)}` }); c[k] = v; }
      c.updated = true; save(); renderDirects(); toast('Saved and recalculated');
    });
  }

  function drawAccrual(act) {
    const live = new Map(act.map(r => [r.company + '|' + r.investment, r]));
    $('#diAccrSub').textContent = `From the directs dashboard of ${ACCR.asOf} (${ACCR.source}). Balance today = the back office's cost, which already includes interest added to principal so far; interest then compounds yearly to the exit year. ${SET.accrual ? 'Included in every number on this site.' : 'Not included right now (box unticked).'}`;
    let t = `<thead><tr><th>Note</th><th>Contract terms</th><th class="n">Rate</th><th class="n">Balance today</th><th class="n">Exit</th><th class="n">Interest added at exit</th><th>Checked against memo / contract</th><th>Source</th></tr></thead><tbody>`;
    for (const a of ACCR.rows) {
      const r = live.get(a.company + '|' + a.investment);
      t += `<tr><td><b>${esc(a.company)}</b><div class="small muted">${esc(a.investment)}</div></td><td class="small" style="max-width:260px">${esc(a.contract)}<div class="muted">${esc(a.flag)}</div></td>
        <td class="n">${a.rate != null ? (a.rate * 100).toFixed(2) + '%' : '<b>none</b>'}</td><td class="n">${full(a.balance)}</td><td class="n">${r ? r.exit : a.exit}</td>
        <td class="n"><b>${full(a.interest)}</b></td><td class="small">${a.memoCheck ? esc(a.memoCheck) : '<span class="badge warn">pending</span> Waiting on the list of notes that accrue'}</td>
        <td class="small"><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.doc)}</a></td></tr>`;
    }
    t += `<tr class="total"><td colspan="5">Total</td><td class="n">${full(ACCR.rows.reduce((x, a) => x + a.interest, 0))}</td><td colspan="2"></td></tr>`;
    $('#diAccrTbl').innerHTML = t + '</tbody>';
  }

  const CAY_WHY = {
    'Cinder Analytics': "Not in the back office yet. Source of numbers: Pre-Seed SAFE $400K + Bridge $200K, from the CRM.",
    'Brightpath LLC': 'Back office: impaired to nil at Dec 31, 2025, part of the bridge repaid. The model keeps the $40K recovery cap.',
    'Bloomwell': 'Back office: fully impaired. The $28,450 distribution confirmed Oct 14 is not booked there yet.',
    'Gridline Robotics': 'Back office carries it at the $241,330 transfer value after the acquisition. The model keeps the original amount invested.',
    'Riverbend Commons': "Catalytic in the source of numbers, so outside the directs book.",
    'Lumen Literacy': "Back office's cost counts the converted seed notes at their $362,480 conversion value; the model carries them as separate inactive rounds ($330,000 cost).",
    'Ostrava Ed': 'Written off; the back office shows it impaired to nil.',
  };
  function drawBackoffice() {
    const CY = window.BACKOFFICE_SYNC; if (!CY) { $('#diCaySub').textContent = 'No back-office book loaded.'; return; }
    const cos = [...new Set([...CY.directs.map(d => d.company), ...M.directs.filter(r => r.status === 'Active').map(r => r.company)])].sort((a, b) => a.localeCompare(b));
    let ok = 0, t = `<thead><tr><th>Company</th><th class="n">Back office cost</th><th class="n">Model, invested</th><th class="n">Model, balance (NAV)</th><th class="n">Back office received</th><th>Result</th></tr></thead><tbody>`;
    for (const c of cos) {
      const d = CY.directs.find(x => x.company === c) || { cost: 0, received: 0, interestCash: 0, lines: [] };
      const act = M.directs.filter(r => r.company === c && r.status === 'Active');
      const dep = act.reduce((a, r) => a + r.deployed, 0), nav = act.reduce((a, r) => a + r.nav, 0);
      const seed = c === 'Lumen Literacy' ? 362480 : 0;
      const match = Math.abs(d.cost - dep - seed) < 2 || Math.abs(d.cost - nav) < 2;
      if (match) ok++;
      t += `<tr><td><b>${esc(c)}</b>${d.lines.length ? `<div class="small muted">${esc(d.lines.join('; '))}</div>` : ''}</td><td class="n">${full(d.cost)}</td><td class="n">${full(dep)}</td><td class="n muted">${full(nav)}</td>
        <td class="n">${d.received || d.interestCash ? full(d.received + d.interestCash) : ''}</td>
        <td class="small" style="max-width:320px">${match ? '<span class="badge upd">matches</span>' + (CAY_WHY[c] ? ' ' + esc(CAY_WHY[c]) : '') : `<span class="badge warn">explained</span> ${esc(CAY_WHY[c] || 'Difference not explained yet.')}`}</td></tr>`;
    }
    $('#diCaySub').textContent = `Back office, as at ${CY.asOf} (${CY.source}). ${ok} of ${cos.length} companies tie to the dollar; each remaining difference is a known decision or classification, explained in the last column. Convertible notes tie on the balance, since the back office adds interest to principal.`;
    $('#diCayTbl').innerHTML = t + '</tbody>';
  }
  $('#diAccr').onchange = e => { SET.accrual = e.target.checked; addLog({ what: `Accrued interest on the convertible notes ${SET.accrual ? 'included' : 'excluded'}` }); save(); renderDirects(); toast('Saved and recalculated'); };
  function drawDirectsTable(R) {
    const q = ($('#diSearch').value || '').toLowerCase();
    const rows = M.directs.map((r, i) => [r, i]).filter(([r]) => !q || r.company.toLowerCase().includes(q));
    const act = rows.filter(([r]) => r.status === 'Active').sort((a, b) => (a[0].exit || 9999) - (b[0].exit || 9999) || a[0].company.localeCompare(b[0].company));
    const inact = rows.filter(([r]) => r.status !== 'Active');

    const intOf = r => SET.accrual && !r.confirmed ? (ACCR_MAP[r.company + '|' + r.investment] || 0) : 0;
    const money = (i, k, v) => `<input class="cell-in money-in" style="width:96px" type="text" inputmode="numeric" data-i="${i}" data-k="${k}" value="${commas(Math.round(v || 0))}">`;
    let t = `<thead><tr><th>Company</th><th>Round</th><th>Basis</th><th>Exit</th><th class="n">Deployed</th><th class="n">NAV</th><th class="n">MOIC</th><th class="n">Bear</th><th class="n">Base</th><th class="n">Bull</th></tr></thead><tbody>`;
    for (const [r, i] of act) {
      const bm = r.deployed ? r.base / r.deployed : 0, it = intOf(r);
      t += `<tr><td><b>${esc(r.company)}</b> ${r.updated ? '<span class="badge upd">updated</span>' : ''}</td><td>${esc(r.investment)}<div class="small muted">${esc(r.type || '')}</div></td>
        <td class="small">${esc(r.basis || '')}</td>
        <td><input class="cell-in" style="width:64px" type="number" data-i="${i}" data-k="exit" value="${r.exit || ''}"></td>
        <td class="n">${full(r.deployed)}</td><td class="n muted">${full(r.nav)}</td>
        <td class="n"><input class="cell-in" type="number" step="0.05" data-i="${i}" data-k="mult" value="${bm.toFixed(2)}"></td>
        <td class="n">${money(i, 'bear', r.bear ?? r.base * 0.5)}</td><td class="n">${money(i, 'base', r.base)}${it ? `<div class="small muted">+ ${fmt(it * SET.directsMult)} interest</div>` : ''}</td><td class="n">${money(i, 'up', r.up)}</td></tr>`;
    }
    if (inact.length) {
      t += `<tr class="grp"><td colspan="10">Inactive and written off, ${inact.length} rounds</td></tr>`;
      for (const [r] of inact) t += `<tr class="muted"><td>${esc(r.company)}</td><td>${esc(r.investment)}</td><td></td><td></td><td class="n">${full(r.deployed)}</td><td class="n">${full(r.nav)}</td><td></td><td class="n">$0</td><td class="n">$0</td><td class="n">$0</td></tr>`;
    }
    $('#diTbl').innerHTML = t + '</tbody>';
    $$('#diTbl input.cell-in').forEach(inp => inp.onchange = () => {
      const r = M.directs[+inp.dataset.i], k = inp.dataset.k;
      if (k === 'bear' || k === 'base' || k === 'up') {
        const v = Math.max(0, unComma(inp.value)), nm = { bear: 'bear', base: 'base', up: 'bull' }[k], old = k === 'bear' ? (r.bear ?? r.base * 0.5) : r[k];
        r[k] = v; addLog({ what: `${r.company} ${r.investment}: ${nm} ${full(old)} to ${full(v)}` });
        r.updated = true; save(); renderDirects(); toast('Saved and recalculated'); return;
      }
      const v = parseFloat(inp.value);
      if (isNaN(v)) return;
      if (k === 'exit' && (v < E.ANCHOR || v > 2060)) { inp.value = r.exit || ''; toast('Exit year must be between 2025 and 2060'); return; }
      if (k === 'mult' && (v < 0 || v > 50)) { inp.value = (r.base / r.deployed).toFixed(2); toast('Multiple must be between 0x and 50x'); return; }
      if (k === 'exit') { addLog({ what: `${r.company} ${r.investment}: exit ${r.exit} to ${v}` }); r.exit = Math.round(v); }
      else { const old = r.base; const kk = r.base ? (v * r.deployed) / r.base : 1; r.base = v * r.deployed; r.up = r.up * (isFinite(kk) && r.base ? kk : 1); if (r.bear != null) r.bear = r.bear * (isFinite(kk) && r.base ? kk : 1);
        addLog({ what: `${r.company} ${r.investment}: base ${full(old)} to ${full(r.base)} (${v.toFixed(2)}x)` }); }
      r.updated = true; save(); renderDirects(); toast('Saved and recalculated');
    });
  }
  $('#diSearch').oninput = () => drawDirectsTable(compute(M, SET));

  function renderFI() {
    const R = compute(M, SET);
    const fi = M.fi, prin = fi.funds.reduce((a, f) => a + f.principal, 0), com = fi.funds.reduce((a, f) => a + f.committed, 0);
    const y1 = R.fi.total[0];
    $('#fiKpis').innerHTML = kpi('Capital invested', fmt(prin), `Committed ${fmt(com)}`, 'var(--fi)') +

      kpi('Income a year', fmt(R.fi.total[1]), `${pct(R.fi.total[1] / prin, 2)} blended return · ${fmt(y1)} in Jul-Dec ${R.yrs[0]}`, 'var(--fi)') +
      kpi(`Income, ${SET.horizon} yrs`, fmt(cashPlan(M, SET, SC).fiInc.reduce((a, b) => a + b, 0)), 'under the Scenarios plan', null, true) +

      kpi('Cash received to date', fmt(fi.funds.reduce((a, f) => a + (f.distToDate || 0), 0)), 'Back office, all three funds', 'var(--calls)');

    const P = cashPlan(M, SET, SC);
    $('#fiPlanSub').textContent = `From the Scenarios page: starts at ${fmt(P.start)} (${fmt(P.fiStart)} in fixed income today plus ${fmt(SC.startCash || 0)} cash), earns ${(P.rate * 100).toFixed(2)}% a year on last year's balance, and takes in or pays out whatever the plan leaves over.`;
    chart('fiPlan', { type: 'bar', data: { labels: P.yrs, datasets: [
      { type: 'line', label: 'Net cash at year end (cash + FI book)', data: P.cum, borderColor: css('--fi'), backgroundColor: css('--fi'), yAxisID: 'y', pointRadius: 3, borderWidth: 2.5, tension: .25 },
      { label: 'Income earned', data: P.fiInc, backgroundColor: css('--line-2'), yAxisID: 'y', borderRadius: 3 }] },
      options: { plugins: { legend: { display: true, position: 'bottom', labels: { boxWidth: 10, boxHeight: 10 } }, tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${full(c.parsed.y)}` } } },
        scales: { x: { grid: { display: false } }, y: { grid: { color: css('--line') }, border: { display: false }, ticks: { callback: v => fmt(v) } } } } });
    $('#fiPlanTbl').innerHTML = `<thead><tr><th>Year</th><th class="n">Change in net cash</th><th class="n">FI income earned</th><th class="n">Net cash at year end</th></tr></thead><tbody>` +
      P.yrs.map((y, j) => { const d = P.cum[j] - (j ? P.cum[j - 1] : P.start); return `<tr><td><b>${y}</b></td><td class="n ${d < 0 ? 'down' : ''}">${d > 0 ? '+' : ''}${full(d)}</td><td class="n">${full(P.fiInc[j])}</td><td class="n ${P.cum[j] < 0 ? 'down' : ''}"><b>${full(P.cum[j])}</b></td></tr>`; }).join('') + '</tbody>';
    const S = ['bear', 'base', 'bull'].map(s => compute(M, SET, s).fi.sofr);
    $('#fiSofrSub').textContent = `Base path with the ${fi.bandBps} bps bear and bull band.`;
    chart('fiSofr', { type: 'line', data: { labels: R.yrs, datasets: [
      { label: 'Bull', data: S[2], borderColor: css('--line-2'), borderDash: [5, 4], pointRadius: 0, borderWidth: 1.5 },
      { label: 'Base', data: S[1], borderColor: css('--fi'), pointRadius: 3, borderWidth: 2.5, tension: .25 },
      { label: 'Bear', data: S[0], borderColor: css('--line-2'), borderDash: [5, 4], pointRadius: 0, borderWidth: 1.5 }] },
      options: { plugins: { tooltip: { callbacks: { label: c => ` ${c.dataset.label}: ${c.parsed.y.toFixed(2)}%` } } }, scales: { y: { grid: { color: css('--line') }, border: { display: false }, ticks: { callback: v => v.toFixed(2) + '%' } } } } });
    let t = `<thead><tr><th>Fund</th><th>Entity</th><th class="n">Committed</th><th class="n">Invested</th><th>Statement</th><th class="n">Stmt yield</th><th class="n">SOFR then</th><th class="n">Spread</th><th class="n">Return ${R.yrs[0]}</th><th class="n">Income ${R.yrs[0]}</th></tr></thead><tbody>`;
    fi.funds.forEach((f, i) => {
      const over = f.committed && f.principal > f.committed * 1.01;
      t += `<tr><td><b>${esc(f.name)}</b> ${f.updated ? '<span class="badge upd">updated</span>' : ''} ${over ? `<span class="badge warn">${pct(f.principal / f.committed, 0)} of commitment</span>` : ''}</td><td>${esc(f.entity)}</td>
        <td class="n">${full(f.committed)}</td><td class="n">${full(f.principal)}</td><td>${esc(f.statementAsOf)}</td><td class="n">${f.statementYield.toFixed(2)}%</td><td class="n">${f.sofrAtStatement.toFixed(2)}%</td>
        <td class="n">${((f.statementYield - f.sofrAtStatement) * 100).toFixed(0)} bps</td><td class="n">${R.fi.funds[i].ret[0].toFixed(2)}%</td><td class="n"><b>${full(R.fi.funds[i].income[0])}</b></td></tr>`;
    });
    $('#fiTbl').innerHTML = t + '</tbody>';
    $('#fiNote').innerHTML = `<b>Read this before quoting the income as cash.</b> The back office records $0 distributions and $0 cash interest on all three funds since inception. That fits evergreen funds accruing into NAV, so every dollar here is accrued, not received. Meridian Credit EM has one facility in wind-down, so its trailing yield likely understates the run rate. Baobab Opportunity Fund is two allocations totalling $4.0M (the back-office book still shows the first $2.5M commitment); income runs off the $4.0M at work. No fixed income investments dated 2026 are in the data yet.`;
  }

  function bookMultiple(model) {
    const a = model.directs.filter(r => r.status === 'Active' && r.exit);
    const dep = a.reduce((x, r) => x + r.deployed, 0);
    return dep ? a.reduce((x, r) => x + r.base, 0) / dep : 1;
  }
  const PRESETS = {
    zero: { label: 'Committed only (invest nothing new)', fn: () => ({ fi: 0, funds: 0, directs: 0 }) },
    budget: { label: 'Repeat the 2025 budget every year', fn: () => ({ fi: BUDGET_2025.fi, funds: BUDGET_2025.funds, directs: BUDGET_2025.directs }) },
    directs: { label: 'Everything into directs', fn: () => ({ fi: 0, funds: 0, directs: BUDGET_2025.fi + BUDGET_2025.funds + BUDGET_2025.directs }) },
    funds: { label: 'Everything into funds', fn: () => ({ fi: 0, funds: BUDGET_2025.fi + BUDGET_2025.funds + BUDGET_2025.directs, directs: 0 }) },
    fi: { label: 'Everything into fixed income', fn: () => ({ fi: BUDGET_2025.fi + BUDGET_2025.funds + BUDGET_2025.directs, funds: 0, directs: 0 }) },
  };
  function presetAlloc(key, set) { const a = {}; years(set).forEach(y => a[y] = PRESETS[key].fn()); return a; }

  function done2026(model) {
    const by = (CASH_BASIS.byYear || {})[2026] || {};

    return { funds: DONE_2026_FUNDS,
      directs: by.directs || 0, catalytic: by.catalytic || 0 };
  }
  function cashPlan(model, set, sc, scenario) {
    const R = compute(model, set, scenario);
    const yrs = R.yrs, n = yrs.length, sce = scenario || set.scenario;
    const prin = model.fi.funds.reduce((a, f) => a + f.principal, 0);

    const band = (model.fi.bandBps || 0) / 10000, lossAdj = (lossFor(set, sce) - (set.lossBps ?? 125)) / 10000;
    const rate = (sc.p.fiRate ?? FI_RATE_DEFAULT) + (sce === 'bull' ? band : sce === 'bear' ? -band : 0) - lossAdj;
    const p = Object.assign({}, sc.p, { fiReturn: yrs.map(() => 0), directsMult: sc.p.directsMult ?? 1 });
    const alloc = {}, D26 = done2026(model);
    Object.entries(sc.alloc || {}).forEach(([y, v]) => { alloc[y] = +y === 2026 ? { fi: v.fi || 0, funds: Math.max(0, (v.funds || 0) - D26.funds), directs: Math.max(0, (v.directs || 0) - D26.directs), catalytic: Math.max(0, (v.catalytic || 0) - D26.catalytic) } : v; });
    const fiIn = yrs.map(() => 0);
    const noFi = {};
    Object.entries(alloc).forEach(([y, v]) => { noFi[y] = { fi: 0, funds: v.funds || 0, directs: v.directs || 0 }; });
    const nm = E.runNewMoney(noFi, yrs, p);
    const back = (amtByYear, arr) => { const k = sce === 'bull' ? 1 : sce === 'bear' ? 0 : 0.5; if (!k) return; Object.entries(amtByYear).forEach(([y, v]) => { const t = +y - yrs[0] + CAT_HOLD; if (t >= 0 && t < n) arr[t] += v * k; }); };
    const catOut = yrs.map(y => (alloc[y] && alloc[y].catalytic) || 0), catIn = yrs.map(() => 0), catInExist = yrs.map(() => 0);
    back(Object.fromEntries(yrs.map((y, j) => [y, catOut[j]])), catIn);
    (model.catalytic || []).forEach(c => { const v = sce === 'bull' ? c.up : sce === 'bear' ? c.bear : c.base, t = (c.exit || 0) - yrs[0]; if (v && t >= 0 && t < n) catInExist[t] += v; });
    const existOut = R.fCalls.slice();
    const existFlow = yrs.map((_, j) => R.fDist[j] + R.dArr[j] + catInExist[j]);
    const newOut = yrs.map((_, j) => nm.fundsCalls[j] + nm.directsOut[j] + catOut[j]);
    const newIn = yrs.map((_, j) => nm.fundsDist[j] + nm.directsIn[j] + catIn[j]);
    const start = (sc.startCash || 0) + prin;

    const sweep = (inA, outA) => { let bal = start; const balA = [], inc = [], fiA = [];
      for (let j = 0; j < n; j++) { const i = Math.max(bal, 0) * rate * (j === 0 ? R.stub : 1);
        bal += i + inA[j] - outA[j]; balA.push(bal); inc.push(i); fiA.push(Math.max(bal, 0)); } return { bal: balA, inc, cashA: balA, bookA: fiA }; };
    const E0 = sweep(existFlow, existOut), P1 = sweep(yrs.map((_, j) => existFlow[j] + newIn[j]), yrs.map((_, j) => existOut[j] + newOut[j]));
    const existIn = yrs.map((_, j) => existFlow[j] + E0.inc[j]);
    const cum = P1.bal, cumExist = E0.bal;
    const net = cum.map((v, j) => v - (j ? cum[j - 1] : start)), existNet = cumExist.map((v, j) => v - (j ? cumExist[j - 1] : start));
    const newNet = net.map((v, j) => v - existNet[j]);
    const minV = Math.min(...cum), minY = yrs[cum.indexOf(minV)];
    const firstNeg = yrs.find((y, j) => cum[j] < 0) || null;
    const allocArr = yrs.map(y => alloc[y] || { fi: 0, funds: 0, directs: 0, catalytic: 0 });
    return { R, yrs, p, nm, rate, start, fiStart: prin, existIn, existOut, newOut, newIn, existNet, newNet, net, cum, cumExist, minV, minY, firstNeg, allocArr,
      fiInc: P1.inc, fiIncExist: E0.inc, cashOnly: P1.cashA, fiBook: P1.bookA, fiIn, done26: D26, catOut, catIn, priorCalls: existOut, sum: a => a.reduce((x, y) => x + y, 0) };
  }

  function baseline2025(model) {
    const fi = model.fi.funds.filter(f => (f.inception || '').startsWith('2025')).map(f => ({ name: f.name, amount: f.principal, note: `${f.entity}, inception ${f.inception}` }));
    const funds = model.funds.filter(f => f.facts.vintage === 2025).map(f => ({ name: `${f.name} (${f.code})`, amount: f.facts.commitment, note: `${f.status}, paid-in ${full(f.facts.paidIn)}` }));
    const directs = model.directs.filter(r => (r.date || '').startsWith('2025')).map(r => ({ name: `${r.company}: ${r.investment}`, amount: r.deployed, note: r.date }));
    const t = a => a.reduce((x, r) => x + r.amount, 0);
    return { budget: BUDGET_2025, fi, funds, directs, totals: { fi: t(fi), funds: t(funds), directs: t(directs) } };
  }

  const commas = v => Math.round(v || 0).toLocaleString('en-US');
  const unComma = v => parseFloat(String(v).replace(/[^0-9.\-]/g, '')) || 0;
  document.addEventListener('input', e => { const t = e.target; if (!t.matches || !t.matches('.money-in, #scStart')) return;
    const raw = t.value.replace(/[^0-9]/g, ''), fromEnd = t.value.length - t.selectionStart;
    t.value = raw ? Number(raw).toLocaleString('en-US') : ''; const pos = Math.max(0, t.value.length - fromEnd); t.setSelectionRange(pos, pos); });
  function drawCashQ() {
    const sel = $('#scAskYear'), y0 = SET.askYear || 2030;
    sel.innerHTML = Array.from({ length: 2050 - E.ANCHOR }, (_, i) => E.ANCHOR + 1 + i).map(y => `<option ${y === y0 ? 'selected' : ''}>${y}</option>`).join('');
    sel.onchange = () => { SET.askYear = +sel.value; $('#scCashAns').innerHTML = cashAnswer(); save(); };
    $('#scCashAns').innerHTML = cashAnswer();
  }
  function renderScenario() {
    drawCashQ();
    const yrs = years(SET);
    const dec = (window.DECISIONS || []).filter(d => (M.decisions || []).includes(d.id));
    $('#scLive').innerHTML = `<b>Live numbers.</b> Built from the current saved model${SAVED ? ` (last saved ${esc(SAVED.at.replace('T', ' ').slice(0, 16))}${SAVED.by ? ' by ' + esc(SAVED.by) : ''})` : ''}: every file applied on the Update page and every edit on the Funds, Directs and Fixed income pages flows in here, and the page refreshes when anyone saves.` +
      (dec.length ? `<div style="margin-top:8px"><b>From the meetings:</b><ul style="margin:4px 0 0;padding-left:18px">${dec.map(d => `<li>${esc(d.text)} <span class="muted small">(${esc(d.source)})</span></li>`).join('')}</ul></div>` : '') +
      `<div class="small muted" style="margin-top:8px">Question being answered: how much cash will we have to invest each year, and does any allocation push cash below zero once existing fund commitments are called? 2025 budget for reference: ${fmt(BUDGET_2025.fi)} fixed income, ${fmt(BUDGET_2025.funds)} funds, ${fmt(BUDGET_2025.directs)} directs.</div>`;
    if (!Object.keys(SC.alloc).length) { SC.preset = 'zero'; SC.alloc = presetAlloc('zero', SET); }
    const P = cashPlan(M, SET, SC);
    const selY = yrs[1] || yrs[0];
    const j1 = yrs.indexOf(selY);
    const newDeployed = P.sum(P.newOut), newBack = P.sum(P.newIn);
    $('#scKpis').innerHTML =
      kpi(P.firstNeg ? 'Cash runs out in' : 'Cash lasts', P.firstNeg ? String(P.firstNeg) : `Past ${yrs[yrs.length - 1]}`, `Lowest point ${fmt(P.minV)} in ${P.minY}`, P.firstNeg ? 'var(--calls)' : 'var(--good)', true) +
      kpi(`Cash at the end of ${selY}`, fmt(P.cum[j1]), `If we invest nothing new: ${fmt(P.cumExist[j1])}`, 'var(--funds)') +
      kpi('Uncalled', fmt(P.sum(P.existOut)), 'Funds we already committed to, paid whatever we choose', 'var(--calls)') +
      kpi('New money we put in', fmt(newDeployed), `${yrs[0]} to ${yrs[yrs.length - 1]}`, 'var(--directs)') +
      kpi('New money back', fmt(newBack), P.nm.beyond ? `${fmt(P.nm.beyond)} more comes back after ${yrs[yrs.length - 1]}` : `By ${yrs[yrs.length - 1]}`, 'var(--directs)');

    $('#scPresets').innerHTML = `<button class="pill" id="scClear">Clear all (zero)</button><span class="small muted ex" style="margin-left:8px">Type a year's amounts, then use → to copy them to every later year.</span>`;
    $('#scClear').onclick = () => { SC.preset = 'zero'; SC.alloc = presetAlloc('zero', SET); save(); renderScenario(); };
    $('#scStart').value = commas(SC.startCash); $('#scStartNote').innerHTML = SC.startCash === CASH_BASIS.avail ? `From ${esc(CASH_BASIS.source)}. It already takes out the 2026 deals booked by then (${fmt(Object.values((CASH_BASIS.byYear || {})[2026] || {}).reduce((a, v) => a + v, 0))}); later 2026 deals still have to come out of this.` : `Typed in by hand. Cash on Jun 30, 2026 is ${fmt(CASH_BASIS.avail)}. <a href="#" id="scStartReset">Use that</a>`; const rs = $('#scStartReset'); if (rs) rs.onclick = e => { e.preventDefault(); SC.startCash = CASH_BASIS.avail; save(); renderScenario(); }; $('#scStart').title = 'Cash in the bank at the start of 2026';
    $('#scStart').onchange = e => { SC.startCash = unComma(e.target.value); save(); renderScenario(); };

    runwayChart('scChart', P, cashPlan(M, SET, Object.assign({}, SC, { alloc: presetAlloc('zero', SET) })));

    const avail = yrs.map((y, j) => { const before = {}; Object.entries(SC.alloc).forEach(([k, v]) => { if (+k < y) before[k] = v; });
      return cashPlan(M, SET, Object.assign({}, SC, { alloc: before })).cashOnly[j]; });

    const KS = ['funds', 'directs', 'catalytic'], blank = () => ({ fi: 0, funds: 0, directs: 0, catalytic: 0 });
    let a = `<thead><tr><th>Year</th><th class="n" title="Net cash (all of it held in fixed income) before anything new is decided this year">Available</th><th class="n">Funds</th><th class="n">Directs</th><th class="n">Catalytic</th><th></th><th class="n">Change in net cash</th><th class="n">Net cash at year end</th></tr></thead><tbody>`;
    yrs.forEach((y, j) => { const r = SC.alloc[y] || blank(), d = P.cum[j] - (j ? P.cum[j - 1] : P.start);
      a += `<tr><td><b>${y}</b></td><td class="n ${avail[j] < 0 ? 'down' : 'muted'}">${fmt(avail[j])}</td>${KS.map(k => `<td class="n"><input class="cell-in money-in" style="width:80px" type="text" inputmode="numeric" data-y="${y}" data-k="${k}" value="${commas(r[k] || 0)}">${y === 2026 && P.done26[k] ? `<div class="small muted" title="Already invested in 2026; the box is the year's total, so only the rest is new money">already ${fmt(P.done26[k])}</div>` : ''}</td>`).join('')}<td>${j < yrs.length - 1 ? `<button class="pill sc-fill" data-y="${y}" title="Copy ${y} to every later year">→</button>` : ''}</td><td class="n ${d < 0 ? 'down' : 'up'}">${d > 0 ? '+' : ''}${fmt(d)}</td><td class="n ${P.cum[j] < 0 ? 'down' : ''}"><b>${fmt(P.cum[j])}</b></td></tr>`; });
    $('#scAlloc').innerHTML = a + '</tbody>';

    { const band = (M.fi.bandBps || 0) / 10000, base = SC.p.fiRate ?? FI_RATE_DEFAULT, book = M.fi.funds.reduce((s, f) => s + f.principal, 0);
      const fr = c => base + (c === 'bull' ? band : c === 'bear' ? -band : 0) - (lossFor(SET, c) - (SET.lossBps ?? 125)) / 10000, pc = v => (v * 100).toFixed(2) + '%';
      const fn = $('#scFiNote'); if (fn) fn.innerHTML = `<b>Fixed income:</b> you don't type it. Every dollar not put into funds, directs or catalytic stays in fixed income (the ${fmt(book)} book plus spare cash) and earns ${pc(fr('base'))} a year in base (${pc(fr('bear'))} bear, ${pc(fr('bull'))} bull, after loan losses).`; }
    $$('#scAlloc input').forEach(inp => inp.onchange = () => { const y = +inp.dataset.y; SC.alloc[y] = Object.assign(blank(), SC.alloc[y] || {});
      SC.alloc[y][inp.dataset.k] = Math.max(0, unComma(inp.value)); SC.preset = 'custom'; save(); renderScenario(); });
    $$('#scAlloc .sc-fill').forEach(b => b.onclick = () => { const y = +b.dataset.y, r = SC.alloc[y] || blank();
      yrs.filter(x => x > y).forEach(x => { SC.alloc[x] = { fi: 0, funds: r.funds || 0, directs: r.directs || 0, catalytic: r.catalytic || 0 }; }); SC.preset = 'custom'; save(); renderScenario(); });

    const b = baseline2025(M);
    const list = (title, items, budget, total) => `<div style="margin-bottom:14px"><div class="row"><b>${title}</b><div class="spacer"></div><span class="small muted">budget ${fmt(budget)} &middot; in the data ${fmt(total)}</span></div>
      ${items.length ? `<div class="small" style="margin-top:4px">${items.map(i => `<div class="row" style="border-top:1px solid var(--line);padding:4px 0"><span>${esc(i.name)}</span><div class="spacer"></div><span class="muted">${esc(i.note)}</span><b style="width:90px;text-align:right">${fmt(i.amount)}</b></div>`).join('')}</div>` : '<div class="small muted">Nothing dated 2025 in the data.</div>'}</div>`;
    $('#scBaseline').innerHTML = `<div class="note" style="margin-bottom:14px"><b>Budget:</b> ${fmt(b.budget.fi)} fixed income, ${fmt(b.budget.funds)} funds, ${fmt(b.budget.directs)} directs (${esc(b.budget.source)}). The lists below are what the models record as dated 2025, so they will not match the budget exactly.</div>` +
      list('Fixed income', b.fi, b.budget.fi, b.totals.fi) + list('Funds (2025 vintage commitments)', b.funds, b.budget.funds, b.totals.funds) + list('Directs (rounds dated 2025)', b.directs, b.budget.directs, b.totals.directs);

    const pp = SC.p;
    const prm10 = (id, label, val, unit, step) => `<div class="row" style="padding:6px 0;border-top:1px solid var(--line)"><span>${label}</span><div class="spacer"></div><div class="field" style="width:150px"><input type="number" step="${step}" data-o="${id}" value="${val}"><span class="u">${unit}</span></div></div>`;
    const prm = (id, label, val, unit, step) => `<div class="row" style="padding:6px 0;border-top:1px solid var(--line)"><span>${label}</span><div class="spacer"></div><div class="field" style="width:150px"><input type="number" step="${step}" data-p="${id}" value="${val}"><span class="u">${unit}</span></div></div>`;

    const grp = (k, title, what, body) => `<div style="margin-top:14px"><div class="row" style="gap:8px;align-items:center"><i class="dot" style="background:var(--${k})"></i><b>${title}</b></div><div class="small muted ex" style="margin:2px 0 4px">${what}</div>${body}</div>`;
    $('#scParams').innerHTML =
      grp('funds', 'New funds', 'Type 2 numbers. They apply to every dollar put into the Funds column on the left.',
        prm('fundsIP', 'Years for a new fund to call our money', pp.fundsIP, 'yrs', 1) +
        prm('fundsGrowth', 'Yearly growth of a new fund', (pp.fundsGrowth * 100).toFixed(2), '%', 0.5) +
        `<div class="small muted ex" style="padding-top:4px">Fixed for now, to confirm: ${pp.fundsLife}-year fund life, pay-out curve ${pp.fundsBow}.</div>`) +
      grp('funds', 'Existing funds 10+ years old', 'The 10+ year rule: these funds stop following the TA curve. Paid back (DPI 1x or more) counts all of today\'s NAV; value mostly on paper (DPI under 1x, TVPI 1x or more) and losing (TVPI under 1x) count the share below; NAV near zero or written off counts nothing. No growth. Paid evenly from ' + (E.ANCHOR + 2) + ' through each fund\'s year ' + SET.old10.endAge + ' (a fund already past it pays in ' + (E.ANCHOR + 2) + '). A confirmed exit from a manager should be entered on the Funds page instead.',
        prm10('age', 'Fund age that switches to this rule', SET.old10.age, 'yrs', 1) +
        prm10('paper', 'Share of NAV counted, value on paper', (SET.old10.paper * 100).toFixed(0), '%', 5) +
        prm10('losing', 'Share of NAV counted, losing funds', (SET.old10.losing * 100).toFixed(0), '%', 5)) +
      grp('directs', 'New direct investments', 'Type 2 numbers. They apply to every dollar put into the Directs column on the left.',
        prm('directsHold', 'Years until a new company exits', pp.directsHold, 'yrs', 1) +
        prm('directsMult', 'Money back per $1 put into a company (base case)', (pp.directsMult ?? 1).toFixed(2), 'x', 0.05) +
        `<div class="small muted ex" style="padding-top:4px">Bear and upside move up or down from this base multiple.</div>`) +
      grp('fi', 'Fixed income', 'Every dollar not put into funds, directs or catalytic sits in fixed income (with the ' + fmt(M.fi.funds.reduce((a, f) => a + f.principal, 0)) + ' already there) and earns this return on last year\'s balance. Putting money into funds, directs or catalytic draws fixed income down, so its income falls with it. Base case; bear lowers it by the SOFR band and a doubled credit loss (' + (lossFor(SET, 'bear') / 100).toFixed(2) + '% vs ' + ((SET.lossBps ?? 125) / 100).toFixed(2) + '%), bull raises it by the band with a ' + (lossFor(SET, 'bull') / 100).toFixed(2) + '% loss.',
        prm('fiRate', 'Fixed income return a year', ((pp.fiRate ?? FI_RATE_DEFAULT) * 100).toFixed(2), '%', 0.1) +
        `<div class="small muted ex" style="padding-top:4px">Starts at ${fmt(P.fiStart)} already in fixed income plus the cash above (${fmt(P.start)} in all). Default ${(FI_RATE_DEFAULT * 100).toFixed(2)}% = the FI dashboard's $975,000 a year on $12.5M.</div>`) +
      grp('ink-3', 'Catalytic', 'Nothing to type. New catalytic money comes back after 10 years: bear nothing, base half, bull the full principal. The two existing ones (Harbor Light Fund, Riverbend Commons) use their own Bear / Base / Bull on the Directs page.', '');
    $$('#scParams input[data-o]').forEach(inp => inp.onchange = () => { let v = parseFloat(inp.value); if (isNaN(v)) return;
      const k = inp.dataset.o; if (k !== 'age') v = Math.min(100, Math.max(0, v)) / 100; SET.old10 = Object.assign({}, SET.old10, { [k]: v }); save(); renderScenario(); });
    $$('#scParams input[data-p]').forEach(inp => inp.onchange = () => { let v = parseFloat(inp.value); if (isNaN(v)) return;
      if (inp.dataset.p === 'fundsGrowth' || inp.dataset.p === 'fiRate') v /= 100; SC.p[inp.dataset.p] = v; save(); renderScenario(); });

    let t = `<thead><tr><th>Year</th><th class="n">Funds and directs back</th><th class="n">Fixed income earned</th><th class="n">Existing calls</th><th class="n">New money out</th><th class="n">New money back</th><th class="n" title="End of this year minus end of last year (2026: minus the Jun 30 cash)">Net cash at year end</th></tr></thead><tbody>`;
    yrs.forEach((y, j) => t += `<tr><td><b>${y}</b></td><td class="n">${full(P.existIn[j] - P.fiIncExist[j])}</td><td class="n">${full(P.fiInc[j])}</td><td class="n down">${P.existOut[j] ? '-' + full(P.existOut[j]) : ''}</td><td class="n down">${P.newOut[j] ? '-' + full(P.newOut[j]) : ''}</td><td class="n">${full(P.newIn[j])}</td><td class="n ${P.net[j] < 0 ? 'down' : ''}"><b>${full(P.net[j])}</b></td></tr>`);
    $('#scTbl').innerHTML = t + '</tbody>';
  }

  setInterval(() => {
    if (document.hidden || pending || document.querySelector('.rc-back')) return;
    const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
    fetch('/api/state').then(r => r.status === 401 ? (location.href = '/login.html', null) : r.json()).then(j => {
      const s = j && j.state;
      if (!s || !s.M || (s.rev || 0) <= REV) return;
      use(s); applyDecisions(M);
      renderPage(curPage()); toast(`Updated${s.saved_by && s.saved_by !== ME ? ' by ' + s.saved_by : ''}`);
    }).catch(() => {});
  }, 5000);

  function liveSofr() {
    fetch('/api/sofr').then(r => r.ok ? r.json() : null).then(j => {
      if (!j || !j.rate || !j.as_of) return;
      window.SOFR_LIVE = j;
      if (!ME && !window.STATIC_SITE) { header(); return; }

      if (j.as_of > (SET.sofrAsOf || '') || (j.as_of === SET.sofrAsOf && j.rate !== SET.sofr)) {
        const was = `${SET.sofr}% (${SET.sofrAsOf})`;
        SET.sofr = j.rate; SET.sofrAsOf = j.as_of;
        addLog({ what: `SOFR updated from FRED: ${j.rate}% as of ${j.as_of} (was ${was})` });
        save(); renderPage(curPage()); toast(`SOFR updated to ${j.rate}% (${j.as_of})`);
      } else header();
    }).catch(() => {});
  }
  liveSofr(); setInterval(liveSofr, 60 * 60 * 1000);

  $('#docBtn').onclick = () => go('doc');

  const DOC_PAGES = [['overview', 'Consolidated'], ['funds', 'Funds'], ['directs', 'Directs'], ['fi', 'Fixed income'], ['scen', 'Scenarios'], ['update', 'Update']];
  const EXPL = '.page-head p, .card .sub, .q .h, .ex, #p-overview .kpi .d, #p-scen .kpi .d, #ovSimple';
  const RENDER = () => ({ overview: renderOverview, funds: renderFunds, directs: renderDirects, fi: renderFI, scen: renderScenario, update: renderUpdate });
  function renderDoc() {
    const R = RENDER();
    $('#docBody').innerHTML = DOC_PAGES.map(([p, name]) => {
      try { R[p](); } catch (e) {}
      const items = [...$$(`#p-${p} :is(${EXPL})`)].map(el => {
        const txt = el.innerHTML.trim(); if (!el.textContent.trim()) return '';
        const box = el.closest('.kpi, .q, .card'), head = box ? box.querySelector(':scope > .l, :scope > div > .t, h3') : $(`#p-${p} h2`);
        return `<div class="doc-item"><b>${head ? head.textContent : name}</b>${txt}</div>`;
      }).join('');
      return items ? `<div class="card doc-sec"><h3>${name}</h3>${items}</div>` : '';
    }).join('') + `<div class="card doc-sec"><h3>Bear, base, bull</h3><div class="doc-item">${esc($('#scenarioSeg').title)}</div></div>`;
  }

  window.OCC = {
    get M() { return M; }, get SET() { return SET; }, get SC() { return SC; }, get LOG() { return LOG; }, logHtml, B, E,
    compute, cashPlan, availNow, intOf: r => SET.accrual && !r.confirmed ? (ACCR_MAP[r.company + '|' + r.investment] || 0) : 0, baseline2025, CASH_BASIS, investedSoFar, presetAlloc, PRESETS, BUDGET_2025, bookMultiple, years,
    fmt, full, pct, mult, esc, go, chart, css,
    setAlloc(alloc, preset) { SC.alloc = alloc; SC.preset = preset || 'custom'; save(); },

    save, addLog, applyItems, setScenario, render() { header(); renderPage(curPage()); },

    impact(st) {
      try {
        const set = Object.assign({}, DEFAULTS, st.SET), sc = Object.assign(clone(SC_DEFAULT), st.SC || {});
        if (!Object.keys(sc.alloc || {}).length) sc.alloc = presetAlloc('zero', set);
        const P = cashPlan(st.M, set, sc), n = P.yrs.length - 1;
        return { endY: P.yrs[n], end: P.cum[n], low: P.minV, lowY: P.minY, firstNeg: P.firstNeg, scen: set.scenario, by: Object.fromEntries(P.yrs.map((y, j) => [y, P.cum[j]])) };
      } catch (e) { return null; }
    },
  };

  function renderPage(p) {
    header();
    ({ update: renderUpdate, overview: renderOverview, funds: renderFunds, directs: renderDirects, fi: renderFI, scen: renderScenario, doc: renderDoc, bd: renderBreakdown, sheet: renderSheet }[p] || renderOverview)();
  }

  document.addEventListener('wheel', () => { const a = document.activeElement; if (a && a.type === 'number') a.blur(); }, { passive: true });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => renderPage(curPage()));
  renderPage('overview');
})();
