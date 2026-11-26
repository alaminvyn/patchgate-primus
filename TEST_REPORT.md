# Test report

## Executed locally

- Official Primus Core SDK 0.3.9 generated genuine attestations for npm lodash 4.17.20, npm lodash 4.17.21, and OSV GHSA-35jh-r3h4-6jhm.
- The three SDK signatures verified. Independent changes to signed data, source request, recipient, timestamp, conditions and release context were rejected.
- Three read-only calls to the Primus-operated Base Sepolia verifier returned Invalid signature.
- A fresh local deployment of upstream Primus verifier code accepted each original and rejected seven independent mutations per proof. Recovery matched the official production signer.
- The release-bound integration suite reported 19 passing tests and zero failures. It authorized 4.17.21 locally, rejected 4.17.20 from genuine evidence, and covered mutation, substitution, replay, authorization and expiration.
- Both exact npm tarballs matched their attested SHA-512 integrity. The tarballs were handled as bytes and were never installed or executed.
- Solidity compilation and the static reviewer build completed successfully.

## Dependency and build checks

- The production audit reported zero known vulnerabilities after pinning patched ws.
- The Primus SDK still carries a development-only elliptic advisory. Application request signatures use ethers 6, with the signed request passed to the SDK. The hardened signing path passed the 19-test live local suite.
- All four GitHub Actions commit pins resolved in their official repositories.

## Public evidence

- Base Sepolia finalized the approved authorization. Historical replay reproduced the passing digest, affected-version rejection, and replay rejection.
- The [passing workflow](https://github.com/alaminvyn/patchgate-primus/actions/runs/45855890012) succeeded and published a 297-byte JSON manifest. Its downloaded bytes matched the authorized SHA-256.
- The [affected workflow](https://github.com/alaminvyn/patchgate-primus/actions/runs/45855895892) failed for missing finalized authorization and skipped publication. GitHub returned 404 for both the affected tag and release.
- Brave layout checks on the updated reviewer build found zero horizontal overflow and zero out-of-bounds content at 390, 768, 1280, 1440, and 1920 CSS pixels.
