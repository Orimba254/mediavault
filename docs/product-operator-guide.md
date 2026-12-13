# MediaVault 1.0.0-rc.1 — managed local product evaluation

This generic distribution is a clean local evaluation build. It contains code, product identity assets and blank organization templates only, not customer photographs, runtime databases, accounts, private configurations or MWA operational documentation. The manifest lists source file SHA-256 checksums; it is an integrity inventory, not a signed attestation. Do not publish or sell this build until intellectual-property, brand, dependency/model licensing, data protection, security and operational approvals have been obtained.

## Installation and onboarding

Install Node.js 22.13+ (and FFmpeg/FFprobe for ingestion). Optional local AI requires its separate Python environment and checkpoints; check approved model licenses and availability. Run in the extracted application directory:

```powershell
npm.cmd install --package-lock=true
npm.cmd run tenant -- plans
npm.cmd run tenant -- onboard example-org "Example Organization" 4185 professional
npm.cmd run tenant -- start example-org
```

Open http://127.0.0.1:4185/login.html. The first start generates a private administrator password. Do not paste that password into a support chat. Create named staff accounts using Users. `npm run start` in the generic edition only lists managed organizations; launch an actual instance with `tenant -- start <id>`. Generic registry default is `%LOCALAPPDATA%\MediaVault\ProductTenants` on Windows, or `~/MediaVault/ProductTenants` elsewhere. An explicitly configured `MV_TENANT_ROOT` must be private and outside the source project. Do not use a live MWA runtime as a product registry.

## Operator subscription and branding

`tenant -- list` reports each organization, port, runtime, subscription, limits and lock status. `tenant -- usage <id>` reports an offline SQLite tenant snapshot without opening a browser; stop the tenant first. For PostgreSQL use the administrator Organization page. `tenant -- plan <id> <plan>` changes quotas and feature access, offline only. `tenant -- accent <id> '#123456'` sets an accent; `tenant -- logo <id> <path-to-approved-PNG>` installs an operator-reviewed raster logo (up to 256 KiB, dimensions up to 1024 each, no remote or SVG inputs); `tenant -- logo-clear <id>` clears it. Logo and organization name are public to the local login page, not other archive content. Use only logo assets approved for that purpose; the bounds check is not a full malware scanner or PNG decoder.

Plans are local operator settings, not subscriptions with payment collection. Starter: 5 accounts, 1 GiB recorded original-media quota, advanced AI and workflow APIs disabled. Professional: 25 accounts, 10 GiB, 25 active AI jobs. Enterprise: 100 accounts, 100 GiB, 100 active jobs. Self-hosted: 250 accounts, 500 GiB, 100 active jobs. No price is encoded. Existing custom tenants and legacy internal installations keep their existing rights and limits. Quotas are admission limits, not OS disk quotas or billing totals. A downgrade does not erase existing records, media, accounts or jobs; it blocks new admissions over quota. AI processing pauses in Starter and queued jobs can resume when an enabled plan is reinstated. Rights and consent enforcement apply to every plan. Starter retains base library, intake, rights, and existing Studio capabilities; advanced workflow routes are blocked. No claim of tamper-resistant licensing against the OS operator.

## Administrator onboarding

Use Organization (administrator only) for a live usage snapshot and additive taxonomy configuration. Add programs, countries, regions/counties, themes and interventions. Existing entries and metadata are retained; permission keys are not configurable. Additions can be used in metadata review; intake uses the first program and country until edited. Intervention remains a free-text metadata field; adding its vocabulary does not impose an exclusive list. Usage counts represent recorded bytes, reserved staging, accounts, retained queue history and recorded download requests. They are not durable billing counters. Managers and ordinary users cannot change plan, branding or taxonomy via HTTP.

## Lifecycle and recovery

Stop a tenant normally before offline changes. `tenant -- suspend <id>` prevents startup; `resume` reactivates; `reset` recovers the admin password. `tenant -- backup <id> <new-directory>` creates an offline snapshot; `backup -- verify <dir>` validates it. `tenant -- restore <id> <backup> <new-directory>` creates a separate recovery copy, not a replacement. `backup:secure -- encrypt <backup> <new-dir>` requires an independently supplied private MV_BACKUP_PASSPHRASE; verify decryption into a new directory before relying on it. Offboarding is suspension plus an approved verified export and retention/disposal procedure, not automatic deletion. Copies and downloaded material cannot be recalled automatically.

## Deployment boundary

