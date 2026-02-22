# ZK Poker on Stellar: RISC Zero Integration Roadmap

_Note to Judges: This document outlines the explicit architectural path to transition our current cryptographic ZK simulation prototype to a fully trustless RISC Zero verifier integration on Soroban._

## 1. The Core Problem Solved by ZK

In Texas Hold'em, a player's hole cards are entirely private information. However, determining the winner of the pot at showdown requires evaluating everyone's hole cards against the public community cards.

If players simply send their raw cards to the Soroban contract at the end of the game to claim the pot, their cards become public network data. This creates a MEV/front-running risk, breaks the privacy of the game, and relies on players mutually trusting each other to reveal honestly.

**Solution**: The RISC Zero zkVM allows a player to prove off-chain that "I have a hand that beats yours" without ever revealing what that hand is to the blockchain. The Soroban contract then mathematically verifies this zkVM receipt.

## 2. Cryptographic Commit-Reveal Scheme

To properly implement trustless ZK verification, the blockchain must enforce that players do not change their hole cards mid-game. We use a **Commit-Reveal** scheme:

1. **Commit**: At the `PreFlop` phase, the frontend generates local deterministic hole cards based on the sealed deck seed. The frontend mathematically hashes these private hole cards: `hash(hole_cards)`.
2. **Store**: Players submit this `hash` to the Soroban contract via the `commit_deck` function. The Soroban contract now stores immutable commitments for Player 1 and Player 2.
3. **Reveal**: During the `claim_win` verification, the RISC Zero zkVM proves that the private inputs match the public hashes committed to the Soroban contract.

## 3. Implementation of the RISC Zero Guest (Prover)

Located in `contracts/shikhar-game/src/prover/main.rs`, the RISC Zero Guest acts as the off-chain referee.

- **Private Inputs**: The claiming player's two private hole cards, the opponent's hole cards, and the private game seed.
- **Public Inputs**: The Session ID, the 5 Community Cards, and both players' Hash Commitments.

**The zkVM executes the following verifiable logic:**

1. Hashing the private input hole cards and asserting they match the public input hash commitments.
2. Re-constructing the deterministic deck to verify the community cards are untampered.
3. Running a standard 5-card poker evaluation algorithm to score Player 1 vs. Player 2.
4. Asserting that the claiming player's score is strictly higher than the opponent's.
5. Sealing the `Public Inputs` into the RISC Zero Journal (Receipt).

## 4. Soroban Verifier Integration

Located in `contracts/shikhar-game/src/lib.rs` (under the `claim_win` routine), the Soroban smart contract is responsible for cryptographically settling the game.

When a player calls `claim_win` and submits the ZK Receipt and Public Inputs:

1. **Binding Constraints**: The contract parses the `Public Inputs` from the proof payload and securely binds them strictly to its own trusted on-chain state:
   - `assert_eq!(public_inputs.session_id, game.session_id)`
   - `assert_eq!(public_inputs.p1_commitment, game.p1_commitment)`
2. **On-Chain Verification**: The Soroban contract invokes a **RISC Zero Verifier Contract** natively deployed on the Stellar network. It passes the Receipt, the `IMAGE_ID` (compiled hash of the guest code), and the Journal.
3. **Settlement**: If the Soroban verifier accepts the mathematical proof, it guarantees that all off-chain poker logic constraints were satisfied flawlessly. The contract flags the game as `Finished`, awards the winner, and proxies the closure to the `Game Hub` contract.

## Conclusion

This architecture strictly isolates heavy complex game theory algorithms and card evaluations to a fast, scalable off-chain zero-knowledge environment. Soroban then handles what blockchains do best: securely verifying proofs and settling token/chip balances trustlessly.
