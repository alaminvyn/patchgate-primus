const fs = require('node:fs');
const solc = require('solc');

const sourceFiles = [
    'contracts/PatchGate.sol',
    'contracts/PatchGateDeployment.sol',
    'contracts/vendor/PrimusZKTLS.sol',
    'contracts/vendor/IPrimusZKTLS.sol',
];
function compile() {
    const sources = Object.fromEntries(sourceFiles.map(file => [file, { content: fs.readFileSync(file, 'utf8') }]));
    const settings = {
        evmVersion: 'shanghai',
        viaIR: true,
        optimizer: { enabled: true, runs: 200 },
        outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'] } },
    };
    const input = { language: 'Solidity', sources, settings };
    const result = JSON.parse(solc.compile(JSON.stringify(input), {
        import: file => {
            try { return { contents: fs.readFileSync('node_modules/' + file, 'utf8') }; }
            catch { return { error: 'Missing Solidity dependency ' + file }; }
        },
    }));
    const errors = result.errors?.filter(error => error.severity === 'error') ?? [];
    if (errors.length) throw Error(errors.map(error => error.formattedMessage).join('\n'));
    return result.contracts;
}
if (require.main === module) {
    const contracts = compile();
    fs.mkdirSync('build', { recursive: true });
    for (const [file, name] of [['contracts/PatchGate.sol','PatchGate'], ['contracts/PatchGateDeployment.sol','PatchGateDeployment'], ['contracts/vendor/PrimusZKTLS.sol','PrimusZKTLS']]) {
        fs.writeFileSync('build/' + name + '.json', JSON.stringify(contracts[file][name]));
    }
    console.log('Compiled PatchGate and the frozen Primus verifier.');
}
module.exports = { compile };
