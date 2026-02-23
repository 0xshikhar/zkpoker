#![no_std]

//! # ZK Texas Hold'em Poker (Soroban)
//!
//! A trustless 2-player poker game on Stellar. The contract stores all betting
//! state so two browser windows can play against each other in real-time by
//! polling `get_game()`.
//!
//! Flow: start_game → commit_deck → place_bet (×N) → advance_round → … → claim_win

use soroban_sdk::{
    Address, Bytes, BytesN, Env, IntoVal, contract, contractclient, contracterror, contractimpl, contracttype, vec
};

// ============================================================================
// GameHub Interface
// ============================================================================

#[contractclient(name = "GameHubClient")]
pub trait GameHub {
    fn start_game(
        env: Env,
        game_id: Address,
        session_id: u32,
        player1: Address,
        player2: Address,
        player1_points: i128,
        player2_points: i128,
    );

    fn end_game(
        env: Env,
        session_id: u32,
        player1_won: bool,
    );
}

// ============================================================================
// UltraHonk Verifier Interface
// ============================================================================

#[contractclient(name = "UltraHonkVerifierClient")]
pub trait UltraHonkVerifier {
    fn verify_proof(env: Env, public_inputs: Bytes, proof_bytes: Bytes);
}

// ============================================================================
// Errors
// ============================================================================

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    GameNotFound = 1,
    NotPlayer = 2,
    AlreadyCommitted = 3,
    BothPlayersNotCommitted = 4,
    InvalidPhase = 5,
    InvalidProof = 6,
    GameAlreadyEnded = 7,
    NotYourTurn = 8,
    InvalidAction = 9,
    InvalidAmount = 10,
    RoundNotComplete = 11,
}

// ============================================================================
// Types
// ============================================================================

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum GamePhase {
    Setup = 0,
    PreFlop = 1,
    Flop = 2,
    Turn = 3,
    River = 4,
    Showdown = 5,
    Finished = 6,
}

