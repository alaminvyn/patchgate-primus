# Test report

## Executed locally

- Official Primus Core SDK 0.3.9 generated genuine attestations for npm lodash 4.17.20, npm lodash 4.17.21, and OSV GHSA-35jh-r3h4-6jhm.
- The three SDK signatures verified. Independent changes to signed data, source request, recipient, timestamp, conditions and release context were rejected.
- Three read-only calls to the Primus-operated Base Sepolia verifier returned Invalid signature.
- A fresh local deployment of upstream Primus verifier code accepted each original and rejected seven independent mutations per proof. Recovery matched the official production signer.
- The release-bound integration suite reported 19 passing tests and zero failures. It authorized 4.17.21 locally, rejected 4.17.20 from genuine evidence, and covered mutation, substitution, replay, authorization and expiration.
- Both exact npm tarballs matched their attested SHA-512 integrity. The tarballs were handled as bytes and were never installed or executed.
- Solidity compilation and the static reviewer build completed successfully.

## Pending public evidence

Public deployment and finality, live Actions pass and fail runs, published artifact, and browser QA are pending. The smoke proofs in this repository were generated for the initial technical gate.
