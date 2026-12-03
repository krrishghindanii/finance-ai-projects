// Consolidated cash flow, sample version. Everything in data.js is made up.
const D = window.DATA;
const S = D.settings;
const YEARS = [];
for (let y = S.start_year; y <= S.end_year; y++) YEARS.push(y);
const TEAM = ["Maya", "Sam", "Jordan", "Priya"];
const KEY = "cf-sample-state";

let scen = "base";
let state = load();
const charts = {};

function fresh() {
  return {
    directs: D.directs.map(r => ({ ...r, invested: +r.invested, exit_year: r.exit_year ? +r.exit_year : null,
                                    base: +r.base, bull: +r.bull, bear: +r.bear })),
    funds: D.funds.map(f => ({ fund: f.fund, paid_in: f.paid_in, distributed: f.distributed, nav: f.nav })),
    plan: { funds: [...S.plan.funds], directs: [...S.plan.directs] },
    params: { ...S.new_money },
    accrued: true,
    comments: {},
    log: [],
    me: "Maya",
    saved: null,
  };
}

function load() {
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return fresh(); }
}

function save(msg) {
  state.saved = new Date().toLocaleString();
  localStorage.setItem(KEY, JSON.stringify(state));
  if (msg) toast(msg);
  render();
}

// ---------- money formatting
const M = v => {
  const a = Math.abs(v), s = v < 0 ? "-" : "";
  if (a >= 1e6) return s + "$" + (a / 1e6).toFixed(2) + "M";
  if (a >= 1e3) return s + "$" + Math.round(a / 1e3) + "K";
  return s + "$" + Math.round(a);
};
const full = v => (v < 0 ? "(" : "") + Math.round(Math.abs(v)).toLocaleString() + (v < 0 ? ")" : "");
const pct = v => (v * 100).toFixed(1) + "%";
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function toast(t) {
  const el = $("toast");
  el.textContent = t;
  el.classList.add("on");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove("on"), 2200);
}

// ---------- the engine
// existing funds come precomputed from the Python TA model. If someone updates a
// fund's NAV on the Update page we scale its projection by the NAV change, which is
// close enough for a what-if and avoids re-running the whole model in two languages
function fundFlows() {
  const calls = Object.fromEntries(YEARS.map(y => [y, 0]));
  const dists = { ...calls };
  D.funds.forEach((f, i) => {
    const k = f.nav ? state.funds[i].nav / f.nav : 1;
    f.proj.forEach(p => { calls[p.year] += p.calls; dists[p.year] += p.dist * k; });
  });
  return { calls, dists };
}

// new commitments from the Scenarios page, same TA formulas
function newFundFlows() {
  const p = state.params, calls = Object.fromEntries(YEARS.map(y => [y, 0])), dists = { ...calls };
  state.plan.funds.forEach((c, i) => {
    if (!c) return;
    const v = YEARS[i];
    let nav = 0;
    YEARS.forEach(y => {
      if (y < v) return;
      const age = y - v + 1;
      const call = age <= p.fund_invest_period ? c / p.fund_invest_period : 0;
      const g = nav * p.fund_growth;
      const d = Math.min(1, (age / p.fund_life) ** p.fund_bow) * (nav + g);
      nav = nav + g + call - d;
      calls[y] += call;
      dists[y] += d;
    });
  });
  return { calls, dists };
}

function accruedFor(r) {
  return D.notes.filter(n => n.company === r.company)
    .reduce((a, n) => a + n.principal * n.rate * Math.max(0, (r.exit_year || +n.exit_year) - n.issued), 0);
}

function directFlows(s) {
  const out = Object.fromEntries(YEARS.map(y => [y, 0]));
  const seen = new Set();
  state.directs.forEach(r => {
    if (!r.exit_year || !(r.exit_year in out)) return;
    out[r.exit_year] += r.invested * r[s];
    // interest is paid once per company, with its exit, and not at all if the company is a zero
    if (state.accrued && r[s] > 0 && !seen.has(r.company)) {
      seen.add(r.company);
      out[r.exit_year] += accruedFor(r);
    }
  });
  const p = state.params;
  const mult = { bear: 0.5, base: 1, bull: 1.5 }[s] * p.directs_multiple;
  state.plan.directs.forEach((c, i) => {
    const y = YEARS[i] + p.directs_hold;
    if (c && y in out) out[y] += c * mult;
  });
  return out;
}

