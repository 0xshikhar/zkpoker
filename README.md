# zkPoker on Stellar

zkPoker is a 2-player Texas Hold'em style poker prototype built on **Stellar Soroban**, with on-chain multiplayer state settlement and a **real zero-knowledge showdown claim path** verified on-chain natively using Noirlang and UltraHonk!

This project lives inside the **Stellar Game Studio** monorepo and uses its Game Hub + deployment/bindings tooling to ship faster.

<!-- images -->

![zkpoker](./shikhar-game-frontend/public/zkpoker.png)

## Links

- Live Demo : [zkPoker.shikhar.xyz](https://zkpoker.shikhar.xyz/)
- GitHub : [0xshikhar/zkpoker](https://github.com/0xshikhar/zkpoker)
- Demo Video : [Loom Video](https://www.loom.com/share/da1975d7032d4414a35c14afdbc64661)

- Contracts : [CAGUDLOSTMXNSAMR47D6BKIP4BEIH6TKK2VFGWUKQQC2MKZ5CGJZK4WO](https://lab.stellar.org/smart-contracts/contract-explorer?$=network$id=testnet&label=Testnet&horizonUrl=https:////horizon-testnet.stellar.org&rpcUrl=https:////soroban-testnet.stellar.org&passphrase=Test%20SDF%20Network%20/;%20September%202015;&txDashboard$transactionHash=CAGUDLOSTMXNSAMR47D6BKIP4BEIH6TKK2VFGWUKQQC2MKZ5CGJZK4WO;&smartContracts$explorer$contractId=CAGUDLOSTMXNSAMR47D6BKIP4BEIH6TKK2VFGWUKQQC2MKZ5CGJZK4WO;;)

## What This Project Demonstrates

- On-chain multiplayer game state on Soroban (betting, turns, phases, winner claim)
- 2-player browser gameplay using dev wallets (dual-window flow - already preset for users to try)
- Game Hub lifecycle integration (`start_game` / `end_game`)
- Deterministic state reconstruction in the frontend
- **On-chain ZK SNARK verification directly in a Soroban smart contract** using Noirlang and UltraHonk scheme

## Current ZK Status (Completed ✅)

This is a **working on-chain poker prototype with a complete ZK verification path** using Noirlang and Soroban.

What is fully implemented and deployed today:

- Frontend proof generation/verification UX
- **Native Soroban UltraHonk Verifier Contract** deployed to testnet.
- **`shikhar-game` Contract directly invoking the Verifier** during the `claim_win` process.
- Trustless proof evaluation on-chain: The transaction will revert if the SNARK proof is invalid or if the public inputs do not perfectly match the claimed game outcome.
- On-chain game finalization after successful cryptographic winner claim

In this repo hackathon build, the proof payload generation has been integrated via a node script that natively runs Aztec `bb` proofs (using `pack_proof_for_frontend.sh`) due to OS-level sandboxing, and the frontend submits those mathematically sound proofs to the network!

## Card Privacy — Split-Entropy Commit-Reveal

zkPoker implements **provably fair deck shuffling** using a split-entropy commit-reveal scheme:

1. **Each player generates a random 32-byte secret** and commits `SHA-256(secret)` on-chain via `commit_deck(...)`.
2. **The deck seed is derived on-chain** from `SHA-256(p1_commitment || p2_commitment)` — **neither player alone controls the shuffle**.
3. **Opponent hole cards are hidden** in the UI until showdown. Players only see their own 2 cards.
4. **At showdown**, the ZK proof cryptographically verifies the winner against the committed deck state.

| Property      | Guarantee                                                     |
| ------------- | ------------------------------------------------------------- |
| **Fairness**  | Neither player alone can predict or manipulate the deck order |
| **Integrity** | UltraHonk ZK proof verifies the correct winner on-chain       |
| **Privacy**   | Opponent cards hidden until showdown                          |

## Repo Layout (zkPoker-Relevant)

- `contracts/shikhar-game/` - Soroban zkPoker contract (betting/game state machine)
- `contracts/mock-game-hub/` - Game Hub used for lifecycle integration
- `shikhar-game-frontend/` - standalone zkPoker frontend
- `bindings/shikhar_game/` - generated TypeScript bindings (source of truth)
- `deployment.json` - latest deployment metadata (testnet contract IDs)
- `README.md` - hack submission README (detailed)

## Architecture Overview

### 1. Soroban Contract (`contracts/shikhar-game`)

Core responsibilities:

- Start and manage 2-player sessions
- Enforce player auth and turn order
- Process betting actions (`check`, `call`, `raise`, `fold`, `allin`)
- Advance betting rounds (`preflop`, `flop`, `turn`, `river`, `showdown`)
- Accept winner claims and finalize the game
- Expose `get_game(...)` for frontend polling/state sync

### 2. Game Hub (`contracts/mock-game-hub`)

zkPoker follows the Stellar Game Studio Game Hub lifecycle pattern:

- `start_game(...)` is called when a session begins
- `end_game(...)` is called when the winner is finalized

This keeps session lifecycle and scoring integration compatible with the rest of the ecosystem.

### 3. Frontend (`shikhar-game-frontend`)

Core responsibilities:

- Wallet / dev-wallet switching (Player 1 / Player 2)
- Multi-sig start-game flow
- Polling on-chain game state via `get_game(...)`
- Deterministic local poker rendering (cards/table UX)
- Showdown flow and proof submission

## Gameplay Flow (Current Prototype)

1. Player 1 creates a game in the frontend.
2. Player 1 and Player 2 co-sign `start_game(...)` (multi-sig auth flow).
3. Contract records the session and initial betting state.
4. Both players commit via `commit_deck(...)`.
5. Contract advances from `Setup` to `PreFlop` once both commitments are present.
6. Players submit betting actions on-chain with `place_bet(...)`.
7. A player advances the round using `advance_round(...)` when the betting round is complete.
8. At showdown, frontend simulates ZK proof generation/verification and computes winner.
9. Winner submits `claim_win(session_id, zk_receipt, public_inputs)`.
10. Contract finalizes winner and calls Game Hub `end_game(...)`.

## What Runs On-Chain vs Off-Chain

### On-chain (implemented)

- Session lifecycle
- Betting state and round progression
- Turn validation and action validation
- Winner claim transaction and finalization
- Game Hub integration
- **Real ZK proof cryptographic verification via Noirlang UltraHonk verifier contract**

### Off-chain (implemented)

- Card rendering and local UX
- Deterministic state reconstruction for table display
- Cryptographic proof generation over Player hands + Community cards using Aztec backend

## Local Development Setup

Prerequisites:

- `bun`
- Rust toolchain (for Soroban contract builds)
- Soroban build dependencies (if rebuilding contracts)

### Install dependencies

```bash
bun install
```

### Full setup (build + deploy + bindings + env)

```bash
bun run setup
```

### Run zkPoker frontend (recommended)

```bash
bun run dev:game shikhar-game
```

Alternative:

```bash
cd shikhar-game-frontend
bun run dev
```

## Common Commands (zkPoker)

```bash
# Build Soroban contract
bun run build shikhar-game

# Deploy to Stellar testnet
bun run deploy shikhar-game

# (New!) Pack Noir ZK Proofs into Frontend
cd ../Noirlang-Experiments && ./pack_proof_for_frontend.sh

# Regenerate bindings after contract changes
bun run bindings shikhar-game

# Run standalone frontend
bun run dev:game shikhar-game

# Production export + build
bun run publish shikhar-game --build
```

## Dual-Window Demo Instructions (Judges / Reviewers)

1. Open the frontend in two browser windows.
2. Switch window A to dev wallet Player 1.
3. Switch window B to dev wallet Player 2.
4. In window A, create a game.
5. Share/copy the session ID to window B.
6. In window B, join using the session ID.
7. Place bets from the active player window.
8. Advance rounds as betting completes.
9. At showdown, trigger proof generation (prototype UX).
10. Submit `claim_win(...)` from the winning player.

## Testnet Deployment (Current `deployment.json`)

Network:

- `testnet`
- RPC: `https://soroban-testnet.stellar.org`
- Network passphrase: `Test SDF Network ; September 2015`

Contract IDs:

- `shikhar-game`: `CAGUDLOSTMXNSAMR47D6BKIP4BEIH6TKK2VFGWUKQQC2MKZ5CGJZK4WO`
- `mock-game-hub`: `CB4VZAT2U3UC6XFK3N23SKRF2NDCMP3QHJYMCHHFMZO7MRQO6DQ2EMYG`
- `ultrahonk_verifier`: `CD4UJ5OURC33IZUDX25BC5WNYFDHQHLN5Z4UID57MJUZQ4YCKQZDU2LG`

Dev wallet public addresses:

- Admin: `GA7TC22DCKBBBQLETASZMSKIHW5HQCF4H3DMRHD5YUTNKRIAJYGH2HOP`
- Player 1: `GBPL72NNPBWMRLGAZAIZGQJR526RWVS5TIYO44ZDSDD2KZ7ZKOT5UEEF`
- Player 2: `GB32UOPKLA4KMW3CNZFRFRAAK6JNF24B3K2M6DQF36PGSYKPVPFE2JU6`

## Submission Docs (Hackathon)

- Detailed hack README: `README-zk-poker-stellar-hack.md`
- Pitch deck (10-slide outline): `pitch-deck.md`
- Integration / status logs: `shikhar-game-status.md`

## Known Limitations (Current Prototype)

- Deck fairness / commitment scheme is prototype-grade and should be hardened for production (currently a straightforward seeded Hash approach).
- Contract test coverage should be expanded for poker edge cases and adversarial flows.

## Roadmap

- Fully decentralize the `bb prove` step via WASM running entirely in the browser (removing the need for local node scripts).
- Bind all public inputs universally to commitments and showdown state.
- Improve deck commitment/fairness model.
- Add comprehensive contract tests and game-history UX.

## Why This Is in the Stellar Game Studio Monorepo

We intentionally kept zkPoker inside the monorepo for the hackathon because it provides:

- Faster Soroban contract build/deploy scripts
- Existing Game Hub pattern integration
- Generated bindings workflow
- Dev wallet setup and testnet-ready frontend flow

This reduced infrastructure overhead and let us focus on shipping gameplay and ZK integration UX.

## License

MIT License - see `LICENSE`.
