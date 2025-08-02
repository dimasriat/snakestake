// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "forge-std/Test.sol";
import "../src/SnakeStakeFactory.sol";
import "../src/SnakeStakeRoom.sol";

contract SnakeStakeFactoryTest is Test {
    SnakeStakeFactory public factory;
    address public owner = address(this);
    address public player1 = address(0x1);
    address public player2 = address(0x2);
    uint256 public entryFee = 0.001 ether;
    
    event RoomCreated(string indexed roomId, address indexed room, uint256 entryFee);
    
    function setUp() public {
        factory = new SnakeStakeFactory();
        
        // Fund test accounts
        vm.deal(player1, 1 ether);
        vm.deal(player2, 1 ether);
    }
    
    function testOwner() public {
        assertEq(factory.owner(), owner);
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
        
        // Players join
        vm.prank(player1);
        room.joinGame{value: entryFee}();
        
        vm.prank(player2);
        room.joinGame{value: entryFee}();
        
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
        
        // Players join
        vm.prank(player1);
        room.joinGame{value: entryFee}();
        
        vm.prank(player2);
        room.joinGame{value: entryFee}();
        
        assertEq(room.potSize(), entryFee * 2);
        
        // Game ends
        factory.endGame(roomId, player2);
        
        // Winner claims
        uint256 balanceBefore = player2.balance;
        vm.prank(player2);
        room.claimPrize();
        
        assertEq(player2.balance, balanceBefore + (entryFee * 2));
        assertEq(room.potSize(), 0);
    }
}