One separate loopback process, private directory and database per tenant, under the same OS identity. No public registration, automatic billing, external licensing server, public internet deployment or pooled multi-tenant service. The OS operator is trusted. Browser and OS separation, private backups, local disk encryption, approved malware screening and strong credentials are still necessary. Shared Microsoft/cloud replication settings are disabled for managed tenants; a dedicated local PostgreSQL migration is optional but requires separate approved cluster/role isolation and real acceptance testing. Existing app and UI controls are not proof of commercial production security. Do not enable external access until independent security, load, recovery and compliance reviews pass.

## Release integrity and acceptance (0.4.8)
Before installing dependencies, run `node scripts/release-verify.mjs . --strict` in the extracted generic distribution. After installation, the strict source inventory is no longer an exact directory listing because generated dependencies and lockfiles may be present. Verify the supplied source before installation. The inventory is unsigned and does not establish commercial provenance. For an offline verified tenant backup, `npm run acceptance:audit -- <backup-directory>` reports aggregate original checksum coverage, missing media, rights records and metadata status. Exit code 2 means operator review is required; protect the backup and temporary audit directory. Perform real browser and independent recovery testing in an approved environment. The generic edition remains a local evaluation release, not a 1.0 public production service.

## 0.5.2 archive review
The Archive integrity module provides a page-sized (ten assets) checksum check and administrator-only availability reconciliation, with bounded audit history and metadata/consent queues. It does not change rights or repair files. Reconcile the unfiltered inventory page by page; use a verified portable backup and `acceptance:audit` for complete inventory checks. Actual visual and target-environment acceptance is required.

## 0.5.4 communications request register

Eligible internal staff can create content requests and view their own or assigned requests. Admins and communications managers assign work, link reviewable assets, independently review submissions and record manual deliveries only when linked media have current usage rights and verified metadata. Requests do not grant media access, approve consent or send files. Briefs and decision notes are shared with request participants and managers; do not include confidential consent evidence. Starter excludes advanced workflows, including this register. The bounded pilot register allows 500 requests, ten linked assets and 100 history entries per request; the picker shows up to 200 reviewable assets. Existing local operator-managed tenancy and generic distribution boundaries are unchanged. Institutional Compose rehearsal is an internal-release-only utility; the managed product remains local isolated instances.


## 0.5.6 security and catalog performance

Archive integrity now displays a point-in-time compliance overview for administrators and communications managers. Counts cover missing rights, metadata pending, current approved consents or subject records expiring within 30 days, legal/safeguarding holds and retention review dates. Review dates use UTC. Counts overlap; no policy compliance certification, disposal, consent approval or reminders are implied. Use the existing Rights center to make an authorized human decision. Administrators can revoke another local account's current sessions from Users, with explicit confirmation and audit attribution. Revocation does not disable the account or revoke its external identity-provider sessions. Change compromised passwords and disable affected accounts as appropriate. Self-service password changes reject reusing the current password.

The catalog, role projection and archive inventory use a fresh request-local rights index, not a persistent consent cache. Intake reuses one state snapshot for synchronous admission checks. The current JSON state and PostgreSQL projection rebuild remain single-writer and whole-state operations; this is not a high-volume multi-writer ingestion redesign.

`npm run test:product` executes four synthetic tests, including an isolated HTTP tenant; `npm run benchmark:catalog` measures 1,000, 5,000 and 10,000 synthetic records with in-memory SQLite. The 0.5.6 workflow ran on Windows and Ubuntu without private media, external credentials or model downloads; 1.0.0-rc.1 installs locked Node dependencies. This is a limited CI gate, not the internal regression suite or a production load test. Generate and review `package-lock.json` with `npm install --package-lock-only --ignore-scripts` before committing it; use `npm ci` for dependency installation afterward. The release inventory describes the extracted ZIP, not a changing Git checkout; verify before importing changes into Git. Never push internal MWA source, seeds, backups or runtime configuration.

## 1.0.0-rc.1 release candidate and handover
Help & training is now available after sign-in. See `docs/user-training.md` for the handbook and facilitator plan and `docs/pilot-acceptance-guide.md` for the runbook. `npm run test:product` now runs six synthetic tests. `npm run release:build -- <new-external-directory>` exports reviewed committed generic source and regenerates inventory including lockfile. `npm run acceptance:gate -- <verified-backup> <private-evidence-json>` audits actual backup bytes and reports human evidence gates; it never approves consent or authorizes production. CI now uses the committed lockfile and tests the release export. Hosted runs and target deployment must be verified separately.

## Release candidate
This is an unsigned, non-production candidate. See `docs/pilot-acceptance-guide.md` for evidence preparation and production readiness. Hosted CI must pass on the exact reviewed candidate commit; no automatic deployment is configured.