function catFlows(s) {
  const out = Object.fromEntries(YEARS.map(y => [y, 0]));
  D.catalytic.forEach(c => { if (+c.exit_year in out) out[+c.exit_year] += c.invested * c[s]; });
  return out;
}

function fiFlows(s) {
  const loss = S.loss_bps[s] / 1e4;
  return YEARS.map((y, i) => {
    let coupon = 0, principal = 0, lost = 0;
    D.fi.forEach(n => {
      if (y > +n.maturity) return;
      coupon += n.principal * Math.max(+n.floor, S.sofr_path[i] + n.spread_bps / 1e4);
      lost += n.principal * loss;
      if (y === +n.maturity) principal += +n.principal;
    });
    return { year: y, coupon, principal, loss: lost, net: coupon + principal - lost };
  });
}

function compute(s = scen) {
  const f = fundFlows(), nf = newFundFlows(), di = directFlows(s), ca = catFlows(s), fi = fiFlows(s);
  const idleRate = S.fi_return - S.loss_bps[s] / 1e4;
  let cash = S.starting_cash;
  return YEARS.map((y, i) => {
    const calls = f.calls[y] + nf.calls[y];
    const dNew = state.plan.directs[i] || 0;
    const avail = cash;
    const interest = cash * idleRate;
    const funds = f.dists[y] + nf.dists[y];
    const net = funds + di[y] + ca[y] + fi[i].net + interest - calls - dNew;
    cash += net;
    return { year: y, funds, directs: di[y] + ca[y], fi: fi[i].net + interest, calls, newDirects: dNew, net, cash, avail };
  });
}

// ---------- charts
function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }

function chart(id, cfg) {
  if (charts[id]) charts[id].destroy();
  const ink = css("--ink-3") || "#888";
  cfg.options = cfg.options || {};
  cfg.options.maintainAspectRatio = false;
  cfg.options.plugins = { legend: { display: false }, ...cfg.options.plugins };
  if (cfg.type !== "doughnut") {
    cfg.options.scales = cfg.options.scales || {};
    for (const ax of ["x", "y"]) {
      cfg.options.scales[ax] = { grid: { display: ax === "y", color: css("--line") }, ticks: { color: ink }, ...cfg.options.scales[ax] };
    }
    cfg.options.scales.y.ticks.callback = v => M(v);
  }
  charts[id] = new Chart($(id), cfg);
}

const netLabels = rows => ({
  id: "net",
  afterDatasetsDraw(c) {
    const ctx = c.ctx;
    ctx.save();
    ctx.font = "11px Inter, sans-serif";
    ctx.textAlign = "center";
    rows.forEach((r, i) => {
      const x = c.getDatasetMeta(0).data[i].x;
      const y = c.scales.y.getPixelForValue(r.funds + r.directs + r.fi);
      ctx.fillStyle = r.net < 0 ? css("--calls") : css("--ink");
      ctx.fillText(M(r.net), x, y - 6);
    });
    ctx.restore();
  },
});

// ---------- pages
function kpis(el, items) {
  $(el).innerHTML = items.map(([l, v, d, hero, color]) =>
    `<div class="kpi ${hero ? "hero" : ""}">${color ? `<i class="bar" style="background:var(${color})"></i>` : ""}
     <div class="l">${l}</div><div class="v">${v}</div>${d ? `<div class="d">${d}</div>` : ""}</div>`).join("");
}

