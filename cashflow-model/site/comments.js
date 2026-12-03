(function () {
  'use strict';
  const PAGES = { overview: 'Consolidated', funds: 'Funds', directs: 'Directs', fi: 'Fixed Income', scen: 'Scenarios' };
  const S = { me: null, myEmail: '', rev: 0, threads: {}, people: [], mail: false, seen: {}, anchors: new Map(), outbox: [] };
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
  const normHead = s => clean(s).replace(/\b(19|20)\d\d\b/g, 'YYYY').replace(/\d+/g, '#');
  const when = iso => { if (!iso) return ''; const d = new Date(iso); return d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };
  const api = (path, opt = {}) => fetch('/api/comments' + path, Object.assign({ headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin' }, opt,
    opt.body ? { body: JSON.stringify(opt.body) } : {})).then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || ('HTTP ' + r.status)); return j; });
  function toast(msg) { const t = $('#toast'); if (!t) return; t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 3200); }

  function primary(td) {
    if (!td) return '';
    const b = td.querySelector('b'); if (b) return clean(b.textContent);
    let s = ''; td.childNodes.forEach(n => { if (n.nodeType === 3) s += n.textContent; });
    s = clean(s);
    if (!s) { const inp = td.querySelector('input'); return inp ? '' : clean(td.textContent); }
    return s;
  }
  function headers(table) {
    const out = []; const tr = table.tHead && table.tHead.rows[table.tHead.rows.length - 1];
    if (!tr) return out;
    for (const th of tr.cells) { const n = th.colSpan || 1; for (let i = 0; i < n; i++) out.push(clean(th.textContent)); }
    return out;
  }
  function decorate() {
    const anchors = new Map();
    for (const [page, pageLabel] of Object.entries(PAGES)) {
      const sec = document.getElementById('p-' + page); if (!sec) continue;
      const keys = new Set(); let rendered = false;
      for (const table of sec.querySelectorAll('table[id]')) {
        if (table.closest('tr.detail')) continue;
        const heads = headers(table), card = table.closest('.card');
        const tableLabel = card && card.querySelector('h3') ? clean(card.querySelector('h3').textContent) : table.id;
        const dup = {};
        for (const body of table.tBodies) for (const tr of body.rows) {
          if (tr.classList.contains('detail')) continue;
          rendered = true;
          let rowLabel, rk;
          if (tr.dataset.code) { rk = 'code:' + tr.dataset.code; rowLabel = primary(tr.cells[0]) + ' (' + tr.dataset.code + ')'; }
          else if (tr.classList.contains('grp')) { rowLabel = clean(tr.textContent); rk = 'grp:' + normHead(rowLabel); }
          else if (table.id === 'diTbl') { rowLabel = primary(tr.cells[0]) + ' | ' + primary(tr.cells[1]); rk = rowLabel; }
          else { rowLabel = primary(tr.cells[0]); rk = rowLabel; }
          dup[rk] = (dup[rk] || 0) + 1; if (dup[rk] > 1) rk += ' #' + dup[rk];
          let ci = 0;
          for (const td of tr.cells) {
            const colLabel = heads[ci] || ('col ' + (ci + 1)); const col = heads[ci] ? normHead(heads[ci]) : String(ci);
            ci += td.colSpan || 1;
            const key = `${page}/${table.id}/${rk}/${col}`;
            td.dataset.ck = key; keys.add(key);
            anchors.set(key, { el: td, page, pageLabel, table: table.id, tableLabel, row: rk, col, rowLabel, colLabel, kind: 'cell' });
          }
        }
      }
      for (const box of sec.querySelectorAll('.kpis[id]')) for (const k of box.querySelectorAll('.kpi')) {
        const l = clean(($('.l', k) || k).textContent); if (!l) continue;
        rendered = true;
        const key = `${page}/${box.id}/kpi/${normHead(l)}`;
        k.dataset.ck = key; keys.add(key);
        anchors.set(key, { el: k, page, pageLabel, table: box.id, tableLabel: 'Key figures', row: 'kpi', col: normHead(l), rowLabel: l, colLabel: '', kind: 'kpi' });
      }

      const filtered = [...sec.querySelectorAll('.field.search input')].some(i => i.value);
      if (rendered && !filtered) S.seen[page] = keys;
    }
    S.anchors = anchors;
    markers();
  }
  function cellValue(a) { const el = a.el; if (!el) return ''; const inp = el.querySelector('input'); return clean(inp ? inp.value : (a.kind === 'kpi' ? ($('.v', el) || el).textContent : el.textContent)).slice(0, 120); }
  function forKey(key) {
    const ts = Object.values(S.threads).filter(t => !t.deleted && t.anchor.key === key);
    return { note: ts.find(t => t.kind === 'note'), open: ts.find(t => t.kind === 'comment' && !t.resolved), resolved: ts.filter(t => t.kind === 'comment' && t.resolved) };
  }
  function markers() {
    const byKey = {};
    for (const t of Object.values(S.threads)) { if (t.deleted) continue; const b = byKey[t.anchor.key] || (byKey[t.anchor.key] = {}); if (t.kind === 'note') b.note = 1; else if (!t.resolved) b.open = 1; }
    for (const [key, a] of S.anchors) {
      const b = byKey[key] || {};
      a.el.classList.toggle('cm-has-note', !!b.note && !b.open);
      a.el.classList.toggle('cm-has-open', !!b.open);
      a.el.classList.toggle('cm-has-both', !!b.open && !!b.note);
    }
    badge();
  }
  let pend = 0;
  const schedule = () => { if (pend) return; pend = setTimeout(() => { pend = 0; decorate(); }, 80); };
  new MutationObserver(muts => { if (muts.some(m => !(m.target.closest && m.target.closest('.cm-ui')))) schedule(); })
    .observe(document.querySelector('main') || document.body, { childList: true, subtree: true });

  const mine = m => m && ((m.user && m.user === S.me) || (m.email && S.myEmail && m.email.toLowerCase() === S.myEmail.toLowerCase()));
  const assignedToMe = t => mine(t.assignee);
  const mentionsMe = t => t.messages.some(m => (m.mentions || []).some(mine));
  const forMe = t => !t.deleted && !t.resolved && (assignedToMe(t) || mentionsMe(t));
  const isOrphan = t => S.seen[t.anchor.page] ? !S.seen[t.anchor.page].has(t.anchor.key) : false;
  function badge() {
    let btn = $('#cmtBtn');
    if (!btn) {
      const ctr = $('.top .controls'); if (!ctr) return;
      btn = document.createElement('button'); btn.className = 'icon-btn cm-hdr'; btn.id = 'cmtBtn'; btn.title = 'Notes and comments';
      btn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span>Comments</span><b class="cm-badge" id="cmtBadge" hidden></b>';
      ctr.insertBefore(btn, $('#docBtn', ctr) || null);
    }
    if (!btn._wired) { btn._wired = 1; btn.onclick = () => openList(Object.values(S.threads).some(forMe) ? 'me' : 'open'); }
    const n = Object.values(S.threads).filter(forMe).length, b = $('#cmtBadge');
    if (b) { b.hidden = !n; b.textContent = n; }
    btn.title = n ? `${n} open comment${n > 1 ? 's' : ''} assigned to you or mentioning you` : 'Notes and comments';
  }

  function merge(j) {
    for (const t of j.threads || []) S.threads[t.id] = t;
    if (j.rev != null) S.rev = Math.max(S.rev, j.rev);
    if (j.me) { S.me = j.me.user; S.myEmail = j.me.email || ''; }
    if (j.mail != null) S.mail = j.mail;
    markers(); if (panel.open) panel.refresh();
  }
  function poll() {
    if (document.hidden) return;
    api('?since=' + S.rev).then(j => { if ((j.threads || []).length) merge(j); else if (j.me) { S.me = j.me.user; S.myEmail = j.me.email || ''; S.mail = j.mail; } }).catch(() => {});
  }
  function start() {
    decorate();
    api('').then(j => { merge(j); route(); }).catch(() => {});
    api('/people').then(j => { S.people = j.people || []; }).catch(() => {});
    setInterval(poll, 5000);
    window.addEventListener('hashchange', route);
  }
  function route() {
    const m = /^#(\w+)\?c=([\w]+)/.exec(location.hash || '');
    if (m && S.threads[m[2]]) jump(S.threads[m[2]]);
    else if (/^#(\w+)$/.test(location.hash) && PAGES[location.hash.slice(1)]) goPage(location.hash.slice(1));
  }

  function goPage(p) {
    const b = document.querySelector(`#tabs button[data-p="${p}"]`);
    if (b && !b.classList.contains('on')) b.click();
  }
  function jump(t) {
    goPage(t.anchor.page);
    const sec = document.getElementById('p-' + t.anchor.page);
    if (sec) sec.querySelectorAll('.field.search input').forEach(i => { if (i.value) { i.value = ''; i.dispatchEvent(new Event('input')); } });
    let tries = 0;
    (function look() {
      decorate();
      const a = S.anchors.get(t.anchor.key);
      if (a) {
        a.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        a.el.classList.remove('cm-flash'); void a.el.offsetWidth; a.el.classList.add('cm-flash');
        panel.cell(t.anchor.key, null, t.id);
      } else if (tries++ < 12) setTimeout(look, 120);
      else panel.cell(t.anchor.key, null, t.id);
    })();
  }

  const ui = document.createElement('div'); ui.className = 'cm-ui';
  ui.innerHTML = '<button class="cm-plus" type="button" title="Add a note or comment" aria-label="Add a note or comment">+</button><div class="cm-menu" role="menu" hidden></div><div class="cm-peek" hidden></div>';
  document.body.appendChild(ui);
  const plus = $('.cm-plus', ui), menu = $('.cm-menu', ui), peek = $('.cm-peek', ui);
  let hoverKey = null, hideT = 0, peekT = 0;
  function anchorOf(el) { const c = el && el.closest && el.closest('[data-ck]'); return c && S.anchors.get(c.dataset.ck) ? c : null; }
  document.addEventListener('mouseover', e => {
    if (e.target.closest('.cm-ui')) { clearTimeout(hideT); return; }
    const c = anchorOf(e.target);
    if (!c) { hideT = setTimeout(() => { plus.classList.remove('on'); hidePeek(); hoverKey = null; }, 250); return; }
    clearTimeout(hideT);
    if (c.dataset.ck === hoverKey) return;
    hoverKey = c.dataset.ck; hidePeek();
    const r = c.getBoundingClientRect();
    plus.style.left = (r.right - 22) + 'px'; plus.style.top = (r.top + 3) + 'px'; plus.classList.add('on');
    const f = forKey(hoverKey);
    if (f.note || f.open) { clearTimeout(peekT); peekT = setTimeout(() => showPeek(c, f), 350); }
  });
  window.addEventListener('scroll', () => { plus.classList.remove('on'); hidePeek(); hoverKey = null; closeMenu(); }, { passive: true });
  function hidePeek() { clearTimeout(peekT); peek.hidden = true; }
  function showPeek(c, f) {
    const one = (t, label) => { const m = t.kind === 'note' ? t.messages[0] : t.messages[t.messages.length - 1];
      return `<div class="cm-peek-i ${t.kind}"><div class="cm-peek-h">${label} · ${esc(m ? m.by : t.created_by)} · ${when(m ? m.at : t.created_at)}${t.assignee ? ` · assigned to ${esc(t.assignee.name)}` : ''}</div><div class="cm-peek-t">${fmtText(t.kind === 'note' ? t.text : (m && m.text) || '', m && m.mentions)}</div>${t.kind === 'comment' && t.messages.length > 1 ? `<div class="cm-peek-h">${t.messages.length} messages</div>` : ''}</div>`; };
    peek.innerHTML = (f.note ? one(f.note, 'Note') : '') + (f.open ? one(f.open, 'Comment') : '') + '<div class="cm-peek-f">Click to open</div>';
    const r = c.getBoundingClientRect();
    peek.hidden = false;
    const w = peek.offsetWidth, h = peek.offsetHeight;
    peek.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
    peek.style.top = (r.bottom + 6 + h > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
    peek.onclick = () => { hidePeek(); panel.cell(c.dataset.ck); };
  }
  plus.onclick = e => { e.stopPropagation(); const a = S.anchors.get(hoverKey); if (!a) return; const r = plus.getBoundingClientRect(); openMenu(hoverKey, r.left, r.bottom + 4); };
  document.addEventListener('contextmenu', e => {
    if (e.shiftKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const c = anchorOf(e.target); if (!c) return;
    e.preventDefault(); openMenu(c.dataset.ck, e.clientX, e.clientY);
  });

  document.addEventListener('click', e => {
    const c = anchorOf(e.target); if (!c || !(c.classList.contains('cm-has-note') || c.classList.contains('cm-has-open'))) return;
    const r = c.getBoundingClientRect();
    if (e.clientX > r.right - 16 && e.clientY < r.top + 16) { e.preventDefault(); e.stopPropagation(); panel.cell(c.dataset.ck); }
  }, true);
  function openMenu(key, x, y) {
    const f = forKey(key);
    const items = [
      f.note ? ['note', 'Edit note'] : ['note', 'Add note'],
      f.open ? ['comment', 'Reply to comment'] : ['comment', 'Add comment'],
    ];
    if (f.note || f.open || f.resolved.length) items.push(['view', 'Show notes and comments']);
    items.push(['list', 'All comments']);
    menu.innerHTML = items.map(([k, l]) => `<button type="button" role="menuitem" data-a="${k}">${l}</button>`).join('') + '<div class="cm-menu-tip">Shift + right-click for the browser menu</div>';
    menu.hidden = false;
    menu.style.left = Math.min(innerWidth - menu.offsetWidth - 8, x) + 'px'; menu.style.top = Math.min(innerHeight - menu.offsetHeight - 8, y) + 'px';
    menu.querySelectorAll('button').forEach(b => b.onclick = () => { closeMenu(); const k = b.dataset.a; if (k === 'list') openList('open'); else panel.cell(key, k === 'view' ? null : k); });
    setTimeout(() => menu.querySelector('button').focus(), 0);
  }
  function closeMenu() { menu.hidden = true; }
  document.addEventListener('mousedown', e => { if (!e.target.closest('.cm-menu')) closeMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!menu.hidden) closeMenu(); else if (panel.open && !e.target.closest('.cm-ac-on')) panel.close(); } });

  function fmtText(text, mentions) {
    let h = esc(text);
    const names = (mentions || []).map(m => m.name).filter(Boolean).sort((a, b) => b.length - a.length);
    for (const n of names) h = h.split('@' + esc(n)).join(`<span class="cm-at">@${esc(n)}</span>`);
    h = h.replace(/(^|[\s(])([@+][\w.+'-]+@[\w-]+(?:\.[\w-]+)+)/g, '$1<span class="cm-at">$2</span>');
    return h.replace(/\n/g, '<br>');
  }

  function composer(host, opts) {
    host.innerHTML = `<div class="cm-comp"><textarea rows="3" placeholder="${esc(opts.placeholder || 'Add a comment. Type @ to mention someone')}">${esc(opts.text || '')}</textarea>
      <div class="cm-ac" hidden></div><div class="cm-chips"></div>
      <div class="cm-comp-f"><span class="cm-hint">${opts.kind === 'note' ? '@name or +email, tick Assign to email them this note as a task' : '@name or +email mentions and emails them'}</span><span class="cm-sp"></span>
      ${opts.cancel ? '<button type="button" class="btn ghost small" data-x="cancel">Cancel</button>' : ''}<button type="button" class="btn primary small" data-x="ok">${esc(opts.ok || 'Comment')}</button></div></div>`;
    const ta = $('textarea', host), ac = $('.cm-ac', host), chips = $('.cm-chips', host);
    const st = { mentions: (opts.mentions || []).map(m => Object.assign({}, m)), assign: null, items: [], sel: 0 };
    const drawChips = () => {
      chips.innerHTML = st.mentions.map((m, i) => `<span class="cm-chip"><span>${esc(m.name)}${m.email && m.email !== m.name ? ` <i>${esc(m.email)}</i>` : ''}</span>
        <label title="Give this ${opts.kind === 'note' ? 'note' : 'comment'} to them as a task, like Sheets' assign box"><input type="checkbox" data-as="${i}" ${st.assign === i ? 'checked' : ''}> Assign</label><button type="button" data-rm="${i}" aria-label="Remove">×</button></span>`).join('');
      chips.querySelectorAll('[data-as]').forEach(cb => cb.onchange = () => { st.assign = cb.checked ? +cb.dataset.as : null; drawChips(); });
      chips.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const m = st.mentions[+b.dataset.rm]; ta.value = ta.value.split('@' + m.name).join(m.name); st.mentions.splice(+b.dataset.rm, 1); st.assign = null; drawChips(); });
    };
    const query = () => { const v = ta.value.slice(0, ta.selectionStart); const m = /(^|\s)([@+])([^\s@+]*(?:@[^\s]*)?)$/.exec(v); return m ? { q: m[3], at: v.length - m[3].length - 1 } : null; };
    const pick = p => {
      const q = query(); if (!q) return;
      const label = p.name || p.email;
      ta.value = ta.value.slice(0, q.at) + '@' + label + ' ' + ta.value.slice(ta.selectionStart);
      const pos = q.at + label.length + 2; ta.setSelectionRange(pos, pos);
      if (!st.mentions.some(m => (m.email && m.email === p.email) || (m.user && m.user === p.user && !m.email))) st.mentions.push({ name: label, email: p.email || '', user: p.user || null });
      ac.hidden = true; host.classList.remove('cm-ac-on'); drawChips(); ta.focus();
    };
    const drawAc = () => {
      ac.innerHTML = st.items.map((p, i) => `<div class="cm-ac-i ${i === st.sel ? 'on' : ''}" data-i="${i}"><b>${esc(p.name || p.email)}</b><span>${esc(p.email || 'no email yet: in-site only')}${p.org ? ' · ' + esc(p.org) : ''}</span></div>`).join('');
      ac.querySelectorAll('[data-i]').forEach(d => d.onmousedown = e => { e.preventDefault(); pick(st.items[+d.dataset.i]); });
    };
    {
      ta.addEventListener('input', () => {
        const q = query(); if (!q) { ac.hidden = true; host.classList.remove('cm-ac-on'); return; }
        const s = q.q.toLowerCase();
        st.items = S.people.filter(p => !s || (p.name || '').toLowerCase().includes(s) || (p.email || '').toLowerCase().includes(s) || (p.user || '').includes(s)).slice(0, 7);
        if (/^[\w.+'-]+@[\w-]+(\.[\w-]+)+$/.test(q.q) && !st.items.some(p => (p.email || '').toLowerCase() === s)) st.items.unshift({ name: q.q, email: q.q, org: 'Email address' });
        st.sel = 0; ac.hidden = !st.items.length; host.classList.toggle('cm-ac-on', !ac.hidden); drawAc();
      });
      ta.addEventListener('keydown', e => {
        if (!ac.hidden && st.items.length) {
          if (e.key === 'ArrowDown') { e.preventDefault(); st.sel = (st.sel + 1) % st.items.length; return drawAc(); }
          if (e.key === 'ArrowUp') { e.preventDefault(); st.sel = (st.sel - 1 + st.items.length) % st.items.length; return drawAc(); }
          if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); return pick(st.items[st.sel]); }
          if (e.key === 'Escape') { e.preventDefault(); ac.hidden = true; host.classList.remove('cm-ac-on'); return; }
        }
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); }
      });
      ta.addEventListener('blur', () => setTimeout(() => { ac.hidden = true; host.classList.remove('cm-ac-on'); }, 150));
    }
    const btn = host.querySelector('[data-x="ok"]');
    function submit() {
      const text = ta.value.trim(); if (!text) { ta.focus(); return; }
      const ms = st.mentions.filter(m => text.includes('@' + m.name));
      const assign = st.assign != null && st.mentions[st.assign] && ms.includes(st.mentions[st.assign]) ? st.mentions[st.assign] : null;
      btn.disabled = true;
      Promise.resolve(opts.onSubmit({ text, mentions: ms, assign })).catch(err => toast(err.message)).finally(() => { btn.disabled = false; });
    }
    btn.onclick = submit;
    const c = host.querySelector('[data-x="cancel"]'); if (c) c.onclick = opts.cancel;
    drawChips(); setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 30);
  }

  function emailReport(res) {
    const emails = res.emails || []; if (!emails.length) return;
    const sent = emails.filter(e => e.status === 'sending' || e.status === 'sent').map(e => e.name);
    const queued = emails.filter(e => e.status === 'queued'), none = emails.filter(e => e.status === 'no-email').map(e => e.name);
    const msgs = [];
    if (sent.length) msgs.push('Emailing ' + sent.join(', '));
    if (queued.length) msgs.push("Email queued: mail isn't set up yet");
    if (none.length) msgs.push(none.join(', ') + ' has no email on file: they will see it in the site only');
    toast(msgs.join('. '));
    panel.notice = queued.length ? queued : null;
  }

  const panel = (() => {
    const el = document.createElement('aside'); el.className = 'cm-ui cm-panel'; el.setAttribute('aria-label', 'Notes and comments'); el.hidden = true;
    document.body.appendChild(el);
    const P = { open: false, mode: null, key: null, intent: null, focus: null, filter: 'open', editing: null };
    P.close = () => { el.hidden = true; P.open = false; el.classList.remove('on'); document.querySelectorAll('.cm-sel').forEach(x => x.classList.remove('cm-sel')); };
    const show = () => { el.hidden = false; P.open = true; requestAnimationFrame(() => el.classList.add('on')); };
    P.cell = (key, intent, focus) => { if (key !== P.key) P.notice = null; P.mode = 'cell'; P.key = key; P.intent = intent || null; P.focus = focus || null; P.editing = null; show(); render(); };
    P.list = f => { P.mode = 'list'; P.filter = f || P.filter; show(); render(); };
    P.refresh = () => { const a = document.activeElement; if (a && el.contains(a) && /TEXTAREA|INPUT/.test(a.tagName) && a.value) return; render(); };
    const head = (title, sub) => `<div class="cm-p-h"><div><div class="cm-p-eyebrow">${esc(sub || '')}</div><h3>${esc(title)}</h3></div><button type="button" class="cm-x" data-x="close" aria-label="Close">×</button></div>`;
    function anchorInfo(key) {
      const a = S.anchors.get(key);
      if (a) return { pageLabel: a.pageLabel, tableLabel: a.tableLabel, rowLabel: a.rowLabel, colLabel: a.colLabel, value: cellValue(a), live: true, a };
      const t = Object.values(S.threads).find(t => t.anchor.key === key);
      return Object.assign({ live: false }, t ? t.ctx : {}, { pageLabel: (t && t.ctx.pageLabel) || '' });
    }
    function ctxFor(key) { const i = anchorInfo(key); return { pageLabel: i.pageLabel, tableLabel: i.tableLabel, rowLabel: i.rowLabel, colLabel: i.colLabel, value: i.value }; }
    function anchorBody(key) { const a = S.anchors.get(key); return { key, page: a.page, table: a.table, row: a.row, col: a.col, kind: a.kind }; }
    const after = res => { merge({ threads: res.thread ? [res.thread] : [], rev: res.rev, mail: res.mail }); emailReport(res); };

    function render() {
      document.querySelectorAll('.cm-sel').forEach(x => x.classList.remove('cm-sel'));
      if (P.mode === 'list') return renderList();
      const key = P.key, info = anchorInfo(key), f = forKey(key);
      if (info.a) info.a.el.classList.add('cm-sel');
      const where = [info.tableLabel, info.rowLabel, info.colLabel].filter(Boolean).join(' · ');
      const orphan = !info.live && S.seen[key.split('/')[0]];
      let h = head(where || 'Cell', info.pageLabel || '') + noticeHtml() +
        `<div class="cm-p-ctx">${info.value ? `Cell value <b>${esc(info.value)}</b>` : ''}${orphan ? '<span class="cm-tag warn">Row no longer on the page</span>' : ''}<button type="button" class="cm-link" data-x="list">All comments</button></div><div class="cm-p-body">`;

      h += '<section class="cm-sec"><div class="cm-sec-h">Note</div>';
      if (f.note && P.editing !== 'note') {
        const m = f.note.messages[0] || {};
        const a = f.note.assignee;
        h += `<div class="cm-note">${a ? `<div class="cm-th-h">${f.note.resolved ? '<span class="cm-tag ok">Done</span>' : '<span class="cm-tag open">To do</span>'}<span class="cm-tag as">Assigned to ${esc(a.name)}${mine(a) ? ' (you)' : ''}</span></div>` : ''}<div class="cm-txt">${fmtText(f.note.text, m.mentions)}</div><div class="cm-meta">${esc(f.note.created_by)} · ${when(f.note.created_at)}${m.edited_at ? ` · edited by ${esc(m.edited_by || f.note.updated_by)} ${when(m.edited_at)}` : ''}
          <span class="cm-sp"></span>${a ? `<button type="button" class="cm-link" data-x="notedone">${f.note.resolved ? 'Reopen' : 'Mark done'}</button>` : ''}<button type="button" class="cm-link" data-x="editnote">Edit</button><button type="button" class="cm-link" data-x="delnote">Delete</button></div></div>`;
      } else if (P.intent === 'note' || P.editing === 'note') h += '<div class="cm-slot" data-slot="note"></div>';
      else h += '<button type="button" class="cm-add" data-x="addnote">+ Add a note</button>';
      h += '</section>';

      h += '<section class="cm-sec"><div class="cm-sec-h">Comments</div>';
      const threads = [f.open, ...f.resolved.slice().reverse()].filter(Boolean);
      for (const t of threads) h += threadHtml(t);
      if (!f.open) h += (P.intent === 'comment' || (!threads.length && P.intent !== 'note')) ? '<div class="cm-slot" data-slot="new"></div>' : '<button type="button" class="cm-add" data-x="addcomment">+ New comment</button>';
      h += '</section></div>';
      el.innerHTML = h; wire();
      const slotN = el.querySelector('[data-slot="note"]');
      if (slotN) composer(slotN, { kind: 'note', text: P.editing === 'note' && f.note ? f.note.text : '', mentions: P.editing === 'note' && f.note ? (f.note.messages[0] || {}).mentions : [],
        placeholder: 'Write a note for this cell. Type @ to assign it to someone', ok: f.note ? 'Save note' : 'Add note',
        cancel: () => { P.intent = null; P.editing = null; render(); },
        onSubmit: ({ text, mentions, assign }) => (f.note ? api('/' + f.note.id, { method: 'PATCH', body: Object.assign({ text, mentions }, assign ? { assign } : {}) })
          : api('', { method: 'POST', body: { kind: 'note', anchor: anchorBody(key), ctx: ctxFor(key), text, mentions, assign } }))
          .then(r => { P.intent = null; P.editing = null; after(r); render(); }) });
      const slotC = el.querySelector('[data-slot="new"]');
      if (slotC) {
        if (!S.anchors.get(key)) slotC.innerHTML = '<div class="cm-empty">This cell isn\'t on the page right now, so a new comment can\'t be added here.</div>';
        else composer(slotC, { kind: 'comment', ok: 'Comment', cancel: threads.length ? () => { P.intent = null; render(); } : null,
          onSubmit: ({ text, mentions, assign }) => api('', { method: 'POST', body: { kind: 'comment', anchor: anchorBody(key), ctx: ctxFor(key), text, mentions, assign } }).then(r => { P.intent = null; after(r); render(); }) });
      }
      el.querySelectorAll('[data-slot^="reply:"]').forEach(s => {
        const t = S.threads[s.dataset.slot.slice(6)];
        composer(s, { kind: 'comment', ok: 'Reply', placeholder: 'Reply. Type @ to mention someone',
          onSubmit: ({ text, mentions, assign }) => api('/' + t.id + '/replies', { method: 'POST', body: { text, mentions, assign } }).then(r => { after(r); render(); }) });
      });
      el.querySelectorAll('[data-slot^="edit:"]').forEach(s => {
        const [, tid, mid] = s.dataset.slot.split(':'); const t = S.threads[tid], m = t.messages.find(x => x.id === mid);
        composer(s, { kind: 'comment', ok: 'Save', text: m.text, mentions: m.mentions, cancel: () => { P.editing = null; render(); },
          onSubmit: ({ text, mentions }) => api(`/${tid}/replies/${mid}`, { method: 'PATCH', body: { text, mentions } }).then(r => { P.editing = null; after(r); render(); }) });
      });
      if (P.focus) { const x = el.querySelector(`[data-t="${P.focus}"]`); if (x) { x.scrollIntoView({ block: 'nearest' }); x.classList.add('cm-flash'); } P.focus = null; }
    }
    function noticeHtml() {
      if (!P.notice) return '';
      return `<div class="cm-notice"><div><b>Email queued: mail isn't set up yet.</b> Send it yourself for now:</div>${P.notice.map(q => `<div class="cm-ob"><div><b>${esc(q.name)}</b> <i>${esc(q.email)}</i></div><a class="btn small" href="${esc(q.mailto)}" data-sent="${q.id}">Send via my mail app</a></div>`).join('')}<button type="button" class="cm-link" data-x="dismiss">Dismiss</button></div>`;
    }
    function threadHtml(t) {
      const msgs = t.messages.map((m, i) => P.editing === `${t.id}:${m.id}` ? `<div class="cm-slot" data-slot="edit:${t.id}:${m.id}"></div>` :
        `<div class="cm-msg ${m.deleted ? 'gone' : ''}"><div class="cm-meta"><b>${esc(m.by)}</b> · ${when(m.at)}${m.edited_at ? ' · edited' : ''}<span class="cm-sp"></span>
        ${m.by === S.me && !m.deleted ? `<button type="button" class="cm-link" data-x="edit" data-t="${t.id}" data-m="${m.id}">Edit</button><button type="button" class="cm-link" data-x="del" data-t="${t.id}" data-m="${m.id}">Delete</button>` : ''}</div>
        <div class="cm-txt">${m.deleted ? '<i>Comment deleted</i>' : fmtText(m.text, m.mentions)}</div></div>`).join('');
      const last = (t.log || []).filter(l => /resolved|reopened|assigned|removed the assignee/.test(l.what)).slice(-2)
        .map(l => `<div class="cm-sys">${esc(l.by)} ${esc(l.what)} · ${when(l.at)}</div>`).join('');
      return `<div class="cm-thread ${t.resolved ? 'resolved' : ''}" data-t="${t.id}">
        <div class="cm-th-h">${t.resolved ? '<span class="cm-tag ok">Resolved</span>' : '<span class="cm-tag open">Open</span>'}${t.assignee ? `<span class="cm-tag as">Assigned to ${esc(t.assignee.name)}${mine(t.assignee) ? ' (you)' : ''}</span>` : ''}
          <span class="cm-sp"></span>${t.resolved ? `<button type="button" class="btn ghost small" data-x="reopen" data-t="${t.id}">Reopen</button>` : `<button type="button" class="btn small" data-x="resolve" data-t="${t.id}">Resolve</button>`}
          ${t.created_by === S.me ? `<button type="button" class="cm-link" data-x="delthread" data-t="${t.id}" title="Delete the whole thread">Delete</button>` : ''}</div>
        ${msgs}${last}${t.resolved ? '' : `<div class="cm-slot" data-slot="reply:${t.id}"></div>`}</div>`;
    }
    function wire() {

      el.querySelectorAll('[data-sent]').forEach(a => a.addEventListener('click', () => api(`/outbox/${a.dataset.sent}/done`, { method: 'POST', body: {} }).catch(() => {})));
      el.querySelectorAll('[data-x]').forEach(b => {
        const x = b.dataset.x, tid = b.dataset.t, mid = b.dataset.m; if (x === 'ok' || x === 'cancel') return;
        b.onclick = () => {
          const f = P.key ? forKey(P.key) : {};
          const run = p => p.then(r => { after(r); render(); }).catch(e => toast(e.message));
          if (x === 'close') P.close();
          else if (x === 'list') P.list('open');
          else if (x === 'dismiss') { P.notice = null; render(); }
          else if (x === 'addnote') { P.intent = 'note'; render(); }
          else if (x === 'editnote') { P.editing = 'note'; render(); }
          else if (x === 'notedone') run(api('/' + f.note.id, { method: 'PATCH', body: { resolved: !f.note.resolved } }));
          else if (x === 'delnote') { if (confirm('Delete this note?')) run(api('/' + f.note.id, { method: 'DELETE' }).then(r => { S.threads[f.note.id].deleted = true; return r; })); }
          else if (x === 'addcomment') { P.intent = 'comment'; render(); }
          else if (x === 'resolve' || x === 'reopen') run(api('/' + tid, { method: 'PATCH', body: { resolved: x === 'resolve' } }));
          else if (x === 'edit') { P.editing = `${tid}:${mid}`; render(); }
          else if (x === 'del') { if (confirm('Delete this comment?')) run(api(`/${tid}/replies/${mid}`, { method: 'DELETE' }).then(r => { if (!r.thread) S.threads[tid].deleted = true; return r; })); }
          else if (x === 'delthread') { if (confirm('Delete the whole thread and its replies?')) run(api('/' + tid, { method: 'DELETE' }).then(r => { S.threads[tid].deleted = true; return r; })); }
        };
      });
    }

    function renderList() {
      const all = Object.values(S.threads).filter(t => !t.deleted);
      const F = {
        open: ['Open', t => t.kind === 'comment' && !t.resolved],
        resolved: ['Resolved', t => t.kind === 'comment' && t.resolved],
        me: ['Assigned to me', t => !t.resolved && assignedToMe(t)],
        mentions: ['Mentions me', t => t.kind === 'comment' && mentionsMe(t)],
        notes: ['Notes', t => t.kind === 'note'],
        orphan: ['Orphaned', t => isOrphan(t)],
      };
      if (!F[P.filter]) P.filter = 'open';
      const list = all.filter(F[P.filter][1]).sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));
      const queued = (S.outbox || []).filter(b => b.status === 'queued' || b.status === 'failed');
      let h = head('Notes and comments', S.me ? `Signed in as ${S.me}` : '') +
        `<div class="cm-filters">${Object.entries(F).map(([k, [l, fn]]) => { const n = all.filter(fn).length; return `<button type="button" class="pill ${P.filter === k ? 'on' : ''}" data-f="${k}">${l}${n ? ` <b>${n}</b>` : ''}</button>`; }).join('')}</div><div class="cm-p-body">`;
      if (!list.length) h += `<div class="cm-empty">Nothing here. Right-click any number, or hover it and press +, to add a note or comment.</div>`;
      for (const t of list) {
        const m = t.kind === 'note' ? t.messages[0] : t.messages.filter(x => !x.deleted).slice(-1)[0] || t.messages[0];
        const c = t.ctx || {};
        h += `<button type="button" class="cm-item ${t.kind}" data-go="${t.id}"><div class="cm-item-w">${esc(c.pageLabel || PAGES[t.anchor.page] || t.anchor.page)} · ${esc([c.rowLabel, c.colLabel].filter(Boolean).join(' · '))}</div>
          <div class="cm-item-t">${t.kind === 'note' ? fmtText(t.text) : m ? fmtText(m.text, m.mentions) : ''}</div>
          <div class="cm-meta">${t.kind === 'note' ? '<span class="cm-tag note">Note</span>' : t.resolved ? '<span class="cm-tag ok">Resolved</span>' : '<span class="cm-tag open">Open</span>'}
          ${t.assignee ? `<span class="cm-tag as">${esc(t.assignee.name)}</span>` : ''}${isOrphan(t) ? '<span class="cm-tag warn">Orphaned</span>' : ''}
          <span class="cm-sp"></span>${esc((m && m.by) || t.created_by)} · ${when(t.updated_at)}${t.messages.length > 1 ? ` · ${t.messages.length} msgs` : ''}</div></button>`;
      }
      h += `<details class="cm-set"><summary>Email settings${queued.length ? ` · ${queued.length} waiting` : ''}</summary>
        <p class="cm-hint">Your email, so mentions and assignments reach you${S.mail ? '' : '. Mail isn\'t set up on the server yet (python3 server.py setsmtp), so emails wait in the outbox'}.</p>
        <div class="cm-row"><input type="email" id="cmMyEmail" placeholder="you@example.com" value="${esc(S.myEmail)}"><button type="button" class="btn small" data-x="saveemail">Save</button></div>
        ${queued.length ? `<div class="cm-sec-h" style="margin-top:12px">Emails waiting to go out</div>${queued.map(b => `<div class="cm-ob"><div><b>${esc(b.name)}</b> <i>${esc(b.to)}</i><div class="cm-hint">${esc(b.subject)}${b.error ? ' · ' + esc(b.error) : ''}</div></div>
          <a class="btn small" href="${esc(b.mailto)}">Send via my mail app</a><button type="button" class="cm-link" data-done="${b.id}">Mark sent</button></div>`).join('')}
          ${S.mail ? '<button type="button" class="btn small" data-x="flush">Send all now</button>' : ''}` : ''}</details></div>`;
      el.innerHTML = h;
      el.querySelector('[data-x="close"]').onclick = P.close;
      el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { P.filter = b.dataset.f; renderList(); });
      el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => jump(S.threads[b.dataset.go]));
      el.querySelectorAll('[data-done]').forEach(b => b.onclick = () => api(`/outbox/${b.dataset.done}/done`, { method: 'POST', body: {} }).then(loadOutbox));
      const se = el.querySelector('[data-x="saveemail"]');
      se.onclick = () => api('/me', { method: 'POST', body: { email: $('#cmMyEmail').value.trim() } }).then(j => { S.myEmail = j.me.email; toast(S.myEmail ? 'Saved: notifications go to ' + S.myEmail : 'Email removed'); markers(); api('/people').then(j => S.people = j.people); }).catch(e => toast(e.message));
      const fl = el.querySelector('[data-x="flush"]');
      if (fl) fl.onclick = () => api('/outbox/flush', { method: 'POST', body: {} }).then(j => { toast(`Sent ${j.sent}${j.failed ? `, ${j.failed} failed` : ''}`); loadOutbox(); }).catch(e => toast(e.message));
    }
    function loadOutbox() { return api('/outbox').then(j => { S.outbox = j.outbox || []; S.mail = j.mail; if (P.open && P.mode === 'list') renderList(); }).catch(() => {}); }
    P.loadOutbox = loadOutbox;
    return P;
  })();
  function openList(f) { panel.list(f); panel.loadOutbox(); }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
