# PatchGate

**Security evidence. Verified releases.**

PatchGate uses Primus zkTLS attestations from npm and OSV to authorize an exact GitHub release artifact on Base Sepolia. A Solidity contract binds both attestations to a single repository, commit, tag, artifact digest, package version, operator, nonce, and deadline. GitHub Actions checks finalized authorization before its publish job receives release permissions.

The demo covers npm lodash and [GHSA-35jh-r3h4-6jhm](https://osv.dev/vulnerability/GHSA-35jh-r3h4-6jhm). Version 4.17.20 is affected. Version 4.17.21 passes the selected advisory policy. Other advisories, dependency safety, and package provenance remain outside the policy.

[Open the live reviewer dashboard](https://patchgate-ten.vercel.app) · [Inspect the finalized-release workflow](https://github.com/alaminvyn/patchgate-primus/actions/workflows/release.yml)

## Run locally

Use Node.js 24 and the pinned pnpm version.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run compile
pnpm run build
```

Serve `dist/` with a local static server for the reviewer dashboard. The archived evidence is included in the build. See [Reviewer guide](REVIEWER_GUIDE.md), [Architecture](ARCHITECTURE.md), [Security](SECURITY.md), [Test report](TEST_REPORT.md), and [Deployment](DEPLOYMENT.md).
