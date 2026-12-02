# SPDX-License-Identifier: AGPL-3.0-only
# Independent verification: reads data/raw directly (stdlib only) and compares with site/data/metros.json.
# Writes TIEOUT_REPORT.md. Exit 1 on any mismatch.
import csv, json, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = os.path.join(ROOT, "data", "raw")
NAMES = ["New York", "Los Angeles", "Chicago", "Dallas", "Houston", "Atlanta", "Miami", "Phoenix", "Austin", "Nashville", "Tampa", "Columbus, OH"]

metros = json.load(open(os.path.join(ROOT, "site/data/metros.json"), encoding="utf8"))["metros"]

def read(name, enc="utf8"):
    with open(os.path.join(RAW, name), newline="", encoding=enc) as f:
        return list(csv.reader(f))

z = read("zillow_metro_zhvi_mid_sa_month.csv")
zh = z[0]
rt = read("realtor_inventory_metro_history.csv")
rh = rt[0]
fh = read("fhfa_hpi_at_metro.csv")
census = read("census_cbsa_est2024_alldata.csv", "latin1")
ch = census[0]
divs_by_cbsa = {}
for i, r in enumerate(census, 1):
    if i > 1 and r[ch.index("LSAD")] == "Metropolitan Division":
        divs_by_cbsa.setdefault(r[0], []).append((i, r[ch.index("MDIV")], float(r[ch.index("POPESTIMATE2024")])))

def fhfa_series(code):
    s = {}
    for i, r in enumerate(fh, 1):
        if len(r) > 4 and r[1] == code and num(r[4]) is not None:
            s[int(r[2]) * 4 + int(r[3]) - 1] = (i, float(r[4]))
    return s

def division_weighted(cbsa):
    """Independent re-implementation: pop-weighted chain-link of division quarterly growth, base 100 at first common quarter >= 1995Q1."""
    divs = divs_by_cbsa[cbsa]
    tot = sum(d[2] for d in divs)
    ser = [fhfa_series(d[1]) for d in divs]
    common = sorted(t for t in ser[0] if t >= 1995 * 4 and all(t in s for s in ser))
    t = common[0]
    idx = 100.0
    while all((t + 1) in s and t in s for s in ser):
        g = sum((d[2] / tot) * (s[t + 1][1] / s[t][1] - 1) for d, s in zip(divs, ser))
        idx *= 1 + g
        t += 1
    return divs, ser, t, idx, (t - 4 if all(t - 4 in s for s in ser) else None), common[0]

acs = {}
for y in (2024,):
    with open(os.path.join(RAW, f"acs1_{y}_b19013.dat"), encoding="utf8") as f:
        for i, line in enumerate(f, 1):
            if line.startswith("310M700US"):
                p = line.rstrip("\n").split("|")
                acs[p[0][9:]] = (i, p[1])

def num(s):
    try:
        return float(s)
    except Exception:
        return None

lines, bad, n_checked = [], 0, 0
def rec(metro, metric, fname, row, col, raw, pub, tol=0.0):
    global bad, n_checked
    if raw is None and pub is None:
        ok = True
    elif raw is None or pub is None:
        ok = False
    else:
        ok = abs(raw - pub) <= tol
    n_checked += 1
    if not ok:
        bad += 1
    lines.append(f"| {metro} | {metric} | {fname} | {row} | {col} | {raw} | {pub} | {'OK' if ok else 'MISMATCH'} |")

