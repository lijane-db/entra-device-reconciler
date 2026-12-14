# Architecture and data contract

`src/core.js` is the shared dependency-free engine (browser global `EDR` / CommonJS).
`src/app.js` handles file import, field mapping, state invalidation, filtering, details and downloads.
`src/index.html` / `src/style.css` are application sources. `node build.js` creates one standalone HTML with inline sources and synthetic demonstration CSVs. No runtime network requests.
`cli.js` normalizes local files through exactly the same engine and writes a static report, CSV and JSON.

## Pipeline

1. Strict CSV parse (BOM, delimiter inference or sep declaration, quotes, widths, headers, limits).
2. Mapping against explicit source-specific canonical fields.
3. Normalize GUID, SID, boolean, ISO activity date. Unknown/invalid optional values create issues, never fabricated identifiers or dates. Required/duplicate source object IDs fail import.
4. Index normalized records by correlation ID, SID, name and usable serial.
5. Preserve every source object; annotate cross-source identifier relationships and separate name-only candidates.
6. Detect ambiguous identifier groups and annotate findings; classify activity against a fixed reference.
7. Derive counters, export normalized result.

The engine does not mutate imported inputs. Analysis is deterministic for the same imports/options on the same runtime; no random IDs or wall-clock timestamps when a reference is supplied. String display sorting uses JavaScript localeCompare; ordering can vary with runtime locale, identity and classifications do not.

## Analysis JSON schema version 1.0.0

Top level:
- `schemaVersion`, `toolVersion`, `reference` (UTC ISO string).
- `options`: recentDays, staleDays, syncDays (integers).
- `sources`: supplied source keys only; fileName, count, mapping, missingFields, issues.
- `summary`: object-based counters (not physical-machine counts).
- `records`: independent normalized source objects, sorted for review.

Record:
- `key`: `${source}:${objectId}`; source-specific GUID object ID (not the correlation ID).
- `source`: entra/intune/ad, `row`: 1-based data record ordinal, excluding CSV header. Multiline records do not correspond to physical line numbers.
- `name`, `deviceId`, `sid`, `serial`, `lastActivity` normalized; `activityRaw` preserves original selected date text.
- `enabled` true/false/null; `os`, `joinType`, `compliance` are source context, not inferred.
- `matchStatus`: MATCHED/AMBIGUOUS/NAME_ONLY/UNLINKED/SOURCE_NOT_PROVIDED. Entra/Intune status concerns their mutual deviceId relationship; AD status concerns SID relationship to Entra. AD ambiguity can additionally appear as a finding on an otherwise matched Entra/Intune object.
- `activityStatus`: RECENT/AGING/STALE/UNKNOWN; `ageDays` null if unclassifiable.
- `priority`: high/review/info = review order, not a vulnerability rating.
- `findings`: code/severity/message/recordKey.
- `links` and `candidates`: target key/method/evidence. DEVICE_ID and SID are exact export relationships; NAME_ONLY is not a confirmed relationship. Lists capped at 20 evidence items of each kind; `linkCount` / `candidateCount` preserve full counts.

A source not supplied is distinct from a supplied zero-row source. A source may lack optional columns and remains explicitly limited. Missing counterpart findings are scoped to these exports. Tenant identity and completeness are user assertions, not verified claims.

No inference of which identity is newest/current, no removal recommendations, no serial/name union-find merge, no matching of AD GUID against cloud IDs. Recent matching identifiers remain relationships in the exports, not a physical-device attestation.

## Security boundaries

Source objects are rendered through textContent or HTML escaping; no eval or dynamic imported markup. CSP denies connections; the application needs inline scripts/styles for file-mode portability. No localStorage, IndexedDB, cookies or uploaded analytics. Original CSV rows exist in memory while loaded; normalization only retains mapped fields. Reports contain internal identifiers and are not anonymized.

The static report contains no scripts. CSV output neutralizes spreadsheet formula prefixes; JSON keeps original selected values. Library and browser downloads are explicit user actions. No imported value is converted into a clickable link or executable command.
