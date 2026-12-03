(function (root) {
  const STOP = new Set(['lp', 'l', 'p', 'llc', 'inc', 'ltd', 'the', 'aka', 'sa', 'co', 'corp']);
  const norm = s => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ')
    .split(' ').filter(t => t && !STOP.has(t)).join(' ');
  const hnorm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const num = v => {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    const s = String(v).replace(/[$,\s]/g, '').replace(/^\((.*)\)$/, '-$1');
    if (/%$/.test(s)) { const p = parseFloat(s); return isNaN(p) ? null : p / 100; }
    const n = parseFloat(s); return isNaN(n) ? null : n;
  };

  const FUND_ALIAS = {
    'harborview ii': 'HVS2', 'harborview seed fund ii': 'HVS2', 'aurora access iii': 'AAF3', 'pinecrest iii': 'PCO3',
    'old mill': 'OMF1', 'ipe capital fip': 'IPC1', 'atlantica iii': 'ASG3',
  };
  const FI_ALIAS = { 'meridian credit us fund': 'Meridian Credit US', 'meridian credit emerging markets': 'Meridian Credit EM', 'baobab opportunity': 'Baobab Opportunity Fund',
    'meridian us': 'Meridian Credit US', 'meridian em': 'Meridian Credit EM', 'baobab': 'Baobab Opportunity Fund' };

  const DIRECT_ALIAS = [
    [/^clearloan/, 'Clearloan Financing'], [/^veranda/, 'Veranda Labs'], [/^orbitask/, 'Orbitask'],
    [/^junction one/, 'Junction One'], [/^fernway/, 'Fernway Learning'], [/^cinder/, 'Cinder Analytics'],
    [/^sprout/, 'Sprout Academy'], [/^quillmark/, 'Quillmark'], [/^harbor works/, 'Harbor Works'],
    [/^nimbus/, 'Nimbus Skills'], [/^pathwise/, 'Pathwise Careers'], [/^tidewater/, 'Tidewater Finance'],
    [/^coralline/, 'Coralline Health'], [/^kestrel education/, 'Kestrel Education'], [/^kestrel labs/, 'Kestrel Labs'],
    [/^lumen/, 'Lumen Literacy'], [/^arboreal/, 'Arboreal Kids'], [/^gridline/, 'Gridline Robotics'],
    [/^ledgerly/, 'Ledgerly'], [/^mapleleaf/, 'Mapleleaf Learning'], [/^brightpath/, 'Brightpath LLC'],
  ];

  function fundIndex(M) {
    const byName = {}, byCode = {};
    M.funds.forEach(f => { byName[norm(f.name)] = f; byCode[f.code.toLowerCase()] = f; });
    return name => {
      const n = norm(name);
      if (byCode[String(name).trim().toLowerCase()]) return byCode[String(name).trim().toLowerCase()];
      if (byName[n]) return byName[n];
      if (FUND_ALIAS[n]) return byCode[FUND_ALIAS[n].toLowerCase()];

      const m = String(name).trim().match(/^([A-Z0-9]{2,6})\b/);
      if (m && byCode[m[1].toLowerCase()]) return byCode[m[1].toLowerCase()];
      return null;
    };
  }
  const fiFind = (M, name) => {
    const n = norm(name);
    const key = FI_ALIAS[n] || Object.keys(FI_ALIAS).filter(k => n.startsWith(k)).map(k => FI_ALIAS[k])[0];
    return key ? M.fi.funds.find(f => f.name === key) : null;
  };
  const directFind = (M, name) => {
    const n = norm(name);
    for (const [re, c] of DIRECT_ALIAS) if (re.test(n)) return c;
    const hit = [...new Set(M.directs.map(r => r.company))].find(c => norm(c) === n);
    return hit || null;
  };

  const rowsOf = ws => XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
  const close = (a, b) => Math.abs((a || 0) - (b || 0)) < 0.5;

  function item(o) { return Object.assign({ checked: true, flag: null }, o); }

  function fuzzy(M, name, model) {
    if (!root.SmartParse) return null;
    if (fuzzy.M !== M) { fuzzy.M = M; fuzzy.mt = root.SmartParse.matcher(M); }
    const d = fuzzy.mt.decide(name, fuzzy.mt.match(name));
    if (!d || d.cand.model !== model) return null;
    return { ref: d.cand.ref, note: d.note || `Matched '${String(name).trim()}' to ${d.cand.label} by a similar name; the exact name is not in the model.` };
  }

  function parseBackoffice(wb, M) {
    for (const sn of wb.SheetNames) {
      const R = rowsOf(wb.Sheets[sn]);
      const hi = R.findIndex(r => r.some(c => /contribution/i.test(c || '') && /invested to date/i.test(c || '')));
      if (hi < 0) continue;
      const h = R[hi].map(c => String(c || '').replace(/\s+/g, ' ').trim().toLowerCase());
      const cName = h.findIndex(c => c.startsWith('entity name'));
      const cCommit = h.findIndex(c => c.startsWith('commitment/investment') || c === 'commitment/ investment');
      const cInv = h.findIndex(c => /contribution/.test(c) && /invested to date/.test(c));
      const cDist = h.findIndex(c => c.startsWith('distributions received'));
      const cExc = h.findIndex(c => c.startsWith('income distributed in excess'));
      let asOf = null;
      for (let i = 0; i < Math.min(8, R.length); i++) for (const c of R[i]) {
        const m = String(c || '').match(/as at (.+)/i); if (m) { const d = new Date(m[1]); if (!isNaN(d)) asOf = d.toISOString().slice(0, 10); }
      }
      const items = [], unmatched = [];
      const fIdx = fundIndex(M);
      const directsAgg = {};
      let section = '';
      for (let i = hi + 1; i < R.length; i++) {
        const r = R[i];
        const label = r[0] || r[1];
        if (typeof label === 'string' && r[cName] == null) {
          if (/non-active/i.test(label)) break;
          section = label.toLowerCase();
          continue;
        }
        const name = r[cName];
        const inv = num(r[cInv]);
        if (!name || inv == null || /^total/i.test(name)) continue;
        const ccy = String(r[cCommit] || '').trim().toUpperCase();
        const commit = num(r[cCommit + 1]);
        const dist = Math.abs(num(r[cDist]) || 0) + (num(r[cExc]) || 0);
        const nonUSD = ccy && ccy !== 'USD';

        if (/fixed income/.test(section)) {
          const fz = fiFind(M, name) ? null : fuzzy(M, name, 'fi');
          const f = fiFind(M, name) || (fz && fz.ref);
          if (!f) { unmatched.push(name); continue; }
          const zf = fz ? { checked: false, flag: fz.note } : {};
          if (!close(f.principal, inv)) items.push(item(Object.assign({ model: 'fi', key: f.name, name: f.name, field: 'principal', label: 'Capital invested', old: f.principal, new: inv }, zf)));
          if (commit != null && !close(f.committed, commit)) items.push(item({ model: 'fi', key: f.name, name: f.name, field: 'committed', label: 'Commitment', old: f.committed, new: commit,
            checked: !fz, flag: [fz && fz.note, f.name === 'Baobab Opportunity Fund' ? 'Baobab Opportunity Fund is invested above its first commitment. Commitment does not drive income, principal does.' : null].filter(Boolean).join(' ') || null }));
          continue;
        }
        if (/fund/.test(section)) {
          const fz = fIdx(name) ? null : fuzzy(M, name, 'funds');
          const f = fIdx(name) || (fz && fz.ref);
          if (!f) { unmatched.push(name); continue; }
          const fa = f.facts;
          const flag = [fz && fz.note, nonUSD ? `${ccy} line. Back office carries its own USD translation; the model may hold a restated figure. Check before taking.` : null].filter(Boolean).join(' ') || null;
          if (!close(fa.paidIn, inv)) items.push(item({ model: 'funds', key: f.code, name: f.name, field: 'paidIn', label: 'Paid-in to date', old: fa.paidIn, new: inv, flag, checked: !nonUSD && !fz }));
          if (!close(fa.dists, dist)) items.push(item({ model: 'funds', key: f.code, name: f.name, field: 'dists', label: 'Distributions to date ([B] + excess)', old: fa.dists, new: dist, flag, checked: !nonUSD && !fz }));
          if (!nonUSD && commit != null && !close(fa.commitment, commit)) items.push(item({ model: 'funds', key: f.code, name: f.name, field: 'commitment', label: 'Commitment', old: fa.commitment, new: commit, flag: fz ? fz.note : null, checked: !fz }));
          continue;
        }
        if (/direct|revenue sharing/.test(section)) {
          const fz = directFind(M, name) ? null : fuzzy(M, name, 'directs');
          const c = directFind(M, name) || (fz && fz.ref);
          if (!c) { unmatched.push(name); continue; }
          directsAgg[c] = directsAgg[c] || { inv: 0, lines: [], nonUSD: false, notes: [] };
          directsAgg[c].inv += inv; directsAgg[c].lines.push(name); directsAgg[c].nonUSD ||= nonUSD;
          if (fz) directsAgg[c].notes.push(fz.note);
        }
      }
      for (const [c, a] of Object.entries(directsAgg)) {
        const active = M.directs.filter(r => r.company === c && r.status === 'Active');
        const dep = active.reduce((s, r) => s + r.deployed, 0);
        if (!active.length || close(dep, a.inv)) continue;
        const pct = dep ? (a.inv - dep) / dep : 0;
        items.push(item({ model: 'directs', key: c, name: c, field: 'deployedScale', label: 'Deployed in active rounds (scales proceeds, multiple holds)', old: dep, new: a.inv,
          checked: false, flag: `${a.notes.length ? a.notes.join(' ') + ' ' : ''}Back office has ${a.lines.length} line(s) for this company; the model splits active and written off rounds differently, so a gap of ${(pct * 100).toFixed(0)}% may be a mapping difference rather than new money.` }));
      }
      return { kind: 'backoffice', label: 'Back-office cashflow book', asOf, items, unmatched, sheet: sn };
    }
    return null;
  }

  const TA_LABELS = {
    'commitment (usd)': 'commitment', 'vintage year': 'vintage', 'fund life (yrs)': 'life', 'bow factor': 'bow',
    'nav growth': 'growth', 'yield': 'yield', 'investment period': 'invPeriod', 'cumulative paid-in': 'paidIn',
    'cumulative distributions': 'dists', 'reported/est. nav': 'navIn',
  };
  function parseTA(wb, M) {
    const fIdx = fundIndex(M);
    const items = [], unmatched = []; let tabs = 0;
    for (const sn of wb.SheetNames) {
      const R = rowsOf(wb.Sheets[sn]);
      if (!R[1] || !/fund code/i.test(R[1][0] || '')) continue;
      const fz = fIdx(R[1][1] || sn) ? null : (fuzzy(M, R[1][1] || '', 'funds') || fuzzy(M, sn, 'funds'));
      const f = fIdx(R[1][1] || sn) || (fz && fz.ref);
      if (!f) { unmatched.push(`tab ${sn} (fund code ${R[1][1] || 'blank'})`); continue; }
      tabs++;
      for (let i = 2; i < Math.min(14, R.length); i++) {
        const r = R[i] || [];
        for (let c = 0; c < r.length - 1; c++) {
          const key = TA_LABELS[String(r[c] || '').trim().toLowerCase()];
          if (!key) continue;
          const v = num(r[c + 1]);
          if (v == null) continue;
          const old = f.facts[key];
          const tol = ['growth', 'yield'].includes(key) ? 0.00005 : 0.5;
          if (Math.abs((old || 0) - v) > tol) items.push(item({ model: 'funds', key: f.code, name: f.name, field: key, label: key, old, new: v, flag: fz ? `Tab '${sn}': ${fz.note}` : null, checked: !fz }));
        }
      }
    }
    if (!tabs && !unmatched.length) return null;
    return { kind: 'ta', label: `TA Model workbook (${tabs} fund tabs read)`, asOf: null, items, unmatched };
  }

  function parseDirectsSheet(wb, M) {
    for (const sn of wb.SheetNames) {
      const R = rowsOf(wb.Sheets[sn]);
      const hi = R.findIndex(r => r.map(hnorm).includes('company') && r.map(hnorm).includes('investment') && r.map(hnorm).includes('baseproceeds'));
      if (hi < 0) continue;
      const H = R[hi].map(hnorm);
      const ix = k => H.indexOf(k);
      const items = [], unmatched = [];
      const seen = new Set();
      for (let i = hi + 1; i < R.length; i++) {
        const r = R[i];
        if (!r[ix('investment')]) break;
        const company = r[ix('company')], inv = r[ix('investment')];
        const cur = M.directs.find(d => d.company === company && d.investment === inv);
        const nr = { status: r[ix('status')], exit: num(r[ix('exit')]), deployed: num(r[ix('deployed')]) || 0,
                     base: num(r[ix('baseproceeds')]) || 0, up: num(r[ix('upcase')]) || 0 };
        seen.add(company + '|' + inv);
        if (!cur) {
          items.push(item({ model: 'directs', key: company + '|' + inv, name: `${company}: ${inv}`, field: 'newRow', label: 'New round', old: null, new: nr.base,
            payload: Object.assign({ company, investment: inv, type: r[ix('type')], basis: r[ix('basis')], note: r[ix('note')], nav: num(r[ix('nav')]) || 0, returned: num(r[ix('returned')]) || 0 }, nr) }));
          continue;
        }
        for (const [k, lab] of [['status', 'Status'], ['exit', 'Exit year'], ['deployed', 'Deployed'], ['base', 'Base proceeds'], ['up', 'Upside proceeds']]) {
          const a = cur[k], b = nr[k];
          if (typeof a === 'number' || typeof b === 'number' ? !close(a, b) : (a || '') !== (b || ''))
            items.push(item({ model: 'directs', key: company + '|' + inv, name: `${company}: ${inv}`, field: k, label: lab, old: a, new: b }));
        }
      }
      M.directs.forEach(d => { if (!seen.has(d.company + '|' + d.investment) && d.status === 'Active')
        items.push(item({ model: 'directs', key: d.company + '|' + d.investment, name: `${d.company}: ${d.investment}`, field: 'status', label: 'Status (missing from file)', old: 'Active', new: 'Inactive', checked: false,
          flag: 'This round is not in the uploaded sheet. Ticking marks it inactive, so it stops projecting.' })); });
      return { kind: 'directs', label: 'Directs Scenario Model (Settings tab)', asOf: null, items, unmatched };
    }
    return null;
  }

  const SYN = {
    funds: { code: ['code', 'fundcode', 'fund', 'fundname', 'name'], commitment: ['commitment', 'committed', 'commitmentusd'],
      paidIn: ['paidin', 'paidintodate', 'cashout', 'contributions', 'invested', 'investedtodate', 'cumulativepaidin'],
      dists: ['distributions', 'distributionstodate', 'cashin', 'received', 'receivedtodate', 'cumulativedistributions'],
      navIn: ['nav', 'reportednav', 'fairvalue', 'navusd'], vintage: ['vintage', 'vintageyear'], life: ['life', 'fundlife'],
      bow: ['bow', 'bowfactor'], growth: ['growth', 'navgrowth', 'growthrate'], invPeriod: ['invperiod', 'investmentperiod'] },
    directs: { company: ['company'], investment: ['investment', 'round', 'instrument'], exit: ['exit', 'exityear'],
      deployed: ['deployed', 'invested', 'cost'], base: ['base', 'baseproceeds', 'proceeds', 'expectedcash'],
      up: ['up', 'upcase', 'upside', 'upsideproceeds'], status: ['status'], mult: ['multiple', 'basemultiple', 'moic'] },
    fi: { fund: ['fund', 'name'], principal: ['principal', 'invested', 'capitalinvested'], committed: ['committed', 'commitment'],
      statementYield: ['statementyield', 'yield', 'netyield'], sofrAtStatement: ['sofratstatement', 'statementsofr'] },
  };
  function mapHeaders(H, syn) {
    const out = {};
    for (const [k, alts] of Object.entries(syn)) { const i = H.findIndex(h => alts.includes(h)); if (i >= 0) out[k] = i; }
    return out;
  }
  function parseGeneric(wb, M) {
    const fIdx = fundIndex(M);
    const items = [], unmatched = []; const used = [];
    for (const sn of wb.SheetNames) {
      const R = rowsOf(wb.Sheets[sn]);
      const hi = R.slice(0, 15).findIndex(r => r.filter(c => typeof c === 'string').length >= 2);
      if (hi < 0) continue;
      const H = R[hi].map(hnorm);
      const fm = mapHeaders(H, SYN.funds), dm = mapHeaders(H, SYN.directs), im = mapHeaders(H, SYN.fi);
      let model = null;
      if (dm.company != null) model = 'directs';
      else if (fm.code != null && (Object.keys(fm).length > 1 || Object.keys(im).length > 1)) {

        const names = R.slice(hi + 1).map(r => r[fm.code]).filter(Boolean);
        const fHits = names.filter(n => fIdx(n)).length, iHits = names.filter(n => fiFind(M, n)).length;
        model = iHits > fHits ? 'fi' : fHits ? 'funds' : null;
      }
      if (!model) continue;
      used.push(`${sn} (${model})`);
      for (const r of R.slice(hi + 1)) {
        if (model === 'funds') {
          const f = fIdx(r[fm.code]); if (!r[fm.code]) continue;
          if (!f) { unmatched.push(r[fm.code]); continue; }
          for (const k of Object.keys(fm)) { if (k === 'code') continue; const v = num(r[fm[k]]); if (v == null) continue;
            const tol = ['growth'].includes(k) ? 0.00005 : 0.5;
            if (Math.abs((f.facts[k] || 0) - v) > tol) items.push(item({ model: 'funds', key: f.code, name: f.name, field: k, label: k, old: f.facts[k], new: v })); }
        } else if (model === 'fi') {
          const f = fiFind(M, r[fm.code] || r[im.fund]); if (!f) { if (r[fm.code]) unmatched.push(r[fm.code]); continue; }
          for (const k of ['principal', 'committed', 'statementYield', 'sofrAtStatement']) { if (im[k] == null) continue; let v = num(r[im[k]]); if (v == null) continue;
            if (k.includes('Yield') || k.includes('sofr')) { if (v < 1) v *= 100; }
            if (Math.abs((f[k] || 0) - v) > 0.0001) items.push(item({ model: 'fi', key: f.name, name: f.name, field: k, label: k, old: f[k], new: v })); }
        } else {
          const company = r[dm.company]; if (!company) continue;
          const rowsC = M.directs.filter(d => norm(d.company) === norm(company) || d.company === directFind(M, company));
          if (!rowsC.length) { unmatched.push(company); continue; }
          let targets = rowsC.filter(d => d.status === 'Active');
          if (dm.investment != null && r[dm.investment]) targets = rowsC.filter(d => norm(d.investment) === norm(r[dm.investment]));
          if (!targets.length) { unmatched.push(`${company} ${r[dm.investment] || ''}`); continue; }
          for (const t of targets) {
            const key = t.company + '|' + t.investment, nm = `${t.company}: ${t.investment}`;
            const ex = num(r[dm.exit]); if (dm.exit != null && ex && ex !== t.exit) items.push(item({ model: 'directs', key, name: nm, field: 'exit', label: 'Exit year', old: t.exit, new: ex }));
            const mu = num(r[dm.mult]); if (dm.mult != null && mu != null && t.deployed && Math.abs(t.base / t.deployed - mu) > 0.005)
              items.push(item({ model: 'directs', key, name: nm, field: 'base', label: 'Base proceeds (from multiple)', old: t.base, new: mu * t.deployed }));
            for (const k of ['deployed', 'base', 'up']) { if (dm[k] == null || targets.length > 1) continue; const v = num(r[dm[k]]); if (v != null && !close(t[k], v))
              items.push(item({ model: 'directs', key, name: nm, field: k, label: k, old: t[k], new: v })); }
          }
        }
      }
    }
    if (!used.length) return null;
    return { kind: 'generic', label: `Table read from ${used.join(', ')}`, asOf: null, items, unmatched };
  }

  function parseWorkbook(wb, M, fileName) {
    return parseBackoffice(wb, M) || parseTA(wb, M) || parseDirectsSheet(wb, M)
      || (root.SmartParse ? root.SmartParse.parseWorkbookSmart(wb, M, fileName) : parseGeneric(wb, M))
      || { kind: 'unknown', label: 'Could not recognise this file', items: [], unmatched: [],
           sheets: wb.SheetNames.map(n => ({ name: n, head: rowsOf(wb.Sheets[n]).slice(0, 4) })) };
  }

  root.Parsers = { parseWorkbook, norm, fundIndex, fiFind, directFind, FUND_ALIAS, FI_ALIAS, num };
})(window);
