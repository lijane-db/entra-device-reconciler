<p align="left"><img src="assets/lijane-consulting-logo.png" alt="Lijane Consulting" width="260"></p>

# Entra Device Reconciler

Offline CSV reconciliation for Microsoft Entra ID, Microsoft Intune and Active Directory device inventories.

Identify exact identifier links, ambiguous records, name-only candidates and activity differences. Inspect the source identifiers and matching evidence before making changes.

**Version 1.0.1 · English interface and reports · No runtime dependencies for the browser application**

## Quick start

1. Download and extract the release ZIP, or clone this repository.
2. Open **`dist/Entra_Device_Reconciler.html`** in a recent Edge, Chrome or Firefox browser.
3. Click **Load demo** to try the included synthetic inventories.
4. Import your own Entra and/or Intune CSV exports. Active Directory is optional.
5. Review **Column mapping**, set the reference date and thresholds, then click **Analyze exports**.
6. Inspect object details and export an HTML report, filtered CSV or complete JSON analysis.

No web server, administrator rights, Node.js or Microsoft account connection is needed to use the HTML application. Download the HTML and open it locally: GitHub's file viewer displays source code rather than running the application.

## Features

- Exact Entra `deviceId` ↔ Intune `azureADDeviceId` matching.
- Optional Entra `onPremisesSecurityIdentifier` ↔ AD `SID` matching.
- Ambiguity flags when multiple source objects share a correlation identifier.
- Separate, unconfirmed name-only candidates; names never merge identities.
- Duplicate names within a source and shared serial numbers.
- Recent, aging, stale and unknown observed activity, with configurable thresholds.
- Recent Entra activity combined with an older Intune synchronization timestamp.
- Editable column mapping, search, filters, evidence details and pagination.
- Standalone English HTML reports, filtered CSV and full JSON export.
- Optional dependency-free Node.js CLI using the same reconciliation engine.

The tool reads exports only. It does not connect to your tenant, disable or delete devices, select an object to retain, or prove that two records refer to one physical device.

## Required exports and identifiers

Use files from the **same tenant**, captured at similar times and covering comparable scopes. The application cannot verify tenant membership or export completeness.

| Source | Required object ID | Correlation fields | Recommended activity field |
|---|---|---|---|
| Entra ID | Graph `id` / Object ID | `deviceId`; optional `onPremisesSecurityIdentifier` | `approximateLastSignInDateTime` |
| Intune | Graph managedDevice `id` | `azureADDeviceId` | `lastSyncDateTime` |
| Active Directory | `ObjectGUID` | `SID` | `LastLogonUtc` (converted to ISO 8601) |

**Entra Object ID and Device ID are different identifiers.** Intune `azureADDeviceId` correlates with Entra `deviceId`, not Entra `id`. AD `ObjectGUID` does not correlate with the cloud Device ID.

At least one Entra or Intune export is required. Each source row needs a valid, nonzero, unique object GUID. A repeated source object ID blocks import; separate objects sharing the same correlation identifier are retained and flagged as ambiguous.

The files in `examples/` contain synthetic records and expected column names. Other column names can be mapped manually. See [Export guide](docs/EXPORTS.md) for read-only PowerShell examples and field details.

### CSV and date formats

- UTF-8, or UTF-16 with BOM; comma, semicolon or tab delimiter.
- Quoted fields, embedded delimiters and multiline cells are supported.
- Dates use ISO 8601 with timezone, such as `2026-12-14T09:00:00Z`, or `YYYY-MM-DD` interpreted as UTC.
- Ambiguous local dates are not interpreted. Invalid, missing, pre-2000 sentinel or excessively future activity dates remain unknown.
- The browser reference date is midnight UTC; the CLI also accepts full ISO timestamps. Ages are whole elapsed days.

## Reading the results

| Result | Meaning |
|---|---|
| Identifier match | Source objects share the expected correlation identifier. |
| Ambiguous identifiers | Multiple objects share an identifier; check enrollment and lifecycle. |
| Name-only candidate | Objects in different sources have the same normalized name; no confirmed identifier link. |
| No identifier match | No counterpart is present in the supplied export scope, or the correlation field is unavailable. |
| Other source not provided | The complementary inventory was not supplied. |
| Unknown activity | An activity timestamp is missing or unusable; inactivity is not established. |

