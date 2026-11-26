const assert = require('node:assert/strict');
const { Contract, JsonRpcProvider } = require('ethers');
const deployment = require('../evidence/deployment.json');
const approved = require('../evidence/approved-release.json');
const affected = require('../evidence/affected-release.json');
const artifact = require('../build/PatchGate.json');

async function main() {
    const provider = new JsonRpcProvider(process.env.PATCHGATE_RPC || 'https://sepolia.base.org');
    try {
        assert.equal((await provider.getNetwork()).chainId, 84532n);
        const gate = new Contract(deployment.gate, artifact.abi, provider);
        const pass = await gate.preview(approved.release, approved.npm, approved.advisory, { blockTag: approved.block - 1 });
        assert.equal(pass, approved.digest);
        await assert.rejects(gate.preview(affected.release, affected.npm, affected.advisory, { blockTag: affected.readOnlyBlock }),
            error => error.revert?.name === 'AffectedVersion');
        await assert.rejects(gate.preview(approved.release, approved.npm, approved.advisory, { blockTag: approved.block }),
            error => error.revert?.name === 'Replay');
        console.log('Historical approval, affected-version denial, and replay rejection verified over Base Sepolia RPC.');
    } finally {
        provider.destroy();
    }
}
main().catch(error => { console.error(error.shortMessage ?? error.message); process.exitCode = 1; });
