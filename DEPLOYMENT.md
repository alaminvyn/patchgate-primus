# Deployment

Network is Base Sepolia, chain ID 84532. The approved test wallet is the immutable operator. Verify the repository's numeric GitHub ID, network, wallet, actual creation calldata and L1 data fee before requesting confirmation.

1. Compile with `pnpm run compile`.
2. Deploy PatchGateDeployment with the operator and repository ID. Check the emitted receipt, child addresses, bytecode, verifier owner and signer registry on Base Sepolia.
3. Pin the gate address in the GitHub Actions variable `PATCHGATE_ADDRESS`.
4. Generate the exact demo manifest with `node scripts/artifact.cjs VERSION OUTPUT`. Register its commit, tag, SHA-256 digest, SHA-512 integrity commitment, version, nonce and deadline under the gate.
5. Issue fresh npm and OSV proofs using `scripts/prove.cjs`, preflight `preview`, and request wallet confirmation for authorization only after a successful preflight. Use genuine evidence with `preview` for the affected version.
6. Wait for finalized state before dispatching the publication workflow from main. Verify both outcomes and the public release bytes.
7. Import the repository into Vercel with the tracked build configuration and validate the deployed revision and public evidence.

No Base Sepolia transaction has been broadcast from this workspace yet.
