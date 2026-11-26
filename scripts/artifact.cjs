const fs = require('node:fs');
const { createHash } = require('node:crypto');

async function prepare(version, output) {
    if (!['4.17.20', '4.17.21'].includes(version)) throw Error('Version outside demo policy');
    const evidence = JSON.parse(fs.readFileSync('evidence/npm-' + version + '.proof.json', 'utf8'));
    const metadata = JSON.parse(evidence.data);
    const tarball = 'https://registry.npmjs.org/lodash/-/lodash-' + version + '.tgz';
    if (metadata.name !== 'lodash' || metadata.version !== version || metadata.tarball !== tarball
        || !/^sha512-[A-Za-z0-9+/]{85}[AQgw]==$/.test(metadata.integrity)) throw Error('Unexpected registry evidence');
    const response = await fetch(tarball, { redirect: 'error', signal: AbortSignal.timeout(15000) });
    if (!response.ok || !response.body) throw Error('Tarball download failed');
    const hash = createHash('sha512');
    let size = 0;
    for await (const chunk of response.body) {
        size += chunk.length;
        if (size > 2 * 1024 * 1024) throw Error('Tarball exceeds demo size limit');
        hash.update(chunk);
    }
    if ('sha512-' + hash.digest('base64') !== metadata.integrity) throw Error('Tarball integrity mismatch');
    const bytes = JSON.stringify({ schema: 'patchgate-demo/v1', package: 'pkg:npm/lodash@' + version,
        tarball, integrity: metadata.integrity, advisory: 'GHSA-35jh-r3h4-6jhm' }, null, 2) + '\n';
    fs.writeFileSync(output, bytes);
    return '0x' + createHash('sha256').update(bytes).digest('hex');
}

if (require.main === module) {
    prepare(process.argv[2], process.argv[3]).then(console.log).catch(error => {
        console.error(error.message);
        process.exitCode = 1;
    });
}
module.exports = { prepare };
