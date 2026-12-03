(function(){
  var ZONES = [
    { id: 'west', tz: 'America/Los_Angeles', label: 'West Coast', sub: '' },
    { id: 'nyc', tz: 'America/New_York', label: 'New York', sub: '' },
    { id: 'ldn', tz: 'Europe/London', label: 'London', sub: '' },
    { id: 'bo', tz: 'America/Chicago', label: 'Back office', sub: 'Central' }
  ];
  var CHOICES = [
    ['west', 'West Coast (Pacific)'], ['nyc', 'New York (Eastern)'], ['ldn', 'London (UK)'],
    ['bo', 'Back office (Central)'], ['other', 'Somewhere else (use this computer\'s time zone)']
  ];
  var KEY = 'cf-tz';
  function get(){ try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v){ try { localStorage.setItem(KEY, v); } catch (e) {} document.cookie = 'cf_tz=' + encodeURIComponent(v) + '; path=/; max-age=31536000; samesite=lax'; }

  function guess(){
    var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    var hit = ZONES.filter(function(z){ return z.tz === tz; })[0];
    return hit ? hit.id : /Los_Angeles|Vancouver|Tijuana/.test(tz) ? 'west' : /New_York|Toronto|Detroit/.test(tz) ? 'nyc' : /London/.test(tz) ? 'ldn' : 'other';
  }

  function myTz(){
    var v = get(), z = ZONES.filter(function(x){ return x.id === v; })[0];
    if (z) return z.tz;
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return ''; }
  }

  var css = '' +
    '.cf-clocks{grid-column:3;justify-self:end;display:flex;gap:6px;align-items:center;flex-wrap:nowrap}' +
    '.cf-clk{display:flex;align-items:center;gap:7px;padding:4px 10px 4px 5px;border-radius:999px;border:1px solid var(--line,rgba(14,26,46,.1));background:var(--glass,rgba(255,255,255,.45));backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);cursor:default;white-space:nowrap}' +
    '.cf-clk svg{flex:0 0 auto;display:block}.cf-clk .ct{display:flex;flex-direction:column;line-height:1.1}' +
    '.cf-clk .cl{font-size:9.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-3,#667);font-weight:600}' +
    '.cf-clk .cv{font-size:12.5px;font-weight:600;font-variant-numeric:tabular-nums;color:var(--ink,#0E1A2E)}.cf-clk .cz{font-size:9.5px;font-weight:500;color:var(--ink-3,#667);margin-left:3px}' +
    '.cf-clk .face{fill:var(--card,#F7F9FC);stroke:var(--line-2,rgba(14,26,46,.25))}.cf-clk .hand{stroke:var(--ink,#0E1A2E);stroke-linecap:round}.cf-clk .min{stroke:var(--accent,#1D4E89)}.cf-clk .dotc{fill:var(--gold,#B08B4F)}' +
    '.cf-clk.night .face{fill:var(--ink,#0E1A2E)}.cf-clk.night .hand{stroke:#fff}' +
    '.cf-clk-me{border:0;background:none;padding:0 2px;font:inherit;font-size:11px;color:var(--ink-3,#667);cursor:pointer;text-decoration:underline dotted}' +
    '@media (max-width:1180px){.cf-clk .cl{display:none}.cf-clk{padding-right:8px}}' +
    '@media (max-width:900px){.cf-clocks{grid-column:1;justify-self:center;flex-wrap:wrap;justify-content:center}}';

  function parts(tz, d){
    var f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short', weekday: 'short' });
    var o = {}; f.formatToParts(d).forEach(function(p){ o[p.type] = p.value; });
    var h24 = +new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(d);
    return { time: o.hour + ':' + o.minute + ' ' + (o.dayPeriod || ''), zone: tz === 'America/Sao_Paulo' && /^GMT/.test(o.timeZoneName || '') ? 'BRT' : (o.timeZoneName || ''), day: o.weekday, h: h24, m: +o.minute };
  }
  function face(h, m){
    var a = (h % 12 + m / 60) * 30 * Math.PI / 180, b = m * 6 * Math.PI / 180, c = 11;
    return '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle class="face" cx="11" cy="11" r="9.5" stroke-width="1"/>' +
      '<line class="hand" x1="11" y1="11" x2="' + (c + 4.6 * Math.sin(a)).toFixed(2) + '" y2="' + (c - 4.6 * Math.cos(a)).toFixed(2) + '" stroke-width="1.8"/>' +
      '<line class="hand min" x1="11" y1="11" x2="' + (c + 7 * Math.sin(b)).toFixed(2) + '" y2="' + (c - 7 * Math.cos(b)).toFixed(2) + '" stroke-width="1.2"/>' +
      '<circle class="dotc" cx="11" cy="11" r="1.3"/></svg>';
  }
  var box = null;
  function draw(){
    if (!box) return;
    var now = new Date(), mine = myTz(), today = new Intl.DateTimeFormat('en-US', { timeZone: mine || undefined, weekday: 'short' }).format(now);

    box.innerHTML = ZONES.filter(function(z){ return z.tz !== mine; }).map(function(z){
      var p = parts(z.tz, now), night = p.h < 7 || p.h >= 20;
      return '<div class="cf-clk' + (night ? ' night' : '') + '" title="' + z.label + (z.sub ? ' (' + z.sub + ')' : '') + ': ' + p.day + ' ' + p.time + ' ' + p.zone + '">' + face(p.h, p.m) +
        '<div class="ct"><span class="cl">' + z.label + '</span><span class="cv">' + p.time.replace(' ', ' ') + (p.day !== today ? ' ' + p.day : '') + '<span class="cz">' + p.zone + '</span></span></div></div>';
    }).join('') + '<button class="cf-clk-me" title="Change where you are">' + (get() ? 'you: ' + (ZONES.filter(function(z){ return z.id === get(); })[0] || { label: 'local' }).label : 'set your city') + '</button>';
    box.querySelector('.cf-clk-me').onclick = function(){ ask(true); };
  }

  function ask(again){
    if (document.getElementById('cfTzDlg')) return;

    if (document.getElementById('cfNameDlg')) { setTimeout(function(){ ask(again); }, 600); return; }
    var cur = get() || guess();
    var d = document.createElement('div'); d.id = 'cfTzDlg';
    d.setAttribute('style', 'position:fixed;inset:0;z-index:99998;display:flex;align-items:center;justify-content:center;background:rgba(7,13,24,.45);backdrop-filter:blur(4px);font-family:var(--sans,system-ui,sans-serif)');
    d.innerHTML = '<form style="background:var(--card,#F7F9FC);color:var(--ink,#0E1A2E);border-radius:14px;padding:22px;width:min(380px,calc(100vw - 32px));box-shadow:0 20px 60px rgba(0,0,0,.25)">' +
      '<div style="font-size:17px;font-weight:600;margin-bottom:6px">Where are you?</div><div style="font-size:13px;opacity:.7;margin-bottom:12px">The bar shows the time for the rest of the team: West Coast, New York, London and the back office. Your own city is left out.</div>' +
      CHOICES.map(function(c){ return '<label style="display:flex;gap:9px;align-items:center;padding:7px 4px;font-size:14px;cursor:pointer"><input type="radio" name="tz" value="' + c[0] + '"' + (c[0] === cur ? ' checked' : '') + '>' + c[1] + '</label>'; }).join('') +
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px">' + (again ? '<button type="button" data-x style="padding:8px 14px;border-radius:9px;border:1px solid var(--line-2,rgba(14,26,46,.2));background:transparent;color:inherit;font:inherit;cursor:pointer">Cancel</button>' : '') +
      '<button style="padding:8px 16px;border-radius:9px;border:0;background:var(--accent,#1D4E89);color:#fff;font:inherit;font-weight:600;cursor:pointer">Continue</button></div></form>';
    d.querySelector('form').onsubmit = function(e){ e.preventDefault(); var v = (d.querySelector('input[name=tz]:checked') || {}).value; if (!v) return; set(v); d.remove(); draw(); };
    var x = d.querySelector('[data-x]'); if (x) x.onclick = function(){ d.remove(); };
    document.body.appendChild(d);
  }

  function boot(){
    var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    var row = document.querySelector('.brand-row'); if (!row) return;
    box = document.createElement('div'); box.className = 'cf-clocks'; box.setAttribute('aria-label', 'Team clocks'); row.appendChild(box);
    draw(); setInterval(draw, 10000);
    document.addEventListener('visibilitychange', function(){ if (!document.hidden) draw(); });
    if (!get() && !new URLSearchParams(location.search).get('version')) ask(false);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.CFClocks = { draw: draw, ask: ask, zones: ZONES };
})();
