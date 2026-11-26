# Architecture

```mermaid
flowchart LR
    npm[npm Registry] --> proof[Primus Core SDK]
    osv[OSV advisory] --> proof
    proof --> gate[PatchGate Solidity policy]
    release[Registered release digest] --> gate
    gate --> chain[Finalized Base Sepolia state]
    npm --> manifest[Reproducible manifest and tarball hash check]
    manifest --> ci[Read-only Actions gate]
    chain --> ci
    ci --> publish[GitHub Releases]
```

The contract assigns the exact approved and affected versions numeric suffixes 21 and 20 in a fixed policy for lodash 4.17.x. It hashes the full release tuple with a typed domain, policy, chain, gate address, repository ID and operator. Each proof contains that digest and a source role in signed `additionParams`.

The registry tarball is streamed through SHA-512 without extraction or execution. The release artifact is a deterministic JSON manifest. CI derives the artifact SHA-256 locally and requires finalized authorization for the matching release tuple before passing the manifest to the publish job. Publication retests the artifact hash and current deadline.
