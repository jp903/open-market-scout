# Data licenses

The AGPL-3.0-only license covers the code only. Each dataset keeps its owner's terms.

| Source | Terms | How it is used here |
|---|---|---|
| Zillow Research (ZHVI, ZORI) | Zillow Terms of Use. Derived displays need "Data Provided by Zillow Group", no Zillow logo, no implied relationship. The research CSVs are not expressly named as Aggregate Data, so commercial use is unresolved. | Free static site and free MCP tools only. Never in paid responses. Raw CSVs never committed. |
| Realtor.com® Economic Research data library | Attribute "Realtor.com® Economic Research" with a link to https://www.realtor.com/research/data/. No published license; series are restated monthly. | Free tier only. Never in paid responses. |
| FHFA house price index | U.S. government work, public domain | Free and paid |
| Census ACS 1-year, population estimates, CBSA delineations | Public domain | Free and paid |
| BEA CAINC1 personal income (county, summed to CBSA) | Public domain | Free and paid |
| BLS Local Area Unemployment Statistics | Public domain | Free and paid |
| Freddie Mac PMMS via FRED (MORTGAGE30US) | Freddie Mac permits use with attribution; FRED notes third-party copyright | Free and paid, attributed |

Rules enforced by `npm run check:license`: `data/raw/` and `data/paid/` are never tracked; every page and JSON with Zillow or Realtor.com-derived figures carries its attribution; no paid response field comes from a Zillow or Realtor.com source.

Before charging for anything that touches Zillow or Realtor.com data, ask each in writing.
