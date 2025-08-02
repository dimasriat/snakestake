# SnakeStake Smart Contracts

Smart contracts for the SnakeStake multiplayer game on Etherlink. Players stake ERC20 tokens to join games, and the winner takes all.

## Architecture

- **SnakeStakeFactory**: Factory contract that deploys room contracts and manages the staking token
- **SnakeStakeRoom**: Individual game escrow contracts that hold player stakes
- **ERC20 Token**: The staking token used for all games (set by factory owner)

## Key Features

- One room = one escrow contract
- ERC20 token-based entry fees (not ETH)
- Factory owner controls which token is used for staking
- Winner takes entire pot
- Simple, hackathon-friendly implementation

## Deployment

1. Set your private key in `.env`:
```
PRIVATE_KEY=your_private_key_here
```

2. Deploy to Etherlink testnet:
```shell
$ forge script script/Deploy.s.sol --rpc-url https://node.ghostnet.etherlink.com --broadcast
```

## Usage

1. Factory owner sets the staking token address
2. Anyone can create a room with a specified entry fee
3. Players approve token spending and join the room
4. Backend monitors game and calls `endGame()` with the winner
5. Winner claims the entire pot

## Development

### Build

```shell
$ forge build
```

### Test

```shell
$ forge test
```

### Test with verbosity

```shell
$ forge test -vvv
```

### Local development

```shell
$ anvil
```
