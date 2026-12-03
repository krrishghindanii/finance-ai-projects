(function () {
  var PREFIX = 'cashflow-sample-', STATE = PREFIX + 'server-state', HIST = PREFIX + 'history', COMMENTS = PREFIX + 'comments', PROFILE = PREFIX + 'profile', HMAX = 20;
  var NOT_HERE = 'not available in the sample (it needs the server)';
  window.STATIC_SITE = { built: '2026-10-01', shared: false, sample: true };

  function get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function now() { return new Date().toISOString().slice(0, 19); }
  function rid(n) { var s = ''; while (s.length < n) s += Math.random().toString(16).slice(2); return s.slice(0, n); }
  function name() { var m = document.cookie.match(/(?:^|;\s*)cf_name=([^;]+)/); return m ? decodeURIComponent(m[1]) : null; }
  function who() { return name() || 'you'; }

  function hist() { var h = get(HIST); return h && h.versions ? h : { versions: [], named: [] }; }
  function histSet(h) { while (h.versions.length > HMAX) h.versions.pop(); if (!put(HIST, h) && h.versions.length > 2) { h.versions.length = Math.floor(h.versions.length / 2); histSet(h); } }
  function strip(v) { var o = Object.assign({}, v); delete o.state; return o; }
  function snap(state) {
    var h = hist(), L = (state && state.LOG) || [], last = L.length ? L[L.length - 1] : null;
    h.versions.unshift({ id: 'L' + Date.now(), rev: state.rev, saved_by: who(), saved_at: now(), what: last ? String(last.what || '').slice(0, 140) : '', state: clone(state) });
    histSet(h);
  }

  function saveState(body) {
    var st; try { st = JSON.parse(body || '{}'); } catch (e) { return [400, { error: 'bad state' }]; }
    st.saved_at = now(); st.saved_by = who();
    put(STATE, st); snap(st);
    return [200, { saved: true, saved_at: st.saved_at, saved_by: st.saved_by, rev: st.rev }];
  }

  function versions(op, body, id) {
    var h = hist(), b = {}; try { b = JSON.parse(body || '{}'); } catch (e) {}
    var all = h.versions.concat(h.named), find = function (x) { return all.filter(function (v) { return v.id === x; })[0]; };
    if (op === 'versions') {
      if (!h.versions.length) { var cur = get(STATE); if (cur && cur.M) { snap(cur); h = hist(); } }
      return [200, { current: h.versions[0] ? h.versions[0].id : null, versions: h.versions.map(strip), named: h.named.map(strip), local: true }];
    }
    if (op === 'get') { var v = find(id); return v ? [200, { id: v.id, state: v.state, saved_by: v.saved_by, saved_at: v.saved_at, label: v.label }] : [404, { error: 'version not found in this browser' }]; }
    if (op === 'restore') {
      var r = find(b.id); if (!r) return [404, { error: 'version not found in this browser' }];
      var st = clone(r.state), mine = get(STATE) || st;
      st.rev = Date.now(); st.LOG = clone(mine.LOG || st.LOG || []);
      st.LOG.push({ when: b.when || new Date().toLocaleString(), by: b.by || who(), what: 'Restored version from ' + (b.date || r.saved_at) + ' by ' + (b.by || who()) });
      st.saved_at = now(); st.saved_by = who(); put(STATE, st); snap(st);
      return [200, { ok: true, rev: st.rev }];
    }
    if (op === 'name') {
      var src = b.id ? find(b.id) : null, cur2 = src ? src.state : get(STATE);
      if (!cur2) return [400, { error: 'nothing saved yet' }];
      h.named.unshift({ id: 'N' + Date.now(), label: b.label, named_by: b.by || who(), named_at: now(), saved_by: src ? src.saved_by : who(), saved_at: src ? src.saved_at : now(), state: clone(cur2) });
      histSet(h); return [200, { ok: true }];
    }
    if (op === 'delete') {
      var d = find(b.id); if (!d) return [404, { error: 'version not found in this browser' }];
      if (h.versions[0] && h.versions[0].id === d.id) return [400, { error: 'the current version cannot be deleted' }];
      h.versions = h.versions.filter(function (v) { return v.id !== d.id; }); h.named = h.named.filter(function (v) { return v.id !== d.id; });
      histSet(h); return [200, { deleted: d.id }];
    }
    return [404, { error: 'Not found' }];
  }

  var PAGES = { overview: 1, funds: 1, directs: 1, fi: 1, scen: 1 };
  function cdb() { var d = get(COMMENTS); return d && d.threads ? d : { rev: 0, threads: {} }; }
  function bump(d, t, what) {
    d.rev = (d.rev || 0) + 1; t.rev = d.rev; t.updated_at = now(); t.updated_by = who();
    (t.log = t.log || []).push({ by: who(), at: t.updated_at, what: what });
  }
  function text(s) { s = String(s || '').replace(/\r\n/g, '\n').trim(); if (!s) throw new Error('Write something first'); if (s.length > 4000) throw new Error('Keep it under 4000 characters'); return s; }
  function mentions(raw) { return (raw || []).slice(0, 20).filter(function (m) { return m && (m.name || m.user); }).map(function (m) { return { name: String(m.name || m.user).slice(0, 80), email: '', user: m.user || null }; }); }
  function assign(a) { if (!a) return null; if (typeof a === 'string') a = { user: a }; var m = mentions([a]); return m[0] || null; }
  function anchor(a) {
    if (!a || !a.key || !a.page) throw new Error('Missing the cell this belongs to');
    if (!PAGES[a.page]) throw new Error('Unknown page');
    var k = {}; ['key', 'page', 'table', 'row', 'col', 'kind'].forEach(function (f) { k[f] = String(a[f] || '').slice(0, 300); }); return k;
  }
  function ctx(c) { c = c || {}; var k = {}; ['pageLabel', 'rowLabel', 'colLabel', 'value', 'tableLabel'].forEach(function (f) { k[f] = String(c[f] || '').slice(0, 300); }); return k; }
  function me() { return { user: who(), email: '' }; }

  function comments(method, parts, q, body) {
    var b = {}; try { b = JSON.parse(body || '{}'); } catch (e) {}
    if (method === 'GET') {
      if (!parts.length) {
        var since = parseInt(q.get('since') || '0', 10) || 0, d0 = cdb();
        return [200, { rev: d0.rev, threads: Object.keys(d0.threads).map(function (k) { return d0.threads[k]; }).filter(function (t) { return (t.rev || 0) > since; }), me: me(), mail: false, full: since === 0 }];
      }
      if (parts[0] === 'people') return [200, { people: [{ name: who(), email: '', user: who(), org: 'This browser' }], me: me() }];
      if (parts[0] === 'outbox') return [200, { outbox: [], mail: false }];
      return [404, { error: 'Not found' }];
    }
    if (method === 'POST' && parts[0] === 'me') return [200, { me: me() }];
    if (parts[0] === 'outbox') return [400, { error: 'Email is ' + NOT_HERE }];
    var d = cdb();
    try {
      if (method === 'POST' && !parts.length) {
        if (b.kind !== 'note' && b.kind !== 'comment') throw new Error('kind must be note or comment');
        var an = anchor(b.anchor), tx = text(b.text);
        Object.keys(d.threads).forEach(function (k) {
          var o = d.threads[k];
          if (o.deleted || o.anchor.key !== an.key || o.kind !== b.kind) return;
          if (b.kind === 'note') throw new Error('This cell already has a note: edit it instead');
          if (!o.resolved) throw new Error('This cell already has an open comment: reply to it instead');
        });
        var t = { id: rid(12), kind: b.kind, anchor: an, ctx: ctx(b.ctx), created_by: who(), created_at: now(), resolved: false, assignee: null, messages: [] };
        t.messages.push({ id: rid(10), by: who(), at: now(), text: tx, mentions: mentions(b.mentions) });
        t.assignee = assign(b.assign);
        if (b.kind === 'note') t.text = tx;
        d.threads[t.id] = t; bump(d, t, 'added a ' + b.kind); put(COMMENTS, d);
        return [200, { thread: t, rev: d.rev, emails: [], mail: false }];
      }
      var th = d.threads[parts[0]];
      if (!th || th.deleted) return [404, { error: 'Not found' }];
      if (method === 'POST' && parts[1] === 'replies') {
        if (th.kind !== 'comment') throw new Error("Notes don't take replies: edit the note");
        var tx2 = text(b.text), what = 'replied';
        th.messages.push({ id: rid(10), by: who(), at: now(), text: tx2, mentions: mentions(b.mentions) });
        if (b.assign) th.assignee = assign(b.assign);
        if (th.resolved) { th.resolved = false; what = 'replied and reopened'; }
        bump(d, th, what); put(COMMENTS, d);
        return [200, { thread: th, rev: d.rev, emails: [], mail: false }];
      }
      if (method === 'PATCH' && parts.length === 1) {
        var changed = [];
        if ('text' in b) {
          if (th.kind !== 'note') throw new Error('Edit a comment through its message');
          th.text = text(b.text); Object.assign(th.messages[0], { text: th.text, mentions: mentions(b.mentions), edited_at: now(), edited_by: who() });
          changed.push('edited the note');
        }
        if ('resolved' in b && !!b.resolved !== !!th.resolved) {
          th.resolved = !!b.resolved; th.resolved_by = th.resolved ? who() : null; th.resolved_at = th.resolved ? now() : null;
          changed.push(th.resolved ? 'resolved' : 'reopened');
        }
        if ('assign' in b) { th.assignee = assign(b.assign); changed.push(th.assignee ? 'assigned to ' + th.assignee.name : 'removed the assignee'); }
        if (!changed.length) throw new Error('Nothing to change');
        bump(d, th, changed.join(', ')); put(COMMENTS, d);
        return [200, { thread: th, rev: d.rev, emails: [], mail: false }];
      }
      if (method === 'DELETE' && parts.length === 1) {
        th.deleted = true; th.messages = []; delete th.text;
        bump(d, th, 'deleted the ' + th.kind); put(COMMENTS, d);
        return [200, { ok: true, rev: d.rev }];
      }
      if (parts.length === 3 && parts[1] === 'replies') {
        var msg = th.messages.filter(function (m) { return m.id === parts[2]; })[0];
        if (!msg) return [404, { error: 'Not found' }];
        if (method === 'PATCH') { msg.text = text(b.text); msg.mentions = mentions(b.mentions || msg.mentions); msg.edited_at = now(); bump(d, th, 'edited a comment'); put(COMMENTS, d); return [200, { thread: th, rev: d.rev, emails: [], mail: false }]; }
        if (method === 'DELETE') {
          if (msg === th.messages[0]) { if (th.messages.length > 1) { msg.text = ''; msg.deleted = true; } else { th.deleted = true; th.messages = []; } }
          else th.messages.splice(th.messages.indexOf(msg), 1);
          bump(d, th, 'deleted a comment'); put(COMMENTS, d);
          return [200, { thread: th, rev: d.rev }];
        }
      }
    } catch (e) { return [400, { error: e.message }]; }
    return [404, { error: 'Not found' }];
  }

  function profile(method, body) {
    var p = get(PROFILE) || { user: who(), name: who(), first: name() ? name().split(/\s+/)[0] : '', notes: [], topics: [], roles: [] };
    if (method === 'GET') return [200, p];
    var b = {}; try { b = JSON.parse(body || '{}'); } catch (e) {}
    if (b.action === 'topic' && b.text) { p.topics = (p.topics || []).concat([String(b.text).slice(0, 200)]).slice(-30); put(PROFILE, p); return [200, { ok: true }]; }
    if (b.action === 'remember' && b.note) { p.notes = (p.notes || []).concat([String(b.note).slice(0, 300)]); put(PROFILE, p); return [200, { saved: true, profile: p }]; }
    if (b.action === 'clear') { if (b.what === 'notes' || b.what === 'all') p.notes = []; if (b.what === 'topics' || b.what === 'all') p.topics = []; put(PROFILE, p); return [200, { profile: p }]; }
    return [200, { profile: p }];
  }

  function answer(path, method, body, q) {
    if (path === '/api/state') return method === 'POST' ? saveState(body) : [200, { state: get(STATE) }];
    if (path === '/api/me') return [200, { user: name() }];
    if (path === '/api/status') return [200, { docs: 0, chunks: 0, claude: false, offline: true }];
    if (path === '/api/version') return [200, { version: 0 }];
    if (path === '/api/sofr') return [404, { error: NOT_HERE }];
    if (path === '/api/search') return [200, { results: [] }];
    if (path === '/api/site') return [200, { result: null }];
    if (path === '/api/profile') return profile(method, body);
    var vop = { '/api/versions': 'versions', '/api/versions/get': 'get', '/api/versions/restore': 'restore', '/api/versions/name': 'name', '/api/versions/delete': 'delete' }[path];
    if (vop) return versions(vop, body, q.get('id'));
    if (path === '/api/comments' || path.indexOf('/api/comments/') === 0) return comments(method, path.slice('/api/comments'.length).split('/').filter(Boolean), q, body);
    return [503, { error: 'This feature is ' + NOT_HERE + '.' }];
  }

  function resp(r) { return new Response(JSON.stringify(r[1]), { status: r[0], headers: { 'Content-Type': 'application/json' } }); }
  var realFetch = window.fetch;
  window.fetch = function (input, init) {
    var u = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (u.origin !== location.origin || u.pathname.indexOf('/api/') !== 0) return realFetch.apply(this, arguments);
    var method = String((init && init.method) || 'GET').toUpperCase(), body = init && init.body;
    return Promise.resolve(resp(answer(u.pathname, method, typeof body === 'string' ? body : null, u.searchParams)));
  };

  var realOpen = XMLHttpRequest.prototype.open, realSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, url) {
    var u = new URL(url, location.href);
    this._api = u.origin === location.origin && u.pathname.indexOf('/api/') === 0 ? [String(m).toUpperCase(), u.pathname, u.searchParams] : null;
    return realOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function (body) {
    if (!this._api) return realSend.apply(this, arguments);
    var r = answer(this._api[1], this._api[0], typeof body === 'string' ? body : null, this._api[2]);
    Object.defineProperty(this, 'status', { value: r[0] }); Object.defineProperty(this, 'readyState', { value: 4 });
    Object.defineProperty(this, 'responseText', { value: JSON.stringify(r[1]) });
  };
})();