Counters refer to **source objects**, not physical devices. An Entra/Intune pair counts as two matched objects. Findings can overlap.

Entra activity is approximate and can update with a substantial delay. A stale record or old synchronization timestamp is a review signal, not a deletion recommendation. Confirm absence/leave, special-purpose devices, re-enrollment and current management state.

Defaults: recent activity ≤ 30 days; stale activity ≥ 90 days; Intune sync alert > 30 days when the linked Entra object has recent activity. Review priorities are reading order, not vulnerability ratings.

**Filtered CSV** follows the current table filters. The HTML report and JSON contain the complete analysis. The exported HTML is static and includes the company logo, source coverage and matching evidence.

## CLI

Node.js **20 or later** is required only for the CLI, build and JavaScript tests. There are no npm dependencies; `npm install` is not necessary.

```sh
node cli.js --entra examples/entra.csv --intune examples/intune.csv --ad examples/ad.csv --reference 2026-12-14 --out results-demo
```

Outputs: `report.html`, `analysis.json`, `objects.csv`. The output directory must not already exist. Exit code 0 means success; 2 means invalid input or output failure. Findings do not change the exit code.

Optional arguments:

```sh
node cli.js --help
node cli.js --entra entra.csv --intune intune.csv --recent-days 30 --stale-days 90 --sync-days 30 --mapping examples/mapping.example.json --out results-custom
```

## Build and test

```sh
npm test
npm run build
npm run demo
```

Equivalent dependency-free commands:

```sh
node --test tests/core.test.js
node build.js
```

`build.js` combines the HTML template, CSS, shared engine, browser application, synthetic examples and PNG logo into one offline file. Edit files under `src/`, `examples/` and `assets/`, then rebuild; do not edit `dist/` directly.

Optional browser tests require Python, Playwright and a Chromium installation:

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser_test.py
```

Set `BROWSER_EXECUTABLE` if using a custom Chromium path. Browser tests are development tools and are not dependencies of the application. See [Validation](docs/VALIDATION.md) for the actual verification scope and [Architecture](docs/ARCHITECTURE.md) for the data contract.

## Repository layout

```text
assets/          Company logo used by browser builds and CLI reports
src/             HTML template, CSS, shared engine and browser application
examples/        Synthetic inventories and mapping example
dist/            Built standalone application and synthetic demo reports
tests/          Engine, CLI, build and optional browser tests
docs/           Export guide, architecture, validation and publishing notes
build.js         Standalone HTML builder
cli.js           Optional Node.js command-line interface
```

## Privacy and limits

Files are processed locally. The application has no telemetry, browser storage, CDN or automatic external calls. External company links open on explicit click. Normalization excludes unmapped CSV values from results, although the original CSV remains in page memory while loaded.

Exports contain internal identifiers and asset details; they are not anonymized. Imported text is escaped in HTML. CSV values that could be interpreted as spreadsheet formulas are prefixed with an apostrophe; JSON preserves the selected source values.

Limits: 25 MiB per CSV, up to 100,000 parsed rows per source, **50,000 objects total** for analysis. Groups exceeding 250 identical nonempty correlation/name/usable-serial values are rejected explicitly. Evidence lists are capped at 20 identifier links and 20 name candidates per object; total counts remain in JSON. Reduce the scope for a complete review of larger groups.

No real-tenant validation or Windows Edge acceptance has been performed here. Synthetic tests cover the engine and Chromium file-mode UI. Windows, actual exports and tenant-specific column mappings require your own acceptance check.

## License and maintenance

MIT license for the code. Lijane Consulting names and logo remain the property of their respective owner; the code license does not grant trademark rights. See [LICENSE](LICENSE), [NOTICE](NOTICE), [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

Created by [Lijane Consulting](https://lijaneconsulting.com/), Digital Workplace and endpoint management expertise. Independent project, not affiliated with Microsoft.

Technical references: [Microsoft Graph device](https://learn.microsoft.com/en-us/graph/api/resources/device), [managedDevice](https://learn.microsoft.com/en-us/graph/api/resources/intune-devices-manageddevice), [stale device guidance](https://learn.microsoft.com/en-us/entra/identity/devices/manage-stale-devices).
