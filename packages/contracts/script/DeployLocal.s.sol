// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "forge-std/Script.sol";
import "../src/SnakeStakeFactory.sol";
import "../src/mocks/MockERC20.sol";

contract DeployLocal is Script {
    function run() external {
        // Use default anvil account 0
        uint256 deployerPrivateKey = 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80;
        
        vm.startBroadcast(deployerPrivateKey);
        
        // Deploy factory
        SnakeStakeFactory factory = new SnakeStakeFactory();
        console.log("SnakeStakeFactory deployed at:", address(factory));
        
        // Deploy mock token
        MockERC20 token = new MockERC20("Snake Token", "SNAKE", 18);
        console.log("Token deployed at:", address(token));
        
        // Mint tokens to first few anvil accounts for testing
        address[3] memory testAccounts = [
            0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266, // anvil account 0
            0x70997970C51812dc3A010C7d01b50e0d17dc79C8, // anvil account 1
            0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC  // anvil account 2
        ];
        
        for (uint i = 0; i < testAccounts.length; i++) {
            token.mint(testAccounts[i], 10000 * 10**18);
            console.log("Minted 10000 SNAKE to", testAccounts[i]);
        }
        
        // Set the staking token in factory
        factory.setStakingToken(address(token));
        console.log("Staking token set in factory");
        
        // Create a test room
        address roomAddress = factory.createRoom("test-room-1", 100 * 10**18);
        console.log("Test room created at:", roomAddress);
        
        vm.stopBroadcast();
        
        // Log deployment info
        console.log("\n=== Deployment Summary ===");
        console.log("Factory:", address(factory));
        console.log("Token:", address(token));
        console.log("Test Room:", roomAddress);
        console.log("Entry Fee: 100 SNAKE");
        console.log("\nAdd to server .env:");
        console.log(string.concat("FACTORY_CONTRACT_ADDRESS=", vm.toString(address(factory))));
        console.log("PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80");
    }
}