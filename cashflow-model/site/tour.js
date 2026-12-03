(function(){
  var STEPS = [
    { t: 'Welcome to Cash Flow', b: 'A quick tour before you start (about a minute). One site for the whole portfolio: funds, direct investments, fixed income and catalytic, all from the same live numbers.' },
    { s: '.nb-strip .cf-clocks', top: 1, t: 'Team clocks', b: 'The time for the rest of the team: West Coast, New York, London and the back office. Your own city is left out. Click "you: …" to change it. Daylight saving is automatic.' },
    { s: '.nb-strip .status-under', top: 1, t: 'Status', b: 'Which back-office book the numbers come from (its date) and when the numbers were last saved, and by whom. Everything you change is saved for everyone straight away.' },
    { s: '#versionsBtn', top: 1, t: 'Versions', b: 'Every save is kept. See what each one changed and what it did to net cash, view any old version, restore it, or name it. Before switching, it shows exactly what will change. Only the person who saved a version can delete it.' },
    { s: '#cmtBtn', top: 1, t: 'Comments', b: 'Leave a note on any number and assign it to someone. The count shows what is waiting for you.' },
    { s: '#docBtn', top: 1, t: 'Docs', b: 'Every explanation from every page in one place: how each number is worked out and where it comes from.' },
    { s: '#tabs', top: 1, t: 'The six pages', b: 'Consolidated is the whole picture. Scenarios plans new money. Funds, Directs and Fixed Income go position by position. Update is where new statements come in.' },
    { s: '#scenarioSeg', top: 1, t: 'Bear, Base, Bull', b: 'Switch the case for the whole site. <r>Bear</r> and <g>Bull</g> move directs and fixed income; funds follow the TA model in every case.' },
    { p: 'overview', s: '#ovKpis', t: 'Consolidated', b: 'Cash available this year, what has been called and what is still uncalled. Tap any box for the breakdown behind it.' },
    { p: 'overview', s: '#ovChart', card: 1, t: 'Money in and out', b: 'Year by year: what comes back from funds, directs and fixed income, against the <r>capital calls</r> we still owe. The table below has every figure.' },
    { p: 'scen', s: '#scAlloc', card: 1, t: 'Scenarios: new money', b: 'Type the new money for each year into fixed income, funds, directs or catalytic, or use → to copy a year forward. Everything starts at zero. Only fixed income earns a return; cash left over earns nothing.' },
    { p: 'scen', s: '#scChart', card: 1, t: 'Cash over time', b: 'Net cash year by year after fund calls and your plan. If it dips below the <r>red line</r>, cash runs out that year.' },
    { p: 'funds', s: '#fuTbl', card: 1, t: 'Funds', b: 'Every fund: committed, paid in, distributions, NAV and the TA model\'s calls and distributions to come. Search by name or code.' },
    { p: 'directs', s: '#diTbl', card: 1, t: 'Directs', b: 'Every company and round: what we put in, the bear, base and bull cases and the exit year. Change an exit or a multiple and the whole site updates.' },
    { p: 'fi', s: '#fiTbl', card: 1, t: 'Fixed income', b: 'The fixed income book: principal, statement yield and the income it earns. SOFR updates daily from FRED.' },
    { p: 'update', s: '#drop', card: 1, t: 'Update', b: 'Drop in a statement, a back-office book or a sheet. The site reads it, shows every number that would change, and only saves what you tick.' },
    { s: '#ocFab', t: 'Assistant', b: 'Ask anything in plain words: "cash in 2027", "which funds are lagging", "summarize the last 5 versions". It works from the same live numbers.' },
    { p: 'overview', t: 'That\'s it', b: 'You can take this tour again any time from <b>Tour</b> in the navbar.' }
  ];
  var KEY = 'cf-tour-seen';
  var css = '' +
    '.cf-tour-shade{position:fixed;inset:0;z-index:99990;pointer-events:auto}' +
    '.cf-tour-hole{position:fixed;z-index:99991;border-radius:16px;box-shadow:0 0 0 9999px rgba(4,12,30,.62),0 0 0 2px #D4B072,0 0 28px 4px rgba(212,176,114,.35);transition:all .35s cubic-bezier(.2,.8,.2,1);pointer-events:none}' +
    '.cf-tour-card{position:fixed;z-index:99992;width:min(380px,calc(100vw - 32px));padding:18px 18px 14px;border-radius:18px;color:#fff;font-family:var(--sans,system-ui,sans-serif);' +
      'background:linear-gradient(180deg,rgba(12,30,70,.94),rgba(6,18,46,.94));backdrop-filter:blur(20px) saturate(160%);-webkit-backdrop-filter:blur(20px) saturate(160%);' +
      'border:1px solid rgba(110,150,220,.3);box-shadow:inset 0 1px 0 rgba(140,180,255,.22),0 24px 60px -20px rgba(0,0,0,.6);transition:top .35s,left .35s}' +
    '.cf-tour-card .n{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#D4B072;font-weight:700}' +
    '.cf-tour-card h4{margin:6px 0 6px;font-size:17px;font-weight:600}' +
    '.cf-tour-card p{margin:0;font-size:13.5px;line-height:1.55;color:rgba(220,232,255,.86)}' +
    '.cf-tour-card g{color:#4CC38A;font-weight:600}.cf-tour-card r{color:#F0776C;font-weight:600}.cf-tour-card b{color:#D4B072}' +
    '.cf-tour-bar{height:3px;border-radius:3px;background:rgba(150,190,255,.18);margin:14px 0 12px;overflow:hidden}.cf-tour-bar i{display:block;height:100%;background:linear-gradient(90deg,#2F6FD0,#4CC38A,#D4B072);transition:width .35s}' +
    '.cf-tour-act{display:flex;align-items:center;gap:8px}.cf-tour-act .sp{flex:1}' +
    '.cf-tour-act button{border-radius:99px;padding:6px 14px;font:inherit;font-size:13px;cursor:pointer;border:1px solid rgba(150,190,255,.32);background:rgba(120,160,230,.14);color:#fff}' +
    '.cf-tour-act button:hover{background:rgba(150,190,255,.26)}' +
    '.cf-tour-act .go{background:#2F6FD0;border-color:#2F6FD0;font-weight:600}.cf-tour-act .go:hover{background:#3B7DE0}' +
    '.cf-tour-act .skip{border:1px solid rgba(240,119,108,.55);background:rgba(240,119,108,.12);color:#F7B1AA}.cf-tour-act .skip:hover{background:rgba(240,119,108,.24);color:#fff}.cf-tour-act .skip:empty{display:none}' +
    '.cf-tour-offer .skip{border:0;background:none;color:rgba(200,218,255,.65)}' +
    '.cf-tour-offer{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99980;display:flex;gap:12px;align-items:center;padding:10px 12px 10px 18px;border-radius:99px;color:#fff;font-size:13.5px;' +
      'background:linear-gradient(180deg,rgba(12,30,70,.94),rgba(6,18,46,.94));backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid rgba(110,150,220,.3);box-shadow:0 18px 50px -18px rgba(0,0,0,.55)}' +
    '.cf-tour-offer b{color:#D4B072}';

  var i = 0, shade, hole, card, MUST = false;
  function seen(){ try { return localStorage.getItem(KEY); } catch (e) { return '1'; } }
  function mark(){ try { localStorage.setItem(KEY, '1'); } catch (e) {} }
  function el(sel){ var e = sel && document.querySelector(sel); if (!e) return null; var r = e.getBoundingClientRect(); return r.width || r.height ? e : null; }
  function open(must){
    close(); i = 0; MUST = must === true; if (!MUST) mark();
    shade = document.createElement('div'); shade.className = 'cf-tour-shade';
    hole = document.createElement('div'); hole.className = 'cf-tour-hole';
    card = document.createElement('div'); card.className = 'cf-tour-card'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-live', 'polite');
    shade.onclick = function(){ step(1); };
    document.body.appendChild(shade); document.body.appendChild(hole); document.body.appendChild(card);
    document.addEventListener('keydown', keys); addEventListener('resize', place);
    show();
  }
  function close(){
    [shade, hole, card].forEach(function(x){ if (x) x.remove(); }); shade = hole = card = null;
    document.removeEventListener('keydown', keys); removeEventListener('resize', place);
  }
  function keys(e){ if (e.key === 'Escape') { if (!MUST) close(); } else if (e.key === 'ArrowRight' || e.key === 'Enter') step(1); else if (e.key === 'ArrowLeft') step(-1); }
  function step(d){ var n = i + d; if (n < 0) return; if (n >= STEPS.length) { if (MUST) mark(); MUST = false; close(); return; } i = n; show(); }
  function show(){
    var S = STEPS[i];
    if (S.p) { var b = document.querySelector('#tabs [data-p="' + S.p + '"]'); if (b && !b.classList.contains('on')) b.click(); }
    if (S.top) window.scrollTo({ top: 0 });
    setTimeout(function(){
      var e = el(S.s);
      if (e && !S.top) { (S.card && e.closest('.card') || e).scrollIntoView({ block: 'center' }); }
      card.innerHTML = '<div class="n">' + (i + 1) + ' of ' + STEPS.length + '</div><h4>' + S.t + '</h4><p>' + S.b + '</p>' +
        '<div class="cf-tour-bar"><i style="width:' + Math.round((i + 1) / STEPS.length * 100) + '%"></i></div>' +
        '<div class="cf-tour-act"><button class="skip" data-a="x" title="Close the tour (Esc)">' + (MUST ? '' : 'Skip tour') + '</button><span class="sp"></span>' +
        (i ? '<button data-a="b">Back</button>' : '') + '<button class="go" data-a="n">' + (i === STEPS.length - 1 ? 'Done' : i ? 'Next' : 'Start') + '</button></div>';
      card.querySelector('[data-a=x]').onclick = function(){ if (!MUST) close(); };
      var bb = card.querySelector('[data-a=b]'); if (bb) bb.onclick = function(){ step(-1); };
      card.querySelector('[data-a=n]').onclick = function(){ step(1); };
      setTimeout(place, 60); setTimeout(place, 380);
    }, S.p ? 220 : 40);
  }
  function place(){
    if (!card) return;
    var S = STEPS[i], e = el(S.s), target = e && (S.card && e.closest('.card') || e);
    var cw = card.offsetWidth, ch = card.offsetHeight, W = innerWidth, H = innerHeight;
    if (!target) {
      hole.style.cssText = 'left:50%;top:50%;width:0;height:0';
      card.style.left = Math.round((W - cw) / 2) + 'px'; card.style.top = Math.round((H - ch) / 2) + 'px'; return;
    }
    var r = target.getBoundingClientRect(), pad = 8;
    var ht = Math.max(0, r.top - pad), hb = Math.min(H, r.bottom + pad), hl = Math.max(0, r.left - pad), hr = Math.min(W, r.right + pad);
    hole.style.cssText = 'left:' + hl + 'px;top:' + ht + 'px;width:' + (hr - hl) + 'px;height:' + Math.max(0, hb - ht) + 'px';

    var top = r.bottom + 16, left = Math.min(Math.max(16, r.left), W - cw - 16);
    if (top + ch > H - 12) top = r.top - ch - 16;
    if (top < 12) { top = Math.min(Math.max(12, r.top), H - ch - 12); left = r.right + 16 + cw < W ? r.right + 16 : Math.max(16, r.left - cw - 16); }
    card.style.left = Math.round(left) + 'px'; card.style.top = Math.round(top) + 'px';
  }
  function offer(){
    if (seen() || new URLSearchParams(location.search).get('version')) return;

    if (document.getElementById('cfNameDlg') || document.getElementById('cfTzDlg') || document.getElementById('cfNameDlgN')) { setTimeout(offer, 1500); return; }

    open(true); return;
    var o = document.createElement('div'); o.className = 'cf-tour-offer';
    o.innerHTML = '<span>New here? Take the <b>1-minute tour</b>.</span><span class="cf-tour-act"><button class="go" data-a="go">Start tour</button><button class="skip" data-a="no">No thanks</button></span>';
    o.querySelector('[data-a=go]').onclick = function(){ o.remove(); open(); };
    o.querySelector('[data-a=no]').onclick = function(){ o.remove(); mark(); };
    document.body.appendChild(o);
  }
  function boot(){
    var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    var ctr = document.querySelector('.top .controls'), doc = document.getElementById('docBtn');
    if (ctr && !document.getElementById('tourBtn')) {
      var b = document.createElement('button'); b.className = 'icon-btn'; b.id = 'tourBtn'; b.title = 'A one-minute tour of the site'; b.textContent = 'Tour';
      ctr.insertBefore(b, doc ? doc.nextSibling : null); b.onclick = function(){ open(false); };
    }
    setTimeout(offer, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.CFTour = { open: open, close: close };
})();
