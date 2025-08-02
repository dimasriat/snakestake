// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "forge-std/Test.sol";
import "../src/SnakeStakeFactory.sol";
import "../src/SnakeStakeRoom.sol";
import "../src/mocks/MockERC20.sol";

contract SnakeStakeFactoryTest is Test {
    SnakeStakeFactory public factory;
    MockERC20 public token;
    address public owner = address(this);
    address public player1 = address(0x1);
    address public player2 = address(0x2);
    uint256 public entryFee = 100 * 10**18; // 100 tokens
    
    event RoomCreated(string indexed roomId, address indexed room, uint256 entryFee);
    event StakingTokenSet(address indexed token);
    
    function setUp() public {
        factory = new SnakeStakeFactory();
        
        // Deploy mock token
        token = new MockERC20("Snake Token", "SNAKE", 18);
        
        // Set staking token
        factory.setStakingToken(address(token));
        
        // Mint tokens to test accounts
        token.mint(player1, 1000 * 10**18);
        token.mint(player2, 1000 * 10**18);
    }
    
    function testOwner() public {
        assertEq(factory.owner(), owner);
    }
    
    function testSetStakingToken() public {
        assertEq(factory.stakingToken(), address(token));
    }
    
    function testOnlyOwnerCanSetStakingToken() public {
        vm.prank(player1);
        vm.expectRevert("Only owner");
        factory.setStakingToken(address(0x123));
    }
    
    function testCannotCreateRoomWithoutStakingToken() public {
        // Deploy new factory without setting token
        SnakeStakeFactory newFactory = new SnakeStakeFactory();
        
        vm.expectRevert("Staking token not set");
        newFactory.createRoom("test-room", entryFee);
    }
    
    function testCreateRoom() public {
        string memory roomId = "test-room-1";
        
        address roomAddress = factory.createRoom(roomId, entryFee);
        
        assertEq(factory.rooms(roomId), roomAddress);
        assertEq(factory.getRoomCount(), 1);
        
        // Verify room properties
        SnakeStakeRoom room = SnakeStakeRoom(roomAddress);
        assertEq(room.roomId(), roomId);
        assertEq(room.entryFee(), entryFee);
        assertEq(room.factory(), address(factory));
        assertEq(address(room.token()), address(token));
    }
    
    function testCannotCreateDuplicateRoom() public {
        string memory roomId = "test-room-1";
        
        factory.createRoom(roomId, entryFee);
        
        vm.expectRevert("Room already exists");
        factory.createRoom(roomId, entryFee);
    }
    
    function testCannotCreateRoomWithZeroFee() public {
        vm.expectRevert("Entry fee must be > 0");
        factory.createRoom("test-room", 0);
    }
    
    function testMultipleRoomCreation() public {
        factory.createRoom("room-1", 0.001 ether);
        factory.createRoom("room-2", 0.002 ether);
        factory.createRoom("room-3", 0.005 ether);
        
        assertEq(factory.getRoomCount(), 3);
    }
    
    function testEndGameFlow() public {
        // Create room
        string memory roomId = "test-room";
        address roomAddress = factory.createRoom(roomId, entryFee);
        SnakeStakeRoom room = SnakeStakeRoom(roomAddress);
        
        // Approve tokens for players
        vm.prank(player1);
        token.approve(address(room), entryFee);
        
        vm.prank(player2);
        token.approve(address(room), entryFee);
        
        // Players join
        vm.prank(player1);
        room.joinGame();
        
        vm.prank(player2);
        room.joinGame();
        
        // Factory ends game
        factory.endGame(roomId, player1);
        
        assertTrue(room.gameEnded());
        assertEq(room.winner(), player1);
    }
    
    function testOnlyOwnerCanEndGame() public {
        string memory roomId = "test-room";
        factory.createRoom(roomId, entryFee);
        
        vm.prank(player1);
        vm.expectRevert("Only owner");
        factory.endGame(roomId, player1);
    }
    
    function testCannotEndNonExistentRoom() public {
        vm.expectRevert("Room does not exist");
        factory.endGame("non-existent", player1);
    }
    
    function testTransferOwnership() public {
        address newOwner = address(0x123);
        
        factory.transferOwnership(newOwner);
        assertEq(factory.owner(), newOwner);
    }
    
    function testOnlyOwnerCanTransferOwnership() public {
        vm.prank(player1);
        vm.expectRevert("Only owner");
        factory.transferOwnership(player1);
    }
    
    function testFullGameFlow() public {
        // Create room
        string memory roomId = "game-1";
        address roomAddress = factory.createRoom(roomId, entryFee);
        SnakeStakeRoom room = SnakeStakeRoom(roomAddress);
        
        // Approve tokens for players
        vm.prank(player1);
        token.approve(address(room), entryFee);
        
        vm.prank(player2);
        token.approve(address(room), entryFee);
        
        // Players join
        vm.prank(player1);
        room.joinGame();
        
        vm.prank(player2);
        room.joinGame();
        
        assertEq(room.potSize(), entryFee * 2);
        
        // Game ends
        factory.endGame(roomId, player2);
        
        // Winner claims
        uint256 balanceBefore = token.balanceOf(player2);
        vm.prank(player2);
        room.claimPrize();
        
        assertEq(token.balanceOf(player2), balanceBefore + (entryFee * 2));
        assertEq(room.potSize(), 0);
    }
}