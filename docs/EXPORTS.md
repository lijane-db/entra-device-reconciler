# CSV export guide

Exports must belong to the same tenant and comparable scopes, with nearby export times. The application cannot verify completeness or tenant identity. Keep object IDs in the export; do not substitute hostname or serial number for an object ID.

## Entra and Intune with Microsoft Graph PowerShell

These optional examples require Microsoft Graph PowerShell modules already installed and appropriate read permissions/consent. They have not been executed against a real tenant during development. The browser application does not require these modules or a connection.

Run from a dedicated folder and choose new output filenames to avoid overwriting existing inventories.

```powershell
Connect-MgGraph -Scopes 'Device.Read.All','DeviceManagementManagedDevices.Read.All'

$EntraExport = Get-MgDevice -All -Property Id,DisplayName,DeviceId,ApproximateLastSignInDateTime,AccountEnabled,OnPremisesSecurityIdentifier,OperatingSystem,TrustType
$EntraExport | Select-Object Id,DisplayName,DeviceId,
    @{Name='ApproximateLastSignInDateTime';Expression={if ($_.ApproximateLastSignInDateTime) {$_.ApproximateLastSignInDateTime.ToUniversalTime().ToString('o')}}},
    AccountEnabled,OnPremisesSecurityIdentifier,OperatingSystem,TrustType |
    Export-Csv -LiteralPath '.\entra-export.csv' -NoTypeInformation -Encoding UTF8

$IntuneExport = Get-MgDeviceManagementManagedDevice -All -Property Id,DeviceName,AzureAdDeviceId,LastSyncDateTime,SerialNumber,OperatingSystem,ComplianceState
$IntuneExport | Select-Object Id,DeviceName,AzureAdDeviceId,
    @{Name='LastSyncDateTime';Expression={if ($_.LastSyncDateTime) {$_.LastSyncDateTime.ToUniversalTime().ToString('o')}}},
    SerialNumber,OperatingSystem,ComplianceState |
    Export-Csv -LiteralPath '.\intune-export.csv' -NoTypeInformation -Encoding UTF8
```

Entra `id` is the directory Object ID. Entra `deviceId` is the registration identifier used for correlation with Intune `azureADDeviceId`. Intune `id` identifies a managedDevice object. Keep all three concepts separate.

Entra activity is approximate. Intune `lastSyncDateTime` is a different signal: last successful synchronization reported in that export.

## Optional Active Directory export

Requires the ActiveDirectory module/RSAT already available and suitable directory read access. Add an appropriate `-SearchBase` if needed. Multi-domain collection requires your own collection process.

```powershell
Get-ADComputer -Filter * -Properties SID,LastLogonDate,Enabled,OperatingSystem |
    Select-Object ObjectGUID,Name,SID,
        @{Name='LastLogonUtc';Expression={if ($_.LastLogonDate) {$_.LastLogonDate.ToUniversalTime().ToString('o')}}},
        Enabled,OperatingSystem |
    Export-Csv -LiteralPath '.\ad-export.csv' -NoTypeInformation -Encoding UTF8
```

AD `LastLogonDate` is also approximate, not an exact last sign-in audit. `ObjectGUID` is the AD source object identifier. The tool uses AD `SID` to correlate with Entra `onPremisesSecurityIdentifier`; AD ObjectGUID is not an Entra deviceId.

## Import checks

- Inspect **Column mapping** for each source, especially Object ID and Entra Device ID.
- An object GUID is required and must be unique within its source.
- Unknown or duplicate CSV headers and inconsistent row widths are rejected.
- Missing optional fields remain visible as coverage limitations.
- Only ISO 8601 timestamps with timezone or date-only UTC values are interpreted. Convert local display dates before importing.
- Windows-1252/ANSI files should be re-exported as UTF-8. UTF-16 requires a BOM.
- Use the reference date that matches the exports rather than a much later review date.
- An absent counterpart means absent from your supplied files, not necessarily absent from the tenant.

The `examples/` folder contains synthetic files you can import directly. Never publish your own tenant inventories alongside these examples.
