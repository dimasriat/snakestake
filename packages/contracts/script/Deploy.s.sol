// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "forge-std/Script.sol";
import "../src/SnakeStakeFactory.sol";

contract Deploy is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        
        vm.startBroadcast(deployerPrivateKey);
        
        SnakeStakeFactory factory = new SnakeStakeFactory();
        
        console.log("SnakeStakeFactory deployed at:", address(factory));
        console.log("Owner:", factory.owner());
        
        vm.stopBroadcast();
    }
}