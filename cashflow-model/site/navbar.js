(function(){

  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}
  function toTop(){ if (!location.hash) window.scrollTo(0, 0); }
  toTop(); addEventListener('DOMContentLoaded', toTop); addEventListener('load', function(){ toTop(); setTimeout(toTop, 120); });
  addEventListener('pageshow', function(ev){ if (ev.persisted) toTop(); });
  var css = '' +
    '.top-inner.nb{padding:0!important;overflow:visible}' +
    '.top-inner.nb>.brand-row,.top-inner.nb>.status-under{display:none}' +
    '.nb-strip{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:7px 18px;border-radius:26px 26px 0 0;' +
      'background:linear-gradient(180deg,rgba(9,24,58,.9),rgba(6,18,46,.84));backdrop-filter:blur(22px) saturate(160%);-webkit-backdrop-filter:blur(22px) saturate(160%);' +
      'border-bottom:1px solid rgba(110,150,220,.18);box-shadow:inset 0 1px 0 rgba(140,180,255,.22);color:#fff}' +
    '.nb-main{display:flex;align-items:center;gap:16px;padding:10px 16px 10px 22px}' +
    '.nb-main .brand{flex:none}.nb-main .nb-mid{flex:1;display:flex;justify-content:center;min-width:0}' +
    '.nb-main .tabs.tabs-even{width:auto!important;display:flex;flex-wrap:nowrap}.nb-main .tabs.tabs-even button{flex:0 0 auto}' +
    '.nb-main #scenarioSeg{flex:none}' +

    '.nb-strip .status-under{display:flex;margin:0;gap:4px 14px;justify-content:center;flex:1;min-width:0;flex-wrap:wrap}' +
    '.nb-strip .status-under .asof{color:rgba(200,218,255,.72)!important;font-size:11.5px}' +
    '.nb-strip .nb-num{color:#D4B072;font-weight:600}.nb-strip #meLabel{display:none}' +

    '.nb-strip .controls{display:flex;gap:6px;flex-wrap:nowrap;flex:none}' +
    '.nb-strip .controls .icon-btn,.nb-strip .controls .cm-hdr{height:auto;width:auto;min-width:0;padding:3px 11px;border-radius:99px;font:inherit;font-size:12px;color:#fff;' +
      'background:rgba(120,160,230,.14);border:1px solid rgba(150,190,255,.32);box-shadow:none;gap:6px}' +
    '.nb-strip .controls .icon-btn:hover,.nb-strip .controls .cm-hdr:hover{background:rgba(150,190,255,.26)}' +
    '.nb-strip .controls svg{display:none}.nb-strip #themeBtn::before{display:none}' +
    '.nb-strip .controls .cm-badge{background:#D4B072;color:#0A1A3A}' +

    '.nb-strip .cf-clocks{grid-column:auto;justify-self:auto;gap:0;flex:none}' +
    '.nb-strip .cf-clk{background:none;border:0;backdrop-filter:none;-webkit-backdrop-filter:none;padding:0 14px;border-left:1px solid rgba(150,190,255,.2);border-radius:0}' +
    '.nb-strip .cf-clk:first-child{padding-left:0;border-left:0}' +
    '.nb-strip .cf-clk svg{display:none}' +
    '.nb-strip .cf-clk .cl{color:rgba(200,218,255,.72);display:block}' +
    '.nb-strip .cf-clk .cv{color:#D4B072}.nb-strip .cf-clk .cz{color:rgba(200,218,255,.6)}' +
    '.nb-strip .cf-clk-me{color:rgba(200,218,255,.72);margin-left:10px}' +

    '.top.docked .nb-strip{display:none}.top.docked .nb-main{padding:6px 14px}' +

    '.nb-strip{padding:10px 22px}.nb-main{padding:14px 20px 14px 24px}' +
    '.nb-strip .status-under .asof{font-size:12.5px!important}.nb-strip .status-under{gap:4px 10px}' +
    '.nb-strip .cf-clk .cl{font-size:10.5px}.nb-strip .cf-clk .cv{font-size:14.5px}.nb-strip .cf-clk .cz{font-size:10.5px}.nb-strip .cf-clk{padding:0 16px}.nb-strip .cf-clk-me{font-size:12px}' +
    '.nb-strip .controls .icon-btn,.nb-strip .controls .cm-hdr{padding:5px 14px;font-size:13.5px}' +
    '.nb-main .brand h1{font-size:20.5px}.nb-main .tabs.tabs-even{gap:2px}.nb-main .tabs.tabs-even button{font-size:14px;padding:8px 9px}.nb-main #scenarioSeg button{font-size:14px;padding:7px 14px}.nb-main{gap:12px}' +
    '.top.docked .nb-main{padding:8px 16px}' +
        '@media (max-width:1100px){.nb-strip,.nb-main{flex-wrap:wrap}.nb-main .nb-mid{order:3;flex-basis:100%;overflow-x:auto;justify-content:flex-start}.nb-strip .status-under{order:3;flex-basis:100%;justify-content:flex-start}}';

  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function gild(el){
    if (!el || el._nbBusy) return;
    var t = el.textContent;
    if (!t || el.getAttribute('data-nb') === t) return;
    var safe = t.replace(/[&<>]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; });
    var html = safe.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, function(_, y, m, d){ return MON[+m - 1] + ' ' + (+d) + ', ' + y; })
      .replace(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}, \d{4}|\d+(?:\.\d+)?%|\b\d{1,2}:\d{2}\b/g, function(m){ return '<span class="nb-num">' + m + '</span>'; });
    el._nbBusy = true; el.innerHTML = html; el.setAttribute('data-nb', el.textContent); el._nbBusy = false;
  }

  function build(){
    var ti = document.querySelector('.top-inner'); if (!ti || ti.classList.contains('nb')) return;
    var row = ti.querySelector('.brand-row'), brand = row && row.querySelector('.brand'), ctr = row && row.querySelector('.controls');
    var tabs = ti.querySelector('#tabs'), status = ti.querySelector('.status-under'), seg = ti.querySelector('#scenarioSeg');
    if (!row || !brand || !ctr || !tabs || !status) return;
    var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    var strip = document.createElement('div'); strip.className = 'nb-strip';
    var main = document.createElement('div'); main.className = 'nb-main';
    var mid = document.createElement('div'); mid.className = 'nb-mid';
    var clocks = row.querySelector('.cf-clocks') || document.createElement('div');
    strip.appendChild(clocks); strip.appendChild(status); strip.appendChild(ctr);
    main.appendChild(brand); mid.appendChild(tabs); main.appendChild(mid); if (seg) main.appendChild(seg);
    ti.insertBefore(main, ti.firstChild); ti.insertBefore(strip, main);
    ti.classList.add('nb');

    ['asofLabel', 'savedLabel', 'meLabel'].forEach(function(id){
      var el = document.getElementById(id); if (!el) return;
      gild(el); new MutationObserver(function(){ gild(el); }).observe(el, { childList: true, characterData: true, subtree: true });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