function overview() {
  const rows = compute();
  const last = rows.at(-1);
  const tot = k => rows.reduce((a, r) => a + r[k], 0);
  const peak = rows.reduce((a, r) => (r.calls > a.calls ? r : a));
  $("ovSub").textContent = `Funds, directs, catalytic and fixed income together, ${YEARS[0]} to ${last.year}. ${scen[0].toUpperCase() + scen.slice(1)} case.`;
  kpis("ovKpis", [
    ["Cash today", M(S.starting_cash), "as of " + D.asOf, true],
    ["Cash at " + last.year, M(last.cash), "after every call and plan"],
    ["Calls still to pay", M(tot("calls")), "existing + new commitments", 0, "--calls"],
    ["Heaviest call year", peak.year, M(peak.calls) + " called"],
  ]);

  chart("ovChart", {
    type: "bar",
    data: {
      labels: YEARS,
      datasets: [
        { label: "Funds", data: rows.map(r => r.funds), backgroundColor: css("--funds"), stack: "s" },
        { label: "Directs", data: rows.map(r => r.directs), backgroundColor: css("--directs"), stack: "s" },
        { label: "Fixed income", data: rows.map(r => r.fi), backgroundColor: css("--fi"), stack: "s" },
        { label: "Calls and new money", data: rows.map(r => -(r.calls + r.newDirects)), backgroundColor: css("--calls"), stack: "s" },
      ],
    },
    plugins: [netLabels(rows)],
    options: { scales: { x: { stacked: true }, y: { stacked: true } },
               plugins: { tooltip: { callbacks: { label: c => c.dataset.label + ": " + M(c.raw) } } } },
  });

  const mix = [
    ["Funds", D.funds.reduce((a, f, i) => a + state.funds[i].paid_in, 0), "--funds"],
    ["Directs", state.directs.reduce((a, r) => a + r.invested, 0), "--directs"],
    ["Fixed income", D.fi.reduce((a, n) => a + +n.principal, 0), "--fi"],
    ["Catalytic", D.catalytic.reduce((a, c) => a + +c.invested, 0), "--ink-3"],
  ];
  const mt = mix.reduce((a, m) => a + m[1], 0);
  chart("ovMix", { type: "doughnut", data: { labels: mix.map(m => m[0]),
    datasets: [{ data: mix.map(m => m[1]), backgroundColor: mix.map(m => css(m[2])), borderWidth: 0 }] },
    options: { cutout: "68%" } });
  $("ovMixList").innerHTML = mix.map(m => `<div class="row small" style="padding:4px 0"><i class="dot" style="background:var(${m[2]})"></i>
    ${m[0]}<div class="spacer"></div><span class="mono">${M(m[1])}</span>&nbsp;<span class="muted">${pct(m[1] / mt)}</span></div>`).join("");

  const cols = [["funds", "Funds in"], ["directs", "Directs in"], ["fi", "Fixed income"], ["calls", "Capital calls", -1],
                ["newDirects", "New directs", -1], ["net", "Net cash"], ["cash", "Ending cash"]];
  let h = `<tr><th>Year</th>${cols.map(c => `<th class="n">${c[1]}</th>`).join("")}</tr>`;
  rows.forEach(r => {
    h += `<tr><td>${r.year}</td>` + cols.map(([k, , sign]) => {
      const v = r[k] * (sign || 1), key = r.year + "|" + k, n = (state.comments[key] || []).length;
      return `<td class="n click" data-c="${key}" style="${v < 0 ? "color:var(--calls)" : ""}">${full(v)}${n ? ` <sup title="${n} comment(s)">●</sup>` : ""}</td>`;
    }).join("") + "</tr>";
  });
  const t = cols.map(([k, , sign]) => k === "cash" ? last.cash : rows.reduce((a, r) => a + r[k], 0) * (sign || 1));
  h += `<tr class="total"><td><b>Total</b></td>${t.map(v => `<td class="n"><b>${full(v)}</b></td>`).join("")}</tr>`;
  $("ovTbl").innerHTML = h;
  $("ovTbl").querySelectorAll("[data-c]").forEach(td => td.onclick = () => openComments(td.dataset.c));
  if (openComments.key) openComments(openComments.key, true);
}

function openComments(key, quiet) {
  openComments.key = key;
  const [y, k] = key.split("|");
  $("cmCard").hidden = false;
  $("cmTitle").textContent = `Comments on ${y}, ${k.replace("newDirects", "new directs")}`;
  const list = state.comments[key] || [];
  $("cmList").innerHTML = list.length ? list.map(c => `<div class="doc-item"><b>${esc(c.who)} <span class="small muted">${esc(c.when)}</span></b>
      ${esc(c.text).replace(/@(\w+)/g, '<span class="chip">@$1</span>')}</div>`).join("")
    : `<p class="small muted">Nothing yet.</p>`;
  $("cmWho").innerHTML = `Posting as <select id="cmMe">${TEAM.map(t => `<option ${t === state.me ? "selected" : ""}>${t}</option>`).join("")}</select>`;
  $("cmMe").onchange = e => { state.me = e.target.value; localStorage.setItem(KEY, JSON.stringify(state)); };
  if (!quiet) $("cmCard").scrollIntoView({ behavior: "smooth", block: "center" });
}

