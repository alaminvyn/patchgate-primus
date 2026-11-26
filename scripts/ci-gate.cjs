const fs = require('node:fs');
const { Contract, JsonRpcProvider, getAddress, id, sha256 } = require('ethers');

const ABI = [
    'function repositoryId() view returns (uint256)',
    'function POLICY() view returns (bytes32)',
    'function releaseDigest((bytes20 commit,bytes32 tagHash,bytes32 artifactSha256,bytes32 integrityHash,uint32 version,uint64 nonce,uint64 deadline) release) view returns (bytes32)',
    'function requests(bytes32 digest) view returns (uint64 registeredAt,uint64 publishUntil)',
];

async function main() {
    const { PATCHGATE_ADDRESS, PATCHGATE_RPC, VERSION, RELEASE_TAG, REQUEST_NONCE, REQUEST_DEADLINE,
        GITHUB_SHA, GITHUB_REPOSITORY_ID, GITHUB_REF } = process.env;
    if (GITHUB_REF !== 'refs/heads/main' || !/^patchgate-demo-[a-z0-9.-]{1,48}$/.test(RELEASE_TAG)
        || !/^[0-9a-f]{40}$/.test(GITHUB_SHA) || !/^\d{1,18}$/.test(REQUEST_NONCE)
        || !/^\d{1,12}$/.test(REQUEST_DEADLINE) || !['4.17.20', '4.17.21'].includes(VERSION)) {
        throw Error('Invalid release dispatch inputs or untrusted workflow ref');
    }
    const artifact = fs.readFileSync('patchgate-release.json');
    const metadata = JSON.parse(artifact);
    if (metadata.package !== 'pkg:npm/lodash@' + VERSION) throw Error('Artifact version mismatch');
    const rpc = new JsonRpcProvider(PATCHGATE_RPC || 'https://sepolia.base.org');
    try {
        if ((await rpc.getNetwork()).chainId !== 84532n) throw Error('Unexpected chain');
        const block = await rpc.getBlock('finalized');
        if (!block || Date.now() / 1000 - block.timestamp > 1800) throw Error('Finalized chain data is unavailable or stale');
        const address = getAddress(PATCHGATE_ADDRESS);
        if ((await rpc.getCode(address, block.number)) === '0x') throw Error('Gate contract missing');
        const gate = new Contract(address, ABI, rpc);
        const overrides = { blockTag: block.number };
        if (await gate.repositoryId(overrides) !== BigInt(GITHUB_REPOSITORY_ID)
            || await gate.POLICY(overrides) !== id('PatchGate/v1/npm/lodash/GHSA-35jh-r3h4-6jhm')) {
            throw Error('Unexpected PatchGate repository or policy');
        }
        const artifactHash = sha256(artifact);
        const release = ['0x' + GITHUB_SHA, id(RELEASE_TAG), artifactHash, id(metadata.integrity),
            Number(VERSION.split('.').at(-1)), REQUEST_NONCE, REQUEST_DEADLINE];
        const digest = await gate.releaseDigest(release, overrides);
        const request = await gate.requests(digest, overrides);
        if (!request.registeredAt || request.publishUntil <= BigInt(Math.floor(Date.now() / 1000) + 120)) {
            throw Error('Missing or expired finalized authorization for release digest ' + digest);
        }
        fs.appendFileSync(process.env.GITHUB_OUTPUT, 'artifact_sha256=' + artifactHash.slice(2) + '\npublish_until=' + request.publishUntil + '\n');
        console.log('Finalized release authorization', digest, 'at block', block.number);
    } finally {
        rpc.destroy();
    }
}
main().catch(error => { console.error(error.shortMessage ?? error.message); process.exitCode = 1; });
