// SPDX-License-Identifier: AGPL-3.0-only
// Plain JS, no dependencies, no network except same-origin JSON under ./data/.
const pct = (v, d = 1) => (v === null || v === undefined ? "–" : (v * 100).toFixed(d) + "%");
const spct = (v, d = 1) => (v === null || v === undefined ? "–" : (v >= 0 ? "+" : "") + (v * 100).toFixed(d) + "%");
const money = (v) => (v === null || v === undefined ? "–" : "$" + Math.round(v).toLocaleString("en-US"));
const int = (v) => (v === null || v === undefined ? "–" : Math.round(v).toLocaleString("en-US"));
const fix = (v, d = 1) => (v === null || v === undefined ? "–" : Number(v).toFixed(d));
const el = (tag, attrs = {}, text) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; return e; };

async function getJson(p) { const r = await fetch(p); if (!r.ok) throw new Error(p + " " + r.status); return r.json(); }

const COLS = [
  ["name", "Metro", (m) => m.name, (m) => m.name.toLowerCase()],
  ["zhvi", "Home value", (m) => money(m.zhvi), (m) => m.zhvi],
  ["zhvi_yoy", "1-yr change", (m) => spct(m.zhvi_yoy), (m) => m.zhvi_yoy],
  ["overval_income", "Value vs income history", (m) => spct(m.overval_income), (m) => m.overval_income],
  ["inventory_vs_2017_19", "Listings vs 2017-19", (m) => spct(m.inventory_vs_2017_19, 0), (m) => m.inventory_vs_2017_19],
  ["dom", "Days on market", (m) => int(m.dom), (m) => m.dom],
  ["price_reduced_share", "Price cuts", (m) => pct(m.price_reduced_share), (m) => m.price_reduced_share],
  ["payment_to_income", "Payment / income", (m) => pct(m.payment_to_income, 0), (m) => m.payment_to_income],
  ["score", "Score", (m) => fix(m.score, 0), (m) => m.score],
  ["growth_score", "Growth", (m) => fix(m.growth_score, 0), (m) => m.growth_score],
];

async function indexPage() {
  const data = await getJson("data/metros.json");
  const all = data.metros;
  document.getElementById("asof").textContent = `${all.length} metros · mortgage rate ${data.meta.mortgage_rate.latest.value}% (${data.meta.mortgage_rate.latest.date}, Freddie Mac PMMS via FRED)`;
  const q = document.getElementById("q"), minpop = document.getElementById("minpop"), type = document.getElementById("type");
  const thead = document.querySelector("thead tr"), tbody = document.querySelector("tbody");
  let sortKey = "pop", dir = -1;
  COLS.forEach(([key, label]) => { const th = el("th", { scope: "col" }, label); th.addEventListener("click", () => { dir = sortKey === key ? -dir : (key === "name" ? 1 : -1); sortKey = key; render(); }); th.dataset.key = key; thead.appendChild(th); });
  function render() {
    const s = q.value.trim().toLowerCase(), mp = Number(minpop.value), ty = type.value;
    const col = COLS.find((c) => c[0] === sortKey);
    const val = (m) => (col ? col[3](m) : m.pop);
    let rows = all.filter((m) => (!s || m.name.toLowerCase().includes(s)) && (m.pop ?? 0) >= mp && (!ty || m.type === ty));
    rows.sort((a, b) => { const x = val(a), y = val(b); if (x === null || x === undefined) return 1; if (y === null || y === undefined) return -1; return x < y ? -dir : x > y ? dir : 0; });
    thead.querySelectorAll("th").forEach((th) => th.setAttribute("aria-sort", th.dataset.key === sortKey ? (dir > 0 ? "ascending" : "descending") : "none"));
    tbody.replaceChildren(...rows.slice(0, 400).map((m) => {
      const tr = el("tr");
      COLS.forEach(([key, , f]) => { const td = el("td"); if (key === "name") td.appendChild(el("a", { href: "metro.html?cbsa=" + m.cbsa }, f(m))); else td.textContent = f(m); tr.appendChild(td); });
      return tr;
    }));
    document.getElementById("count").textContent = `${rows.length} metros shown`;
  }
  [q, minpop, type].forEach((e) => e.addEventListener("input", render));
  render();
}

function chart(title, months, values, fmt) {
  const pts = months.map((m, i) => [i, values[i]]).filter((p) => p[1] !== null && p[1] !== undefined);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "chart"); svg.setAttribute("viewBox", "0 0 400 180"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", title);
  const t = document.createElementNS(svg.namespaceURI, "text"); t.setAttribute("x", "8"); t.setAttribute("y", "16"); t.textContent = title; svg.appendChild(t);
  if (pts.length < 2) { const n = document.createElementNS(svg.namespaceURI, "text"); n.setAttribute("x", "8"); n.setAttribute("y", "90"); n.textContent = "Not enough data"; svg.appendChild(n); return svg; }
  const ys = pts.map((p) => p[1]), lo = Math.min(...ys), hi = Math.max(...ys), n = months.length - 1;
  const X = (i) => 8 + (i / n) * 384, Y = (v) => 160 - ((v - lo) / (hi - lo || 1)) * 125;
  const p = document.createElementNS(svg.namespaceURI, "path");
  p.setAttribute("class", "line"); p.setAttribute("d", pts.map((q, k) => (k ? "L" : "M") + X(q[0]).toFixed(1) + " " + Y(q[1]).toFixed(1)).join(" ")); svg.appendChild(p);
  [[8, "start", months[pts[0][0]] + " " + fmt(pts[0][1])], [392, "end", months[pts[pts.length - 1][0]] + " " + fmt(pts[pts.length - 1][1])]].forEach(([x, a, s]) => { const l = document.createElementNS(svg.namespaceURI, "text"); l.setAttribute("x", x); l.setAttribute("y", "176"); l.setAttribute("text-anchor", a); l.textContent = s; svg.appendChild(l); });
  return svg;
}