$("cmAdd").onclick = () => {
  const t = $("cmText").value.trim();
  if (!t || !openComments.key) return;
  (state.comments[openComments.key] ||= []).push({ who: state.me, text: t, when: new Date().toLocaleString() });
  $("cmText").value = "";
  const tagged = [...t.matchAll(/@(\w+)/g)].map(m => m[1]).filter(n => TEAM.includes(n));
  save(tagged.length ? "Comment saved, tagged " + tagged.join(", ") : "Comment saved");
};

function scenarios() {
  const rows = compute();
  const presets = {
    "Current plan": S.plan,
    "Stop new commitments": { funds: YEARS.map(() => 0), directs: YEARS.map(() => 0) },
    "Lean in": { funds: YEARS.map((_, i) => (i < 5 ? 2e6 : 0)), directs: YEARS.map((_, i) => (i < 5 ? 1e6 : 0)) },
  };
  $("scPresets").innerHTML = Object.keys(presets).map(p => `<button class="pill" data-p="${p}">${p}</button>`).join("");
  $("scPresets").querySelectorAll("button").forEach(b => b.onclick = () => {
    const p = presets[b.dataset.p];
    state.plan = { funds: [...p.funds], directs: [...p.directs] };
    save("Preset applied: " + b.dataset.p);
  });

  const neg = rows.filter(r => r.cash < 0);
  kpis("scKpis", [
    ["New fund commitments", M(state.plan.funds.reduce((a, b) => a + b, 0)), "called over " + state.params.fund_invest_period + " years", 0, "--funds"],
    ["New directs", M(state.plan.directs.reduce((a, b) => a + b, 0)), "", 0, "--directs"],
    ["Cash at " + YEARS.at(-1), M(rows.at(-1).cash), "", true],
    ["Years below zero", neg.length || "None", neg.length ? neg.map(r => r.year).join(", ") : "plan is funded"],
  ]);

  let h = `<tr><th>Year</th><th class="n">Available</th><th class="n">New funds $</th><th class="n">New directs $</th></tr>`;
  rows.forEach((r, i) => {
    h += `<tr><td>${r.year}</td><td class="n">${full(r.avail)}</td>` +
      ["funds", "directs"].map(k => `<td class="n"><input class="cell-in" data-k="${k}" data-i="${i}" value="${state.plan[k][i] ? Math.round(state.plan[k][i]).toLocaleString() : ""}" placeholder="0"></td>`).join("") + "</tr>";
  });
  $("scAlloc").innerHTML = h;
  $("scAlloc").querySelectorAll("input").forEach(inp => inp.onchange = () => {
    state.plan[inp.dataset.k][+inp.dataset.i] = +inp.value.replace(/[^0-9.]/g, "") || 0;
    save();
  });

  chart("scChart", {
    type: "line",
    data: { labels: YEARS, datasets: [
      { data: rows.map(r => r.cash), borderColor: css("--net"), backgroundColor: "transparent", tension: 0.25, pointRadius: 3,
        segment: { borderColor: c => (c.p1.parsed.y < c.p0.parsed.y ? css("--calls") : css("--net")) } },
      { data: YEARS.map(() => 0), borderColor: css("--calls"), borderDash: [4, 4], pointRadius: 0, borderWidth: 1 },
    ] },
  });

  const labels = { fund_life: "Fund life (years)", fund_bow: "Bow", fund_growth: "NAV growth", fund_invest_period: "Investment period (years)",
                   directs_multiple: "Directs base multiple", directs_hold: "Directs hold (years)" };
  $("scParams").innerHTML = Object.entries(labels).map(([k, l]) => `<div class="row" style="padding:6px 0;border-top:1px solid var(--line)">
    <span>${l}</span><div class="spacer"></div><div class="field" style="width:120px"><input data-p="${k}" value="${state.params[k]}"></div></div>`).join("");
  $("scParams").querySelectorAll("input").forEach(inp => inp.onchange = () => { state.params[inp.dataset.p] = +inp.value || 0; save("Assumption updated"); });
}

