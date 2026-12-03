(function (root) {
  const ANCHOR = 2025;

  const CALL_START = 0;

  function callFractions(fa, nYears, anchorAge, stub = 1, start = CALL_START) {
    const out = new Array(nYears).fill(0);
    if (anchorAge >= fa.harvest) return out;

    const first = fa.vintage + start, y0 = ANCHOR + 1;
    const off = Math.max(0, first - y0);
    const rem = Math.round(fa.invPeriod - Math.max(0, y0 - first));
    if (rem <= 0) return out;
    const left = rem - (off ? 0 : 1 - stub);
    for (let i = 0; i < Math.min(rem, nYears - off); i++) out[off + i] = (i === 0 && !off ? stub : 1) / left;
    return out;
  }

  function oldBucket(f, old) {
    const fa = f.facts, age = ANCHOR + 1 - fa.vintage;
    if (!(age >= (old.age || 10))) return null;
    const pi = fa.paidIn || 0, nav = Math.max(0, f.anchorNAV || 0);
    const dpi = pi ? (fa.dists || 0) / pi : 0, tvpi = pi ? ((fa.dists || 0) + nav) / pi : 0;
    let bucket, share;
    if (f.status === 'writeoff' || nav < 1000 || (pi && nav / pi < 0.01)) { bucket = 'done'; share = 0; }
    else if (dpi >= 1) { bucket = 'paid back'; share = 1; }
    else if (tvpi >= 1) { bucket = 'on paper'; share = old.paper ?? 0.5; }
    else { bucket = 'losing'; share = old.losing ?? 0.25; }
    const spread = Math.max(1, fa.vintage + (old.endAge || 14) - (ANCHOR + 1));
    return { bucket, share, dpi, tvpi, nav, counted: nav * share, age, spread, lastYear: ANCHOR + 1 + spread };
  }

  function applyMoves(f, r) {
    if (!f.moves || !f.moves.length) return r;
    const y0 = r.years[0];
    for (const m of f.moves) {
      const i = m.from - y0, k = m.to - y0;
      if (!(i >= 0 && i < r.years.length && k > i && k < r.years.length)) continue;
      const amt = r.dists[i];
      if (!amt) continue;
      r.dists[i] = 0; r.dists[k] += amt;
      for (let t = i; t < k; t++) r.endNAV[t] += amt;
    }
    return r;
  }

  function runFund(f, opts = {}) {
    const fa = f.facts;
    const years = f.wb.years;
    const n = years.length;
    const anchorAge = ANCHOR - fa.vintage;
    const g = (opts.growthOverride != null ? opts.growthOverride : fa.growth) + (opts.growthShift || 0);
    const stub = opts.stub == null ? 1 : opts.stub;
    const frac = callFractions(fa, n, anchorAge, stub, opts.callStart == null ? CALL_START : opts.callStart);
    const uncalled0 = Math.max(0, fa.uncalled);
    let nav = f.anchorNAV, unc = uncalled0;
    const calls = [], dists = [], endNAV = [];

    const ob = opts.old && oldBucket(f, opts.old);
    if (ob) {

      const spread = ob.spread, pay = ob.counted / spread;
      for (let i = 0; i < n; i++) {
        const c = f.status === 'pipeline' ? 0 : Math.min(unc, frac[i] * uncalled0);
        const d = i >= 1 && i <= spread ? pay : 0;
        unc -= c; nav = i >= spread ? 0 : nav + c - d;
        calls.push(c); dists.push(d); endNAV.push(Math.max(0, nav));
      }
      return applyMoves(f, { years, calls, dists, endNAV, old: ob });
    }
    for (let i = 0; i < n; i++) {
      const age = anchorAge + i + 1;
      const c = f.status === 'pipeline' ? 0 : Math.min(unc, frac[i] * uncalled0);
      const part = i === 0 ? stub : 1;

      const growth = nav * g;
      const rate = Math.min(1, Math.max(fa.yield || 0, Math.pow(age / fa.life, fa.bow)));
      let dFull = rate * (nav + growth);
      if (f.overrides && f.overrides[years[i]] != null) dFull = f.overrides[years[i]];
      const d = dFull * (rate >= 1 ? 1 : part);
      nav = nav + growth + c - dFull;
      unc -= c;
      calls.push(c); dists.push(d); endNAV.push(nav);
    }
    return applyMoves(f, { years, calls, dists, endNAV });
  }

  function detectOverrides(f) {
    const ov = {};

    let probe = Object.assign({}, f, { overrides: ov, moves: null });
    for (let i = 0; i < f.wb.years.length; i++) {
      const r = runFund(probe, { callStart: 1 });
      if (Math.abs(r.dists[i] - f.wb.dists[i]) > Math.max(50, 0.001 * Math.abs(f.wb.dists[i]))) {
        ov[f.wb.years[i]] = f.wb.dists[i];
      }
    }
    return Object.keys(ov).length ? ov : null;
  }

  function runDirects(rows, opts = {}) {
    const by = {}, intBy = {};
    const per = [];
    for (const r of rows) {
      if (r.status !== 'Active' || !r.exit) continue;
      const int = (opts.accrual && opts.accrual[r.company + '|' + r.investment]) || 0;
      let v = r.base + int;
      if (opts.scenario === 'bull') v = r.up + int;

      else if (opts.scenario === 'bear' && r.bear != null) v = r.bear + (r.base ? int * r.bear / r.base : 0);
      else if (opts.scenario === 'bear') v = opts.bearMode === 'zero' ? 0 : opts.bearMode === 'half' ? (r.base + int) * 0.5 : r.base + int;
      const share = (r.base + int) ? int / (r.base + int) : 0;
      v *= (opts.mult == null ? 1 : opts.mult);
      if (r.confirmed) v = r.base;
      let y = r.exit;
      if (opts.rollPast && opts.asOfYear && y < opts.asOfYear) y = opts.asOfYear;
      by[y] = (by[y] || 0) + v;
      if (int && !r.confirmed) intBy[y] = (intBy[y] || 0) + v * share;
      per.push({ company: r.company, investment: r.investment, year: y, value: v, interest: r.confirmed ? 0 : v * share });
    }
    return { byYear: by, interestByYear: intBy, per };
  }

  function sofrPath(now, deltaBps, horizon, total) {
    const out = [];
    for (let t = 0; t < total; t++) {
      const frac = horizon > 0 ? Math.min(t / horizon, 1) : 1;
      out.push(now + (deltaBps / 100) * frac);
    }
    return out;
  }

  function runFI(fi, opts) {
    const base = sofrPath(opts.sofr, opts.deltaBps, opts.horizon, opts.years);
    const band = opts.bandBps / 100;
    const path = opts.scenario === 'bull' ? base.map(s => s + band)
               : opts.scenario === 'bear' ? base.map(s => s - band) : base;
    const funds = fi.funds.map(f => {
      const spread = f.statementYield - f.sofrAtStatement;
      const ret = path.map(s => Math.max(s + spread - opts.lossBps / 100 - (f.mgrAdjBps || 0) / 100, f.floor || 0));
      const income = ret.map(r => f.principal * r / 100);
      return { name: f.name, ret, income };
    });
    const total = path.map((_, i) => funds.reduce((a, f) => a + f.income[i], 0));
    return { sofr: path, funds, total };
  }

  function runNewMoney(alloc, years, p) {
    const n = years.length, y0 = years[0];
    const out = { fiOut: z(n), fiIn: z(n), fundsCalls: z(n), fundsDist: z(n), directsOut: z(n), directsIn: z(n), beyond: 0 };
    function z(k) { return new Array(k).fill(0); }
    const at = y => y - y0;
    for (const [ys, a] of Object.entries(alloc || {})) {
      const Y = +ys; if (at(Y) < 0 || at(Y) >= n) continue;

      if (a.fi) {
        out.fiOut[at(Y)] += a.fi;
        for (let t = at(Y) + (p.fiIncomeLag ?? 1); t < n; t++) out.fiIn[t] += a.fi * (p.fiReturn[t] || 0) / 100;
        if (p.fiPrincipalBack) out.fiIn[n - 1] += a.fi;
      }

      if (a.funds) {
        const ip = p.fundsIP, lag = p.fundsFirstCallLag ?? 0;
        let nav = 0;
        for (let t = at(Y); t < n; t++) {
          const k = t - at(Y);
          const call = (k - lag >= 0 && k - lag < ip) ? a.funds / ip : 0;
          const age = k + 1;
          const growth = nav * p.fundsGrowth;
          const rate = Math.min(1, Math.pow(age / p.fundsLife, p.fundsBow));
          const d = rate * (nav + growth);
          nav = nav + growth + call - d;
          out.fundsCalls[t] += call; out.fundsDist[t] += d;
        }
      }

      if (a.directs) {
        out.directsOut[at(Y)] += a.directs;
        const e = at(Y) + p.directsHold;
        if (e < n) out.directsIn[e] += a.directs * p.directsMult; else out.beyond += a.directs * p.directsMult;
      }
    }
    return out;
  }

  root.Engine = { ANCHOR, CALL_START, runFund, oldBucket, detectOverrides, runDirects, runFI, sofrPath, runNewMoney };
})(typeof window !== 'undefined' ? window : globalThis);
