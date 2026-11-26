# Security and trust

Primus operates the enterprise attestor. The Primus-operated verifier at 0xCE7cefB3B5A7eB44B59F60327A53c9Ce53B0afdE rejected all three authenticated smoke proofs with Invalid signature. PatchGate's fallback compiles the upstream verifier from commit `e14c7b1ce35c6603ffa9393978e224998a41859b`. Its constructor deploys a standalone verifier, adds only the independently recovered production signer, and renounces ownership before creating the release gate. See the [upstream source](https://github.com/primus-labs/zktls-contracts/tree/e14c7b1ce35c6603ffa9393978e224998a41859b).

The fallback is a PatchGate-operated deployment of Primus code. The trust model relies on Primus keeping its signer secure and on the review of the pinned code and configuration. Rotation and revocation require a new verifier and gate. A proof authenticates evidence observed at issuance under that attestor.

The verifier hashes packed fields. The application fixes the complete URL, method, empty headers and body, selectors, ordered conditions, recipient, timestamp units, and context grammar. npm output must be canonical with an exact size and a bounded SHA-512 field. The OSV output must match an exact canonical advisory snapshot. Changes in source serialization or policy fail closed. A low-s check and signer recovery supplement the upstream verifier.

The operator registers the request and must submit authorization. Registration consumes the nonce. Authorization writes terminal state and a two-hour publication window. The required proof timestamp is within 15 minutes and follows registration. A wallet that controls the operator can refuse or delay authorization. GitHub administrators can change repository settings, workflows and publication permissions or publish outside the protected workflow. Keep workflow changes and release refs protected wherever the repository plan supports it.

The public repository enforces linear history and prevents force pushes or deletion of main. A tag ruleset prevents updates and deletion under `patchgate-demo-*`. Direct changes by authorized maintainers and repository administrators remain trusted.

The live demonstrations used the configured repository variable at their recorded commit. The current workflow pins the verified gate address and Base Sepolia RPC in source. It trusts GitHub Actions and the public RPC for finalized state. A push-authorized maintainer can change the workflow or its dependencies. This is a bounded testnet demonstration.