for n in NAMES:
    m = next((x for x in metros if x["name"].startswith(n)), None)
    if not m:
        bad += 1; lines.append(f"| {n} | not in metros.json | | | | | | MISMATCH |"); continue
    nm = m["name"]
    # Zillow: row by RegionName, latest non-empty column
    zi = next(i for i, r in enumerate(z) if len(r) > 3 and r[2] == m["zillow_region"] and r[3] == "msa")
    zr = z[zi]
    last = max(j for j in range(5, len(zr)) if zr[j] != "")
    v, v12 = num(zr[last]), num(zr[last - 12])
    rec(nm, "ZHVI latest", "zillow_metro_zhvi_mid_sa_month.csv", zi + 1, zh[last], v, m["zhvi"], 0.51)
    rec(nm, "ZHVI YoY (computed raw/raw-12m - 1)", "zillow_metro_zhvi_mid_sa_month.csv", zi + 1, f"{zh[last]} / {zh[last-12]}", v / v12 - 1, m["zhvi_yoy"], 0.00006)
    # Realtor: latest month for cbsa
    cand = [(i, r) for i, r in enumerate(rt) if i > 0 and r[1] == m["cbsa"]]
    ri, rr = max(cand, key=lambda t: t[1][0])
    rec(nm, "Active listings", "realtor_inventory_metro_history.csv", ri + 1, rh[7], num(rr[7]), m["active_listings"])
    rec(nm, "Median DOM", "realtor_inventory_metro_history.csv", ri + 1, rh[10], num(rr[10]), m["dom"])
    rec(nm, "Price-reduced share", "realtor_inventory_metro_history.csv", ri + 1, rh[25], num(rr[25]), m["price_reduced_share"])
    # ACS
    a = acs.get(m["cbsa"])
    rec(nm, "ACS median HH income 2024", "acs1_2024_b19013.dat", a[0] if a else "absent", "B19013_E001", num(a[1]) if a else None, m["income_acs"])
    # FHFA: CBSA-coded rows only
    rows = [(i, r) for i, r in enumerate(fh) if len(r) > 4 and r[1] == m["cbsa"] and num(r[4]) is not None]
    if m.get("hpi_method") == "division-weighted":
        divs, ser, tl, idx, _, t0 = division_weighted(m["cbsa"])
        tot = sum(d[2] for d in divs)
        for d, s in zip(divs, ser):
            lines.append(f"| {nm} | division weight (pop {int(d[2])} / {int(tot)} = {d[2]/tot:.6f}); FHFA division {d[1]} latest | census_cbsa_est2024_alldata.csv row {d[0]} (POPESTIMATE2024); fhfa_hpi_at_metro.csv | {s[tl][0]} | POPESTIMATE2024 / index | {s[tl][1]} | (input) | OK |")
        rec(nm, f"FHFA HPI latest, division-weighted ({tl // 4}Q{tl % 4 + 1}; base 100 at {t0 // 4}Q{t0 % 4 + 1})", "fhfa_hpi_at_metro.csv (division rows) + census_cbsa_est2024_alldata.csv", "see divisions above", "index", idx, m["hpi_latest"], 0.006)
    elif rows:
        fi, fr = max(rows, key=lambda t: (int(t[1][2]), int(t[1][3])))
        rec(nm, f"FHFA HPI latest ({fr[2]}Q{fr[3]})", "fhfa_hpi_at_metro.csv", fi + 1, "index", num(fr[4]), m["hpi_latest"])
    else:
        rec(nm, "FHFA HPI latest (no CBSA-level row and no division fallback)", "fhfa_hpi_at_metro.csv", "absent", "index", None, m["hpi_latest"])

hdr = ["# TIEOUT_REPORT", "", "Independent Python (stdlib) read of `data/raw` vs `site/data/metros.json`. Rows are 1-based file line numbers.",
       "", "| Metro | Metric | Raw file | Row | Column | Raw value | Published | Result |", "|---|---|---|---|---|---|---|---|"]
tail = ["", f"Checks: {n_checked}; mismatches: {bad}; metros: {len(NAMES)}.", "",
        "Note: FHFA publishes New York, Los Angeles, Chicago, Dallas, Miami and similar split metros only by metropolitan division. For those, `hpi_method` is `division-weighted`: the tie-out re-reads the division rows (fhfa_hpi_at_metro.csv, MSAD rows) and each division's POPESTIMATE2024 (census_cbsa_est2024_alldata.csv, LSAD Metropolitan Division), recomputes I(t) = I(t-1) * (1 + sum_i w_i * (h_i(t)/h_i(t-1) - 1)) with w_i = pop_i / sum(pop), base 100 at the first common quarter on or after 1995Q1, and compares the latest value with the published one (tolerance 0.006)."]
open(os.path.join(ROOT, "TIEOUT_REPORT.md"), "w", encoding="utf8").write("\n".join(hdr + lines + tail) + "\n")
print(f"tieout: {n_checked} checks, {bad} mismatches")
sys.exit(1 if bad else 0)
