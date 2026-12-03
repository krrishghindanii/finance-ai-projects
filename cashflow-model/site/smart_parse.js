(function (root) {
  const P = () => root.Parsers;

  function money(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    let s = String(v).trim();
    if (!s || /^[-–—.]+$/.test(s) || /^n\/?a$/i.test(s)) return null;
    let neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    s = s.replace(/\b(US\$|USD|BRL|EUR|GBP|R\$)|[$€£]/gi, '').trim();
    if (/^-/.test(s)) { neg = !neg; s = s.slice(1).trim(); }
    if (/%$/.test(s)) { const p = parseFloat(s.replace(/[,\s%]/g, '')); return isNaN(p) ? null : (neg ? -p : p) / 100; }
    let mult = 1;
    const u = s.match(/\s*(k|thousand|m|mm|mn|million|b|bn|billion)\.?$/i);
    if (u) { const w = u[1].toLowerCase(); mult = /^k|^th/.test(w) ? 1e3 : /^b/.test(w) ? 1e9 : 1e6; s = s.slice(0, u.index); }
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.');
    s = s.replace(/[,\s]/g, '');
    if (!/^\d*\.?\d+$/.test(s)) return null;
    const n = parseFloat(s) * mult;
    return isNaN(n) ? null : neg ? -n : n;
  }
  const close = (a, b) => Math.abs((a || 0) - (b || 0)) < 0.5;
  const fmtUSD = v => v == null ? '' : (v < 0 ? '-$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-US');

  const ROMAN = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10 };
  const STOP = new Set(['lp', 'l', 'p', 'llc', 'inc', 'ltd', 'the', 'aka', 'sa', 'co', 'corp', 'fip', 'of', 'and', 'for', 'via', 'limited',
    'partnership', 'sarl', 'ltda', 'lda', 'sas', 'spv', 'a', 'de', 'do', 'da', 'e', 'y', 'fic', 'fim', 'multiestrategia', 'usd']);
  const WEAK = new Set(['fund', 'funds', 'ventures', 'venture', 'capital', 'partners', 'vc', 'investments', 'investment', 'group', 'growth',
    'equity', 'impact', 'labs', 'education', 'learning', 'tech', 'global', 'holdings', 'financing', 'finance', 'seed', 'opportunity',
    'opportunities', 'credit', 'loan', 'management', 'ventura', 'fundo', 'investimentos', 'participacoes', 'em', 'us', 'ii', 'company']);
  const deaccent = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '');
  function toks(s) {
    const raw = deaccent(s).toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
    const words = [], nums = new Set();
    raw.forEach((t, i) => {
      if (ROMAN[t] && i > 0) { nums.add(ROMAN[t]); return; }
      if (/^\d+$/.test(t)) { const n = +t; if (n >= 1 && n <= 30) { nums.add(n); return; } if (n >= 1990 && n <= 2100) return; }
      if (STOP.has(t)) return;
      words.push(t);
    });
    return { words, nums };
  }
  const W = t => WEAK.has(t) ? 0.35 : 1;
  function bigram(a, b) {
    if (a === b) return 1;
    if (a.length < 2 || b.length < 2) return 0;
    const g = s => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } return m; };
    const A = g(a), B = g(b); let n = 0;
    for (const [k, c] of A) n += Math.min(c, B.get(k) || 0);
    return 2 * n / (a.length + b.length - 2);
  }

  function overlap(a, b) {
    let s = 0;
    for (const t of a) {
      if (b.includes(t)) { s += W(t); continue; }
      if (t.length >= 5) { const best = Math.max(0, ...b.filter(x => x.length >= 5).map(x => bigram(t, x))); if (best >= 0.8) s += W(t) * 0.9; }
    }
    return s;
  }
  const weight = a => a.reduce((s, t) => s + W(t), 0);

  const FI_EXTRA = { 'Meridian Credit US': ['meridian credit us', 'meridian us', 'mcus'],
    'Meridian Credit EM': ['meridian credit emerging markets', 'meridian credit em', 'meridian em', 'mcem'],
    'Baobab Opportunity Fund': ['baobab opportunity fund', 'baobab', 'bof'] };

  function catalogue(M) {
    const C = [];
    const P0 = P();
    const fundAlias = {};
    Object.entries(P0.FUND_ALIAS || {}).forEach(([k, code]) => (fundAlias[code] = fundAlias[code] || []).push(k));
    for (const f of M.funds) {
      const codeNum = (f.code.match(/(\d+)$/) || [])[1];
      const names = [f.name, ...(fundAlias[f.code] || [])].map(toks);
      const nums = new Set(); names.forEach(n => n.nums.forEach(x => nums.add(x)));
      if (codeNum && +codeNum <= 30) nums.add(+codeNum);
      C.push({ model: 'funds', key: f.code, label: `${f.name} (${f.code})`, code: f.code.toLowerCase(), names, nums, ref: f });
    }
    for (const f of M.fi.funds) {
      const names = [f.name, ...(FI_EXTRA[f.name] || [])].map(toks);
      C.push({ model: 'fi', key: f.name, label: `${f.name} (fixed income)`, names, nums: new Set(), ref: f });
    }
    for (const c of [...new Set(M.directs.map(r => r.company))]) {
      const names = [c, ...c.split(/[()\/]/).map(s => s.trim()).filter(s => s.length > 3 && s !== c)].map(toks);
      C.push({ model: 'directs', key: c, label: `${c} (direct)`, names, nums: new Set(), ref: c });
    }
    return C;
  }

  function scoreOne(q, cand) {
    let best = 0;
    for (const n of cand.names) {
      if (!n.words.length) continue;
      const common = overlap(n.words, q.words), wq = weight(q.words), wc = weight(n.words);
      if (!common) continue;
      const dice = 2 * common / (wq + wc);
      const contain = common / wc;
      const strongHit = n.words.some(t => !WEAK.has(t) && q.words.includes(t)) || n.words.every(t => WEAK.has(t));
      let s = Math.max(dice, contain * (cand.model === 'directs' ? 0.93 : 0.86));
      if (!strongHit) s *= 0.5;
      best = Math.max(best, s);
    }
    for (const n of cand.names) {
      const a = q.words.filter(t => !WEAK.has(t)).join(''), b = n.words.filter(t => !WEAK.has(t)).join('');
      if (a.length >= 6 && b.length >= 6) best = Math.max(best, bigram(a, b) * 0.9);
    }

    const qn = [...q.nums], cn = [...cand.nums];
    if (qn.length && cn.length && !qn.some(x => cand.nums.has(x))) best *= 0.3;
    else if (cand.model === 'funds' && (qn.length ? !cn.length : cn.length)) best *= 0.85;
    return best;
  }

  function matcher(M) {
    const C = catalogue(M);
    const P0 = P();
    const byCode = new Map(C.filter(c => c.code).map(c => [c.code, c]));
    const cache = new Map();
    function match(name) {
      const key = String(name == null ? '' : name).trim();
      if (!key) return null;
      if (cache.has(key)) return cache.get(key);
      let res = null;
      const rawToks = deaccent(key).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
      const codeHit = rawToks.map(t => byCode.get(t)).find(Boolean);
      if (codeHit) res = { best: { cand: codeHit, score: rawToks.length === 1 ? 1 : 0.98 }, second: null, how: 'fund code' };
      if (!res) {
        const f = P0.fundIndex(M)(key);
        if (f) res = { best: { cand: byCode.get(f.code.toLowerCase()), score: 1 }, second: null, how: 'name' };
        const fi = !res && P0.fiFind(M, key);
        if (fi) res = { best: { cand: C.find(c => c.model === 'fi' && c.key === fi.name), score: 0.97 }, second: null, how: 'alias' };
        const d = !res && P0.directFind(M, key);
        if (d) res = { best: { cand: C.find(c => c.model === 'directs' && c.key === d), score: 0.97 }, second: null, how: 'alias' };
      }
      if (!res) {
        const q = toks(key);
        if (q.words.length) {
          const sc = C.map(c => ({ cand: c, score: scoreOne(q, c) })).filter(x => x.score > 0.3).sort((a, b) => b.score - a.score);
          if (sc.length) res = { best: sc[0], second: sc[1] || null, how: 'similar name' };
        }
      }
      cache.set(key, res);
      return res;
    }

    function decide(name, m) {
      if (!m || !m.best || m.best.score < 0.6) return null;
      const s = m.best.score, gap = m.second ? s - m.second.score : 1;
      const pct = Math.round(Math.min(s, 0.99) * 100);
      if (s >= 0.88 && gap >= 0.08) return { cand: m.best.cand, sure: true, score: s, note: null };
      const alt = m.second && gap < 0.08 ? ` Could also be ${m.second.cand.label}.` : '';
      return { cand: m.best.cand, sure: false, score: s, note: `Matched '${String(name).trim()}' to ${m.best.cand.label}, ${pct}% sure.${alt}` };
    }
    return { match, decide, C };
  }

  function classifyHeader(h) {
    if (h == null || String(h).length > 48) return null;
    const s = deaccent(h).toLowerCase().replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s) return null;
    if (/uncalled|unfunded|undrawn|remaining commitment|unpaid commitment|outstanding commitment|dry powder|to be called/.test(s)) return 'uncalled';
    if (/\b(irr|tvpi|dpi|rvpi)\b|%|percent|ownership|date|\bage\b|years since/.test(s) && !/yield|growth|sofr|exit/.test(s)) return null;
    if (/moic|multiple/.test(s)) return 'mult';
    if (/vintage/.test(s)) return 'vintage';
    if (/fund life|^life$|life \(?yrs?\)?/.test(s)) return 'life';
    if (/\bbow\b/.test(s)) return 'bow';
    if (/growth/.test(s)) return 'growth';
    if (/inv(estment)? ?period/.test(s)) return 'invPeriod';
    if (/sofr/.test(s)) return 'sofr';
    if (/yield|coupon|interest rate/.test(s)) return 'yield';
    if (/^exit$|exit (year|yr)|year of exit|expected exit/.test(s)) return 'exitYear';
    if (/upside|up case|^up$|bull/.test(s)) return 'up';
    if (/distribut|received|returned|cash ?in\b|realized|realised|withdraw/.test(s)) return 'dist';
    if (/^base$|base (case|proceeds)|exit value|expected (cash|proceeds)|^proceeds$/.test(s)) return 'base';
    if (/commit/.test(s)) return 'commit';
    if (/\bnav\b|net asset|fair value|market value|capital (account )?balance|ending (capital|balance)|closing (capital|balance)|current value|valuation|residual|unreali[sz]ed|account value/.test(s)) return 'nav';
    if (/paid ?in|\bcalled\b|contribut|drawn|invested|deployed|cash ?out\b|capital calls?|funded|\bcost\b|principal/.test(s)) return 'paid';
    if (/^status$|status/.test(s)) return 'status';
    if (/currency|^ccy$/.test(s)) return 'currency';
    if (/round|series|instrument|tranche|security/.test(s)) return 'round';
    return null;
  }
  const NAMEISH = /fund|company|name|entity|investment|manager|portfolio|position|holding|partnership|issuer|borrower|code|vehicle/i;

  const FIELD = {
    funds: { commit: 'commitment', paid: 'paidIn', dist: 'dists', nav: 'navIn', uncalled: 'uncalled', vintage: 'vintage', life: 'life',
      bow: 'bow', growth: 'growth', invPeriod: 'invPeriod', yield: 'yield' },
    fi: { paid: 'principal', commit: 'committed', yield: 'statementYield', sofr: 'sofrAtStatement', dist: 'distToDate' },
    directs: { paid: 'deployed', dist: 'returned', nav: 'nav', base: 'base', up: 'up', exitYear: 'exit', status: 'status', mult: 'mult' },
  };
  const LABEL = { commitment: 'Commitment', paidIn: 'Paid-in to date', dists: 'Distributions to date', navIn: 'Reported NAV', uncalled: 'Uncalled',
    vintage: 'Vintage', life: 'Fund life', bow: 'Bow factor', growth: 'NAV growth', invPeriod: 'Investment period', yield: 'Yield',
    principal: 'Capital invested', committed: 'Commitment', statementYield: 'Statement yield', sofrAtStatement: 'SOFR on statement date',
    distToDate: 'Distributions to date', deployed: 'Deployed', returned: 'Returned to date', nav: 'NAV', base: 'Base proceeds', up: 'Upside proceeds',
    exit: 'Exit year', status: 'Status' };
  const SEMWORD = { commit: 'commitment', paid: 'paid-in / invested', dist: 'distributions', nav: 'NAV / account value', uncalled: 'uncalled',
    yield: 'yield', sofr: 'SOFR', base: 'base proceeds', up: 'upside', exitYear: 'exit year', mult: 'multiple', vintage: 'vintage',
    life: 'fund life', bow: 'bow', growth: 'growth', invPeriod: 'investment period', status: 'status' };
  const RATE = new Set(['growth', 'yield', 'statementYield', 'sofrAtStatement']);
  const YEARISH = new Set(['vintage', 'life', 'bow', 'invPeriod', 'exit']);

  function fitValue(field, v) {
    if (v == null) return null;
    if (field === 'growth' || field === 'yield') return Math.abs(v) > 1 ? v / 100 : v;
    if (field === 'statementYield' || field === 'sofrAtStatement') return Math.abs(v) < 1 ? v * 100 : v;
    if (YEARISH.has(field)) return Math.round(v);
    if (['principal', 'committed', 'commitment', 'paidIn', 'dists', 'distToDate', 'deployed', 'returned'].includes(field)) return Math.abs(v);
    return v;
  }

  function sizeFlag(field, old, v, scale) {
    if (RATE.has(field) || YEARISH.has(field) || typeof v !== 'number' || !v) return null;
    const ref = old ? Math.abs(old) : scale ? Math.abs(scale) : 0;
    if (ref < 1000) return null;
    const r = Math.abs(v) / ref;
    if (r > 10 || r < 0.1) return `This is ${r > 1 ? r.toFixed(0) + ' times' : 'a ' + Math.round(1 / r) + 'th of'} the model's ${old ? 'figure' : 'commitment'}; it may describe the whole fund or the manager rather than our position.`;
    return null;
  }
  const differs = (field, a, b) => RATE.has(field) ? Math.abs((a || 0) - (b || 0)) > (field === 'growth' || field === 'yield' ? 0.00005 : 0.005) : !close(a, b);

  function makeItems(M, recs, out) {
    const item = o => Object.assign({ checked: true, flag: null }, o);
    const fl = (...a) => a.filter(Boolean).join(' ') || null;
    const directsAgg = {};
    for (const r of recs) {
      const c = r.m.cand, baseFlags = [r.m.note, ...(r.flags || [])];
      const sure = r.m.sure && !(r.flags || []).length;
      if (c.model === 'funds' || c.model === 'fi') {
        const tgt = c.model === 'funds' ? c.ref.facts : c.ref;
        let any = false;
        for (const [sem, raw] of Object.entries(r.vals)) {
          const field = FIELD[c.model][sem];
          if (!field) {
            if (sem === 'status') continue;
            if (r.aggregate === true && sem === 'nav' && c.model === 'fi') out.notes.push(`${c.label}: the file gives an account value / NAV of ${fmtUSD(raw)}; fixed income lines carry principal, not NAV, so nothing was proposed (${r.src}).`);
            else group(out, `${c.model === 'fi' ? 'Fixed income lines' : 'Funds'} do not hold ${SEMWORD[sem] || sem}, so that figure was not used for`, c.label);
            continue; }
          const v = fitValue(field, raw); if (v == null || typeof v !== 'number') continue;
          any = true;
          const old = tgt[field];
          if (!differs(field, old, v)) { out.same++; continue; }
          const extra = [];
          const sz = sizeFlag(field, old, v, c.model === 'funds' ? tgt.commitment : tgt.committed);
          if (sz && r.text) { group(out, 'Figures in the text that look like they describe the whole fund or the manager, not our position (not proposed)', `${c.label} ${LABEL[field] || field} ${RATE.has(field) ? v : fmtUSD(v)} from ${r.src}`); continue; }
          if (sz) extra.push(sz);
          if (v === 0 && old) extra.push(`The file shows 0 where the model has ${RATE.has(field) ? old : fmtUSD(old)}; a blank or zero in a file often means "not filled in".`);
          if (field === 'uncalled') extra.push('The model normally works uncalled out as commitment less paid-in; ticking this overwrites it directly.');
          if (r.guessed && r.guessed[sem]) extra.push(r.guessed[sem]);
          out.items.push(item({ model: c.model, key: c.key, name: c.model === 'funds' ? c.ref.name : c.key, field, label: LABEL[field] || field, old, new: v,
            checked: sure && !extra.length && !(r.guessed && r.guessed[sem]), flag: fl(...baseFlags, ...extra), src: r.src }));
        }
        if (!any && Object.keys(r.vals).length) out.matchedNoField.push(c.label);
        continue;
      }

      const rows = M.directs.filter(d => d.company === c.key);
      let target = null;
      if (r.round) {
        const rn = x => deaccent(x).toLowerCase().replace(/[^a-z0-9]/g, ''), dg = x => x.replace(/\D/g, '');
        const rq = rn(r.round);
        target = rows.find(d => rn(d.investment) === rq) ||
          rows.map(d => { const a = rn(d.investment); return { d, s: dg(a) !== dg(rq) ? 0 : (a.startsWith(rq) || rq.startsWith(a)) && Math.min(a.length, rq.length) >= 4 ? 0.9 : bigram(a, rq) }; })
            .filter(x => x.s >= 0.85).sort((a, b) => b.s - a.s).map(x => x.d)[0] || null;
      }
      const active = rows.filter(d => d.status === 'Active');
      if (!target && active.length === 1 && !r.aggregate) target = active[0];
      if (target) {
        const key = target.company + '|' + target.investment, nm = `${target.company}: ${target.investment}`;
        for (const [sem, raw] of Object.entries(r.vals)) {
          let field = FIELD.directs[sem]; if (!field) { group(out, `Directs do not hold ${SEMWORD[sem] || sem}, so that figure was not used for`, target.company); continue; }
          let v = raw, old;
          if (field === 'mult') { if (!target.deployed || typeof raw !== 'number') continue; field = 'base'; v = raw * target.deployed; }
          else if (field === 'status') {
            const known = [...new Set(M.directs.map(d => d.status))];
            const hit = known.find(k => k.toLowerCase() === String(raw).trim().toLowerCase());
            v = hit || String(raw).trim(); old = target.status;
            if (!v || (old || '').toLowerCase() === v.toLowerCase()) { out.same++; continue; }
            out.items.push(item({ model: 'directs', key, name: nm, field, label: 'Status', old, new: v, checked: sure && !!hit,
              flag: fl(...baseFlags, hit ? null : `'${v}' is not a status the model uses.`), src: r.src }));
            continue;
          } else v = fitValue(field, raw);
          if (typeof v !== 'number') continue;
          old = target[field];
          if (!differs(field, old, v)) { out.same++; continue; }
          const zero = v === 0 && old ? `The file shows 0 where the model has ${fmtUSD(old)}; a blank or zero in a file often means "not filled in".` : sizeFlag(field, old, v, target.deployed);
          out.items.push(item({ model: 'directs', key, name: nm, field, label: sem === 'mult' ? 'Base proceeds (from multiple)' : LABEL[field] || field, old, new: v,
            checked: sure && !zero && !(r.guessed && r.guessed[sem]), flag: fl(...baseFlags, zero, r.guessed && r.guessed[sem], r.round && target.investment !== r.round ? `Round '${r.round}' read as '${target.investment}'.` : null), src: r.src }));
        }
        continue;
      }

      const a = directsAgg[c.key] = directsAgg[c.key] || { c, inv: 0, nav: 0, dist: 0, has: {}, lines: [], notes: new Set(), sure: true };
      if (r.vals.paid != null) { a.inv += Math.abs(r.vals.paid); a.has.paid = 1; }
      if (r.vals.nav != null) { a.nav += r.vals.nav; a.has.nav = 1; }
      if (r.vals.dist != null) { a.dist += Math.abs(r.vals.dist); a.has.dist = 1; }
      ['base', 'up', 'exitYear', 'mult', 'status'].forEach(k => { if (r.vals[k] != null) a.notes.add(SEMWORD[k]); });
      a.lines.push(r.src); a.sure = a.sure && r.m.sure; if (r.m.note) a.note = r.m.note;
    }
    for (const a of Object.values(directsAgg)) {
      const active = M.directs.filter(d => d.company === a.c.key && d.status === 'Active');
      const dep = active.reduce((s, d) => s + d.deployed, 0);
      if (a.has.paid) {
        if (!active.length) out.notes.push(`${a.c.key}: the file shows ${fmtUSD(a.inv)} invested but the model has no active round, so nothing was proposed.`);
        else if (close(dep, a.inv)) out.same++;
        else {
          const pct = dep ? (a.inv - dep) / dep : 0;
          const sz = sizeFlag('deployed', dep, a.inv);
          out.items.push(item({ model: 'directs', key: a.c.key, name: a.c.key, field: 'deployedScale', label: 'Deployed in active rounds (scales proceeds, multiple holds)',
            old: dep, new: a.inv, checked: false, src: a.lines.slice(0, 3).join('; ') + (a.lines.length > 3 ? '; ...' : ''),
            flag: [a.note, sz, `The file has ${a.lines.length} line(s) for this company and no round the model recognises; the model splits active and written-off rounds differently, so a gap of ${(pct * 100).toFixed(0)}% may be a mapping difference rather than new money.`].filter(Boolean).join(' ') }));
        }
      }
      const tot = k => active.reduce((s, d) => s + (d[k] || 0), 0);
      if (a.has.nav && !close(tot('nav'), a.nav)) out.notes.push(`${a.c.key}: the file shows NAV ${fmtUSD(a.nav)} for the company, the model ${fmtUSD(tot('nav'))} over ${active.length} active round(s); a company total is not split across rounds automatically.`);
      if (a.has.dist && !close(tot('returned'), a.dist)) out.notes.push(`${a.c.key}: the file shows ${fmtUSD(a.dist)} returned, the model ${fmtUSD(tot('returned'))} over ${active.length} active round(s); not split across rounds automatically.`);
      if (a.notes.size) out.notes.push(`${a.c.key}: the file gives ${[...a.notes].join(', ')} without naming a round the model recognises, so it was not applied to any round.`);
    }
  }

  const rowsOf = ws => XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
  const scaleOf = s => /in thousands|\(000s?\)|\$ ?000|\$k\b|'000/i.test(s) ? 1e3 : /in millions|\(\$?m(m|n)?\)|\$ ?m\b|usd ?m\b/i.test(s) ? 1e6 : 1;
  const TOTAL = /^(sub[\s-]?)?totals?\b|grand total|^total\s/i;
  const NONUSD = /\b(BRL|R\$|EUR|€|GBP|£|MXN|COP|INR|KES)\b|R\$|€|£/i;

  function readTable(R, sheet, mt, M, out, scaleAll) {

    let hi = -1, best = 0;
    for (let i = 0; i < Math.min(40, R.length); i++) {
      const r = R[i] || [];
      if (r.filter(c => typeof c === 'string' && c.trim()).length < 2) continue;
      const sems = new Set(r.map(c => typeof c === 'string' ? classifyHeader(c) : null).filter(s => s && !['currency', 'round', 'status'].includes(s)));
      if (sems.size > best) { best = sems.size; hi = i; }
    }
    if (hi < 0) {
      hi = R.slice(0, 40).findIndex((r, i) => r && r.filter(c => typeof c === 'string' && c.trim()).length >= 2 && (R[i + 1] || []).some(c => money(c) != null));
      if (hi < 0) return false;
    }
    const H = (R[hi] || []).map(c => c == null ? '' : String(c));
    const width = Math.max(...R.slice(hi, hi + 200).map(r => (r || []).length), H.length);
    const sem = [];
    for (let j = 0; j < width; j++) sem[j] = classifyHeader(H[j] || '');
    const body = R.slice(hi + 1);

    let nameCol = -1, nameHits = -1;
    for (let j = 0; j < width; j++) {
      if (sem[j] && !['round'].includes(sem[j])) continue;
      let hits = 0;
      for (const r of body.slice(0, 400)) { const v = r && r[j]; if (typeof v === 'string' && v.trim()) { const d = mt.decide(v, mt.match(v)); if (d) hits += d.sure ? 1 : 0.6; } }
      if (NAMEISH.test(H[j] || '')) hits += 0.5;
      if (hits > nameHits) { nameHits = hits; nameCol = j; }
    }
    if (nameCol < 0 || nameHits < 1) return false;
    if (sem[nameCol] === 'round') sem[nameCol] = null;
    const roundCol = sem.findIndex((s, j) => s === 'round' && j !== nameCol);
    const curCol = sem.indexOf('currency'), statusCol = sem.indexOf('status');
    const colScale = H.map(h => scaleOf(h) !== 1 ? scaleOf(h) : scaleAll);

    const guessed = {};
    for (let j = 0; j < width; j++) {
      if (sem[j] || j === nameCol || j === roundCol) continue;
      const tally = {}; let n = 0;
      for (const r of body) {
        const v0 = money(r && r[j]), v = v0 == null ? null : v0 * colScale[j]; const d = r && typeof r[nameCol] === 'string' && mt.decide(r[nameCol], mt.match(r[nameCol]));
        if (v == null || !d || d.cand.model === 'directs' || Math.abs(v) < 1000) continue;
        n++;
        const t = d.cand.model === 'funds' ? d.cand.ref.facts : d.cand.ref;
        for (const [s, f] of Object.entries(FIELD[d.cand.model])) if (typeof t[f] === 'number' && t[f] && Math.abs(Math.abs(v) - t[f]) <= Math.max(1, Math.abs(t[f]) * 0.005)) tally[s] = (tally[s] || 0) + 1;
      }
      const top = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
      if (top && top[1] >= 3 && top[1] >= 0.6 * n && !sem.includes(top[0])) {
        sem[j] = top[0];
        guessed[top[0]] = `Column '${H[j] || XLSX.utils.encode_col(j)}' has no header the site knows; it was read as ${SEMWORD[top[0]]} because ${top[1]} of ${n} matched rows agree with the model's ${SEMWORD[top[0]]}.`;
      }
    }
    const fieldCols = sem.map((s, j) => s && !['round', 'currency'].includes(s) && j !== nameCol ? j : -1).filter(j => j >= 0);
    if (!fieldCols.length) return false;
    out.used.push(`${sheet} (header row ${hi + 1}: ${fieldCols.map(j => `${H[j] || XLSX.utils.encode_col(j)} = ${SEMWORD[sem[j]]}`).join(', ')})`);
    const recs = [];

    body.forEach((r, k) => {
      if (!r) return;
      const name = r[nameCol];
      if (name == null || String(name).trim() === '' || TOTAL.test(String(name).trim())) return;
      const vals = {};
      for (const j of fieldCols) {
        const s = sem[j]; const raw = r[j];
        if (s === 'status') { if (raw != null && String(raw).trim()) vals.status = String(raw).trim(); continue; }
        let v = money(raw); if (v == null) continue;
        if (!RATE.has(s) && !['vintage', 'life', 'bow', 'invPeriod', 'exitYear', 'mult', 'growth', 'yield', 'sofr'].includes(s)) v *= colScale[j];
        vals[s] = v;
      }
      if (!Object.keys(vals).length) return;
      const src = `${sheet} row ${hi + k + 2}: ${String(name).trim()}`;
      const d = mt.decide(name, mt.match(name));
      if (!d) { if (Object.keys(vals).some(s => s !== 'status')) out.unmatched.push(`${String(name).trim()} (${sheet} row ${hi + k + 2})`); return; }
      const flags = [];
      const ccy = curCol >= 0 ? String(r[curCol] || '').trim().toUpperCase() : '';
      if ((ccy && ccy !== 'USD' && ccy !== 'US$') || NONUSD.test(H.join(' '))) flags.push(`${ccy || 'Non-USD'} line. The file may carry its own USD translation; the model may hold a restated figure. Check before taking.`);
      if (d.cand.model === 'directs' && statusCol >= 0 && roundCol < 0 && vals.status && !/^active$/i.test(vals.status)) {
        group(out, `Left out of company totals because the file marks them inactive or planned`, `${String(name).trim()} (${sheet} row ${hi + k + 2}, '${vals.status}')`); return;
      }
      if (d.cand.model === 'directs' && roundCol < 0) delete vals.status;
      recs.push({ m: d, vals, src, flags, guessed, round: roundCol >= 0 && r[roundCol] ? String(r[roundCol]).trim() : null, aggregate: roundCol < 0 });
    });

    const sureKeys = new Map(); recs.forEach(r => { if (r.m.sure && r.m.cand.model !== 'directs') sureKeys.set(r.m.cand, r.src); });
    for (let i = recs.length - 1; i >= 0; i--) { const r = recs[i];
      if (!r.m.sure && sureKeys.has(r.m.cand)) { out.unmatched.push(`${r.src.replace(/^.*?: /, '')} (${r.src.split(':')[0]}; looks like ${r.m.cand.label}, but ${sureKeys.get(r.m.cand).split(':')[0]} already matched it exactly)`); recs.splice(i, 1); } }

    const cnt = {}; recs.forEach(r => { if (r.m.cand.model === 'directs' && !r.round) cnt[r.m.cand.key] = (cnt[r.m.cand.key] || 0) + 1; });
    recs.forEach(r => { if (r.m.cand.model === 'directs' && !r.round && cnt[r.m.cand.key] === 1) r.aggregate = false; });
    makeItems(M, recs, out);
    return true;
  }

  const AMT = /\(?-?\s?(?:US\$|USD|R\$|BRL|EUR|€|\$)?\s?(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d{1,3}(?:\.\d{3})+,\d{2}|\d+\.\d+|\d{4,})(?:\s?(?:million|mm|mn|bn|k|m)\b)?\)?%?|\(?-?(?:US\$|USD|R\$|\$)\s?\d+(?:\.\d+)?(?:\s?(?:million|mm|mn|bn|k|m)\b)?\)?/gi;
  const DATEISH = /\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}\b|\b(q[1-4]|h[12])\s*'?\d{2,4}\b/gi;
  const LINE_SEM = [
    ['uncalled', /\b(unfunded|uncalled|undrawn|remaining)\s+(capital\s+)?commitments?\b|\b(unfunded|uncalled)\b/i],
    ['commit', /\b(total\s+|capital\s+|original\s+)?commitments?\b|\bcommitted(\s+capital)?\b/i],
    ['paid', /\bpaid[\s-]?in(\s+capital)?\b|\bcapital\s+contributions?\b|\bcontributions?\b|\bcontributed(\s+capital)?\b|\bcapital\s+called\b|\bcalled\s+capital\b|\bcapital\s+calls?\b|\bdrawn(\s+down)?\b|\binvested\s+capital\b|\bamount\s+invested\b|\btotal\s+invested\b|\bcapital\s+invested\b|\bprincipal\b|\bdeployed\b/i],
    ['dist', /\bdistributions?\b|\bdistributed\b|\bwithdrawals?\b|\breturn\s+of\s+capital\b|\bproceeds\s+received\b|\bcash\s+received\b|\breturned\b/i],
    ['nav', /\bnet\s+asset\s+value\b|\bnav\b|\baccount\s+value\b|\b(ending|closing)\s+(capital|balance)\b|\bcapital\s+account\s+balance\b|\bfair\s+value\b/i],
    ['yield', /\b(net\s+)?yield\b|\binterest\s+rate\b|\bcoupon\b/i],
  ];
  const PERIOD = /\b(mtd|qtd|ytd|month|quarter|for the period|this period|period)\b/i;
  const CUMUL = /\b(to date|cumulative|inception|itd|since inception|total)\b/i;

  function amountsIn(s) {
    const t = s.replace(DATEISH, ' ');
    const out = [];
    for (const m of t.matchAll(AMT)) {
      const raw = m[0].trim();
      const pct = /%$/.test(raw);
      if (!pct && /^\d{4}$/.test(raw) && +raw >= 1990 && +raw <= 2100) continue;
      const v = money(raw);
      if (v == null) continue;
      out.push({ v, pct, raw, nonUSD: /R\$|BRL|EUR|€/.test(raw) });
    }
    return out;
  }

  function lineEntity(line, mt) {
    const clean = line.replace(AMT, ' ').replace(DATEISH, ' ');
    const rawToks = deaccent(clean).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const code = rawToks.map(t => mt.C.find(c => c.code === t)).find(Boolean);
    if (code) return { cand: code, score: 1 };
    const q = toks(clean);
    if (!q.words.length) return null;
    let best = null;
    for (const c of mt.C) {
      for (const n of c.names) {
        const strong = n.words.filter(t => !WEAK.has(t));
        if (!strong.length || !strong.every(t => q.words.includes(t))) continue;
        if (!strong.some(t => t.length >= 4)) continue;
        const contain = overlap(n.words, q.words) / weight(n.words);
        let s = contain * (strong.length >= 2 ? 1 : 0.9);
        if (c.nums.size && q.nums.size && ![...q.nums].some(x => c.nums.has(x))) s *= 0.3;
        else if (c.model === 'funds' && c.nums.size && !q.nums.size) s *= 0.85;
        if (!best || s > best.score) best = { cand: c, score: s };
      }
    }
    return best && best.score >= 0.75 ? best : null;
  }

  function readText(lines, label, mt, M, out, fileName, sticky = true) {
    lines = lines.map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);

    let docEnt = fileName ? lineEntity(fileName.replace(/\.[a-z0-9]+$/i, '').replace(/[_]+/g, ' '), mt) : null;
    if (!docEnt) {
      const tally = new Map();
      lines.slice(0, 40).forEach(l => { const e = lineEntity(l, mt); if (e) { const t = tally.get(e.cand) || { e, n: 0 }; t.n++; tally.set(e.cand, t); } });
      const top = [...tally.values()].sort((a, b) => b.n - a.n)[0];
      if (top) docEnt = top.e;
    }
    let cur = docEnt, curAt = -1;
    const found = [];
    lines.forEach((line, k) => {
      const e = lineEntity(line, mt);
      if (e) { cur = e; curAt = k; }
      else if (!sticky || k - curAt > 6) cur = docEnt;
      let hit = LINE_SEM.find(([, re]) => re.test(line));
      if (hit && hit[0] === 'yield' && /\b(index|benchmark|vs\.?|high yield|return)\b/i.test(line)) hit = null;
      if (!hit) return;
      const [sem, re] = hit;
      const after = line.slice(line.search(re));
      let am = amountsIn(after);

      if (line.length > 120 && am.length) { const at = after.search(AMT); am = at >= 0 && at <= 30 ? [am[0]] : []; if (!am.length) return; }
      let src = line;
      if (!am.length && lines[k + 1] && !LINE_SEM.some(([, r]) => r.test(lines[k + 1]))) { am = amountsIn(lines[k + 1]); src = line + ' | ' + lines[k + 1]; }
      am = sem === 'yield' ? am.filter(a => a.pct) : am.filter(a => !a.pct);
      if (!am.length) return;
      if (!cur) { out.unmatched.push(`"${src.slice(0, 120)}" (${label}: no fund, company or fixed income line named nearby)`); return; }
      found.push({ ent: e || cur, sem, am, src, period: PERIOD.test(line), cumul: CUMUL.test(line), prose: line.length > 120 });
    });
    if (!found.length) return false;

    const docPeriod = lines.slice(0, 80).some(l => /\b(MTD|QTD|YTD)\b|for the (period|quarter|month)/i.test(l));
    out.used.push(`${label} (text: ${found.length} labelled amount${found.length === 1 ? '' : 's'})`);

    const groups = new Map();
    for (const f of found) { const k = f.ent.cand.label + '|' + f.sem; (groups.get(k) || groups.set(k, []).get(k)).push(f); }
    const recs = [];
    for (const fs of groups.values()) {
      fs.sort((a, b) => (b.cumul - a.cumul) || (a.period - b.period));
      const f = fs[0];
      const pick = f.am[f.am.length - 1];
      const flags = [];
      if (f.am.length > 1 && new Set(f.am.map(a => a.v)).size > 1) flags.push(`The line has ${f.am.length} amounts (${f.am.map(a => a.raw).join(', ')}); took the last, usually the to-date column.`);
      if ((f.period || (docPeriod && ['paid', 'dist'].includes(f.sem))) && !f.cumul) flags.push('The statement shows this for a period (month, quarter or year to date), not as a total to date.');
      const others = [...new Set(fs.slice(1).flatMap(x => x.am.map(a => a.v)).filter(v => !close(v, pick.v)))];
      if (others.length) flags.push(`Other values for this were also in the file: ${others.slice(0, 4).map(v => f.sem === 'yield' ? (v * 100).toFixed(2) + '%' : fmtUSD(v)).join(', ')}.`);
      if (pick.nonUSD) flags.push('Not in US dollars. Check before taking.');
      if (f.prose) flags.push('Read from a sentence, not a statement line.');
      const ent = f.ent;
      const sure = ent.score >= 0.95;
      const m = { cand: ent.cand, sure, score: ent.score, note: sure ? null : `Read as ${ent.cand.label} from the text, ${Math.round(Math.min(ent.score, 0.99) * 100)}% sure.` };
      recs.push({ m, vals: { [f.sem]: pick.v }, src: `${label}: "${f.src.slice(0, 160)}"`, flags, aggregate: true, text: true });
    }
    makeItems(M, recs, out);
    return true;
  }

  function asOfIn(text) {
    const m = String(text).match(/\bas (?:at|of)\s+([0-9]{1,2}\s+[A-Za-z]+\s+[0-9]{4}|[A-Za-z]+\s+[0-9]{1,2},?\s+[0-9]{4}|[0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{1,2}\/[0-9]{1,2}\/[0-9]{4})/i)
      || String(text).match(/\bperiod[^\n]{0,40}?\bto\s+([0-9]{1,2}\s+[A-Za-z]+\s+[0-9]{4}|[A-Za-z]+\s+[0-9]{1,2},?\s+[0-9]{4})/i);
    if (!m) return null;
    const d = new Date(m[1].replace(/(\d)(st|nd|rd|th)/, '$1') + ' 12:00');
    return isNaN(d) ? null : d.toISOString().slice(0, 10);
  }

  function result(out, kindLabel) {
    const label = out.used.length ? `${kindLabel}: read ${out.used.join('; ')}` : `${kindLabel}: nothing in it lined up with a fund, a company or a fixed income line`;
    if (out.matchedNoField.length) out.notes.push(`Named in the file but with no figure the site could place: ${[...new Set(out.matchedNoField)].join(', ')}.`);
    for (const [msg, set] of out.groups) out.notes.push(`${msg}: ${[...set].join(', ')}.`);
    if (out.same) out.notes.unshift(`${out.same} figure${out.same === 1 ? '' : 's'} in the file already match the model.`);
    return { kind: out.used.length ? 'smart' : 'unknown', label, asOf: out.asOf || null, items: out.items, unmatched: [...new Set(out.unmatched)], notes: [...new Set(out.notes)], smart: true };
  }
  const blank = () => ({ items: [], unmatched: [], notes: [], used: [], same: 0, matchedNoField: [], asOf: null, groups: new Map() });
  function group(out, msg, what) { (out.groups.get(msg) || out.groups.set(msg, new Set()).get(msg)).add(what); }

  function parseWorkbookSmart(wb, M, fileName) {
    const mt = matcher(M), out = blank();
    for (const sn of wb.SheetNames) {
      const R = rowsOf(wb.Sheets[sn]);
      if (!R.length) continue;
      const head = R.slice(0, 6).map(r => (r || []).join(' ')).join(' ');
      out.asOf = out.asOf || asOfIn(head);
      const label = wb.SheetNames.length > 1 ? `tab '${sn}'` : (fileName || 'sheet');
      if (readTable(R, label, mt, M, out, scaleOf(head))) continue;
      readText(R.map(r => (r || []).filter(c => c != null && c !== '').join('  ')), label, mt, M, out, wb.SheetNames.length === 1 ? fileName : null, false);
    }
    return result(out, 'Read by matching names and column headers');
  }
  function parseTextSmart(text, M, fileName, kindLabel) {
    const mt = matcher(M), out = blank();
    out.asOf = asOfIn(text);

    const lines = String(text).split(/\r?\n/);
    const tabRows = lines.filter(l => l.includes('\t')).length;
    let table = false;
    if (tabRows >= 3) table = readTable(lines.map(l => l.split('\t').map(c => c.trim() || null)), fileName, mt, M, out, scaleOf(text.slice(0, 2000)));
    readText(table ? lines.filter(l => !l.includes('\t')) : lines.map(l => l.replace(/\t/g, '  ')), fileName, mt, M, out, fileName);
    return result(out, kindLabel || 'Read from the document text');
  }

  function xmlText(s) {
    return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
      .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16))).replace(/&amp;/g, '&');
  }
  function docxText(u8) {
    const cfb = XLSX.CFB.read(u8, { type: 'array' });
    const parts = ['word/document.xml', 'word/footnotes.xml'].map(p => XLSX.CFB.find(cfb, '/' + p) || XLSX.CFB.find(cfb, p)).filter(Boolean);
    if (!parts.length) throw new Error('not a Word document');
    return parts.map(e => {
      let x = new TextDecoder('utf-8').decode(new Uint8Array(e.content))
        .replace(/<w:delText[^>]*>[\s\S]*?<\/w:delText>/g, '').replace(/<w:tab\/>/g, '\t').replace(/<w:br[^>]*\/>/g, ' ');

      x = x.replace(/<w:tbl>[\s\S]*?<\/w:tbl>/g, t => t.replace(/<\/w:p>/g, ' ').replace(/<\/w:tc>/g, '\t').replace(/<\/w:tr>/g, '\n') + '\n');
      return xmlText(x.replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '')).replace(/[ ]*\t[ ]*\n/g, '\n');
    }).join('\n');
  }
  async function pdfText(buf) {
    const lib = root.pdfjsLib || root['pdfjs-dist/build/pdf'];
    if (!lib) throw new Error('the PDF reader did not load');
    const doc = await lib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, useSystemFonts: true }).promise;
    const out = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const rows = [];
      for (const it of tc.items) {
        if (!it.str || !it.str.trim()) continue;
        const x = it.transform[4], y = it.transform[5], h = Math.abs(it.transform[3]) || 8;
        let row = rows.find(r => Math.abs(r.y - y) < Math.max(2, h * 0.4));
        if (!row) rows.push(row = { y, items: [] });
        row.items.push({ x, w: it.width || 0, s: it.str });
      }
      rows.sort((a, b) => b.y - a.y);
      for (const r of rows) {
        r.items.sort((a, b) => a.x - b.x);
        let line = '', end = null;
        for (const it of r.items) { line += end == null ? it.s : (it.x - end > 12 ? '\t' : it.x - end > 1 ? ' ' : '') + it.s; end = it.x + it.w; }
        out.push(line);
      }
      out.push('');
    }
    return out.join('\n');
  }

  function workbookText(wb) {
    return wb.SheetNames.map(n => `### Tab: ${n}\n` + XLSX.utils.sheet_to_csv(wb.Sheets[n], { blankrows: false })).join('\n\n');
  }

  function modelCatalogue(M) {
    return {
      funds: M.funds.map(f => ({ key: f.code, name: f.name, currency: f.currency || 'USD', commitment: f.facts.commitment, paidIn: f.facts.paidIn, dists: f.facts.dists, navIn: f.facts.navIn })),
      fi: M.fi.funds.map(f => ({ key: f.name, entity: f.entity, principal: f.principal, committed: f.committed, statementYield: f.statementYield, distToDate: f.distToDate })),
      directs: M.directs.map(d => ({ key: d.company + '|' + d.investment, status: d.status, deployed: d.deployed, returned: d.returned, nav: d.nav, base: d.base, up: d.up, exit: d.exit })),
    };
  }

  root.SmartParse = { fitValue, differs, money, toks, matcher, classifyHeader, parseWorkbookSmart, parseTextSmart, docxText, pdfText, workbookText, modelCatalogue, LABEL, FIELD };
})(window);
