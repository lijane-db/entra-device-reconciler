# Contributing

Use synthetic inventory data only. Keep the offline/no-write boundary.

1. Change shared reconciliation logic in src/core.js.
2. Add focused regression tests in tests/core.test.js.
3. Run node --test tests/core.test.js.
4. Rebuild the standalone HTML with node build.js.
5. Run the optional browser tests after changing import/export or UI behavior.
6. Document changes to matching semantics and data contracts.

Never correlate Entra objectId with Intune azureADDeviceId; never promote
name-only candidates or serial numbers to confirmed identity links.
Unknown activity must remain unknown. Report source limitations explicitly.
