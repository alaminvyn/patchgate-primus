# Deployment

Network is Base Sepolia, chain ID 84532. The approved test wallet is the immutable operator. Verify the repository's numeric GitHub ID, network, wallet, actual creation calldata and L1 data fee before requesting confirmation.

1. Compile with `pnpm run compile`.
2. Deploy PatchGateDeployment with the operator and repository ID. Check the emitted receipt, child addresses, bytecode, verifier owner and signer registry on Base Sepolia.
3. Pin the gate address in the GitHub Actions variable `PATCHGATE_ADDRESS`.
4. Generate the exact demo manifest with `node scripts/artifact.cjs VERSION OUTPUT`. Register its commit, tag, SHA-256 digest, SHA-512 integrity commitment, version, nonce and deadline under the gate.
5. Issue fresh npm and OSV proofs using `scripts/prove.cjs`, preflight `preview`, and request wallet confirmation for authorization only after a successful preflight. Use genuine evidence with `preview` for the affected version.
6. Wait for finalized state before dispatching the publication workflow from main. Verify both outcomes and the public release bytes.
7. Import the repository into Vercel with the tracked build configuration and validate the deployed revision and public evidence.

## Verified Base Sepolia deployment

The deployment factory, gate and project-operated Primus verifier received exact source matches on Sourcify.

| Contract | Address |
| --- | --- |
| Release gate | [0x67179fF04f61202a95E061CE77c49f332C2a07Ca](https://base-sepolia.blockscout.com/address/0x67179fF04f61202a95E061CE77c49f332C2a07Ca) |
| Frozen verifier | [0xb5E5b0018BF1DB33CB254b0709a145287E5f0E6F](https://base-sepolia.blockscout.com/address/0xb5E5b0018BF1DB33CB254b0709a145287E5f0E6F) |
| Deployment factory | [0xed7aef1a0dc4378fd40a106c9f00228b9fadac04](https://base-sepolia.blockscout.com/address/0xed7aef1a0dc4378fd40a106c9f00228b9fadac04) |

The deployment receipt used 3,972,887 gas and paid 0.000024201692273548 Base Sepolia ETH, including its L1 fee. The two registrations and authorization were Brave-relayed. Their receipt fees are the on-chain costs of the relayed transactions. The combined charge to the operator is not inferred from these receipts.

- [Deployment receipt](https://base-sepolia.blockscout.com/tx/0x7eee392bc339776d19a7a388f1bfc355b1f76acbb63eb693a0f1f8c9e0005320)
- [Passing registration](https://base-sepolia.blockscout.com/tx/0x2b665ad10c14d82eed3dda77ed40e943228594679e1a7a1b9994257ebc8ccdcb)
- [Affected registration](https://base-sepolia.blockscout.com/tx/0x6788e8298e4c99d575d2e0167dff1b6f86f4294571c7e23d40d804248ed96150)
- [Passing authorization](https://base-sepolia.blockscout.com/tx/0xeded79355a8e0840475f9b28c8834b3707a65a395a9bac18ca2edd102aceb56d)

Across all four transaction receipts, gas used totaled **5,133,088** and network fees totaled **0.000031341567936024 Base Sepolia ETH**, including L1 data fees. The authorization receipt used 680,968 gas and recorded a network fee of 0.000004200137849414 test ETH.