function funds() {
  const f = fundFlows();
  const commit = D.funds.reduce((a, x) => a + x.commitment, 0);
  const paid = state.funds.reduce((a, x) => a + x.paid_in, 0);
  const nav = state.funds.reduce((a, x) => a + x.nav, 0);
  kpis("fuKpis", [
    ["Positions", D.funds.length, "", 0, "--funds"],
    ["Committed", M(commit), "USD at the one FX table"],
    ["Uncalled", M(commit - paid), pct(1 - paid / commit) + " of commitments"],
    ["NAV today", M(nav), "", true],
  ]);
  chart("fuChart", { type: "bar", data: { labels: YEARS, datasets: [
    { data: YEARS.map(y => f.dists[y]), backgroundColor: css("--funds"), label: "Distributions" },
    { data: YEARS.map(y => -f.calls[y]), backgroundColor: css("--calls"), label: "Calls" }] },
    options: { scales: { x: { stacked: true }, y: { stacked: true } } } });

  const q = ($("fuSearch").value || "").toLowerCase();
  let h = `<tr><th>Fund</th><th>Ccy</th><th class="n">Vintage</th><th class="n">Committed</th><th class="n">Paid in</th><th class="n">NAV</th><th class="n">Calls ahead</th><th class="n">TVPI ${YEARS.at(-1)}</th></tr>`;
  D.funds.forEach((x, i) => {
    if (q && !x.fund.toLowerCase().includes(q)) return;
    const ahead = x.proj.reduce((a, p) => a + p.calls, 0);
    h += `<tr class="click" data-i="${i}"><td>${esc(x.fund)}</td><td>${x.currency}</td><td class="n">${x.vintage}</td><td class="n">${full(x.commitment)}</td>
      <td class="n">${full(state.funds[i].paid_in)}</td><td class="n">${full(state.funds[i].nav)}</td><td class="n">${full(ahead)}</td><td class="n">${x.proj.at(-1).tvpi.toFixed(2)}x</td></tr>`;
    if (funds.open === i) {
      h += `<tr class="detail"><td colspan="8"><div class="detail-grid">
        ${[["Life", x.life], ["Bow", x.bow], ["Growth", pct(x.growth)], ["Investment period", x.invest_period], ["Distributed", full(state.funds[i].distributed)]]
          .map(([l, v]) => `<div><span>${l}</span>${v}</div>`).join("")}</div>
        <table><tr><th>Year</th><th class="n">Calls</th><th class="n">Distributions</th><th class="n">End NAV</th><th class="n">DPI</th><th class="n">TVPI</th></tr>
        ${x.proj.map(p => `<tr><td>${p.year}</td><td class="n">${full(p.calls)}</td><td class="n">${full(p.dist)}</td><td class="n">${full(p.end_nav)}</td><td class="n">${p.dpi.toFixed(2)}x</td><td class="n">${p.tvpi.toFixed(2)}x</td></tr>`).join("")}
        </table></td></tr>`;
    }
  });
  $("fuTbl").innerHTML = h;
  $("fuTbl").querySelectorAll("tr[data-i]").forEach(tr => tr.onclick = () => { funds.open = funds.open === +tr.dataset.i ? null : +tr.dataset.i; funds(); });
}

