// SPDX-License-Identifier: AGPL-3.0-only
// Renders BACKTEST.md from site/data/backtest.json (summary stats only).
import { readFileSync, writeFileSync } from "node:fs";

const b = JSON.parse(readFileSync("site/data/backtest.json", "utf8"));
const f = (x: number | null, d = 4) => (x === null ? "n/a" : x.toFixed(d));
const row = (n: string, s: any) => `| ${n} | ${f(s.mae)} | ${f(s.rmse)} | ${f(s.corr, 3)} | ${f(s.sign_hit_rate, 3)} |`;
const verdict = b.model_beats_naive
  ? (b.model.corr ?? 0) >= (b.naive_trailing_4q.corr ?? 0)
    ? "The model beat the trailing-growth baseline on average error and on correlation."
    : "The model has a lower average error than the trailing-growth baseline but a LOWER correlation with realized outcomes. Treat it as a modest improvement in level accuracy, not a better ranking of metros."
  : "The model did NOT beat the trailing-growth baseline on average error.";
const years = b.by_year.map((y: any) => `| ${y.year} | ${y.n} | ${f(y.model_mae)} | ${f(y.naive_mae)} | ${y.model_mae < y.naive_mae ? "model" : "baseline"} |`);
writeFileSync("BACKTEST.md", `# BACKTEST — 12-month (4-quarter) house-price model

Target: log change in the FHFA all-transactions HPI over the next four quarters, per metro with CBSA-level FHFA data, BEA income and BLS unemployment.
Features: ${b.features.join(", ")}. Ridge regression (lambda ${b.lambda}) on standardized features. Expanding-window walk-forward: for each test year ${b.test_years[0]}-${b.test_years[1]}, fit only on origins whose four-quarter outcome was known before that year began, then predict every origin quarter in the year. Out-of-sample observations: ${b.n_obs}.
Baseline ("naive"): the trailing four-quarter growth carried forward.

| Forecaster | MAE (log) | RMSE (log) | Correlation | Sign hit rate |
|---|---|---|---|---|
${row("Ridge model", b.model)}
${row("Naive trailing 4q", b.naive_trailing_4q)}

**Verdict:** ${verdict}

80% interval = point estimate plus the 10th/90th percentile of out-of-sample residuals by size bucket: large (1M+ people) q10 ${f(b.residual_quantiles.large.q10)}, q90 ${f(b.residual_quantiles.large.q90)} (n=${b.residual_quantiles.large.n}); other q10 ${f(b.residual_quantiles.other.q10)}, q90 ${f(b.residual_quantiles.other.q90)} (n=${b.residual_quantiles.other.n}).

| Year | Obs | Model MAE | Baseline MAE | Lower error |
|---|---|---|---|---|
${years.join("\n")}

## Caveats
- Observations overlap in time and across neighboring metros, so effective sample size is smaller than the count shown.
- The sign hit rate is high mostly because house prices rose in most years; it is not evidence of skill by itself.
- Not in the model yet: building permits (not fetched), population (only 2020+ history), vacancy. The 80% range is empirical and can be wrong in unusual years.
- FHFA publishes New York, Los Angeles, Chicago, Dallas and similar split metros only by division. Those metros use a derived hpi_method "division-weighted" index (population-weighted chain-link of division growth rates), so their forecasts rest on a constructed series, not an FHFA-published CBSA series. Their backtest observations are included in the statistics above.
- This is a model estimate, not a prediction of any home's value.
`);
console.log("wrote BACKTEST.md");
