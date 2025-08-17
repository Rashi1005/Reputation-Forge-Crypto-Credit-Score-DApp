// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract CreditScoreRegistry {
    address public owner;
    mapping(address => uint256) public creditScores;
    mapping(address => string) public auditTrail;

    event ScoreUpdated(address indexed user, uint256 newScore, string reason);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not authorized");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function updateScore(address user, uint256 score, string calldata reason) external onlyOwner {
        creditScores[user] = score;
        auditTrail[user] = reason;
        emit ScoreUpdated(user, score, reason);
    }

    function getScore(address user) external view returns (uint256) {
        return creditScores[user];
    }

    function getAudit(address user) external view returns (string memory) {
        return auditTrail[user];
    }
}
