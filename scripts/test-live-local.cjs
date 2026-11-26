const fs = require('node:fs');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { BrowserProvider, Contract, ContractFactory, id, sha256, ZeroAddress } = require('ethers');
const ganache = require('ganache');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const os = require('node:os');
const path = require('node:path');
const runProof = promisify(execFile);
const gateArtifact = require('../build/PatchGate.json');
const deploymentArtifact = require('../build/PatchGateDeployment.json');
const verifierArtifact = require('../build/PrimusZKTLS.json');

test('release gate with newly issued, release-bound Primus attestations', { timeout: 300000 }, async t => {
    const server = ganache.provider({ chain: { chainId: 84532 }, logging: { quiet: true } });
    t.after(() => server.disconnect());
    const provider = new BrowserProvider(server);
    const operator = await provider.getSigner();
    const outsider = await provider.getSigner(1);
    const recipient = await operator.getAddress();
    const deployment = await new ContractFactory(deploymentArtifact.abi, deploymentArtifact.evm.bytecode.object, operator).deploy(recipient, 1);
    const deploymentReceipt = await deployment.deploymentTransaction().wait();
    const gate = new Contract(await deployment.gate(), gateArtifact.abi, operator);
    const verifier = new Contract(await deployment.verifier(), verifierArtifact.abi, provider);
    await t.test('standalone verifier is frozen with the production signer', async () => {
        assert.equal(await verifier.owner(), ZeroAddress);
        const signer = await gate.PRIMUS_SIGNER();
        assert.equal((await verifier._attestorsMapping(signer))[0], signer);
    });
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'patchgate-local-test-'));
    t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
    const releases = {};
    for (const version of [21, 20]) {
        const data = JSON.parse(JSON.parse(fs.readFileSync('evidence/npm-4.17.' + version + '.proof.json')).data);
        const release = {
            commit: '0x' + '12'.repeat(20),
            tagHash: id('local-demo-' + version),
            artifactSha256: sha256(Buffer.from('local demo ' + version)),
            integrityHash: id(data.integrity),
            version,
            nonce: version,
            deadline: Math.floor(Date.now() / 1000) + 600,
        };
        const receipt = await (await gate.register(release)).wait();
        const digest = await gate.releaseDigest(release);
        const destination = path.join(directory, version + '.json');
        try {
            await runProof(process.env.PATCHGATE_PROOF_NODE || process.execPath,
                ['scripts/prove.cjs', '4.17.' + version, recipient, digest, destination],
                { timeout: 145000, maxBuffer: 1024 * 1024 });
        } catch {
            assert.fail('Isolated SDK runner failed for lodash 4.17.' + version);
        }
        const { npm, advisory } = JSON.parse(fs.readFileSync(destination, 'utf8'));
        const proofs = [npm, advisory];
        releases[version] = { release, proofs, digest };
        t.diagnostic('Local registration gas for 4.17.' + version + ': ' + receipt.gasUsed);
    }
    const pass = releases[21], blocked = releases[20];
    const rejection = (callback, error) => assert.rejects(callback, e => e.revert?.name === error);
    await t.test('affected version is rejected with genuine evidence', () => rejection(gate.preview(blocked.release, ...blocked.proofs), 'AffectedVersion'));
    await t.test('affected request has no publication authorization', async () => assert.equal((await gate.requests(blocked.digest)).publishUntil, 0n));
    await t.test('wrong operator cannot authorize or register', async () => {
        await rejection(gate.connect(outsider).authorize.staticCall(pass.release, ...pass.proofs), 'Unauthorized');
        await rejection(gate.connect(outsider).register.staticCall(pass.release), 'Unauthorized');
    });
    await t.test('duplicate registration rejects reused nonce', () => rejection(gate.register.staticCall(pass.release), 'Replay'));
    await t.test('proof roles cannot be swapped', () => rejection(gate.preview(pass.release, ...[...pass.proofs].reverse()), 'InvalidEvidence'));
    await t.test('cross-release advisory is rejected', () => rejection(gate.preview(pass.release, pass.proofs[0], blocked.proofs[1]), 'InvalidEvidence'));
    await t.test('different artifact digest has no request', () => rejection(gate.preview({ ...pass.release, artifactSha256: id('different bytes') }, ...pass.proofs), 'InvalidRelease'));
    for (const [label, index, patch] of [
        ['registry payload', 0, { data: pass.proofs[0].data + ' ' }],
        ['advisory payload', 1, { data: pass.proofs[1].data.replace('npm', 'gem') }],
        ['recipient', 0, { recipient: await outsider.getAddress() }],
        ['signature', 0, { signatures: [blocked.proofs[0].signatures[0]] }],
        ['future timestamp', 0, { timestamp: Date.now() + 120000 }],
        ['expired timestamp', 0, { timestamp: Date.now() - 3600000 }],
        ['scope', 1, { additionParams: blocked.proofs[1].additionParams }],
        ['advisory entry', 1, { reponseResolve: pass.proofs[1].reponseResolve.map(rule => ({ ...rule, parsePath: rule.parsePath.replace('[0]', '[1]') })) }],
    ]) {
        await t.test('rejects changed ' + label, () => {
            const proofs = pass.proofs.map((proof, i) => i === index ? { ...proof, ...patch } : proof);
            return rejection(gate.preview(pass.release, ...proofs), 'InvalidEvidence');
        });
    }
    await t.test('passing version authorizes and replay fails', async () => {
        assert.equal(await gate.preview(pass.release, ...pass.proofs), pass.digest);
        const receipt = await (await gate.authorize(pass.release, ...pass.proofs)).wait();
        assert.ok((await gate.requests(pass.digest)).publishUntil > 0n);
        await rejection(gate.preview(pass.release, ...pass.proofs), 'Replay');
        t.diagnostic('Local authorization gas: ' + receipt.gasUsed);
    });
    await t.test('expired request rejects genuine evidence', async () => {
        await server.request({ method: 'evm_increaseTime', params: [650] });
        await server.request({ method: 'evm_mine', params: [] });
        await rejection(gate.preview(blocked.release, ...blocked.proofs), 'Expired');
    });
    t.diagnostic('Local deployment gas: ' + deploymentReceipt.gasUsed);
});
