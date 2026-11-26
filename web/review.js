import { recoverAddress, solidityPackedKeccak256 } from './ethers.js';
const field = id => document.getElementById(id);
const signer = '0x5ed3176045f68617b0958a61ac1868875c98c14d';
const advisory = 'GHSA-35jh-r3h4-6jhm';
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
    field('verification-result').textContent = 'Checks Primus signatures and the selected policy against archived evidence.';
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
        field('verify').disabled = false;
    } catch {
        if (generation === current) field('decision-title').textContent = 'Evidence unavailable';
    }
}
field('version').addEventListener('change', selectVersion);
field('verify').addEventListener('click', async () => {
    const version = field('version').value;
    try {
        const [npm, osv] = await Promise.all([proofFor('npm-' + version), proofFor('osv')]);
        if (field('version').value !== version) return;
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
        field('verification-result').textContent = 'Both archived signatures verified. The selected advisory policy ' + (version === '4.17.21' ? 'passes.' : 'blocks this version.');
    } catch {
        field('verification-result').textContent = 'Archived evidence verification failed.';
    }
});
selectVersion();
