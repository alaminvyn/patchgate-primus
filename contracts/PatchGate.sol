// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Attestation, IPrimusZKTLS} from "./vendor/IPrimusZKTLS.sol";

interface PrimusVerifier is IPrimusZKTLS {
    function encodeAttestation(Attestation calldata proof) external pure returns (bytes32);
}

contract PatchGate {
    error Unauthorized();
    error InvalidRelease();
    error InvalidEvidence();
    error AffectedVersion();
    error Expired();
    error Replay();

    bytes32 public constant POLICY = keccak256("PatchGate/v1/npm/lodash/GHSA-35jh-r3h4-6jhm");
    bytes32 public constant RELEASE_TYPE = keccak256(
        "PatchGateRelease(uint256 chainId,address gate,bytes32 policy,uint256 repositoryId,bytes20 commit,bytes32 tagHash,bytes32 artifactSha256,bytes32 integrityHash,uint32 version,uint64 nonce,uint64 deadline,address operator)"
    );
    address public constant PRIMUS_SIGNER = 0x5Ed3176045F68617B0958a61ac1868875C98C14d;
    uint256 private constant HALF_ORDER = 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0;
    string private constant OSV_URL = "https://api.osv.dev/v1/vulns/GHSA-35jh-r3h4-6jhm";
    string private constant OSV_DATA =
        '{"alias":"CVE-2021-23337","ecosystem":"npm","id":"GHSA-35jh-r3h4-6jhm","package":"lodash","purl":"pkg:npm/lodash","range":"{\\"type\\":\\"SEMVER\\",\\"events\\":[{\\"introduced\\":\\"0\\"},{\\"fixed\\":\\"4.17.21\\"}]}"}';
    string private constant NPM_CONDITIONS =
        '[{"op":"REVEAL_STRING","field":"$.name","reveal_id":"name"},{"op":"REVEAL_STRING","field":"$.version","reveal_id":"version"},{"op":"REVEAL_STRING","field":"$.dist.tarball","reveal_id":"tarball"},{"op":"REVEAL_STRING","field":"$.dist.integrity","reveal_id":"integrity"}]';
    string private constant OSV_CONDITIONS =
        '[{"op":"REVEAL_STRING","field":"$.id","reveal_id":"id"},{"op":"REVEAL_STRING","field":"$.aliases[0]","reveal_id":"alias"},{"op":"REVEAL_STRING","field":"$.affected[0].package.name","reveal_id":"package"},{"op":"REVEAL_STRING","field":"$.affected[0].package.ecosystem","reveal_id":"ecosystem"},{"op":"REVEAL_STRING","field":"$.affected[0].package.purl","reveal_id":"purl"},{"op":"REVEAL_STRING","field":"$.affected[0].ranges[0]","reveal_id":"range"}]';

    struct Release {
        bytes20 commit;
        bytes32 tagHash;
        bytes32 artifactSha256;
        bytes32 integrityHash;
        uint32 version;
        uint64 nonce;
        uint64 deadline;
    }

    struct Request {
        uint64 registeredAt;
        uint64 publishUntil;
    }

    address public immutable operator;
    uint256 public immutable repositoryId;
    PrimusVerifier public immutable verifier;
    mapping(bytes32 => Request) public requests;
    mapping(uint64 => bool) public nonceUsed;

    event Requested(bytes32 indexed releaseDigest, uint64 indexed nonce, uint64 deadline);
    event Authorized(bytes32 indexed releaseDigest, bytes32 npmProof, bytes32 advisoryProof, uint64 publishUntil);

    constructor(address verifierAddress, address releaseOperator, uint256 releaseRepositoryId) {
        if (block.chainid != 84532 || verifierAddress.code.length == 0 || releaseOperator == address(0)
            || releaseRepositoryId == 0) revert InvalidRelease();
        verifier = PrimusVerifier(verifierAddress);
        operator = releaseOperator;
        repositoryId = releaseRepositoryId;
    }

    function releaseDigest(Release calldata release) public view returns (bytes32) {
        return keccak256(abi.encode(RELEASE_TYPE, block.chainid, address(this), POLICY, repositoryId,
            release.commit, release.tagHash, release.artifactSha256, release.integrityHash,
            release.version, release.nonce, release.deadline, operator));
    }

    function register(Release calldata release) external {
        if (msg.sender != operator) revert Unauthorized();
        if (release.commit == bytes20(0) || release.tagHash == bytes32(0) || release.artifactSha256 == bytes32(0)
            || release.integrityHash == bytes32(0) || release.nonce == 0 || (release.version != 20 && release.version != 21)) {
            revert InvalidRelease();
        }
        if (release.deadline <= block.timestamp || release.deadline > block.timestamp + 15 minutes) revert Expired();
        if (nonceUsed[release.nonce]) revert Replay();
        nonceUsed[release.nonce] = true;
        bytes32 digest = releaseDigest(release);
        requests[digest].registeredAt = uint64(block.timestamp);
        emit Requested(digest, release.nonce, release.deadline);
    }

    function preview(Release calldata release, Attestation calldata npm, Attestation calldata advisory)
        public view returns (bytes32 digest)
    {
        digest = releaseDigest(release);
        Request memory request = requests[digest];
        if (request.registeredAt == 0) revert InvalidRelease();
        if (request.publishUntil != 0) revert Replay();
        if (block.timestamp > release.deadline) revert Expired();
        string memory version = release.version == 21 ? "4.17.21" : "4.17.20";
        _verify(npm, digest, request.registeredAt, string.concat("https://registry.npmjs.org/lodash/", version),
            "npm", NPM_CONDITIONS, 4);
        _npmPayload(npm.data, version, release.integrityHash);
        _verify(advisory, digest, request.registeredAt, OSV_URL, "osv", OSV_CONDITIONS, 6);
        if (!_same(advisory.data, OSV_DATA)) revert InvalidEvidence();
        if (release.version != 21) revert AffectedVersion();
    }

    function authorize(Release calldata release, Attestation calldata npm, Attestation calldata advisory) external {
        if (msg.sender != operator) revert Unauthorized();
        bytes32 digest = preview(release, npm, advisory);
        uint64 publishUntil = uint64(block.timestamp + 2 hours);
        requests[digest].publishUntil = publishUntil;
        emit Authorized(digest, keccak256(abi.encode(npm)), keccak256(abi.encode(advisory)), publishUntil);
    }

    function _verify(Attestation calldata proof, bytes32 digest, uint64 registeredAt, string memory url,
        string memory role, string memory conditions, uint256 ruleCount) private view
    {
        if (proof.recipient != operator || proof.timestamp < uint256(registeredAt) * 1000
            || proof.timestamp > (block.timestamp + 30 seconds) * 1000
            || proof.timestamp + 15 minutes * 1000 < block.timestamp * 1000) revert InvalidEvidence();
        if (!_same(proof.request.url, url) || !_same(proof.request.method, "GET") ||
            bytes(proof.request.header).length != 0 || bytes(proof.request.body).length != 0 ||
            !_same(proof.attConditions, conditions) || proof.reponseResolve.length != ruleCount ||
            !_same(proof.additionParams, string.concat('{"algorithmType":"proxytls","scope":"patchgate:', _hex(digest), ':', role, '"}'))) {
            revert InvalidEvidence();
        }
        if (ruleCount == 4) {
            _rule(proof, 0, "name", "$.name");
            _rule(proof, 1, "version", "$.version");
            _rule(proof, 2, "tarball", "$.dist.tarball");
            _rule(proof, 3, "integrity", "$.dist.integrity");
        } else {
            _rule(proof, 0, "id", "$.id");
            _rule(proof, 1, "alias", "$.aliases[0]");
            _rule(proof, 2, "package", "$.affected[0].package.name");
            _rule(proof, 3, "ecosystem", "$.affected[0].package.ecosystem");
            _rule(proof, 4, "purl", "$.affected[0].package.purl");
            _rule(proof, 5, "range", "$.affected[0].ranges[0]");
        }
        if (proof.signatures.length != 1 || proof.signatures[0].length != 65 || proof.attestors.length != 1
            || proof.attestors[0].attestorAddr != PRIMUS_SIGNER || !_same(proof.attestors[0].url, "https://primuslabs.xyz")) {
            revert InvalidEvidence();
        }
        bytes calldata signature = proof.signatures[0];
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly ("memory-safe") {
            r := calldataload(signature.offset)
            s := calldataload(add(signature.offset, 32))
            v := byte(0, calldataload(add(signature.offset, 64)))
        }
        if (uint256(s) > HALF_ORDER || ecrecover(verifier.encodeAttestation(proof), v, r, s) != PRIMUS_SIGNER) {
            revert InvalidEvidence();
        }
        verifier.verifyAttestation(proof);
    }

    function _rule(Attestation calldata proof, uint256 index, string memory key, string memory path) private pure {
        if (!_same(proof.reponseResolve[index].keyName, key) || !_same(proof.reponseResolve[index].parsePath, path)
            || bytes(proof.reponseResolve[index].parseType).length != 0) revert InvalidEvidence();
    }

    function _npmPayload(string calldata value, string memory version, bytes32 integrityHash) private pure {
        bytes calldata data = bytes(value);
        if (data.length != 214) revert InvalidEvidence();
        bytes calldata integrity = data[14:109];
        if (keccak256(integrity) != integrityHash || keccak256(integrity[:7]) != keccak256("sha512-")) {
            revert InvalidEvidence();
        }
        for (uint256 i = 7; i < 92; i++) {
            bytes1 c = integrity[i];
            if (!((c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a)
                || (c >= 0x30 && c <= 0x39) || c == 0x2b || c == 0x2f)) revert InvalidEvidence();
        }
        if (integrity[93] != "=" || integrity[94] != "=" ||
            (integrity[92] != "A" && integrity[92] != "Q" && integrity[92] != "g" && integrity[92] != "w")) {
            revert InvalidEvidence();
        }
        if (!_same(value, string.concat('{"integrity":"', string(integrity),
            '","name":"lodash","tarball":"https://registry.npmjs.org/lodash/-/lodash-', version,
            '.tgz","version":"', version, '"}'))) revert InvalidEvidence();
    }

    function _same(string memory a, string memory b) private pure returns (bool) {
        return keccak256(bytes(a)) == keccak256(bytes(b));
    }

    function _hex(bytes32 value) private pure returns (string memory) {
        bytes memory result = new bytes(64);
        bytes16 symbols = "0123456789abcdef";
        for (uint256 i; i < 32; i++) {
            result[i * 2] = symbols[uint8(value[i]) >> 4];
            result[i * 2 + 1] = symbols[uint8(value[i]) & 15];
        }
        return string(result);
    }
}