async function metroPage() {
  const code = new URLSearchParams(location.search).get("cbsa");
  const data = await getJson("data/metros.json");
  const m = data.metros.find((x) => x.cbsa === code);
  const root = document.getElementById("metro");
  if (!m) { root.textContent = "Metro not found. Go back to the table."; return; }
  document.title = m.name + " · Open Market Scout";
  document.getElementById("title").textContent = m.name;
  document.getElementById("sub").textContent = `${m.type === "metro" ? "Metropolitan" : "Micropolitan"} area · CBSA ${m.cbsa} · population ${int(m.pop)} · data months: home value ${m.dates.zhvi ?? "–"}, listings ${m.dates.inventory ?? "–"}`;
  const cards = [
    ["Home value (typical)", money(m.zhvi), `1-yr ${spct(m.zhvi_yoy)} · 5-yr ${spct(m.zhvi_5y)}`],
    ["Typical rent", money(m.zori), `1-yr ${spct(m.zori_yoy)}`],
    ["Value vs its income history", spct(m.overval_income), "price-to-income now vs its 2000-2024 average"],
    ["Value vs its rent history", spct(m.overval_rent), "value-to-rent now vs its average since 2015"],
    ["Price-to-income", fix(m.price_to_income, 2), `per-capita income ${money(m.income_pc_bea)}`],
    ["Active listings", int(m.active_listings), `vs 2017-19 same month ${spct(m.inventory_vs_2017_19, 0)} · 1-yr ${spct(m.active_yoy)}`],
    ["Median days on market", int(m.dom), `1-yr change ${spct(m.dom_yoy)}`],
    ["Listings with price cuts", pct(m.price_reduced_share), `vs 2017-19 ${m.price_cut_delta === null ? "–" : (m.price_cut_delta * 100).toFixed(1) + " pts"}`],
    ["Estimated monthly payment", money(m.payment), `${pct(m.payment_to_income, 0)} of median household income (assumptions on About page)`],
    ["Unemployment rate", m.unemployment === null ? "–" : m.unemployment + "%", `1-yr change ${m.unemployment_yoy_change ?? "–"} pts · ${m.dates.unemployment ?? ""}`],
    ["FHFA price index", fix(m.hpi_latest, 1), `1-yr ${spct(m.hpi_yoy)} · 5-yr ${spct(m.hpi_5y)} · ${m.dates.hpi ?? "not published for this metro"}`],
    ["Market score (0-100)", fix(m.score, 0), "ranking among metros, 50 = typical; not a forecast"],
    ["Growth score (0-100)", fix(m.growth_score, 0), `population growth 4-yr ${spct(m.pop_growth_4y)}`],
  ];
  const grid = el("div", { class: "grid" });
  for (const [k, v, d] of cards) { const c = el("div", { class: "card" }); c.append(el("div", { class: "k" }, k), el("div", { class: "v" }, v), el("div", { class: "d" }, d)); grid.appendChild(c); }
  root.appendChild(grid);
  try {
    const s = await getJson(`data/series/${m.cbsa}.json`);
    const ch = el("div", { class: "charts" });
    ch.append(chart("Home value (ZHVI)", s.months, s.zhvi, money), chart("Typical rent (ZORI)", s.months, s.zori, money), chart("Active listings", s.months, s.active_listings, int), chart("Median days on market", s.months, s.median_days_on_market, int), chart("Share of listings with price cuts", s.months, s.price_reduced_share, (v) => pct(v)), chart("Price-to-income (annual)", s.annual.years.map(String), s.annual.price_to_income, (v) => fix(v, 2)));
    root.appendChild(ch);
  } catch { root.appendChild(el("p", { class: "note" }, "History not available for this metro.")); }
}

const page = document.body.dataset.page;
if (page === "pricing" && window.OMS_CONFIG) {
  const c = window.OMS_CONFIG;
  document.getElementById("getkey").setAttribute("href", c.paymentLink);
  document.getElementById("testbanner").hidden = c.paymentMode !== "test";
  document.querySelectorAll(".contact").forEach((a) => { a.textContent = c.contactEmail; a.setAttribute("href", "mailto:" + c.contactEmail); });
}
if (page === "index") indexPage().catch((e) => { document.getElementById("count").textContent = "Could not load data: " + e.message; });
if (page === "metro") metroPage().catch((e) => { document.getElementById("metro").textContent = "Could not load data: " + e.message; });