function directs() {
  const by = { bear: directFlows("bear"), base: directFlows("base"), bull: directFlows("bull") };
  const inv = state.directs.reduce((a, r) => a + r.invested, 0);
  const cos = new Set(state.directs.map(r => r.company)).size;
  const sum = s => Object.values(by[s]).reduce((a, b) => a + b, 0);
  kpis("diKpis", [
    ["Companies", cos, state.directs.length + " rounds", 0, "--directs"],
    ["Invested", M(inv), "every round counts"],
    ["Base proceeds", M(sum("base")), (sum("base") / inv).toFixed(2) + "x of invested", true],
    ["Bear / bull", M(sum("bear")) + " / " + M(sum("bull"))],
  ]);
  chart("diChart", { type: "bar", data: { labels: YEARS, datasets: ["bear", "base", "bull"].map((s, i) => ({
    label: s, data: YEARS.map(y => by[s][y]),
    backgroundColor: s === scen ? css("--directs") : `color-mix(in srgb, ${css("--directs")} ${25 + i * 10}%, transparent)` })) } });

  const q = ($("diSearch").value || "").toLowerCase();
  let h = `<tr><th>Company</th><th>Round</th><th class="n">Invested</th><th class="n">Exit year</th><th class="n">Bear</th><th class="n">Base</th><th class="n">Bull</th><th class="n">Base cash</th></tr>`;
  state.directs.forEach((r, i) => {
    if (q && !r.company.toLowerCase().includes(q)) return;
    const inp = (k, v) => `<input class="cell-in" data-i="${i}" data-k="${k}" value="${v ?? ""}" style="width:64px;text-align:right">`;
    h += `<tr><td>${esc(r.company)}</td><td>${esc(r.round)}</td><td class="n">${full(r.invested)}</td>
      <td class="n">${inp("exit_year", r.exit_year)}</td><td class="n">${inp("bear", r.bear)}</td><td class="n">${inp("base", r.base)}</td><td class="n">${inp("bull", r.bull)}</td>
      <td class="n">${r.exit_year ? full(r.invested * r.base) : '<span class="muted">no exit</span>'}</td></tr>`;
  });
  $("diTbl").innerHTML = h;
  $("diTbl").querySelectorAll("input").forEach(inp => inp.onchange = () => {
    const r = state.directs[+inp.dataset.i], k = inp.dataset.k, old = r[k];
    r[k] = inp.value === "" ? null : +inp.value;
    state.log.unshift({ when: new Date().toLocaleString(), who: state.me, text: `${r.company} ${r.round}: ${k.replace("_", " ")} ${old ?? "none"} → ${r[k] ?? "none"}` });
    save("Saved and logged");
  });

  $("diCatTbl").innerHTML = `<tr><th>Company</th><th class="n">Invested</th><th class="n">Exit</th><th class="n">Bear / base / bull</th></tr>` +
    D.catalytic.map(c => `<tr><td>${esc(c.company)}</td><td class="n">${full(c.invested)}</td><td class="n">${c.exit_year}</td><td class="n">${c.bear}x / ${c.base}x / ${c.bull}x</td></tr>`).join("");
  $("diAccrTbl").innerHTML = `<tr><th>Company</th><th>Instrument</th><th class="n">Principal</th><th class="n">Rate</th><th class="n">Accrued at exit</th></tr>` +
    D.notes.map(n => {
      const r = state.directs.find(d => d.company === n.company);
      const yrs = Math.max(0, ((r && r.exit_year) || +n.exit_year) - n.issued);
      return `<tr><td>${esc(n.company)}</td><td>${esc(n.instrument)}</td><td class="n">${full(n.principal)}</td><td class="n">${pct(+n.rate)}</td><td class="n">${full(n.principal * n.rate * yrs)}</td></tr>`;
    }).join("");
  $("diAccr").checked = state.accrued;
  $("diLog").innerHTML = state.log.length ? state.log.slice(0, 30).map(l => `<div class="doc-item"><b>${esc(l.who)} · ${esc(l.when)}</b>${esc(l.text)}</div>`).join("") : "No edits yet.";
}

function fixedIncome() {
  const fi = fiFlows(scen);
  const principal = D.fi.reduce((a, n) => a + +n.principal, 0);
  const yld = D.fi.reduce((a, n) => a + n.principal * Math.max(+n.floor, S.sofr + n.spread_bps / 1e4), 0) / principal;
  kpis("fiKpis", [
    ["Positions", D.fi.length, "", 0, "--fi"],
    ["Principal out", M(principal)],
    ["Gross yield today", pct(yld), "SOFR " + pct(S.sofr) + " + spread"],
    ["Expected loss", S.loss_bps[scen] + " bps", scen + " case", true],
  ]);
  chart("fiPlan", { type: "bar", data: { labels: YEARS, datasets: [
    { label: "Coupon", data: fi.map(r => r.coupon), backgroundColor: css("--fi"), stack: "s" },
    { label: "Principal back", data: fi.map(r => r.principal), backgroundColor: `color-mix(in srgb, ${css("--fi")} 45%, transparent)`, stack: "s" },
    { label: "Expected loss", data: fi.map(r => -r.loss), backgroundColor: css("--calls"), stack: "s" }] },
    options: { scales: { x: { stacked: true }, y: { stacked: true } } } });
  chart("fiSofr", { type: "line", data: { labels: YEARS, datasets: [{ data: S.sofr_path, borderColor: css("--fi"), tension: 0.3 }] },
    options: { scales: { y: { ticks: {} } } } });
  charts.fiSofr.options.scales.y.ticks.callback = v => pct(v);
  charts.fiSofr.update();
  $("fiTbl").innerHTML = `<tr><th>Note</th><th class="n">Principal</th><th class="n">Spread</th><th class="n">Floor</th><th class="n">Coupon today</th><th class="n">Matures</th></tr>` +
    D.fi.map(n => `<tr><td>${esc(n.note)}</td><td class="n">${full(n.principal)}</td><td class="n">${n.spread_bps} bps</td><td class="n">${pct(+n.floor)}</td>
      <td class="n">${pct(Math.max(+n.floor, S.sofr + n.spread_bps / 1e4))}</td><td class="n">${n.maturity}</td></tr>`).join("");
}

