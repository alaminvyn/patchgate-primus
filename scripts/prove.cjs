const fs = require('node:fs');
const { PrimusCoreTLS } = require('@primuslabs/zktls-core-sdk');
const { Wallet, getAddress, id } = require('ethers');

const registryFields = { name: '$.name', version: '$.version', tarball: '$.dist.tarball', integrity: '$.dist.integrity' };
const advisoryFields = {
    id: '$.id',
    alias: '$.aliases[0]',
    package: '$.affected[0].package.name',
    ecosystem: '$.affected[0].package.ecosystem',
    purl: '$.affected[0].package.purl',
    range: '$.affected[0].ranges[0]',
};

async function proveRelease({ version, recipient, digest, credentialsFile }) {
    if (!['4.17.20', '4.17.21'].includes(version) || !/^0x[a-fA-F0-9]{64}$/.test(digest)) {
        throw new Error('Invalid package version or release digest');
    }
    const fd = fs.openSync(credentialsFile, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
    let credentials;
    try {
        const metadata = fs.fstatSync(fd);
        if (!metadata.isFile() || metadata.mode & 0o077 || metadata.uid !== process.getuid()) {
            throw new Error('Credential file must be owner-only');
        }
        credentials = JSON.parse(fs.readFileSync(fd, 'utf8'));
    } finally {
        fs.closeSync(fd);
    }
    const sdk = new PrimusCoreTLS();
    const specs = [
        ['npm', 'https://registry.npmjs.org/lodash/' + version, registryFields],
        ['osv', 'https://api.osv.dev/v1/vulns/GHSA-35jh-r3h4-6jhm', advisoryFields],
    ];
    try {
        const signer = new Wallet(credentials.appSecret);
        await sdk.init(credentials.appId, undefined, { logLevel: 'error' });
        const proofs = [];
        for (const [role, url, fields] of specs) {
            const selectors = Object.entries(fields).map(([keyName, parsePath]) => ({ keyName, parseType: 'json', parsePath }));
            const request = sdk.generateRequestParams({ url, method: 'GET', header: {}, body: '' }, selectors, getAddress(recipient));
            const scope = 'patchgate:' + digest.slice(2).toLowerCase() + ':' + role;
            request.setAttMode({ algorithmType: 'proxytls' });
            request.setAdditionParams(JSON.stringify({ scope }));
            const serialized = request.toJsonString();
            // Primus signs the UTF-8 hex digest string, including its 0x prefix.
            const appSignature = await signer.signMessage(id(serialized));
            const signed = JSON.stringify({ attRequest: JSON.parse(serialized), appSignature });
            const proof = await sdk.startAttestation(signed, { timeout: 65000 });
            if (!sdk.verifyAttestation(proof) || proof.request.url !== url ||
                getAddress(proof.recipient) !== getAddress(recipient) ||
                proof.additionParams !== JSON.stringify({ algorithmType: 'proxytls', scope })) {
                throw new Error('Proof failed verification or release binding');
            }
            proofs.push(proof);
        }
        return proofs;
    } finally {
        await sdk.close();
    }
}

if (require.main === module) {
    const [version, recipient, digest, destination] = process.argv.slice(2);
    if (!destination || !process.env.PATCHGATE_CREDENTIALS_FILE) {
        console.error('Usage: node scripts/prove.cjs VERSION RECIPIENT DIGEST DESTINATION with PATCHGATE_CREDENTIALS_FILE set');
        process.exitCode = 1;
    } else {
        proveRelease({ version, recipient, digest, credentialsFile: process.env.PATCHGATE_CREDENTIALS_FILE })
            .then(([npm, advisory]) => {
                fs.writeFileSync(destination, JSON.stringify({ npm, advisory }, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
                process.exit(0);
            })
            .catch(() => {
                fs.writeSync(2, 'Proof generation failed. No credential data was reported.\n');
                process.exit(1);
            });
    }
}
module.exports = { proveRelease };
