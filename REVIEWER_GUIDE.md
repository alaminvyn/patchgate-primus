# Reviewer guide

The dashboard and the raw evidence require no wallet or account. Select lodash 4.17.21 or 4.17.20, inspect each signed attestation, and choose **Verify archived evidence** to recover the Primus signer in the browser and check the selected advisory range. The archived smoke-test scope differs from a release-specific scope.

The [raw npm smoke proofs](evidence) and OSV proof verify public data. The full Solidity path uses fresh proofs bound to a registered release. The local integration test exercises that path in an isolated EVM with chain ID 84532.

```sh
pnpm run compile
PATCHGATE_CREDENTIALS_FILE=/absolute/owner-only/credentials.json pnpm test
```

The credentialed test needs a dedicated Primus Backend Project. The browser build and CI publication workflow use public evidence and read-only chain state.

## Reproduce deployed contract decisions

The passing and affected bundles include real release-bound proofs. A historical read-only call can evaluate the authorization policy before the passing transaction and at the recorded affected-version check block.

```sh
pnpm run compile
node scripts/replay.cjs
```

Set `PATCHGATE_RPC` to a Base Sepolia archival RPC if your default provider has pruned the relevant blocks. The script checks the passing digest, `AffectedVersion` for the affected request, and `Replay` after authorization. No credential or wallet is required.

The browser's **Check tarball hash** control streams the public npm tarball and compares its SHA-512 digest with the signed integrity field. It does not install or execute the dependency.