// ---------- update page: CSV in, proposed changes out
let pending = [];
function parseCsv(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/);
  const cols = head.split(",").map(s => s.trim().toLowerCase());
  return lines.map(l => Object.fromEntries(l.split(",").map((v, i) => [cols[i], v.trim()])));
}
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
function closest(name, names) {
  // cheap fuzzy match: exact, then startsWith, then shared prefix length
  const n = norm(name);
  let best = null, score = 0;
  names.forEach(x => {
    const m = norm(x);
    let s = m === n ? 1 : m.startsWith(n) || n.startsWith(m) ? 0.9 : 0;
    if (!s) { let k = 0; while (k < Math.min(m.length, n.length) && m[k] === n[k]) k++; s = k / Math.max(m.length, n.length); }
    if (s > score) { score = s; best = x; }
  });
  return { best, score };
}

function readUpdate(text) {
  const fundNames = D.funds.map(f => f.fund), coNames = [...new Set(state.directs.map(r => r.company))];
  pending = parseCsv(text).map(r => {
    const isFund = ["paid_in", "distributed", "nav"].includes(r.field);
    const { best, score } = closest(r.name, isFund ? fundNames : coNames);
    let old = null;
    if (isFund && best) old = state.funds[fundNames.indexOf(best)][r.field];
    if (!isFund && best) old = state.directs.find(d => d.company === best)[r.field];
    return { ...r, isFund, match: best, score, old, value: +r.value, take: score >= 0.88 };
  });
  let h = `<tr><th></th><th>In the file</th><th>Matched to</th><th>Field</th><th class="n">Now</th><th class="n">New</th></tr>`;
  pending.forEach((p, i) => {
    h += `<tr style="${p.score < 0.88 ? "background:color-mix(in srgb, #d0a12b 14%, transparent)" : ""}"><td><input type="checkbox" data-i="${i}" ${p.take ? "checked" : ""}></td>
      <td>${esc(p.name)}</td><td>${esc(p.match || "no match")} <span class="small muted">${Math.round(p.score * 100)}%</span></td><td>${esc(p.field)}</td>
      <td class="n">${p.old == null ? "-" : full(p.old)}</td><td class="n">${full(p.value)}</td></tr>`;
  });
  $("reviewTbl").innerHTML = h;
  $("reviewTbl").querySelectorAll("input").forEach(c => c.onchange = () => (pending[+c.dataset.i].take = c.checked));
  $("reviewCard").hidden = false;
}

$("applyBtn").onclick = () => {
  let n = 0;
  pending.filter(p => p.take && p.match).forEach(p => {
    if (p.isFund) state.funds[D.funds.findIndex(f => f.fund === p.match)][p.field] = p.value;
    else state.directs.filter(d => d.company === p.match).forEach(d => (d[p.field] = p.value));
    state.log.unshift({ when: new Date().toLocaleString(), who: state.me, text: `Update file: ${p.match} ${p.field} ${p.old} → ${p.value}` });
    n++;
  });
  $("reviewCard").hidden = true;
  save(`${n} change${n === 1 ? "" : "s"} applied`);
};
$("fileInput").onchange = e => e.target.files[0] && e.target.files[0].text().then(readUpdate);
$("drop").ondragover = e => { e.preventDefault(); $("drop").classList.add("over"); };
$("drop").ondragleave = () => $("drop").classList.remove("over");
$("drop").ondrop = e => { e.preventDefault(); $("drop").classList.remove("over"); e.dataTransfer.files[0].text().then(readUpdate); };
$("tplBtn").onclick = () => {
  const csv = "name,field,value\nNorthfield Growth 3,nav,1050000\nMeridian Ventures II,distributed,700000\nCobalt Pay,exit_year,2030\nAlder Hlth,base,2.5\n";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "sample_update.csv";
  a.click();
};
$("resetBtn").onclick = () => { const keep = state.comments; state = fresh(); state.comments = keep; save("Back to baseline, comments kept"); };

