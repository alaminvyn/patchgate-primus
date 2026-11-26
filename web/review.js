import { recoverAddress, solidityPackedKeccak256 } from './ethers.js';
const field = id => document.getElementById(id);
const signer = '0x5ed3176045f68617b0958a61ac1868875c98c14d';
const advisory = 'GHSA-35jh-r3h4-6jhm';
const chain = 'https://base-sepolia.blockscout.com';
const repo = 'https://github.com/alaminvyn/patchgate-primus';
const readEvidence = name => fetch('./evidence/' + name + '.json')
    .then(response => response.ok ? response.json() : null)
    .catch(() => null);
const releases = Promise.all(['deployment','approved-release','affected-release','actions'].map(readEvidence));
function showLinks(container, entries) {
    field(container).replaceChildren(...entries.filter(([,url]) => url).map(([label,url]) => {
        const link = document.createElement('a');
        link.textContent = label;
        link.href = url;
        return link;
    }));
}
async function proofFor(name) {
    const response = await fetch('./evidence/' + name + '.proof.json');
    if (!response.ok) throw Error('Evidence unavailable');
    return response.json();
}
function verifies(proof) {
    const { request, reponseResolve, recipient, data, attConditions, timestamp, additionParams, signatures } = proof;
    const requestHash = solidityPackedKeccak256(['string','string','string','string'], [request.url,request.header,request.method,request.body]);
    const fields = reponseResolve.flatMap(row => [row.keyName,row.parseType,row.parsePath]);
    const selectorHash = solidityPackedKeccak256(fields.map(() => 'string'), fields);
    const digest = solidityPackedKeccak256(['address','bytes32','bytes32','string','string','uint64','string'], [recipient,requestHash,selectorHash,data,attConditions,timestamp,additionParams]);
    return signatures.length === 1 && recoverAddress(digest, signatures[0]).toLowerCase() === signer;
}
let generation = 0;
async function selectVersion() {
    const current = ++generation;
    const version = field('version').value;
    field('verify').disabled = true;
    field('verify-tarball').disabled = true;
    field('verification-result').textContent = 'Checks Primus signatures and the selected advisory policy.';
    try {
        const registry = await proofFor('npm-' + version);
        if (generation !== current) return;
        const parsed = JSON.parse(registry.data);
        const blocked = version === '4.17.20';
        field('decision-title').textContent = 'lodash ' + version;
        field('decision-status').textContent = blocked ? 'Affected by advisory' : 'Outside affected range';
        field('decision-status').dataset.blocked = String(blocked);
        field('registry-text').textContent = 'Exact npm version and SHA-512 tarball integrity.';
        field('integrity').textContent = parsed.integrity;
        field('npm-proof').href = './evidence/npm-' + version + '.proof.json';
        const [deployment, approved, affected, actions] = await releases;
        if (generation !== current) return;
        if (blocked) {
            field('chain-outcome').textContent = affected?.readOnlyResult === 'AffectedVersion'
                ? 'The deployed gate rejected this request in a read-only call. No publication authorization was granted.'
                : 'The archived evidence shows this version is affected.';
            field('ci-outcome').textContent = actions?.affected
                ? 'The workflow failed at the authorization check and skipped publication.'
                : 'A release needs finalized authorization for the exact artifact.';
            showLinks('chain-links', [
                ['Registration receipt', affected && chain + '/tx/' + affected.registration],
                ['Read-only rejection and proofs', affected && './evidence/affected-release.json'],
            ]);
            showLinks('ci-links', [['Failed workflow', actions?.affected]]);
        } else {
            field('chain-outcome').textContent = approved
                ? (approved.finalized ? 'Finalized authorization for the exact release artifact.' : 'Authorization mined. Finality is pending.')
                : 'Public authorization evidence is pending.';
            field('ci-outcome').textContent = actions?.artifact
                ? 'The publish job verified the authorized digest and published the exact manifest.'
                : 'Publication waits for finalized authorization of the exact artifact.';
            showLinks('chain-links', [
                ['Authorization receipt', approved && chain + '/tx/' + approved.transaction],
                ['Release-bound proofs', approved && './evidence/approved-release.json'],
            ]);
            showLinks('ci-links', [
                ['Successful workflow', actions?.approved],
                ['Published manifest', actions?.artifact],
            ]);
        }
        if (deployment) {
            const gate = document.createElement('a');
            gate.href = chain + '/address/' + deployment.gate;
            gate.textContent = 'Gate contract';
            const verifier = document.createElement('a');
            verifier.href = chain + '/address/' + deployment.verifier;
            verifier.textContent = 'Frozen verifier';
            field('chain-links').append(gate, verifier);
        }
        if (!actions) showLinks('ci-links', [['Repository workflow', repo + '/actions/workflows/release.yml']]);
        field('verify').disabled = false;
        field('verify-tarball').disabled = false;
    } catch {
        if (generation === current) field('decision-title').textContent = 'Evidence unavailable';
    }
}
field('version').addEventListener('change', selectVersion);
field('verify').addEventListener('click', async () => {
    const version = field('version').value;
    try {
        const [deployment, approved, affected] = await releases;
        const dossier = version === '4.17.21' ? approved : affected;
        const [npm, osv] = dossier ? [dossier.npm, dossier.advisory] :
            await Promise.all([proofFor('npm-' + version), proofFor('osv')]);
        if (field('version').value !== version) return;
        if (dossier) {
            const scope = role => JSON.stringify({ algorithmType: 'proxytls',
                scope: 'patchgate:' + dossier.digest.slice(2).toLowerCase() + ':' + role });
            if (!deployment || npm.additionParams !== scope('npm') || osv.additionParams !== scope('osv') ||
                npm.recipient.toLowerCase() !== deployment.operator.toLowerCase() ||
                osv.recipient.toLowerCase() !== deployment.operator.toLowerCase()) {
                throw Error('Release scope or recipient mismatch');
            }
        }
        const registry = JSON.parse(npm.data);
        const row = JSON.parse(osv.data);
        const range = JSON.parse(row.range);
        if (!verifies(npm) || !verifies(osv) || registry.name !== 'lodash' || registry.version !== version
            || npm.request.url !== 'https://registry.npmjs.org/lodash/' + version
            || osv.request.url !== 'https://api.osv.dev/v1/vulns/' + advisory
            || row.id !== advisory || row.ecosystem !== 'npm' || row.package !== 'lodash'
            || range.type !== 'SEMVER' || JSON.stringify(range.events) !== '[{"introduced":"0"},{"fixed":"4.17.21"}]') {
            throw Error('Archived evidence failed verification');
        }
        field('verification-result').textContent = (dossier ? 'Both release-bound signatures verified. ' : 'Both archived signatures verified. ')
            + 'The selected advisory policy ' + (version === '4.17.21' ? 'passes.' : 'blocks this version.');
    } catch {
        field('verification-result').textContent = 'Archived evidence verification failed.';
    }
});
field('verify-tarball').addEventListener('click', async () => {
    const version = field('version').value;
    const current = generation;
    const result = field('verification-result');
    result.textContent = 'Checking the tarball bytes against the npm attestation.';
    try {
        const proof = await proofFor('npm-' + version);
        const metadata = JSON.parse(proof.data);
        const url = 'https://registry.npmjs.org/lodash/-/lodash-' + version + '.tgz';
        if (!verifies(proof) || metadata.tarball !== url ||
            proof.request.url !== 'https://registry.npmjs.org/lodash/' + version ||
            metadata.name !== 'lodash' || metadata.version !== version) throw Error('Invalid registry evidence');
        const response = await fetch(url, { redirect:'error', signal:AbortSignal.timeout(12000) });
        if (!response.ok || !response.body) throw Error('Tarball unavailable');
        const chunks = [];
        let length = 0;
        for await (const chunk of response.body) {
            length += chunk.length;
            if (length > 2 * 1024 * 1024) throw Error('Tarball exceeds the demo size limit');
            chunks.push(chunk);
        }
        const bytes = await new Blob(chunks).arrayBuffer();
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-512',bytes));
        const integrity = 'sha512-' + btoa(String.fromCharCode(...hash));
        if (integrity !== metadata.integrity) throw Error('Tarball integrity mismatch');
        if (generation === current) result.textContent = 'The npm tarball matches the attested SHA-512 digest.';
    } catch {
        if (generation === current) result.textContent = 'The npm tarball integrity could not be verified.';
    }
});
selectVersion();
