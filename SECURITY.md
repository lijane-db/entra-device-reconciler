# Security and privacy

Offline analysis only. No Microsoft authentication, tenant writes, retirement,
removal, network scanning or automatic requests. Imported inventory files and
result files can identify devices and internal resources; handle them as internal
inventory data. There is no anonymization or encrypted local storage layer.

Do not submit real inventory files or private tenant details in public issues.
For a vulnerability, reproduce with synthetic data and contact the maintainer
through the contact details on https://lijaneconsulting.com/.

CSV inputs are untrusted. Strict parsing and bounded analysis reject malformed
input and unusually large duplicate groups. HTML uses escaping/textContent;
spreadsheet exports neutralize formula prefixes. JSON is the source of truth.
This tool does not evaluate arbitrary imported code or commands.
