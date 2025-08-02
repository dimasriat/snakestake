// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./interfaces/IERC20.sol";

contract SnakeStakeRoom {
    // Room configuration
    address public factory;
    string public roomId;
    uint256 public entryFee;
    IERC20 public token;
    
    // Players
    address[] public players;
    mapping(address => bool) public hasJoined;
    mapping(address => bool) public hasClaimed;
    
    // Game state
    bool public gameEnded;
    address public winner;
    
    // Events
    event PlayerJoined(address indexed player);
    event GameEnded(address indexed winner, uint256 prize);
    event PrizeClaimed(address indexed winner, uint256 amount);
    
    modifier onlyFactory() {
        require(msg.sender == factory, "Only factory can call");
        _;
    }
    
    modifier gameNotEnded() {
        require(!gameEnded, "Game already ended");
        _;
    }
    
    constructor(string memory _roomId, uint256 _entryFee, address _token) {
        factory = msg.sender;
        roomId = _roomId;
        entryFee = _entryFee;
        token = IERC20(_token);
    }
    
    function joinGame() external gameNotEnded {
        require(!hasJoined[msg.sender], "Already joined");
        
        // Transfer tokens from player to this contract
        require(
            token.transferFrom(msg.sender, address(this), entryFee),
            "Token transfer failed"
        );
        
        hasJoined[msg.sender] = true;
        players.push(msg.sender);
        
        emit PlayerJoined(msg.sender);
    }
    
    function endGame(address _winner) external onlyFactory gameNotEnded {
        require(hasJoined[_winner], "Winner must be a player");
        
        gameEnded = true;
        winner = _winner;
        
        uint256 prize = token.balanceOf(address(this));
        emit GameEnded(_winner, prize);
    }
    
    function claimPrize() external {
        require(gameEnded, "Game not ended");
        require(msg.sender == winner, "Only winner can claim");
        require(!hasClaimed[msg.sender], "Already claimed");
        
        hasClaimed[msg.sender] = true;
        uint256 prize = token.balanceOf(address(this));
        
        require(token.transfer(msg.sender, prize), "Token transfer failed");
        
        emit PrizeClaimed(msg.sender, prize);
    }
    
    function getPlayers() external view returns (address[] memory) {
        return players;
    }
    
    function playerCount() external view returns (uint256) {
        return players.length;
    }
    
    function potSize() external view returns (uint256) {
        return token.balanceOf(address(this));
    }
}