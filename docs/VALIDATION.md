# Validation — version 1.0.1

Date: 14 December 2026.

## Environment

Linux x64, Node.js 24.24.0, Python 3.12 with Playwright, Chromium headless 158.0.8127.0. Browser application opened in file mode without a web server. Synthetic inventories only.

## Results

41 JavaScript engine/CLI/build tests passed; 23 browser checks passed. No JavaScript errors or automatic external HTTP(S) requests were observed in the tested UI path.

## Checks

- Engine and CLI tests cover CSV parsing, column mapping, GUID/SID correlation, ambiguous identifiers, name-only candidates, source coverage, unknown/future dates, activity thresholds, serial placeholders, HTML escaping, spreadsheet formula prefixes, evidence bounds and CLI output protection.
- A 10,000-object synthetic reconciliation is checked against a 10-second budget. This is not a performance guarantee for all devices or real inventories.
- Build tests verify deterministic output, embedded branding and consistency of the browser and CLI report engines.
- Browser tests cover English UI and company logo, demonstration, search, details, ambiguity filter, downloads, mobile overflow, invalid settings, custom column mapping, injection handling, UTF-16 import and 120-object pagination.
- No JavaScript errors or automatic external HTTP(S) requests are expected in the tested application path.

Reproduce JavaScript checks with `npm test` and the browser build with `npm run build`. Optional browser checks: `python tests/browser_test.py` after installing Playwright and Chromium. Set `BROWSER_EXECUTABLE` for a custom Chromium path.

## Expected synthetic demo

Reference: `2026-12-14`; thresholds: 30/90/30 days.

| Counter | Value |
|---|---:|
| Source objects | 21 |
| Matched source objects | 7 |
| Ambiguous source objects | 6 |
| Objects to review | 10 |
| Stale activity | 4 |
| Unknown activity | 2 |
| Objects involved in an activity gap | 4 |

Counters refer to source objects, not physical devices, and some findings overlap.

## Not validated here

Real tenant CSVs and their particular column names; export PowerShell commands on a real tenant or AD; Windows Edge/Firefox acceptance; assistive technology; physical printing; measured performance at the full 50,000-object analysis ceiling.

Use the source evidence and perform a device lifecycle review before changing any objects. This tool provides no automated cleanup decision.
