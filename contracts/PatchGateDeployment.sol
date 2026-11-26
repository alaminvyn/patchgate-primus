// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {PatchGate} from "./PatchGate.sol";
import {PrimusZKTLS, Attestor} from "./vendor/PrimusZKTLS.sol";

contract PatchGateDeployment {
    address public constant PRODUCTION_SIGNER = 0x5Ed3176045F68617B0958a61ac1868875C98C14d;
    PrimusZKTLS public immutable verifier;
    PatchGate public immutable gate;

    constructor(address operator, uint256 repositoryId) {
        verifier = new PrimusZKTLS();
        Attestor[] memory attestors = new Attestor[](1);
        attestors[0] = Attestor(PRODUCTION_SIGNER, "https://primuslabs.xyz");
        verifier.initialize(address(this), attestors);
        verifier.renounceOwnership();
        gate = new PatchGate(address(verifier), operator, repositoryId);
    }
}
