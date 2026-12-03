(function(){
  var VIEW = new URLSearchParams(location.search).get('version');
  var REC = null, ME = null;
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function when(iso){ var d = new Date(iso); return iso && !isNaN(d) ? d.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : (iso || ''); }
  function pad2(n){ return (n < 10 ? '0' : '') + n; }
  function localIso(iso){ var d = new Date(iso); if (!iso || isNaN(d)) return iso;
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()); }
  function api(path, body){
    return fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })
      .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status)); return j; }); });
  }
  function me(){ return ME ? Promise.resolve(ME) : fetch('/api/me').then(function(r){ return r.json(); }).then(function(j){ ME = j.user || 'someone'; return ME; }).catch(function(){ return 'someone'; }); }
  function current(){ var u = new URL(location.href); u.searchParams.delete('version'); return u.pathname + u.search + u.hash; }
  function note(msg){
    var t = document.getElementById('toast');
    if (t) { t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(function(){ t.classList.remove('on'); }, 3200); }
  }

  if (VIEW) {
    try {
      var x = new XMLHttpRequest(); x.open('GET', '/api/versions/get?id=' + encodeURIComponent(VIEW), false); x.send();
      if (x.status === 200) REC = JSON.parse(x.responseText);
    } catch (e) { REC = null; }
    if (!REC || !REC.state) { location.replace(current()); return; }
    var view = JSON.parse(JSON.stringify(REC.state));
    view.saved_at = localIso(REC.saved_at || view.saved_at); view.saved_by = REC.saved_by || view.saved_by;

    var pOpen = XMLHttpRequest.prototype.open, pSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function(m, url){ this._cfv = new URL(url, location.href).pathname === '/api/state' && String(m).toUpperCase() === 'GET'; return pOpen.apply(this, arguments); };
    XMLHttpRequest.prototype.send = function(){
      if (!this._cfv) return pSend.apply(this, arguments);
      Object.defineProperty(this, 'status', { value: 200 }); Object.defineProperty(this, 'readyState', { value: 4 });
      Object.defineProperty(this, 'responseText', { value: JSON.stringify({ state: view }) });
    };

    var pFetch = window.fetch, loaded = Date.now();
    window.fetch = function(input, init){
      var u = new URL(typeof input === 'string' ? input : input.url, location.href);
      if (u.origin === location.origin && u.pathname === '/api/state') {
        var post = init && String(init.method || 'GET').toUpperCase() === 'POST';
        if (post && Date.now() - loaded > 3000) setTimeout(function(){ note('Read only: you are viewing an old version, nothing was saved'); }, 50);
        return Promise.resolve(new Response(JSON.stringify(post ? { saved: false, saved_at: view.saved_at, saved_by: view.saved_by } : { state: null }),
                                            { status: 200, headers: { 'Content-Type': 'application/json' } }));
      }
      return pFetch.apply(this, arguments);
    };

    try { var pSet = Storage.prototype.setItem; Storage.prototype.setItem = function(k){ if (k === 'cashflow-sample-v1' || k === 'cashflow-sample-server-state') return; return pSet.apply(this, arguments); }; } catch (e) {}
  }

  var css = '' +
    '#cfVerPanel{position:fixed;inset:0;z-index:99990;display:flex;justify-content:flex-end;background:rgba(7,13,24,.35);backdrop-filter:blur(3px)}' +
    '#cfVerPanel .vp{background:var(--card,#F7F9FC);color:var(--ink,#0E1A2E);width:min(460px,100vw);height:100%;overflow:auto;box-shadow:-20px 0 60px rgba(0,0,0,.2);padding:20px 18px 40px;box-sizing:border-box;font-family:var(--sans,system-ui,sans-serif)}' +
    '#cfVerPanel h3{margin:0;font-size:20px;font-weight:600}#cfVerPanel h4{margin:22px 0 8px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-3,#667)}' +
    '#cfVerPanel .vh{display:flex;align-items:center;justify-content:space-between;gap:10px}' +
    '#cfVerPanel .vx{border:0;background:none;color:inherit;font-size:22px;cursor:pointer;opacity:.6}' +
    '#cfVerPanel .vname{display:flex;gap:8px;margin-top:14px}#cfVerPanel .vname input{flex:1;min-width:0;padding:8px 10px;border-radius:9px;border:1px solid var(--line-2,rgba(14,26,46,.2));background:transparent;color:inherit;font:inherit}' +
    '#cfVerPanel .vrow{border:1px solid var(--line,rgba(14,26,46,.1));border-radius:11px;padding:10px 12px;margin-bottom:8px;display:flex;gap:10px;align-items:flex-start}' +
    '#cfVerPanel .vrow.named{border-left:4px solid var(--gold,#B08B4F)}#cfVerPanel .vrow.viewing{outline:2px solid var(--accent,#1D4E89)}' +
    '#cfVerPanel .vmain{flex:1;min-width:0}#cfVerPanel .vt{font-weight:600;font-size:14px}#cfVerPanel .vs{font-size:12.5px;color:var(--ink-2,#445);margin-top:2px;overflow-wrap:anywhere}' +
    '#cfVerPanel .vb{display:flex;gap:6px;flex-shrink:0}' +
    '.vtabs{display:flex;gap:6px;margin:14px 0 4px;flex-wrap:wrap}.vwho{margin-left:auto;display:flex;gap:4px}.vwho .cf-vbtn{padding:5px 9px;font-size:12px}.cf-vbtn.on{background:var(--accent,#1D4E89);border-color:transparent;color:var(--lime-ink,#fff)}.vlog{margin-top:10px;padding-left:0;font-size:13px}.vlog li{margin:0 0 10px;list-style:none}' +
    '.cf-vbtn.del{color:var(--calls,#B4423A);border-color:rgba(180,66,58,.35)}.cf-vbtn[disabled]{opacity:.38;cursor:not-allowed}.cf-vbtn{padding:6px 11px;border-radius:8px;border:1px solid var(--line-2,rgba(14,26,46,.18));background:transparent;color:inherit;font:inherit;font-size:13px;cursor:pointer;white-space:nowrap}' +
    '.cf-vbtn.pri{background:var(--accent,#1D4E89);border-color:transparent;color:var(--lime-ink,#fff)}.cf-vbtn.warn{background:var(--gold,#B08B4F);border-color:transparent;color:#fff}' +
    '#cfVerPanel .pill{display:inline-block;font-size:11px;padding:1px 7px;border-radius:99px;background:var(--accent-soft,rgba(29,78,137,.1));color:var(--accent,#1D4E89);margin-left:6px;font-weight:600}' +
    '#cfVerBanner{position:fixed;left:50%;transform:translateX(-50%);bottom:18px;z-index:99980;width:min(760px,calc(100vw - 32px));box-sizing:border-box;background:var(--card,#F7F9FC);color:var(--ink,#0E1A2E);border:1px solid var(--line-2,rgba(14,26,46,.16));border-left:5px solid var(--gold,#B08B4F);border-radius:13px;padding:12px 14px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;box-shadow:0 14px 44px rgba(0,0,0,.22);font:14px/1.4 var(--sans,system-ui,sans-serif)}' +
    '#cfVerBanner .bt{flex:1;min-width:220px}#cfVerBanner .bb{display:flex;gap:8px;flex-wrap:wrap}' +
    '#cfVerPanel .vdet:empty{display:none}#cfVerPanel .vdet{margin-top:6px}.vchg{margin:4px 0 0;padding:0;list-style:none;font-size:12.5px}.vchg li{padding:3px 0;border-top:1px dashed var(--line,rgba(14,26,46,.1));overflow-wrap:anywhere}.vchg .vpath{color:var(--ink-2,#445)}.vchg .vft{font-weight:600;white-space:nowrap}' +
    '.vimp{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12.5px;margin:2px 0 4px}.vup{color:var(--good,#2E7D4F);font-weight:600}.vdn{color:var(--calls,#B4423A);font-weight:600}' +
    '.cf-vlink{border:0;background:none;padding:4px 0 0;color:var(--accent,#1D4E89);font:inherit;font-size:12.5px;font-weight:600;cursor:pointer}' +
    '#cfVerSwitch{position:fixed;inset:0;z-index:99995;display:flex;align-items:center;justify-content:center;background:rgba(7,13,24,.45);backdrop-filter:blur(4px)}' +
    '#cfVerSwitch .vsw{background:var(--card,#F7F9FC);color:var(--ink,#0E1A2E);width:min(560px,calc(100vw - 32px));max-height:calc(100vh - 64px);overflow:auto;border-radius:14px;padding:20px 20px 16px;box-sizing:border-box;box-shadow:0 20px 60px rgba(0,0,0,.3);font-family:var(--sans,system-ui,sans-serif)}' +
    '#cfVerSwitch h3{margin:0 0 10px;font-size:17px;font-weight:600}#cfVerSwitch .vs{font-size:13px;color:var(--ink-2,#445)}#cfVerSwitch .vsa{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}' +
    '#cfVerSwitch .vsimp{display:grid;gap:6px;padding:10px 12px;border-radius:10px;background:var(--accent-soft,rgba(29,78,137,.07));font-size:13.5px}#cfVerSwitch .vsimp div{display:flex;flex-wrap:wrap;gap:4px 10px;justify-content:space-between}#cfVerSwitch .vsimp span:first-child{color:var(--ink-2,#445)}' +
    'body.cf-ro main input,body.cf-ro main select,body.cf-ro main textarea,body.cf-ro .page input,body.cf-ro .page select,body.cf-ro .page textarea{pointer-events:none;opacity:.65}';
  function addCss(){ var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }

  var STATES = {}, KPI_KEY = 'cf-ver-kpi-20261112b', KPI = {};
  try { KPI = JSON.parse(localStorage.getItem(KPI_KEY) || '{}') || {}; } catch (e) { KPI = {}; }
  function getState(id){
    if (!STATES[id]) STATES[id] = api('/api/versions/get?id=' + encodeURIComponent(id)).then(function(j){ if (!j.state) throw new Error('empty'); return j.state; })
      .catch(function(e){ delete STATES[id]; throw e; });
    return STATES[id];
  }
  function impactOf(id, st){
    if (KPI[id] !== undefined) return KPI[id];
    var k = (window.OCC && window.OCC.impact) ? window.OCC.impact(st) : null;
    if (k && /^[rn]/.test(id)) { KPI[id] = k; try { localStorage.setItem(KPI_KEY, JSON.stringify(KPI)); } catch (e) {} }
    return k;
  }
  var CUR = null;
  function currentId(){ return CUR ? Promise.resolve(CUR) : api('/api/versions').then(function(j){ CUR = j.versions && j.versions[0] ? j.versions[0].id : null; return CUR; }); }

  function money(v){ var a = Math.abs(v), sg = v < 0 ? '-' : '';
    return a >= 1e6 ? sg + '$' + (a / 1e6).toFixed(a >= 1e8 ? 1 : 2) + 'M' : a >= 1e3 ? sg + '$' + Math.round(a / 1e3) + 'K' : sg + '$' + Math.round(a); }
  function signed(v){ return (v > 0 ? '+' : v < 0 ? '' : '±') + money(v); }
  var PCT = /growth|yield|rate|shift|uniform/i, PLAIN = /life|bow|invperiod|harvest|young|vintage|horizon|hold|lag|exit|year|bps|mult|sofr/i;
  function val(k, v){
    if (v === undefined || v === null || v === '') return '—';
    if (typeof v === 'boolean') return v ? 'on' : 'off';
    if (typeof v === 'number') {
      if (PCT.test(k) && Math.abs(v) < 1) return (v * 100).toFixed(2).replace(/\.?0+$/, '') + '%';
      if (PLAIN.test(k) || Math.abs(v) < 1000) return String(Math.round(v * 10000) / 10000);
      return money(v);
    }
    return String(v).length > 60 ? String(v).slice(0, 57) + '...' : String(v);
  }
  var NM = { M: '', SET: 'Settings', SC: 'Scenarios', facts: '', funds: 'Funds', directs: 'Directs', fi: 'Fixed income', catalytic: 'Catalytic',
    alloc: 'New money', p: 'Assumptions', startCash: 'Cash available to invest today', paidIn: 'paid in', navIn: 'NAV', dists: 'distributions',
    invPeriod: 'investment period', bow: 'bow', growth: 'NAV growth', baseMult: 'base multiple', up: 'upside', nav: 'NAV', anchorNAV: 'anchor NAV',
    statementYield: 'statement yield', principal: 'principal', fiRate: 'fixed income return', directsMult: 'new directs multiple', directsHold: 'new directs hold',
    fundsLife: 'new funds life', fundsBow: 'new funds bow', fundsGrowth: 'new funds growth', fundsIP: 'new funds investment period', wb: '', calls: 'calls', old10: '10+ year funds rule', endAge: 'end age', paper: 'paper', losing: 'losing', sofr: 'SOFR', sofrDelta: 'SOFR change (bps)', lossBps: 'loss (bps)', moves: 'payout moved', from: 'from year', to: 'to year' };
  var SKIP = /^(LOG|rev|saved_by|saved_at|built|decisions|overrides|years|askYear|view|preset|asOf|sofrAsOf|note|decision|v20\d+\w*)$/;
  function keyOf(x){ return x && typeof x === 'object' ? (x.code || (x.company ? x.company + (x.investment ? ' ' + x.investment : '') : x.name)) : null; }
  function nameOf(path){ return path.map(function(s){ return s in NM ? NM[s] : s; }).filter(Boolean).join(' › '); }
  function diff(a, b){
    var out = [];
    (function walk(x, y, path){
      if (JSON.stringify(x) === JSON.stringify(y)) return;
      var last = path[path.length - 1] || '';
      if (Array.isArray(x) || Array.isArray(y)) {
        var A = x || [], B = y || [];
        if ((A[0] && typeof A[0] === 'object') || (B[0] && typeof B[0] === 'object')) {
          var ma = {}, mb = {}, order = [];
          A.forEach(function(o, i){ var k = keyOf(o) || ('#' + (i + 1)); ma[k] = o; order.push(k); });
          B.forEach(function(o, i){ var k = keyOf(o) || ('#' + (i + 1)); mb[k] = o; if (!(k in ma)) order.push(k); });
          order.forEach(function(k){
            if (!(k in mb)) out.push({ p: nameOf(path.concat([k])), f: 'in the model', t: 'removed' });
            else if (!(k in ma)) out.push({ p: nameOf(path.concat([k])), f: 'not there', t: 'added' + (mb[k].deployed ? ' (' + money(mb[k].deployed) + ')' : mb[k].facts && mb[k].facts.commitment ? ' (' + money(mb[k].facts.commitment) + ')' : '') });
            else walk(ma[k], mb[k], path.concat([k]));
          });
        } else if (A.concat(B).every(function(v){ return typeof v === 'number'; })) {
          var sa = A.reduce(function(s, v){ return s + v; }, 0), sb = B.reduce(function(s, v){ return s + v; }, 0);
          out.push({ p: nameOf(path) + ' (schedule total)', f: money(sa), t: money(sb) });
        } else out.push({ p: nameOf(path), f: A.join(', ') || '—', t: B.join(', ') || '—' });
        return;
      }

      if ((x && typeof x === 'object' && y == null) || (y && typeof y === 'object' && x == null)) { x = x || {}; y = y || {}; }
      if (x && y && typeof x === 'object' && typeof y === 'object') {
        var ks = Object.keys(x).concat(Object.keys(y).filter(function(k){ return !(k in x); }));
        ks.forEach(function(k){ if (!SKIP.test(k)) walk(x[k], y[k], path.concat([k])); });
        return;
      }
      if ((x == null || x === 0 || x === '') && (y == null || y === 0 || y === '')) return;
      var fv = val(last, x), tv = val(last, y);
      if (fv !== tv) out.push({ p: nameOf(path), f: fv, t: tv });
    })(a, b, []);
    return out;
  }
  function changeList(ch, max){
    var shown = ch.slice(0, max);
    return '<ul class="vchg">' + shown.map(function(c){ return '<li><span class="vpath">' + esc(c.p) + '</span> <span class="vft">' + esc(c.f) + ' → ' + esc(c.t) + '</span></li>'; }).join('') + '</ul>' +
      (ch.length > max ? '<button class="cf-vlink" data-more>Show all ' + ch.length + ' changes</button>' : '');
  }
  function impactLine(k, prev){
    if (!k) return '';
    var pe = prev && prev.by && prev.by[k.endY] != null ? prev.by[k.endY] : prev && prev.endY === k.endY ? prev.end : null;
    var d = pe != null ? k.end - pe : null, dl = prev ? k.low - prev.low : null;
    return '<div class="vimp"><span>Net cash ' + k.endY + ': <b>' + money(k.end) + '</b>' + (d !== null && Math.abs(d) >= 1 ? ' <span class="' + (d < 0 ? 'vdn' : 'vup') + '">' + signed(d) + '</span>' : '') + '</span>' +
      '<span>Low point: <b>' + money(k.low) + '</b> in ' + k.lowY + (dl !== null && Math.abs(dl) >= 1 ? ' <span class="' + (dl < 0 ? 'vdn' : 'vup') + '">' + signed(dl) + '</span>' : '') + '</span></div>';
  }

  function fillRow(el, v, prevId){
    var box = el.querySelector('.vdet'); if (!box || box._done) return; box._done = true;
    box.innerHTML = '<div class="vs">Working out what changed...</div>';
    Promise.all([getState(v.id), prevId ? getState(prevId).catch(function(){ return null; }) : null]).then(function(r){
      var st = r[0], pv = r[1], k = impactOf(v.id, st), pk = pv ? impactOf(prevId, pv) : null;
      var ch = pv ? diff(pv, st) : null;
      var lead = !pv ? (v.label ? '' : '<div class="vs">Oldest kept version, nothing earlier to compare with.</div>')
        : ch.length ? '<div class="vs"><b>' + ch.length + ' change' + (ch.length === 1 ? '' : 's') + '</b>' + (v.label ? ' compared with the current version' : '') + '</div>'
        : '<div class="vs">' + (v.label ? 'Same numbers as the current version.' : 'No numbers changed (a save with the same numbers).') + '</div>';
      box.innerHTML = impactLine(k, pk) + lead + (ch && ch.length ? changeList(ch, 4) : '');
      var mb = box.querySelector('[data-more]'); if (mb) mb.onclick = function(){ box.querySelector('.vchg').outerHTML = changeList(ch, 1e9); mb.remove(); };
    }).catch(function(e){ box.innerHTML = '<div class="vs">Could not load this version: ' + esc(e.message) + '</div>'; });
  }

  function confirmSwitch(fromId, toId, title, verb){
    return new Promise(function(done){
      var m = document.createElement('div'); m.id = 'cfVerSwitch';
      m.innerHTML = '<div class="vsw" role="dialog" aria-label="' + esc(title) + '"><h3>' + esc(title) + '</h3><div class="vsb"><div class="vs">Working out what will change...</div></div>' +
        '<div class="vsa"><button class="cf-vbtn" data-a="no">Cancel</button><button class="cf-vbtn pri" data-a="yes">' + esc(verb) + '</button></div></div>';
      document.body.appendChild(m);
      var close = function(ok){ m.remove(); done(ok); };
      m.onclick = function(e){ if (e.target === m) close(false); };
      m.querySelector('[data-a=no]').onclick = function(){ close(false); };
      m.querySelector('[data-a=yes]').onclick = function(){ close(true); };
      Promise.all([getState(fromId), getState(toId)]).then(function(r){
        var ch = diff(r[0], r[1]), a = impactOf(fromId, r[0]), b = impactOf(toId, r[1]), body = m.querySelector('.vsb');

        var Y = a && b ? Math.min(a.endY, b.endY) : null, ae = a && a.by && a.by[Y] != null ? a.by[Y] : a && a.end, be = b && b.by && b.by[Y] != null ? b.by[Y] : b && b.end;
        var hz = a && b && a.endY !== b.endY ? '<div><span>Horizon</span><b>to ' + a.endY + ' → to ' + b.endY + '</b></div>' : '';
        var imp = a && b ? '<div class="vsimp"><div><span>Net cash ' + Y + '</span><b>' + money(ae) + ' → ' + money(be) + '</b>' + (Math.abs(be - ae) >= 1 ? ' <span class="' + (be < ae ? 'vdn' : 'vup') + '">' + signed(be - ae) + '</span>' : '') + '</div>' + hz +
          '<div><span>Cash low point</span><b>' + money(a.low) + ' (' + a.lowY + ') → ' + money(b.low) + ' (' + b.lowY + ')</b></div>' +
          ((a.firstNeg || null) !== (b.firstNeg || null) ? '<div><span>Cash runs out</span><b>' + (a.firstNeg || 'never') + ' → ' + (b.firstNeg || 'never') + '</b></div>' : '') + '</div>' : '';
        body.innerHTML = imp + (ch.length ? '<div class="vs" style="margin:10px 0 2px"><b>' + ch.length + ' number' + (ch.length === 1 ? '' : 's') + ' will change:</b></div>' + changeList(ch, 8)
                                          : '<div class="vs" style="margin-top:10px">No numbers change: both versions are the same.</div>');
        var mb = body.querySelector('[data-more]'); if (mb) mb.onclick = function(){ body.querySelector('.vchg').outerHTML = changeList(ch, 1e9); mb.remove(); };
      }).catch(function(e){ m.querySelector('.vsb').innerHTML = '<div class="vs">Could not compare the two versions (' + esc(e.message) + '). You can still go ahead.</div>'; });
    });
  }

  function restore(v, btn){
    currentId().then(function(cur){
      if (cur === v.id) { note('That is already the current version'); return false; }
      return confirmSwitch(cur, v.id, 'Restore the version saved by ' + (v.saved_by || 'someone') + ', ' + when(v.saved_at) + '?', 'Restore it').then(function(ok){
        if (!ok) return;
        if (btn) { btn.disabled = true; btn.textContent = 'Restoring...'; }
        return me().then(function(name){
          return api('/api/versions/restore', { id: v.id, by: name, when: new Date().toLocaleString(), date: when(v.saved_at) + (v.saved_by ? ' (saved by ' + v.saved_by + ')' : '') });
        }).then(function(){ location.href = current(); });
      });
    }).catch(function(e){ if (btn) { btn.disabled = false; btn.textContent = 'Restore'; } note('Restore failed: ' + e.message); });
  }
  function viewIt(v){
    currentId().then(function(cur){
      var go = function(){ location.href = location.pathname + '?version=' + encodeURIComponent(v.id); };
      if (!cur || cur === v.id) { if (cur === v.id && !VIEW) { note('That is the current version'); return; } go(); return; }
      confirmSwitch(VIEW || cur, v.id, 'View the version saved by ' + (v.saved_by || 'someone') + ', ' + when(v.saved_at) + '?', 'View it (read only)').then(function(ok){ if (ok) go(); });
    }).catch(function(){ location.href = location.pathname + '?version=' + encodeURIComponent(v.id); });
  }

  function mineV(v){ var o = v.label ? v.named_by : v.saved_by; return !!ME && !!o && String(o).trim().toLowerCase() === String(ME).trim().toLowerCase(); }
  function del(v, btn, rowEl){
    if (!btn._armed) {
      btn._armed = true; btn.textContent = 'Confirm delete'; btn.classList.add('warn');
      setTimeout(function(){ btn._armed = false; btn.textContent = 'Delete'; btn.classList.remove('warn'); }, 4000); return;
    }
    btn.disabled = true; btn.textContent = 'Deleting...';
    api('/api/versions/delete', { id: v.id, by: ME }).then(function(){
      note('Version deleted'); if (VIEW === v.id) { location.href = current(); return; } rowEl.remove();
    }).catch(function(e){ btn.disabled = false; btn.textContent = 'Delete'; note('Could not delete: ' + e.message); });
  }
  function nameIt(label, id){
    return me().then(function(name){ return api('/api/versions/name', id ? { label: label, by: name, id: id } : { label: label, by: name }); });
  }

  function row(v, opts){
    var d = document.createElement('div');
    d.className = 'vrow' + (v.label ? ' named' : '') + (VIEW === v.id ? ' viewing' : '');
    d.innerHTML = '<div class="vmain"><div class="vt">' + (v.label ? esc(v.label) : esc(v.saved_by || 'someone')) +
      (opts.current ? '<span class="pill">Current</span>' : '') + (VIEW === v.id ? '<span class="pill">Viewing</span>' : '') + '</div>' +
      '<div class="vs">' + (v.label ? 'Saved by ' + esc(v.saved_by || 'someone') + ', ' + esc(when(v.saved_at)) + '. Named by ' + esc(v.named_by) + ', ' + esc(when(v.named_at))
                                    : esc(when(v.saved_at))) + '</div><div class="vdet"></div></div>' +
      '<div class="vb"><button class="cf-vbtn" data-a="view">View</button>' + (opts.current ? '' : '<button class="cf-vbtn" data-a="restore">Restore</button>') +

      (opts.current ? '' : mineV(v) ? '<button class="cf-vbtn del" data-a="delete" title="You ' + (v.label ? 'named' : 'saved') + ' this, so you can delete it">Delete</button>'
        : '<button class="cf-vbtn del" disabled title="Only ' + esc((v.label ? v.named_by : v.saved_by) || 'the person who saved it') + ' can delete this">Delete</button>') + '</div>';
    d.querySelector('[data-a=view]').onclick = function(){ viewIt(v); };
    d._v = v; d._prev = opts.prev || null;
    var rb = d.querySelector('[data-a=restore]'); if (rb) rb.onclick = function(){ restore(v, rb); };
    var db = d.querySelector('[data-a=delete]'); if (db) db.onclick = function(){ del(v, db, d); };
    return d;
  }
  function openPanel(){
    var p = document.getElementById('cfVerPanel'); if (p) p.remove();
    p = document.createElement('div'); p.id = 'cfVerPanel';
    p.innerHTML = '<div class="vp" role="dialog" aria-label="Versions"><div class="vh"><h3>Versions</h3><button class="vx" aria-label="Close">&times;</button></div>' +
      '<div class="vs" style="margin-top:6px">Every save is kept and everyone sees everyone\'s. Each one lists every number it changed and what that did to net cash. View or Restore first shows what will change; Restore is a new save, so it can always be undone. You can delete only the versions you saved or named.</div>' +
      '<form class="vname"><input maxlength="80" placeholder="' + (VIEW ? 'Name the version you are viewing' : 'Name this version, e.g. Before IC meeting') + '"><button class="cf-vbtn pri">Name</button></form>' +
      '<div class="vtabs"><button class="cf-vbtn on" data-t="saves">Saves</button><button class="cf-vbtn" data-t="log">Change log</button>' +

      '<span class="vwho"><button class="cf-vbtn on" data-w="all">Everyone</button><button class="cf-vbtn" data-w="me">Only mine</button></span></div>' +
      '<div class="vs vwhonote" style="display:none"></div>' +
      '<div class="vlist"><div class="vs" style="margin-top:18px">Loading...</div></div>' +
      '<ul class="log vlog" style="display:none"></ul></div>';
    document.body.appendChild(p);
    p.onclick = function(e){ if (e.target === p) p.remove(); };
    p.querySelector('.vx').onclick = function(){ p.remove(); };

    var vlog = p.querySelector('.vlog'); vlog.innerHTML = (window.OCC && window.OCC.logHtml) ? window.OCC.logHtml() : '<li class="muted">No changes yet.</li>';
    p.querySelectorAll('.vtabs [data-t]').forEach(function(b){ b.onclick = function(){
      p.querySelectorAll('.vtabs [data-t]').forEach(function(x){ x.classList.toggle('on', x === b); });
      var lg = b.dataset.t === 'log'; vlog.style.display = lg ? '' : 'none'; p.querySelector('.vlist').style.display = lg ? 'none' : ''; f.style.display = lg ? 'none' : '';
    }; });
    var WHO = 'all';
    function isMe(n){ return !!ME && !!n && String(n).trim().toLowerCase() === String(ME).trim().toLowerCase(); }
    function applyWho(){
      var only = WHO === 'me', shown = 0, total = 0;
      p.querySelectorAll('.vlist .vrow').forEach(function(el){ var v = el._v || {}; var ok = !only || isMe(v.saved_by) || isMe(v.named_by);
        el.style.display = ok ? '' : 'none'; total++; if (ok) shown++; });
      var ls = 0, lt = 0;
      vlog.querySelectorAll(':scope > li[data-by]').forEach(function(li){ var ok = !only || isMe(li.getAttribute('data-by')); li.style.display = ok ? '' : 'none'; lt++; if (ok) ls++; });
      var nt = p.querySelector('.vwhonote');
      nt.style.display = only ? '' : 'none';
      nt.textContent = only ? (ME ? 'Showing only what ' + ME + ' saved or changed: ' + shown + ' of ' + total + ' saves, ' + ls + ' of ' + lt + ' change-log lines.' : 'Type your name first (it is asked the first time you save).') : '';
    }
    p.querySelectorAll('.vwho [data-w]').forEach(function(b){ b.onclick = function(){
      WHO = b.dataset.w; p.querySelectorAll('.vwho [data-w]').forEach(function(x){ x.classList.toggle('on', x === b); });
      me().then(applyWho);
    }; });
    var f = p.querySelector('form'), inp = f.querySelector('input');
    f.onsubmit = function(e){
      e.preventDefault(); var label = inp.value.trim(); if (!label) return;
      nameIt(label, VIEW).then(function(){ note('Named "' + label + '"'); openPanel(); }).catch(function(err){ note('Could not name it: ' + err.message); });
    };

    Promise.race([me(), new Promise(function(r){ setTimeout(r, 1200); })]).then(function(){ return api('/api/versions'); }).then(function(j){
      var list = p.querySelector('.vlist'); list.innerHTML = '';
      if ((j.named || []).length) {
        var h = document.createElement('h4'); h.textContent = 'Named versions'; list.appendChild(h);
        j.named.forEach(function(v){ list.appendChild(row(v, {})); });
      }
      if (j.local) { var ln = document.createElement('div'); ln.className = 'vs'; ln.style.margin = '10px 0 0';
        ln.textContent = 'This sample has no server, so these are the versions saved in this browser (last 20).'; list.appendChild(ln); }
      var h2 = document.createElement('h4'); h2.textContent = 'Every save, newest first'; list.appendChild(h2);
      if (!(j.versions || []).length) { var e = document.createElement('div'); e.className = 'vs'; e.textContent = 'Nothing saved yet.'; list.appendChild(e); }
      CUR = j.versions && j.versions[0] ? j.versions[0].id : null;
      (j.versions || []).forEach(function(v, i){ list.appendChild(row(v, { current: i === 0, prev: (j.versions[i + 1] || {}).id })); });

      var rows = list.querySelectorAll('.vrow');
      applyWho();
      rows.forEach(function(el){ if (el._v && el._v.label) el._prev = CUR; });
      var load = function(el){ fillRow(el, el._v, el._prev); };
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting) { io.unobserve(e.target); load(e.target); } }); }, { root: p.querySelector('.vp'), rootMargin: '200px' });
        rows.forEach(function(el){ io.observe(el); });
      } else rows.forEach(load);
    }).catch(function(e){ p.querySelector('.vlist').innerHTML = '<div class="vs" style="margin-top:18px">Version history is not available here: ' + esc(e.message) + '</div>'; });
  }

  function askName(){
    if (window.STATIC_SITE || VIEW || document.getElementById('cfNameDlg')) return;
    fetch('/api/me').then(function(r){ return r.json(); }).then(function(j){
      if (j && j.user) return;
      var d = document.createElement('div'); d.id = 'cfNameDlg';
      d.setAttribute('style', 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(7,13,24,.45);backdrop-filter:blur(4px);font-family:var(--sans,system-ui,sans-serif)');
      d.innerHTML = '<form style="background:var(--card,#F7F9FC);color:var(--ink,#0E1A2E);border-radius:14px;padding:22px;width:min(360px,calc(100vw - 32px));box-shadow:0 20px 60px rgba(0,0,0,.25)">' +
        '<div style="font-size:17px;font-weight:600;margin-bottom:6px">What is your name?</div><div style="font-size:13px;opacity:.7;margin-bottom:14px">Your name goes next to the changes and versions you save.</div>' +
        '<input maxlength="60" required placeholder="e.g. Dana" style="width:100%;box-sizing:border-box;padding:9px 11px;border-radius:9px;border:1px solid var(--line-2,rgba(14,26,46,.2));background:transparent;color:inherit;font:inherit;font-size:15px">' +
        '<div style="display:flex;justify-content:flex-end;margin-top:14px"><button style="padding:8px 16px;border-radius:9px;border:0;background:var(--accent,#1D4E89);color:#fff;font:inherit;font-weight:600;cursor:pointer">Continue</button></div></form>';
      d.querySelector('form').onsubmit = function(e){ e.preventDefault(); var v = d.querySelector('input').value.trim().slice(0, 60); if (!v) return;
        document.cookie = 'cf_name=' + encodeURIComponent(v) + '; path=/; max-age=31536000; samesite=lax'; location.reload(); };
      document.body.appendChild(d); setTimeout(function(){ d.querySelector('input').focus(); }, 30);
    }).catch(function(){});
  }
  function boot(){
    addCss(); askName();

    var b = document.getElementById('versionsBtn'), doc = document.getElementById('docBtn');
    if (!b && doc) {
      b = document.createElement('button'); b.className = 'icon-btn'; b.id = 'versionsBtn'; b.title = 'Versions: see or restore an earlier version of the site'; b.textContent = 'Versions';
      doc.parentNode.insertBefore(b, doc);
    }
    if (b) b.onclick = openPanel;
    if (VIEW && REC) {
      document.body.classList.add('cf-ro');
      var bn = document.createElement('div'); bn.id = 'cfVerBanner';
      bn.innerHTML = '<div class="bt"><b>Viewing the version saved by ' + esc(REC.saved_by || 'someone') + ' on ' + esc(when(REC.saved_at)) + '</b>' +
        (REC.label ? ' ("' + esc(REC.label) + '")' : '') + ', read only</div>' +
        '<div class="bb"><button class="cf-vbtn" data-a="back">Back to current</button><button class="cf-vbtn" data-a="list">Versions</button><button class="cf-vbtn pri" data-a="restore">Restore this version</button><button class="cf-vbtn del" data-a="delete" disabled>Delete</button></div>';
      document.body.appendChild(bn);
      bn.querySelector('[data-a=back]').onclick = function(){
        currentId().then(function(cur){
          if (!cur) { location.href = current(); return; }
          confirmSwitch(VIEW, cur, 'Go back to the current version?', 'Back to current').then(function(ok){ if (ok) location.href = current(); });
        }).catch(function(){ location.href = current(); });
      };
      bn.querySelector('[data-a=list]').onclick = openPanel;
      var dbn = bn.querySelector('[data-a=delete]'), recV = { id: VIEW, label: REC.label, saved_by: REC.saved_by, named_by: REC.named_by };
      me().then(function(){ currentId().then(function(cur){
        if (cur === VIEW) { dbn.title = 'The current version cannot be deleted'; return; }
        if (mineV(recV)) { dbn.disabled = false; dbn.title = 'Delete this version'; dbn.onclick = function(){ del(recV, dbn, document.createElement('div')); }; }
        else dbn.title = 'Only ' + ((recV.label ? recV.named_by : recV.saved_by) || 'the person who saved it') + ' can delete this';
      }); });
      var rb = bn.querySelector('[data-a=restore]');
      rb.onclick = function(){ restore({ id: VIEW, saved_at: REC.saved_at, saved_by: REC.saved_by }, rb); };
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

  function history(opt){
    opt = opt || {}; var n = Math.max(1, Math.min(+opt.n || 5, 25)), who = String(opt.person || '').trim().toLowerCase();
    return api('/api/versions').then(function(j){
      var all = j.versions || [], people = {};
      all.forEach(function(v){ var k = v.saved_by || 'someone'; people[k] = (people[k] || 0) + 1; });
      var picks = [];
      all.forEach(function(v, i){ if (picks.length < n && (!who || String(v.saved_by || 'someone').toLowerCase().indexOf(who) === 0 || String(v.saved_by || '').toLowerCase().indexOf(who) >= 0)) picks.push({ v: v, prev: all[i + 1] }); });
      return Promise.all(picks.map(function(x){
        return Promise.all([getState(x.v.id), x.prev ? getState(x.prev.id).catch(function(){ return null; }) : null]).then(function(r){
          var k = impactOf(x.v.id, r[0]), pk = r[1] ? impactOf(x.prev.id, r[1]) : null, ch = r[1] ? diff(r[1], r[0]) : [];
          var pe = pk && pk.by && k && pk.by[k.endY] != null ? pk.by[k.endY] : null;
          return { id: x.v.id, by: x.v.saved_by || 'someone', at: x.v.saved_at, when: when(x.v.saved_at), changes: ch,
                   net_cash_year: k && k.endY, net_cash: k && Math.round(k.end), net_cash_change: k && pe != null ? Math.round(k.end - pe) : null,
                   low_point: k && Math.round(k.low), low_year: k && k.lowY, runs_out: k && k.firstNeg };
        }).catch(function(){ return { id: x.v.id, by: x.v.saved_by || 'someone', at: x.v.saved_at, when: when(x.v.saved_at), changes: [], error: 'could not load' }; });
      })).then(function(items){ return { person: opt.person || null, asked: n, found: items.length, people: people, versions: items }; });
    });
  }
  window.CFVersions = { open: openPanel, viewing: VIEW, history: history, diff: diff, money: money };
})();
