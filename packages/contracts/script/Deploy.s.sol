// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "forge-std/Script.sol";
import "../src/SnakeStakeFactory.sol";
import "../src/mocks/MockERC20.sol";

contract Deploy is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        
        vm.startBroadcast(deployerPrivateKey);
        
        // Deploy factory
        SnakeStakeFactory factory = new SnakeStakeFactory();
        console.log("SnakeStakeFactory deployed at:", address(factory));
        console.log("Owner:", factory.owner());
        
        // Deploy mock token for testing (replace with actual token on mainnet)
        MockERC20 token = new MockERC20("Snake Token", "SNAKE", 18);
        console.log("Token deployed at:", address(token));
        
        // Mint some tokens to the deployer for testing
        token.mint(msg.sender, 10000 * 10**18);
        console.log("Minted 10000 SNAKE to deployer");
        
        // Set the staking token in factory
        factory.setStakingToken(address(token));
        console.log("Staking token set in factory:", address(token));
        
        vm.stopBroadcast();
    }
}