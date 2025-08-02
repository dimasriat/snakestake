// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "forge-std/Test.sol";
import "../src/SnakeStakeRoom.sol";
import "../src/mocks/MockERC20.sol";

contract SnakeStakeRoomTest is Test {
    SnakeStakeRoom public room;
    MockERC20 public token;
    address public factory = address(this);
    address public player1 = address(0x1);
    address public player2 = address(0x2);
    address public player3 = address(0x3);
    uint256 public entryFee = 100 * 10**18; // 100 tokens
    
    function setUp() public {
        // Deploy mock token
        token = new MockERC20("Snake Token", "SNAKE", 18);
        
        // Deploy room
        room = new SnakeStakeRoom("test-room", entryFee, address(token));
        
        // Mint tokens to test accounts
        token.mint(player1, 1000 * 10**18);
        token.mint(player2, 1000 * 10**18);
        token.mint(player3, 1000 * 10**18);
        
        // Approve token spending for all players
        vm.prank(player1);
        token.approve(address(room), type(uint256).max);
        
        vm.prank(player2);
        token.approve(address(room), type(uint256).max);
        
        vm.prank(player3);
        token.approve(address(room), type(uint256).max);
    }
    
    function testJoinGame() public {
        // Check initial balances
        uint256 balanceBefore = token.balanceOf(player1);
        
        // Player 1 joins
        vm.prank(player1);
        room.joinGame();
        
        assertTrue(room.hasJoined(player1));
        assertEq(room.playerCount(), 1);
        assertEq(room.potSize(), entryFee);
        assertEq(token.balanceOf(player1), balanceBefore - entryFee);
    }
    
    function testCannotJoinWithoutTokenApproval() public {
        // Create a new player without approval
        address player4 = address(0x4);
        token.mint(player4, 1000 * 10**18);
        
        vm.prank(player4);
        vm.expectRevert("Insufficient allowance");
        room.joinGame();
    }
    
    function testCannotJoinTwice() public {
        vm.prank(player1);
        room.joinGame();
        
        vm.prank(player1);
        vm.expectRevert("Already joined");
        room.joinGame();
    }
    
    function testMultiplePlayersCanJoin() public {
        vm.prank(player1);
        room.joinGame();
        
        vm.prank(player2);
        room.joinGame();
        
        vm.prank(player3);
        room.joinGame();
        
        assertEq(room.playerCount(), 3);
        assertEq(room.potSize(), entryFee * 3);
    }
    
    function testOnlyFactoryCanEndGame() public {
        vm.prank(player1);
        room.joinGame();
        
        vm.prank(player1);
        vm.expectRevert("Only factory can call");
        room.endGame(player1);
    }
    
    function testEndGameWithValidWinner() public {
        // Players join
        vm.prank(player1);
        room.joinGame();
        vm.prank(player2);
        room.joinGame();
        
        // Factory ends game
        room.endGame(player1);
        
        assertTrue(room.gameEnded());
        assertEq(room.winner(), player1);
    }
    
    function testCannotEndGameWithNonPlayer() public {
        vm.prank(player1);
        room.joinGame();
        
        vm.expectRevert("Winner must be a player");
        room.endGame(player3); // player3 didn't join
    }
    
    function testWinnerCanClaimPrize() public {
        // Setup game
        vm.prank(player1);
        room.joinGame();
        vm.prank(player2);
        room.joinGame();
        
        uint256 expectedPrize = entryFee * 2;
        
        // End game
        room.endGame(player1);
        
        // Check winner balance before claim
        uint256 balanceBefore = token.balanceOf(player1);
        
        // Winner claims
        vm.prank(player1);
        room.claimPrize();
        
        // Check winner received prize
        assertEq(token.balanceOf(player1), balanceBefore + expectedPrize);
        assertTrue(room.hasClaimed(player1));
        assertEq(room.potSize(), 0);
    }
    
    function testOnlyWinnerCanClaim() public {
        vm.prank(player1);
        room.joinGame();
        vm.prank(player2);
        room.joinGame();
        
        room.endGame(player1);
        
        // Non-winner tries to claim
        vm.prank(player2);
        vm.expectRevert("Only winner can claim");
        room.claimPrize();
    }
    
    function testCannotClaimTwice() public {
        vm.prank(player1);
        room.joinGame();
        
        room.endGame(player1);
        
        vm.prank(player1);
        room.claimPrize();
        
        vm.prank(player1);
        vm.expectRevert("Already claimed");
        room.claimPrize();
    }
    
    function testCannotJoinAfterGameEnded() public {
        vm.prank(player1);
        room.joinGame();
        
        room.endGame(player1);
        
        vm.prank(player2);
        vm.expectRevert("Game already ended");
        room.joinGame();
    }
}