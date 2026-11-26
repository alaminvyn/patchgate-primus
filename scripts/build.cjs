const fs = require('node:fs');
const path = require('node:path');

fs.mkdirSync('dist/evidence', { recursive: true });
for (const entry of fs.readdirSync('web', { withFileTypes: true })) {
    if (entry.isFile()) fs.copyFileSync(path.join('web', entry.name), path.join('dist', entry.name));
}
for (const name of ['npm-4.17.20', 'npm-4.17.21', 'osv']) {
    fs.copyFileSync('evidence/' + name + '.proof.json', 'dist/evidence/' + name + '.proof.json');
}
for (const name of ['deployment', 'approved-release', 'affected-release', 'actions']) {
    const source = 'evidence/' + name + '.json';
    if (fs.existsSync(source)) fs.copyFileSync(source, 'dist/evidence/' + name + '.json');
}
fs.copyFileSync('node_modules/ethers/dist/ethers.min.js', 'dist/ethers.js');
