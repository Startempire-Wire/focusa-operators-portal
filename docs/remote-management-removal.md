# Remote Management Software Inspection and Removal

## Inspection findings

The machine contained three remote management/control products:

- MSP360 RMM Agent 2.4.0
- MSP360 Connect 4.3
- TeamViewer 13.1.3629

MSP360 executables were validly signed by `MSPBytes Corp`. The RMM agent maintained an outbound TLS connection to MSP360 infrastructure and communicated with domains including:

- `rm.mspbackups.com`
- `connect.mspbackups.com`
- `connect.ra.msp360.com`
- `auth.services.mspbackups.com`
- `settings.services.mspbackups.com`

Local MSP360 logs also showed a recurring centrally managed `PowerShellTerminalCmd` group task scheduled for 1:00 AM Pacific on the 17th of applicable months. Local configuration exposed an MSP360 provider UUID but no human-readable company or tenant name. Searches for `Maximum Bit`, `MaximumBit`, and `MaxBit` across installed applications, services, registry values, certificates, scheduled tasks, and relevant configuration/log files returned no direct text match.

Conclusion: local evidence proved active MSP360 remote management but did not independently prove which MSP tenant owned it.

## Authorized removal

At the operator's direction, the following were removed using their registered elevated uninstallers:

1. MSP360 RMM Agent
2. MSP360 Connect
3. TeamViewer 13

All uninstallers returned exit code `0`.

Post-uninstall cleanup removed product-specific leftover services, scheduled tasks, binaries, and application-data directories.

## Verification

After removal:

- No matching installed-program registrations remained.
- No matching services remained.
- No matching processes remained.
- The following directories no longer existed:
  - `C:\Program Files\RMM Agent`
  - `C:\Program Files\Connect`
  - `C:\Program Files (x86)\TeamViewer`
  - `C:\ProgramData\RMM Agent`
  - `C:\ProgramData\Connect`
  - `C:\ProgramData\TeamViewer`

The local removal transcript is stored at `logs/remove-remote-msp.log` but excluded from Git.

## Antivirus decision

Trend Micro Security Agent was not removed. It is the only active antivirus registered with Windows Security Center, and no local evidence directly associated it with Maximum Bit. Removing it without first establishing replacement endpoint protection would leave the computer without active antivirus.
