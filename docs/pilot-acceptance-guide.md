# MediaVault 1.0.0-rc.1 — Acceptance and operator runbook

This is a release candidate, not a production certification. Keep live data, credentials and evidence outside Git. Generic managed instances are local evaluation, not public SaaS.

## Operations
1. Verify extracted edition and source inventory (`node scripts/release-verify.mjs . --strict`), approved Node/FFmpeg, free space and dependencies. Preserve previous installer and verified backup. Use `npm.cmd` on Windows. Never copy generic code over internal MWA.
2. Provision approved practice tenant via `tenant -- onboard ...`, then `tenant -- start <id>`. Generic `npm start` lists organizations only. Use named roles, unique credentials and approved encrypted storage. No public access without approved hosting.
3. Review Organization, Users, Archive integrity and Rights. Reconcile only after checksum verification; unresolved consent stays restricted. Review expiry, retention, legal holds and safeguarding. Evidence stays in restricted records.
4. Stop writers before backups. Managed SQLite: `tenant -- backup <id> <new-dir>`; internal operators use protected database wrapper. Run `backup -- verify <dir>` and `acceptance:audit -- <dir>`. Encrypt using `backup:secure -- encrypt <dir> <new-dir>` with privately supplied MV_BACKUP_PASSPHRASE; remove variable afterward. Verify decryption into distinct private directory. Keep off-device encrypted copies and independent keys. Test actual restored application in new runtime, no write-back.
5. Incident: restrict access, preserve logs, notify IT/data owner, revoke sessions and rotate affected credentials. Never weaken screening or discard held files. Check ambiguous transaction outcome before retry.
6. Rollback: stop new version, retain failed runtime, assess schema/state compatibility, restore verified pre-upgrade backup into separate runtime; data owner authorizes cutover. Do not overwrite live DB or discard intervening changes.

## Candidate sequence and evidence preparation

1. Preserve the verified 0.5.8 distribution and an independently recoverable institutional backup. Confirm hosted CI for the actual RC commit (Ubuntu and Windows, Node 22 and 24). Re-run target tests on the candidate; 0.5.8 results are baseline evidence only. Internal Windows operators use a fresh dedicated `mediavault_rc1_test` PostgreSQL test database, never the live database.
2. After authorized archive reconciliation, stop writers and capture a fresh portable backup. Obtain expected asset count and byte total from an independent approved source inventory, not the backup itself. Do not copy historical totals if the archive has changed.
3. In an existing restricted directory outside all source repositories and the backup, prepare the evidence file using `npm run acceptance:prepare -- <backup> <new-private-evidence-json> <expected-assets> <expected-original-bytes>`. This audits actual bytes, binds the manifest digest, and initializes all 14 gates pending. It refuses overwrite. A successful preparation command is not a passed readiness gate. Fix inventory blockers or availability discrepancies before sign-off. Re-audit if the backup changes.
4. Obtain named human reviews with dates and restricted references, verify off-device restore, conduct approved loopback rehearsal and target workload tests, document independent security review and authorization. No deployment or rights approval is automatic. Never upload evidence or backups to GitHub.
5. For the generic release, build from the clean committed source and record commit, archive digest, CI run links and source/licensing review. Mark any GitHub release as a prerelease. Only promote a reviewed RC to stable after all applicable gates are satisfied. A private tag alone is not approval for distribution.

## Evidence gate
Copy `pilot-evidence.example.json` outside repository to restricted storage. Set actual expected positive asset and original-byte counts; calculate backup manifest digest with `(Get-FileHash "$backup\manifest.json" -Algorithm SHA256).Hash.ToLowerInvariant()`. For each reviewed gate set status `passed`, actual UTC reviewedOn (YYYY-MM-DD) and a non-sensitive internal evidence reference. Keep unresolved gates pending.

| Gate | Required evidence |
|---|---|
| windowsRegression | Target regression logs |
| liveDatabase | Dedicated live DB integration and restart |
| browserAcceptance | Target browser and role/visual acceptance |
| actualRecovery | Independent actual archive restore, sign-in and hashes |
| encryptedOffDeviceBackup | Verified encrypted off-device copy and recovery |
| credentialRotation | Exposed credentials rotated and roles reviewed |
| rightsAndMetadataReview | Actual human review and approved restriction plan for unresolved records |
| safeguardingAndRetention | Documented retention, withdrawal, hold procedures |
| deploymentAndScanner | Approved host, TLS, network, scanner detection/readiness |
| securityAssessment | Independent review, blocking findings closed |
| representativeLoad | Realistic concurrent load, disk, DB and intake |
| staffTraining | Completed role-specific training and owner acceptance |
| ipAndLicensing | Written source, brand, model/dependency ownership review |
| institutionalAuthorization | Accountable IT, safeguarding and program/data-owner approval |

`npm run acceptance:gate -- <verified-backup-directory> <private-evidence-json>` returns exit 0 for eligible-for-human-signoff, 2 for outstanding gates, 1 for invalid input/integrity error. Checks manifest digest, real offline archive bytes, count/bytes, availability flags, version and gate references/dates. It cannot verify human attestations or legal validity, live DB or target deployment. Pending metadata and consent remain visible and are never auto-approved. No signed authorization or certification is generated.

## Release engineering
Review clean generic ZIP before importing into develop. Preserve Git history, ignore rules and dependency lockfile. Run `npm ci`, `npm run test:product`, `npm run benchmark:catalog`; review staged source and scan for secrets. Push develop and review Windows/Ubuntu CI before merging to main. A changing Git checkout differs from the original ZIP checksum inventory.

`npm run release:build -- <new-directory-outside-repository>` exports only reviewed committed generic blobs, recalculates inventory including lockfile and records source commit. Requires clean Git tree, matching edition/lockfile, exact reviewed manifest paths plus lockfile. Rejects unexpected files, symlinks and sensitive path classes. For legitimate new source paths, review and explicitly update manifest path list. Verify output with `node scripts/release-verify.mjs <output> --strict`. Integrity is unsigned, not a secret scan. Internal release must never be exported to GitHub. Production tag awaits human approval.
