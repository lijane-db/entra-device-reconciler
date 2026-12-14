# Publishing this package on GitHub

Suggested repository name: `entra-device-reconciler`.

Suggested description:

> Offline CSV reconciliation for Microsoft Entra ID, Intune and Active Directory device inventories. Identifier links, ambiguity checks, activity review and HTML reports.

Suggested topics: `entra-id`, `intune`, `active-directory`, `device-management`, `csv`, `offline`, `digital-workplace`.

## Prepare the repository

1. Extract the archive and use the contents of `Entra_Device_Reconciler/` as the repository root.
2. Review the MIT license, company branding and documentation.
3. Run `npm test` and `npm run build`; check `dist/Entra_Device_Reconciler.html` locally.
4. Commit the sources, logo, examples, documentation, tests and built HTML. Keep all real inventory data and generated private reports out of the repository.
5. Create the GitHub repository under the desired account and push the reviewed files using your usual workflow. No repository URL is hard-coded into the application.

No GitHub repository, tag or release has been created by preparing this ZIP.

## Release 1.0.1

Suggested tag: `v1.0.1`.

Suggested title: `Entra Device Reconciler 1.0.1`.

Suggested release notes:

- English interface, validation messages, findings and exported reports.
- Official Lijane Consulting logo embedded in the offline application and reports.
- Removed promotional interface copy.
- Source build, CLI, examples, regression tests and documentation included.

Attach `dist/Entra_Device_Reconciler.html` for users who only need the application. Optionally attach the full ZIP for sources and examples. GitHub's normal file view does not execute HTML; users should download it and open it locally.

The `SHA256SUMS.txt` file lists packaged content hashes. Regenerate it when preparing a modified release.
