# Reviewer guide

The dashboard and the raw evidence require no wallet or account. Select lodash 4.17.21 or 4.17.20, inspect each signed attestation, and choose **Verify archived evidence** to recover the Primus signer in the browser and check the selected advisory range. The archived smoke-test scope differs from a release-specific scope.

The [raw npm smoke proofs](evidence) and OSV proof verify public data. The full Solidity path uses fresh proofs bound to a registered release. The local integration test exercises that path in an isolated EVM with chain ID 84532.

```sh
pnpm run compile
PATCHGATE_CREDENTIALS_FILE=/absolute/owner-only/credentials.json pnpm test
```

The credentialed test needs a dedicated Primus Backend Project. The browser build and CI publication workflow use public evidence and read-only chain state.