function docs() {
  const items = [
    ["Funds", "Takahashi-Alexander model per fund. Distribution rate = (age / life) ^ bow, applied to NAV plus that year's growth. Calls are not in the distribution base. Calls run over [vintage + 1, vintage + investment period]; funds 8 years or older don't call again."],
    ["Directs", "One outcome per company: a multiple of every dollar put in, all of it in the exit year. No curve. Accrued interest on notes is paid with the exit, and not at all if the company goes to zero."],
    ["Fixed income", "Coupon = max(floor, SOFR + spread) on outstanding principal. Expected loss of 250 / 125 / 75 bps a year in bear / base / bull."],
    ["Cash", "Cash not invested sits in fixed income and earns the fixed income return less expected loss. Ending cash = last year's cash + net cash."],
    ["FX", "One table converts every non-USD commitment. No per-fund overrides."],
    ["Excel", "The Download Excel button gives the current book with live formulas (python3 consolidate.py rebuilds it). The Scenarios plan lives only on the site."],
    ["Data", "Every fund, company, note, person and number here is made up."],
  ];
  $("docBody").innerHTML = items.map(([t, d]) => `<div class="doc-item"><b>${t}</b>${d}</div>`).join("");
}

// ---------- versions
$("versionsBtn").onclick = () => {
  const vs = JSON.parse(localStorage.getItem(KEY + "-versions") || "[]");
  const name = `Version ${vs.length + 1} · ${new Date().toLocaleString()}`;
  let card = $("vCard");
  if (!card) {
    card = document.createElement("div");
    card.className = "card";
    card.id = "vCard";
    card.style.marginBottom = "18px";
    document.querySelector("main").prepend(card);
  }
  card.innerHTML = `<div class="row"><h3>Versions</h3><div class="spacer"></div><button class="btn small primary" id="vSave">Save current as ${esc(name.split(" ·")[0])}</button>
    <button class="btn small ghost" id="vClose">Close</button></div>` +
    (vs.length ? vs.map((v, i) => `<div class="row doc-item"><span>${esc(v.name)}</span><div class="spacer"></div><button class="btn small" data-v="${i}">Restore</button></div>`).reverse().join("")
      : `<p class="small muted">No saved versions yet.</p>`);
  $("vSave").onclick = () => { vs.push({ name, state }); localStorage.setItem(KEY + "-versions", JSON.stringify(vs)); toast("Saved " + name); card.remove(); };
  $("vClose").onclick = () => card.remove();
  card.querySelectorAll("[data-v]").forEach(b => b.onclick = () => { state = vs[+b.dataset.v].state; card.remove(); save("Restored " + vs[+b.dataset.v].name); });
};

// ---------- wiring
$("tabs").querySelectorAll("button").forEach(b => b.onclick = () => {
  $("tabs").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("on", p.id === "p-" + b.dataset.p));
  render();
  window.scrollTo({ top: 0 });
});
$("scenarioSeg").querySelectorAll("button").forEach(b => b.onclick = () => {
  scen = b.dataset.s;
  $("scenarioSeg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
  render();
});
$("themeBtn").onclick = () => {
  const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = t;
  localStorage.setItem("cf-theme", t);
  render();
};
document.documentElement.dataset.theme = localStorage.getItem("cf-theme") || "light";
$("fuSearch").oninput = funds;
$("diSearch").oninput = directs;
$("diAccr").onchange = e => { state.accrued = e.target.checked; save(); };
$("cmText").onkeydown = e => e.key === "Enter" && $("cmAdd").click();

function render() {
  $("asofLabel").textContent = "Data as of " + D.asOf + " · sample";
  $("savedLabel").textContent = state.saved ? "Saved " + state.saved : "";
  const page = document.querySelector(".page.on").id;
  ({ "p-overview": overview, "p-scen": scenarios, "p-funds": funds, "p-directs": directs, "p-fi": fixedIncome, "p-doc": docs, "p-update": () => {} })[page]();
}
render();
