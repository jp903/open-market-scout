// SPDX-License-Identifier: AGPL-3.0-only
export const PAYMENT_LINK = "https://buy.stripe.com/test_4gM7sL90YcSQ9j1e9H0Jq02";
export const PAYMENT_MODE = "test";
export const TEST_MODE_LABEL = "Test mode, no real charges yet";
export const CONTACT_EMAIL = "jp@msascoutai.com";
export const PRODUCT_NAME = "Open Market Scout";
export const VERSION = "0.1.0";

export const DISCLAIMER =
  "Open Market Scout shows model output and historical data for general information only. It is not investment, tax, or legal advice and not a prediction of any home's value. Figures can be revised or wrong; check the source files.";

export const ATTR_ZILLOW = "Data Provided by Zillow Group";
export const ATTR_REALTOR = "Realtor.com® Economic Research";
export const REALTOR_URL = "https://www.realtor.com/research/data/";
export const ATTR_FOOTER =
  "Data Provided by Zillow Group · Realtor.com® Economic Research (https://www.realtor.com/research/data/) · FHFA · U.S. Census Bureau · BEA · BLS · Freddie Mac PMMS via FRED";

export const TAX_INS_RATE = 0.011; // labeled assumption: annual property tax + insurance as share of value
export const LTV = 0.8; // labeled assumption
export const TERM_YEARS = 30; // labeled assumption

export interface SourceInfo {
  id: string;
  name: string;
  license: string;
  tier: "free" | "paid-ok";
  url: string;
}

export const SOURCE_LICENSE: Record<string, SourceInfo> = {
  zillow: { id: "zillow", name: "Zillow Research (ZHVI, ZORI)", license: "Zillow Terms of Use; attribution 'Data Provided by Zillow Group'; free tier only", tier: "free", url: "https://www.zillow.com/research/data/" },
  realtor: { id: "realtor", name: "Realtor.com Economic Research data library", license: "Attribution 'Realtor.com® Economic Research'; free tier only", tier: "free", url: REALTOR_URL },
  fhfa: { id: "fhfa", name: "FHFA House Price Index (all-transactions, metro)", license: "U.S. government work, public domain", tier: "paid-ok", url: "https://www.fhfa.gov/data/hpi/datasets" },
  acs: { id: "acs", name: "Census ACS 1-year, B19013 median household income", license: "U.S. government work, public domain", tier: "paid-ok", url: "https://www.census.gov/programs-surveys/acs" },
  bea: { id: "bea", name: "BEA CAINC1 per-capita personal income (county, aggregated to CBSA)", license: "U.S. government work, public domain", tier: "paid-ok", url: "https://www.bea.gov/data/income-saving/personal-income-county-metro-and-other-areas" },
  bls: { id: "bls", name: "BLS Local Area Unemployment Statistics (metro)", license: "U.S. government work, public domain", tier: "paid-ok", url: "https://www.bls.gov/lau/" },
  census_pop: { id: "census_pop", name: "Census Population Estimates, CBSA totals 2020-2024", license: "U.S. government work, public domain", tier: "paid-ok", url: "https://www.census.gov/data/datasets/time-series/demo/popest/2020s-total-metro-and-micro-statistical-areas.html" },
  delineation: { id: "delineation", name: "Census/OMB CBSA delineation, July 2023", license: "U.S. government work, public domain", tier: "paid-ok", url: "https://www.census.gov/geographies/reference-files/time-series/demo/metro-micro/delineation-files.html" },
  pmms: { id: "pmms", name: "Freddie Mac PMMS 30-yr rate via FRED (MORTGAGE30US)", license: "Freddie Mac; attribution 'Freddie Mac PMMS via FRED'", tier: "paid-ok", url: "https://fred.stlouisfed.org/series/MORTGAGE30US" },
};
