// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "forge-std/Test.sol";
import "../src/SnakeStakeRoom.sol";

contract SnakeStakeRoomTest is Test {
    SnakeStakeRoom public room;
    address public factory = address(this);
    address public player1 = address(0x1);
    address public player2 = address(0x2);
    address public player3 = address(0x3);
    uint256 public entryFee = 0.001 ether;
    
    function setUp() public {
        room = new SnakeStakeRoom("test-room", entryFee);
        
        // Fund test accounts
        vm.deal(player1, 1 ether);
        vm.deal(player2, 1 ether);
        vm.deal(player3, 1 ether);
    }
    
    function testJoinGame() public {
        // Player 1 joins
        vm.prank(player1);
        room.joinGame{value: entryFee}();
        
        assertTrue(room.hasJoined(player1));
        assertEq(room.playerCount(), 1);
        assertEq(room.potSize(), entryFee);
    }
    
    function testCannotJoinWithWrongFee() public {
        vm.prank(player1);
        vm.expectRevert("Incorrect entry fee");
        room.joinGame{value: 0.002 ether}();
    }
    
    function testCannotJoinTwice() public {
        vm.prank(player1);
        room.joinGame{value: entryFee}();
        
        vm.prank(player1);
        vm.expectRevert("Already joined");
        room.joinGame{value: entryFee}();
    }
    
    function testMultiplePlayersCanJoin() public {
        vm.prank(player1);
        room.joinGame{value: entryFee}();
        
        vm.prank(player2);
        room.joinGame{value: entryFee}();
        
        vm.prank(player3);
        room.joinGame{value: entryFee}();
        
        assertEq(room.playerCount(), 3);
        assertEq(room.potSize(), entryFee * 3);
    }
    
    function testOnlyFactoryCanEndGame() public {
        vm.prank(player1);
        room.joinGame{value: entryFee}();
        
        vm.prank(player1);
        vm.expectRevert("Only factory can call");
        room.endGame(player1);
    }
    
    function testEndGameWithValidWinner() public {
        // Players join
        vm.prank(player1);
        room.joinGame{value: entryFee}();
        vm.prank(player2);
        room.joinGame{value: entryFee}();
        
        // Factory ends game
        room.endGame(player1);
        
        assertTrue(room.gameEnded());
        assertEq(room.winner(), player1);
    }
    
    function testCannotEndGameWithNonPlayer() public {
        vm.prank(player1);
        room.joinGame{value: entryFee}();
        
        vm.expectRevert("Winner must be a player");
        room.endGame(player3); // player3 didn't join
    }
    
    function testWinnerCanClaimPrize() public {
        // Setup game
        vm.prank(player1);
        room.joinGame{value: entryFee}();
        vm.prank(player2);
        room.joinGame{value: entryFee}();
        
        uint256 expectedPrize = entryFee * 2;
        
        // End game
        room.endGame(player1);
        
        // Check winner balance before claim
        uint256 balanceBefore = player1.balance;
        
        // Winner claims
        vm.prank(player1);
        room.claimPrize();
        
        // Check winner received prize
        assertEq(player1.balance, balanceBefore + expectedPrize);
        assertTrue(room.hasClaimed(player1));
        assertEq(room.potSize(), 0);
    }
    
    function testOnlyWinnerCanClaim() public {
        vm.prank(player1);
        room.joinGame{value: entryFee}();
        vm.prank(player2);
        room.joinGame{value: entryFee}();
        
        room.endGame(player1);
        
        // Non-winner tries to claim
        vm.prank(player2);
        vm.expectRevert("Only winner can claim");
        room.claimPrize();
    }
    
    function testCannotClaimTwice() public {
        vm.prank(player1);
        room.joinGame{value: entryFee}();
        
        room.endGame(player1);
        
        vm.prank(player1);
        room.claimPrize();
        
        vm.prank(player1);
        vm.expectRevert("Already claimed");
        room.claimPrize();
    }
    
    function testCannotJoinAfterGameEnded() public {
        vm.prank(player1);
        room.joinGame{value: entryFee}();
        
        room.endGame(player1);
        
        vm.prank(player2);
        vm.expectRevert("Game already ended");
        room.joinGame{value: entryFee}();
    }
}