/// Betting actions a player can take
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum BetAction {
    Check = 0,
    Call = 1,
    Raise = 2,
    Fold = 3,
    AllIn = 4,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Game {
    pub player1: Address,
    pub player2: Address,
    pub player1_points: i128,
    pub player2_points: i128,
    // Commitments
    pub p1_commitment: Option<BytesN<32>>,
    pub p2_commitment: Option<BytesN<32>>,
    // Deck seed — both clients derive deterministic deck from this
    pub deck_seed: u64,
    // Betting state
    pub pot: u64,
    pub current_bet: u64,
    pub p1_chips: u64,
    pub p2_chips: u64,
    pub p1_bet: u64,
    pub p2_bet: u64,
    pub p1_folded: bool,
    pub p2_folded: bool,
    pub round_actions: u32,
    pub active_player: u32, // 1 or 2
    // Phase & result
    pub phase: GamePhase,
    pub winner: Option<Address>,
    pub winner_hand: Option<soroban_sdk::String>,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Game(u32),
    GameHubAddress,
    Admin,
}

const GAME_TTL_LEDGERS: u32 = 518_400;
const STARTING_CHIPS: u64 = 100;
const SMALL_BLIND: u64 = 1;
const BIG_BLIND: u64 = 2;

// ============================================================================
// Contract
// ============================================================================

#[contract]
pub struct ShikharGameContract;

#[contractimpl]
impl ShikharGameContract {
    pub fn __constructor(env: Env, admin: Address, game_hub: Address) {
        env.storage().instance().set(&DataKey::Admin, &admin);
        env.storage().instance().set(&DataKey::GameHubAddress, &game_hub);
    }

    // ========================================================================
    // Start Game
    // ========================================================================

    pub fn start_game(
        env: Env,
        session_id: u32,
        player1: Address,
        player2: Address,
        player1_points: i128,
        player2_points: i128,
    ) -> Result<(), Error> {
        if player1 == player2 {
            panic!("Cannot play against yourself");
        }

        player1.require_auth_for_args(vec![&env, session_id.into_val(&env), player1_points.into_val(&env)]);
        player2.require_auth_for_args(vec![&env, session_id.into_val(&env), player2_points.into_val(&env)]);

        let game_hub_addr: Address = env.storage().instance()
            .get(&DataKey::GameHubAddress).expect("GameHub not set");
        let game_hub = GameHubClient::new(&env, &game_hub_addr);

        game_hub.start_game(
            &env.current_contract_address(),
            &session_id,
            &player1,
            &player2,
            &player1_points,
            &player2_points,
        );

        // deck_seed = 0 initially; derived from both commitments in commit_deck
        let game = Game {
            player1: player1.clone(),
            player2: player2.clone(),
            player1_points,
            player2_points,
            p1_commitment: None,
            p2_commitment: None,
            deck_seed: 0,
            // Post blinds: P1 = small blind, P2 = big blind
            pot: SMALL_BLIND + BIG_BLIND,
            current_bet: BIG_BLIND,
            p1_chips: STARTING_CHIPS - SMALL_BLIND,
            p2_chips: STARTING_CHIPS - BIG_BLIND,
            p1_bet: SMALL_BLIND,
            p2_bet: BIG_BLIND,
            p1_folded: false,
            p2_folded: false,
            round_actions: 0,
            active_player: 1, // SB (P1) acts first preflop
            phase: GamePhase::Setup,
            winner: None,
            winner_hand: None,
        };

        let key = DataKey::Game(session_id);
        env.storage().temporary().set(&key, &game);
        env.storage().temporary().extend_ttl(&key, GAME_TTL_LEDGERS, GAME_TTL_LEDGERS);

        Ok(())
    }

    // ========================================================================
    // Commit Deck
    // ========================================================================

    pub fn commit_deck(env: Env, session_id: u32, player: Address, commitment: BytesN<32>) -> Result<(), Error> {
        player.require_auth();

        let key = DataKey::Game(session_id);
        let mut game: Game = env.storage().temporary().get(&key).ok_or(Error::GameNotFound)?;

        if game.winner.is_some() { return Err(Error::GameAlreadyEnded); }
        if game.phase != GamePhase::Setup { return Err(Error::InvalidPhase); }

        if player == game.player1 {
            if game.p1_commitment.is_some() { return Err(Error::AlreadyCommitted); }
            game.p1_commitment = Some(commitment);
        } else if player == game.player2 {
            if game.p2_commitment.is_some() { return Err(Error::AlreadyCommitted); }
            game.p2_commitment = Some(commitment);
        } else {
            return Err(Error::NotPlayer);
        }

        // Both committed → derive deck seed from SHA-256(p1_commitment || p2_commitment)
        // This ensures NEITHER player alone controls the deck shuffle.
        if game.p1_commitment.is_some() && game.p2_commitment.is_some() {
            let p1c = game.p1_commitment.clone().unwrap();
            let p2c = game.p2_commitment.clone().unwrap();
            let mut combined = Bytes::new(&env);
            combined.append(&Bytes::from_slice(&env, p1c.to_array().as_slice()));
            combined.append(&Bytes::from_slice(&env, p2c.to_array().as_slice()));
            let hash = env.crypto().sha256(&combined);
            // Take the first 8 bytes of the hash as the deck seed
            let hash_bytes = hash.to_array();
            let seed = u64::from_be_bytes([
                hash_bytes[0], hash_bytes[1], hash_bytes[2], hash_bytes[3],
                hash_bytes[4], hash_bytes[5], hash_bytes[6], hash_bytes[7],
            ]);
            game.deck_seed = seed;
            game.phase = GamePhase::PreFlop;
        }

        env.storage().temporary().set(&key, &game);
        env.storage().temporary().extend_ttl(&key, GAME_TTL_LEDGERS, GAME_TTL_LEDGERS);
        Ok(())
    }

    // ========================================================================
    // Place Bet
    // ========================================================================

    pub fn place_bet(
        env: Env,
        session_id: u32,
        player: Address,
        action: BetAction,
        amount: u64,
    ) -> Result<(), Error> {
        player.require_auth();

        let key = DataKey::Game(session_id);
        let mut game: Game = env.storage().temporary().get(&key).ok_or(Error::GameNotFound)?;

        if game.winner.is_some() { return Err(Error::GameAlreadyEnded); }

        // Must be in a betting phase
        match game.phase {
            GamePhase::PreFlop | GamePhase::Flop | GamePhase::Turn | GamePhase::River => {},
            _ => return Err(Error::InvalidPhase),
        }

        // Check it's the caller's turn
        let player_num = if player == game.player1 { 1u32 } else if player == game.player2 { 2u32 } else { return Err(Error::NotPlayer); };
        if player_num != game.active_player { return Err(Error::NotYourTurn); }

        match action {
            BetAction::Fold => {
                // A fold ends the game immediately, so notify Game Hub on this path too.
                let game_hub_addr: Address = env.storage().instance()
                    .get(&DataKey::GameHubAddress).expect("GameHub not set");
                let game_hub = GameHubClient::new(&env, &game_hub_addr);
                let player1_won = player_num == 2; // P2 folds => P1 wins
                game_hub.end_game(&session_id, &player1_won);

                if player_num == 1 { game.p1_folded = true; } else { game.p2_folded = true; }
                game.winner = Some(if player_num == 1 { game.player2.clone() } else { game.player1.clone() });
                game.phase = GamePhase::Finished;
            },
            BetAction::Check => {
                // Can only check if player already matches current bet
                let my_bet = if player_num == 1 { game.p1_bet } else { game.p2_bet };
                if my_bet < game.current_bet { return Err(Error::InvalidAction); }
                game.round_actions += 1;
                game.active_player = if player_num == 1 { 2 } else { 1 };
            },
            BetAction::Call => {
                let my_bet = if player_num == 1 { game.p1_bet } else { game.p2_bet };
                let my_chips = if player_num == 1 { game.p1_chips } else { game.p2_chips };
                let call_amount = core::cmp::min(game.current_bet - my_bet, my_chips);

                if player_num == 1 {
                    game.p1_chips -= call_amount;
                    game.p1_bet += call_amount;
                } else {
                    game.p2_chips -= call_amount;
                    game.p2_bet += call_amount;
                }
                game.pot += call_amount;
                game.round_actions += 1;
                game.active_player = if player_num == 1 { 2 } else { 1 };
            },
            BetAction::Raise => {
                let my_bet = if player_num == 1 { game.p1_bet } else { game.p2_bet };
                let my_chips = if player_num == 1 { game.p1_chips } else { game.p2_chips };
                let total_needed = core::cmp::min(amount.saturating_sub(my_bet), my_chips);
                let new_bet = my_bet + total_needed;

                if new_bet <= game.current_bet { return Err(Error::InvalidAmount); }

                if player_num == 1 {
                    game.p1_chips -= total_needed;
                    game.p1_bet = new_bet;
                } else {
                    game.p2_chips -= total_needed;
                    game.p2_bet = new_bet;
                }
                game.pot += total_needed;
                game.current_bet = new_bet;
                game.round_actions += 1;
                game.active_player = if player_num == 1 { 2 } else { 1 };
            },
            BetAction::AllIn => {
                let my_chips = if player_num == 1 { game.p1_chips } else { game.p2_chips };
                let my_bet = if player_num == 1 { game.p1_bet } else { game.p2_bet };
                let new_bet = my_bet + my_chips;

                if new_bet > game.current_bet {
                    game.current_bet = new_bet;
                }

                if player_num == 1 {
                    game.p1_bet = new_bet;
                    game.p1_chips = 0;
                } else {
                    game.p2_bet = new_bet;
                    game.p2_chips = 0;
                }
                game.pot += my_chips;
                game.round_actions += 1;
                game.active_player = if player_num == 1 { 2 } else { 1 };
            },
        }

        env.storage().temporary().set(&key, &game);
        env.storage().temporary().extend_ttl(&key, GAME_TTL_LEDGERS, GAME_TTL_LEDGERS);
        Ok(())
    }

    // ========================================================================
    // Advance Round — move from one street to the next
    // ========================================================================

    pub fn advance_round(env: Env, session_id: u32, player: Address) -> Result<(), Error> {
        player.require_auth();

        let key = DataKey::Game(session_id);
        let mut game: Game = env.storage().temporary().get(&key).ok_or(Error::GameNotFound)?;

        if game.winner.is_some() { return Err(Error::GameAlreadyEnded); }
        if player != game.player1 && player != game.player2 { return Err(Error::NotPlayer); }

        // Check round is complete: both acted and bets match
        if game.round_actions < 2 { return Err(Error::RoundNotComplete); }
        let p1_matched = game.p1_bet == game.current_bet || game.p1_chips == 0;
        let p2_matched = game.p2_bet == game.current_bet || game.p2_chips == 0;
        if !p1_matched || !p2_matched { return Err(Error::RoundNotComplete); }

        // Reset per-round state
        game.p1_bet = 0;
        game.p2_bet = 0;
        game.current_bet = 0;
        game.round_actions = 0;
        game.active_player = 1; // P1 acts first post-flop

        // Advance phase
        match game.phase {
            GamePhase::PreFlop => { game.phase = GamePhase::Flop; },
            GamePhase::Flop => { game.phase = GamePhase::Turn; },
            GamePhase::Turn => { game.phase = GamePhase::River; },
            GamePhase::River => { game.phase = GamePhase::Showdown; },
            _ => return Err(Error::InvalidPhase),
        }

        // If both all-in, skip straight to showdown
        if game.p1_chips == 0 && game.p2_chips == 0 {
            game.phase = GamePhase::Showdown;
        }

        env.storage().temporary().set(&key, &game);
        env.storage().temporary().extend_ttl(&key, GAME_TTL_LEDGERS, GAME_TTL_LEDGERS);
        Ok(())
    }

    // ========================================================================
    // Claim Win (ZK Proof Submission)
    // ========================================================================

    pub fn claim_win(env: Env, session_id: u32, player: Address, zk_receipt: Bytes, public_inputs: Bytes) -> Result<Address, Error> {
        player.require_auth();

        let key = DataKey::Game(session_id);
        let mut game: Game = env.storage().temporary().get(&key).ok_or(Error::GameNotFound)?;

        if game.winner.is_some() { return Err(Error::GameAlreadyEnded); }
        if player != game.player1 && player != game.player2 { return Err(Error::NotPlayer); }

        // Hackathon Note: Minimal demo integration.
        // In this prototype, we require payloads to be present.
        if zk_receipt.is_empty() || public_inputs.is_empty() {
            return Err(Error::InvalidProof);
        }

        // =========================================================================================
        // Noirlang UltraHonk Verification
        // =========================================================================================
        
        let verifier_address = Address::from_string(&soroban_sdk::String::from_str(&env, "CD4UJ5OURC33IZUDX25BC5WNYFDHQHLN5Z4UID57MJUZQ4YCKQZDU2LG"));
        let verifier_client = UltraHonkVerifierClient::new(&env, &verifier_address);
        
        // This will panic and revert the transaction if the proof is invalid!
        verifier_client.verify_proof(&public_inputs, &zk_receipt);
        // =========================================================================================

        game.phase = GamePhase::Finished;
        game.winner = Some(player.clone());
        env.storage().temporary().set(&key, &game);
        env.storage().temporary().extend_ttl(&key, GAME_TTL_LEDGERS, GAME_TTL_LEDGERS);

        // Tell GameHub
        let game_hub_addr: Address = env.storage().instance()
            .get(&DataKey::GameHubAddress).expect("GameHub not set");
        let game_hub = GameHubClient::new(&env, &game_hub_addr);
        let player1_won = player == game.player1;
        game_hub.end_game(&session_id, &player1_won);

        Ok(player)
    }

    // ========================================================================
    // Query
    // ========================================================================

    pub fn get_game(env: Env, session_id: u32) -> Result<Game, Error> {
        let key = DataKey::Game(session_id);
        env.storage().temporary().get(&key).ok_or(Error::GameNotFound)
    }

    // ========================================================================
    // Admin
    // ========================================================================

    pub fn get_admin(env: Env) -> Address {
        env.storage().instance().get(&DataKey::Admin).expect("Admin not set")
    }

    pub fn set_admin(env: Env, new_admin: Address) {
        let admin: Address = env.storage().instance().get(&DataKey::Admin).expect("Admin not set");
        admin.require_auth();
        env.storage().instance().set(&DataKey::Admin, &new_admin);
    }

    pub fn get_hub(env: Env) -> Address {
        env.storage().instance().get(&DataKey::GameHubAddress).expect("GameHub not set")
    }

    pub fn set_hub(env: Env, new_hub: Address) {
        let admin: Address = env.storage().instance().get(&DataKey::Admin).expect("Admin not set");
        admin.require_auth();
        env.storage().instance().set(&DataKey::GameHubAddress, &new_hub);
    }

    pub fn upgrade(env: Env, new_wasm_hash: BytesN<32>) {
        let admin: Address = env.storage().instance().get(&DataKey::Admin).expect("Admin not set");
        admin.require_auth();
        env.deployer().update_current_contract_wasm(new_wasm_hash);
    }
}

#[cfg(test)]
mod test;
