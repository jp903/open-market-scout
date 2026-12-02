# BACKTEST — 12-month (4-quarter) house-price model

Target: log change in the FHFA all-transactions HPI over the next four quarters, per metro with CBSA-level FHFA data, BEA income and BLS unemployment.
Features: growth_4q, growth_12q_annualized, income_overvaluation, unemployment_change_1y, mortgage_rate_change_1y. Ridge regression (lambda 10) on standardized features. Expanding-window walk-forward: for each test year 2012-2025, fit only on origins whose four-quarter outcome was known before that year began, then predict every origin quarter in the year. Out-of-sample observations: 20897.
Baseline ("naive"): the trailing four-quarter growth carried forward.

| Forecaster | MAE (log) | RMSE (log) | Correlation | Sign hit rate |
|---|---|---|---|---|
| Ridge model | 0.0357 | 0.0518 | 0.348 | 0.896 |
| Naive trailing 4q | 0.0376 | 0.0547 | 0.422 | 0.874 |

**Verdict:** The model has a lower average error than the trailing-growth baseline but a LOWER correlation with realized outcomes. Treat it as a modest improvement in level accuracy, not a better ranking of metros.

80% interval = point estimate plus the 10th/90th percentile of out-of-sample residuals by size bucket: large (1M+ people) q10 -0.0357, q90 0.0756 (n=2915); other q10 -0.0475, q90 0.0676 (n=17982).

| Year | Obs | Model MAE | Baseline MAE | Lower error |
|---|---|---|---|---|
| 2012 | 1520 | 0.0291 | 0.0373 | model |
| 2013 | 1520 | 0.0274 | 0.0274 | model |
| 2014 | 1520 | 0.0254 | 0.0279 | model |
| 2015 | 1520 | 0.0231 | 0.0202 | baseline |
| 2016 | 1520 | 0.0219 | 0.0210 | baseline |
| 2017 | 1520 | 0.0203 | 0.0208 | model |
| 2018 | 1520 | 0.0177 | 0.0212 | model |
| 2019 | 1520 | 0.0191 | 0.0164 | baseline |
| 2020 | 1520 | 0.0961 | 0.0760 | baseline |
| 2021 | 1519 | 0.0633 | 0.0650 | model |
| 2022 | 1519 | 0.0670 | 0.0981 | model |
| 2023 | 1519 | 0.0373 | 0.0355 | baseline |
| 2024 | 1520 | 0.0258 | 0.0297 | model |
| 2025 | 1140 | 0.0244 | 0.0271 | model |

## Caveats
- Observations overlap in time and across neighboring metros, so effective sample size is smaller than the count shown.
- The sign hit rate is high mostly because house prices rose in most years; it is not evidence of skill by itself.
- Not in the model yet: building permits (not fetched), population (only 2020+ history), vacancy. The 80% range is empirical and can be wrong in unusual years.
- FHFA publishes New York, Los Angeles, Chicago, Dallas and similar split metros only by division. Those metros use a derived hpi_method "division-weighted" index (population-weighted chain-link of division growth rates), so their forecasts rest on a constructed series, not an FHFA-published CBSA series. Their backtest observations are included in the statistics above.
- This is a model estimate, not a prediction of any home's value.
