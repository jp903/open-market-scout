# TIEOUT_REPORT

Independent Python (stdlib) read of `data/raw` vs `site/data/metros.json`. Rows are 1-based file line numbers.

| Metro | Metric | Raw file | Row | Column | Raw value | Published | Result |
|---|---|---|---|---|---|---|---|
| New York-Newark-Jersey City, NY-NJ | ZHVI latest | zillow_metro_zhvi_mid_sa_month.csv | 3 | 2026-10-31 | 730097.7690483932 | 730098 | OK |
| New York-Newark-Jersey City, NY-NJ | ZHVI YoY (computed raw/raw-12m - 1) | zillow_metro_zhvi_mid_sa_month.csv | 3 | 2026-10-31 / 2025-10-31 | 0.047346486309377545 | 0.0473 | OK |
| New York-Newark-Jersey City, NY-NJ | Active listings | realtor_inventory_metro_history.csv | 2 | active_listing_count | 40320.0 | 40320 | OK |
| New York-Newark-Jersey City, NY-NJ | Median DOM | realtor_inventory_metro_history.csv | 2 | median_days_on_market | 53.0 | 53 | OK |
| New York-Newark-Jersey City, NY-NJ | Price-reduced share | realtor_inventory_metro_history.csv | 2 | price_reduced_share | 0.1259 | 0.1259 | OK |
| New York-Newark-Jersey City, NY-NJ | ACS median HH income 2024 | acs1_2024_b19013.dat | 2872 | B19013_E001 | 99852.0 | 99852 | OK |
| New York-Newark-Jersey City, NY-NJ | division weight (pop 2561540 / 19940274 = 0.128461); FHFA division 29484 latest | census_cbsa_est2024_alldata.csv row 1033 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 42228 | POPESTIMATE2024 / index | 463.7 | (input) | OK |
| New York-Newark-Jersey City, NY-NJ | division weight (pop 2928347 / 19940274 = 0.146856); FHFA division 35004 latest | census_cbsa_est2024_alldata.csv row 1038 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 54027 | POPESTIMATE2024 / index | 519.45 | (input) | OK |
| New York-Newark-Jersey City, NY-NJ | division weight (pop 2277892 / 19940274 = 0.114236); FHFA division 35084 latest | census_cbsa_est2024_alldata.csv row 1041 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 54234 | POPESTIMATE2024 / index | 407.47 | (input) | OK |
| New York-Newark-Jersey City, NY-NJ | division weight (pop 12172495 / 19940274 = 0.610448); FHFA division 35614 latest | census_cbsa_est2024_alldata.csv row 1047 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 54855 | POPESTIMATE2024 / index | 451.83 | (input) | OK |
| New York-Newark-Jersey City, NY-NJ | FHFA HPI latest, division-weighted (2026Q3; base 100 at 1995Q1) | fhfa_hpi_at_metro.csv (division rows) + census_cbsa_est2024_alldata.csv | see divisions above | index | 457.60344552853456 | 457.6 | OK |
| Los Angeles-Long Beach-Anaheim, CA | ZHVI latest | zillow_metro_zhvi_mid_sa_month.csv | 4 | 2026-10-31 | 948751.1014343019 | 948751 | OK |
| Los Angeles-Long Beach-Anaheim, CA | ZHVI YoY (computed raw/raw-12m - 1) | zillow_metro_zhvi_mid_sa_month.csv | 4 | 2026-10-31 / 2025-10-31 | 0.011026464980902428 | 0.011 | OK |
| Los Angeles-Long Beach-Anaheim, CA | Active listings | realtor_inventory_metro_history.csv | 3 | active_listing_count | 20250.0 | 20250 | OK |
| Los Angeles-Long Beach-Anaheim, CA | Median DOM | realtor_inventory_metro_history.csv | 3 | median_days_on_market | 57.0 | 57 | OK |
| Los Angeles-Long Beach-Anaheim, CA | Price-reduced share | realtor_inventory_metro_history.csv | 3 | price_reduced_share | 0.1747 | 0.1747 | OK |
| Los Angeles-Long Beach-Anaheim, CA | ACS median HH income 2024 | acs1_2024_b19013.dat | 2812 | B19013_E001 | 96405.0 | 96405 | OK |
| Los Angeles-Long Beach-Anaheim, CA | division weight (pop 3170435 / 12927614 = 0.245245); FHFA division 11244 latest | census_cbsa_est2024_alldata.csv row 863 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 2691 | POPESTIMATE2024 / index | 581.77 | (input) | OK |
| Los Angeles-Long Beach-Anaheim, CA | division weight (pop 9757179 / 12927614 = 0.754755); FHFA division 31084 latest | census_cbsa_est2024_alldata.csv row 865 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 46161 | POPESTIMATE2024 / index | 553.76 | (input) | OK |
| Los Angeles-Long Beach-Anaheim, CA | FHFA HPI latest, division-weighted (2026Q3; base 100 at 1995Q1) | fhfa_hpi_at_metro.csv (division rows) + census_cbsa_est2024_alldata.csv | see divisions above | index | 560.8512624025898 | 560.85 | OK |
| Chicago-Naperville-Elgin, IL-IN | ZHVI latest | zillow_metro_zhvi_mid_sa_month.csv | 5 | 2026-10-31 | 355724.1817883283 | 355724 | OK |
| Chicago-Naperville-Elgin, IL-IN | ZHVI YoY (computed raw/raw-12m - 1) | zillow_metro_zhvi_mid_sa_month.csv | 5 | 2026-10-31 / 2025-10-31 | 0.05064679779432257 | 0.0506 | OK |
| Chicago-Naperville-Elgin, IL-IN | Active listings | realtor_inventory_metro_history.csv | 4 | active_listing_count | 16713.0 | 16713 | OK |
| Chicago-Naperville-Elgin, IL-IN | Median DOM | realtor_inventory_metro_history.csv | 4 | median_days_on_market | 37.0 | 37 | OK |
| Chicago-Naperville-Elgin, IL-IN | Price-reduced share | realtor_inventory_metro_history.csv | 4 | price_reduced_share | 0.1761 | 0.1761 | OK |
| Chicago-Naperville-Elgin, IL-IN | ACS median HH income 2024 | acs1_2024_b19013.dat | 2619 | B19013_E001 | 90770.0 | 90770 | OK |
| Chicago-Naperville-Elgin, IL-IN | division weight (pop 7198136 / 9408576 = 0.765061); FHFA division 16984 latest | census_cbsa_est2024_alldata.csv row 296 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 14904 | POPESTIMATE2024 / index | 299.47 | (input) | OK |
| Chicago-Naperville-Elgin, IL-IN | division weight (pop 765503 / 9408576 = 0.081362); FHFA division 20994 latest | census_cbsa_est2024_alldata.csv row 302 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 22149 | POPESTIMATE2024 / index | 276.6 | (input) | OK |
| Chicago-Naperville-Elgin, IL-IN | division weight (pop 718604 / 9408576 = 0.076378); FHFA division 29404 latest | census_cbsa_est2024_alldata.csv row 306 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 41400 | POPESTIMATE2024 / index | 260.66 | (input) | OK |
| Chicago-Naperville-Elgin, IL-IN | division weight (pop 726333 / 9408576 = 0.077199); FHFA division 29414 latest | census_cbsa_est2024_alldata.csv row 308 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 41607 | POPESTIMATE2024 / index | 296.98 | (input) | OK |
| Chicago-Naperville-Elgin, IL-IN | FHFA HPI latest, division-weighted (2026Q3; base 100 at 1995Q1) | fhfa_hpi_at_metro.csv (division rows) + census_cbsa_est2024_alldata.csv | see divisions above | index | 294.44806223951474 | 294.45 | OK |
| Dallas-Fort Worth-Arlington, TX | ZHVI latest | zillow_metro_zhvi_mid_sa_month.csv | 6 | 2026-10-31 | 355153.15826572897 | 355153 | OK |
| Dallas-Fort Worth-Arlington, TX | ZHVI YoY (computed raw/raw-12m - 1) | zillow_metro_zhvi_mid_sa_month.csv | 6 | 2026-10-31 / 2025-10-31 | -0.019511343115202973 | -0.0195 | OK |
| Dallas-Fort Worth-Arlington, TX | Active listings | realtor_inventory_metro_history.csv | 5 | active_listing_count | 28952.0 | 28952 | OK |
| Dallas-Fort Worth-Arlington, TX | Median DOM | realtor_inventory_metro_history.csv | 5 | median_days_on_market | 64.0 | 64 | OK |
| Dallas-Fort Worth-Arlington, TX | Price-reduced share | realtor_inventory_metro_history.csv | 5 | price_reduced_share | 0.2638 | 0.2638 | OK |
| Dallas-Fort Worth-Arlington, TX | ACS median HH income 2024 | acs1_2024_b19013.dat | 2648 | B19013_E001 | 92733.0 | 92733 | OK |
| Dallas-Fort Worth-Arlington, TX | division weight (pop 5641795 / 8344032 = 0.676147); FHFA division 19124 latest | census_cbsa_est2024_alldata.csv row 397 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 18423 | POPESTIMATE2024 / index | 424.19 | (input) | OK |
| Dallas-Fort Worth-Arlington, TX | division weight (pop 2702237 / 8344032 = 0.323853); FHFA division 23104 latest | census_cbsa_est2024_alldata.csv row 405 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 27117 | POPESTIMATE2024 / index | 402.81 | (input) | OK |
| Dallas-Fort Worth-Arlington, TX | FHFA HPI latest, division-weighted (2026Q3; base 100 at 1995Q1) | fhfa_hpi_at_metro.csv (division rows) + census_cbsa_est2024_alldata.csv | see divisions above | index | 417.258186735907 | 417.26 | OK |
| Houston-Pasadena-The Woodlands, TX | ZHVI latest | zillow_metro_zhvi_mid_sa_month.csv | 7 | 2026-10-31 | 300544.15514033317 | 300544 | OK |
| Houston-Pasadena-The Woodlands, TX | ZHVI YoY (computed raw/raw-12m - 1) | zillow_metro_zhvi_mid_sa_month.csv | 7 | 2026-10-31 / 2025-10-31 | -0.017868440547198272 | -0.0179 | OK |
| Houston-Pasadena-The Woodlands, TX | Active listings | realtor_inventory_metro_history.csv | 6 | active_listing_count | 35620.0 | 35620 | OK |
| Houston-Pasadena-The Woodlands, TX | Median DOM | realtor_inventory_metro_history.csv | 6 | median_days_on_market | 57.0 | 57 | OK |
| Houston-Pasadena-The Woodlands, TX | Price-reduced share | realtor_inventory_metro_history.csv | 6 | price_reduced_share | 0.2033 | 0.2033 | OK |
| Houston-Pasadena-The Woodlands, TX | ACS median HH income 2024 | acs1_2024_b19013.dat | 2744 | B19013_E001 | 81417.0 | 81417 | OK |
| Houston-Pasadena-The Woodlands, TX | FHFA HPI latest (2026Q3) | fhfa_hpi_at_metro.csv | 34362 | index | 412.1 | 412.1 | OK |
| Atlanta-Sandy Springs-Roswell, GA | ZHVI latest | zillow_metro_zhvi_mid_sa_month.csv | 11 | 2026-10-31 | 372926.8280034791 | 372927 | OK |
| Atlanta-Sandy Springs-Roswell, GA | ZHVI YoY (computed raw/raw-12m - 1) | zillow_metro_zhvi_mid_sa_month.csv | 11 | 2026-10-31 / 2025-10-31 | -0.015888677029682552 | -0.0159 | OK |
| Atlanta-Sandy Springs-Roswell, GA | Active listings | realtor_inventory_metro_history.csv | 9 | active_listing_count | 30005.0 | 30005 | OK |
| Atlanta-Sandy Springs-Roswell, GA | Median DOM | realtor_inventory_metro_history.csv | 9 | median_days_on_market | 61.0 | 61 | OK |
| Atlanta-Sandy Springs-Roswell, GA | Price-reduced share | realtor_inventory_metro_history.csv | 9 | price_reduced_share | 0.239 | 0.239 | OK |
| Atlanta-Sandy Springs-Roswell, GA | ACS median HH income 2024 | acs1_2024_b19013.dat | 2560 | B19013_E001 | 92344.0 | 92344 | OK |
| Atlanta-Sandy Springs-Roswell, GA | division weight (pop 4991637 / 6411149 = 0.778587); FHFA division 12054 latest | census_cbsa_est2024_alldata.csv row 68 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 4347 | POPESTIMATE2024 / index | 376.48 | (input) | OK |
| Atlanta-Sandy Springs-Roswell, GA | division weight (pop 1419512 / 6411149 = 0.221413); FHFA division 31924 latest | census_cbsa_est2024_alldata.csv row 93 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 48231 | POPESTIMATE2024 / index | 399.32 | (input) | OK |
| Atlanta-Sandy Springs-Roswell, GA | FHFA HPI latest, division-weighted (2026Q3; base 100 at 1995Q1) | fhfa_hpi_at_metro.csv (division rows) + census_cbsa_est2024_alldata.csv | see divisions above | index | 381.57188827054324 | 381.57 | OK |
| Miami, OK | ZHVI latest | zillow_metro_zhvi_mid_sa_month.csv | 789 | 2026-10-31 | 141549.46704686037 | 141549 | OK |
| Miami, OK | ZHVI YoY (computed raw/raw-12m - 1) | zillow_metro_zhvi_mid_sa_month.csv | 789 | 2026-10-31 / 2025-10-31 | 0.061078210208875605 | 0.0611 | OK |
| Miami, OK | Active listings | realtor_inventory_metro_history.csv | 827 | active_listing_count | 117.0 | 117 | OK |
| Miami, OK | Median DOM | realtor_inventory_metro_history.csv | 827 | median_days_on_market | 79.0 | 79 | OK |
| Miami, OK | Price-reduced share | realtor_inventory_metro_history.csv | 827 | price_reduced_share | 0.1531 | 0.1531 | OK |
| Miami, OK | ACS median HH income 2024 | acs1_2024_b19013.dat | absent | B19013_E001 | None | None | OK |
| Miami, OK | FHFA HPI latest (no CBSA-level row and no division fallback) | fhfa_hpi_at_metro.csv | absent | index | None | None | OK |
| Phoenix-Mesa-Chandler, AZ | ZHVI latest | zillow_metro_zhvi_mid_sa_month.csv | 13 | 2026-10-31 | 438867.2095579835 | 438867 | OK |
| Phoenix-Mesa-Chandler, AZ | ZHVI YoY (computed raw/raw-12m - 1) | zillow_metro_zhvi_mid_sa_month.csv | 13 | 2026-10-31 / 2025-10-31 | -0.01104926741828427 | -0.011 | OK |
| Phoenix-Mesa-Chandler, AZ | Active listings | realtor_inventory_metro_history.csv | 11 | active_listing_count | 20646.0 | 20646 | OK |
| Phoenix-Mesa-Chandler, AZ | Median DOM | realtor_inventory_metro_history.csv | 11 | median_days_on_market | 59.0 | 59 | OK |
| Phoenix-Mesa-Chandler, AZ | Price-reduced share | realtor_inventory_metro_history.csv | 11 | price_reduced_share | 0.2946 | 0.2946 | OK |
| Phoenix-Mesa-Chandler, AZ | ACS median HH income 2024 | acs1_2024_b19013.dat | 2902 | B19013_E001 | 90133.0 | 90133 | OK |
| Phoenix-Mesa-Chandler, AZ | FHFA HPI latest (2026Q3) | fhfa_hpi_at_metro.csv | 59409 | index | 510.25 | 510.25 | OK |
| Austin, MN | ZHVI latest | zillow_metro_zhvi_mid_sa_month.csv | 681 | 2026-10-31 | 199711.21271882628 | 199711 | OK |
| Austin, MN | ZHVI YoY (computed raw/raw-12m - 1) | zillow_metro_zhvi_mid_sa_month.csv | 681 | 2026-10-31 / 2025-10-31 | 0.020557108485628195 | 0.0206 | OK |
| Austin, MN | Active listings | realtor_inventory_metro_history.csv | 715 | active_listing_count | 134.0 | 134 | OK |
| Austin, MN | Median DOM | realtor_inventory_metro_history.csv | 715 | median_days_on_market | 45.0 | 45 | OK |
| Austin, MN | Price-reduced share | realtor_inventory_metro_history.csv | 715 | price_reduced_share | 0.2332 | 0.2332 | OK |
| Austin, MN | ACS median HH income 2024 | acs1_2024_b19013.dat | absent | B19013_E001 | None | None | OK |
| Austin, MN | FHFA HPI latest (no CBSA-level row and no division fallback) | fhfa_hpi_at_metro.csv | absent | index | None | None | OK |
| Nashville-Davidson--Murfreesboro--Franklin, TN | ZHVI latest | zillow_metro_zhvi_mid_sa_month.csv | 38 | 2026-10-31 | 446521.0501159874 | 446521 | OK |
| Nashville-Davidson--Murfreesboro--Franklin, TN | ZHVI YoY (computed raw/raw-12m - 1) | zillow_metro_zhvi_mid_sa_month.csv | 38 | 2026-10-31 / 2025-10-31 | -0.006009801788730673 | -0.006 | OK |
| Nashville-Davidson--Murfreesboro--Franklin, TN | Active listings | realtor_inventory_metro_history.csv | 36 | active_listing_count | 12145.0 | 12145 | OK |
| Nashville-Davidson--Murfreesboro--Franklin, TN | Median DOM | realtor_inventory_metro_history.csv | 36 | median_days_on_market | 63.0 | 63 | OK |
| Nashville-Davidson--Murfreesboro--Franklin, TN | Price-reduced share | realtor_inventory_metro_history.csv | 36 | price_reduced_share | 0.2144 | 0.2144 | OK |
| Nashville-Davidson--Murfreesboro--Franklin, TN | ACS median HH income 2024 | acs1_2024_b19013.dat | 2866 | B19013_E001 | 88800.0 | 88800 | OK |
| Nashville-Davidson--Murfreesboro--Franklin, TN | FHFA HPI latest (2026Q3) | fhfa_hpi_at_metro.csv | 53820 | index | 484.68 | 484.68 | OK |
| Tampa-St. Petersburg-Clearwater, FL | ZHVI latest | zillow_metro_zhvi_mid_sa_month.csv | 20 | 2026-10-31 | 356169.82360722864 | 356170 | OK |
| Tampa-St. Petersburg-Clearwater, FL | ZHVI YoY (computed raw/raw-12m - 1) | zillow_metro_zhvi_mid_sa_month.csv | 20 | 2026-10-31 / 2025-10-31 | -0.005791198279401777 | -0.0058 | OK |
| Tampa-St. Petersburg-Clearwater, FL | Active listings | realtor_inventory_metro_history.csv | 18 | active_listing_count | 18190.0 | 18190 | OK |
| Tampa-St. Petersburg-Clearwater, FL | Median DOM | realtor_inventory_metro_history.csv | 18 | median_days_on_market | 77.0 | 77 | OK |
| Tampa-St. Petersburg-Clearwater, FL | Price-reduced share | realtor_inventory_metro_history.csv | 18 | price_reduced_share | 0.2586 | 0.2586 | OK |
| Tampa-St. Petersburg-Clearwater, FL | ACS median HH income 2024 | acs1_2024_b19013.dat | 3010 | B19013_E001 | 78275.0 | 78275 | OK |
| Tampa-St. Petersburg-Clearwater, FL | division weight (pop 965870 / 3424560 = 0.282042); FHFA division 41304 latest | census_cbsa_est2024_alldata.csv row 1424 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 66447 | POPESTIMATE2024 / index | 590.15 | (input) | OK |
| Tampa-St. Petersburg-Clearwater, FL | division weight (pop 2458690 / 3424560 = 0.717958); FHFA division 45294 latest | census_cbsa_est2024_alldata.csv row 1426 (POPESTIMATE2024); fhfa_hpi_at_metro.csv | 75348 | POPESTIMATE2024 / index | 510.92 | (input) | OK |
| Tampa-St. Petersburg-Clearwater, FL | FHFA HPI latest, division-weighted (2026Q3; base 100 at 1995Q1) | fhfa_hpi_at_metro.csv (division rows) + census_cbsa_est2024_alldata.csv | see divisions above | index | 532.6889391922824 | 532.69 | OK |
| Columbus, OH | ZHVI latest | zillow_metro_zhvi_mid_sa_month.csv | 34 | 2026-10-31 | 325824.29848631326 | 325824 | OK |
| Columbus, OH | ZHVI YoY (computed raw/raw-12m - 1) | zillow_metro_zhvi_mid_sa_month.csv | 34 | 2026-10-31 / 2025-10-31 | 0.012359968694735102 | 0.0124 | OK |
| Columbus, OH | Active listings | realtor_inventory_metro_history.csv | 34 | active_listing_count | 5113.0 | 5113 | OK |
| Columbus, OH | Median DOM | realtor_inventory_metro_history.csv | 34 | median_days_on_market | 50.0 | 50 | OK |
| Columbus, OH | Price-reduced share | realtor_inventory_metro_history.csv | 34 | price_reduced_share | 0.2759 | 0.2759 | OK |
| Columbus, OH | ACS median HH income 2024 | acs1_2024_b19013.dat | 2637 | B19013_E001 | 82938.0 | 82938 | OK |
| Columbus, OH | FHFA HPI latest (2026Q3) | fhfa_hpi_at_metro.csv | 17595 | index | 352.56 | 352.56 | OK |

Checks: 84; mismatches: 0; metros: 12.

Note: FHFA publishes New York, Los Angeles, Chicago, Dallas, Miami and similar split metros only by metropolitan division. For those, `hpi_method` is `division-weighted`: the tie-out re-reads the division rows (fhfa_hpi_at_metro.csv, MSAD rows) and each division's POPESTIMATE2024 (census_cbsa_est2024_alldata.csv, LSAD Metropolitan Division), recomputes I(t) = I(t-1) * (1 + sum_i w_i * (h_i(t)/h_i(t-1) - 1)) with w_i = pop_i / sum(pop), base 100 at the first common quarter on or after 1995Q1, and compares the latest value with the published one (tolerance 0.006).
