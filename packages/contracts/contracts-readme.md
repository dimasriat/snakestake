# SnakeStake Smart Contracts

Smart contracts for the SnakeStake multiplayer betting game on Etherlink.

## Overview

SnakeStake uses a decentralized escrow system where each game room has its own contract to hold player stakes. Winners automatically receive the pot when the game ends.

## Contracts

### SnakeStakeFactory
- Deploys new room contracts
- Manages room registry
- Only owner can end games (acts as oracle)

### SnakeStakeRoom
- Holds stakes for one game
- Players join by sending entry fee
- Winner takes entire pot
- Automatic payout on game end

## Development

### Setup
```bash
# Install dependencies
forge install

# Run tests
forge test

# Run tests with gas reporting
forge test --gas-report
```

### Deployment

1. Create `.env` file:
```
PRIVATE_KEY=your_private_key_here
ETHERLINK_RPC_URL=https://node.testnet.etherlink.com
```

2. Deploy to Etherlink testnet:
```bash
forge script script/Deploy.s.sol --rpc-url etherlink_testnet --broadcast
```

### Testing

Run all tests:
```bash
forge test
```

Run specific test:
```bash
forge test --match-test testJoinGame
```

Run with verbosity:
```bash
forge test -vvvv
```

## Game Flow

1. **Create Room**: Backend calls `factory.createRoom(roomId, entryFee)`
2. **Players Join**: Players call `room.joinGame()` with entry fee
3. **Play Game**: Game happens off-chain
4. **End Game**: Backend calls `factory.endGame(roomId, winnerAddress)`
5. **Claim Prize**: Winner calls `room.claimPrize()` to receive pot

## Integration

### Backend Integration

Monitor events:
- `RoomCreated(roomId, roomAddress, entryFee)`
- `PlayerJoined(player)`
- `GameEnded(winner, prize)`
- `PrizeClaimed(winner, amount)`

### Frontend Integration

Key functions:
- `factory.createRoom()` - Create new game room
- `room.joinGame()` - Join with entry fee
- `room.claimPrize()` - Winner claims pot
- `room.potSize()` - View current prize pool

## Security

- Only factory owner can end games
- Players can only join once
- Winners can only claim once
- No emergency withdraw (keep it simple for hackathon)

## Gas Optimization

- Simple winner-takes-all distribution
- No complex calculations
- Minimal storage usage
- Optimized for Etherlink's low gas environment