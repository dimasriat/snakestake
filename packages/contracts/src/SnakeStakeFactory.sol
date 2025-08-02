// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./SnakeStakeRoom.sol";

contract SnakeStakeFactory {
    address public owner;
    address public stakingToken;
    mapping(string => address) public rooms;
    address[] public allRooms;
    
    event RoomCreated(string indexed roomId, address indexed room, uint256 entryFee);
    event StakingTokenSet(address indexed token);
    
    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }
    
    constructor() {
        owner = msg.sender;
    }
    
    function setStakingToken(address _token) external onlyOwner {
        require(_token != address(0), "Invalid token address");
        stakingToken = _token;
        emit StakingTokenSet(_token);
    }
    
    function createRoom(
        string memory roomId,
        uint256 entryFee
    ) external returns (address) {
        require(stakingToken != address(0), "Staking token not set");
        require(rooms[roomId] == address(0), "Room already exists");
        require(entryFee > 0, "Entry fee must be > 0");
        
        SnakeStakeRoom room = new SnakeStakeRoom(roomId, entryFee, stakingToken);
        
        rooms[roomId] = address(room);
        allRooms.push(address(room));
        
        emit RoomCreated(roomId, address(room), entryFee);
        
        return address(room);
    }
    
    function endGame(string memory roomId, address winner) external onlyOwner {
        address roomAddress = rooms[roomId];
        require(roomAddress != address(0), "Room does not exist");
        
        SnakeStakeRoom(roomAddress).endGame(winner);
    }
    
    function getRoomCount() external view returns (uint256) {
        return allRooms.length;
    }
    
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "Invalid address");
        owner = newOwner;
    }
}