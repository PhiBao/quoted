// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Minimal ENS resolver for the Quoted testnet name.
/// Stores text records keyed by namehash. Owner-only writes. No funds.
contract QuotedResolver {
    address public immutable owner;
    mapping(bytes32 => mapping(string => string)) private _text;

    constructor() { owner = msg.sender; }

    function setText(bytes32 node, string calldata key, string calldata value) external {
        require(msg.sender == owner, "not owner");
        _text[node][key] = value;
    }

    function text(bytes32 node, string calldata key) external view returns (string memory) {
        return _text[node][key];
    }

    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return interfaceId == 0x59d1d43c; // ITextResolver
    }
}
