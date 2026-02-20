#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::{testutils::Address as _, Address, Env, BytesN};

    // Helper: deploy a mock game hub for tests
    mod mock_game_hub {
        soroban_sdk::contractimport!(
            file = "../../target/wasm32v1-none/release/mock_game_hub.wasm"
        );
    }

    fn setup_test() -> (Env, Address, Address, Address, Address, u32) {
        let env = Env::default();
        env.mock_all_auths();

        // Deploy mock game hub
        let hub_id = env.register(mock_game_hub::WASM, ());
        let admin = Address::generate(&env);
        let player1 = Address::generate(&env);
        let player2 = Address::generate(&env);

        // Deploy our contract
        let contract_id = env.register(ShikharGameContract, (&admin, &hub_id));

        let session_id: u32 = 12345;

        (env, contract_id, player1, player2, admin, session_id)
    }

    fn start_and_commit(env: &Env, contract_id: &Address, player1: &Address, player2: &Address, session_id: u32) {
        let client = ShikharGameContractClient::new(env, contract_id);

        // Start game
        client.start_game(&session_id, player1, player2, &100, &100);

        // Commit decks
        let commitment = BytesN::from_array(env, &[1u8; 32]);
        client.commit_deck(&session_id, player1, &commitment);
        client.commit_deck(&session_id, player2, &commitment);
    }

    #[test]
    fn test_start_game() {
        let (env, contract_id, player1, player2, _admin, session_id) = setup_test();
        let client = ShikharGameContractClient::new(&env, &contract_id);

        client.start_game(&session_id, &player1, &player2, &100, &100);

        let game = client.get_game(&session_id);
        assert_eq!(game.phase, 0); // Setup
        assert_eq!(game.p1_chips, STARTING_CHIPS - SMALL_BLIND);
        assert_eq!(game.p2_chips, STARTING_CHIPS - BIG_BLIND);
        assert_eq!(game.pot, SMALL_BLIND + BIG_BLIND);
    }

    #[test]
    fn test_commit_deck() {
        let (env, contract_id, player1, player2, _admin, session_id) = setup_test();
        start_and_commit(&env, &contract_id, &player1, &player2, session_id);

        let game = ShikharGameContractClient::new(&env, &contract_id).get_game(&session_id);
        assert_eq!(game.phase, 1); // PreFlop
        assert!(game.p1_commitment.is_some());
        assert!(game.p2_commitment.is_some());
    }

    #[test]
    fn test_place_bet_check() {
        let (env, contract_id, player1, player2, _admin, session_id) = setup_test();
        start_and_commit(&env, &contract_id, &player1, &player2, session_id);

        let client = ShikharGameContractClient::new(&env, &contract_id);

        // P1 calls (matches big blind)
        client.place_bet(&session_id, &player1, &BetAction::Call, &0);

        let game = client.get_game(&session_id);
        assert_eq!(game.active_player, 2);
        assert_eq!(game.p1_bet, BIG_BLIND);
    }

    #[test]
    fn test_place_bet_fold() {
        let (env, contract_id, player1, player2, _admin, session_id) = setup_test();
        start_and_commit(&env, &contract_id, &player1, &player2, session_id);

        let client = ShikharGameContractClient::new(&env, &contract_id);

        // P1 folds
        client.place_bet(&session_id, &player1, &BetAction::Fold, &0);

        let game = client.get_game(&session_id);
        assert!(game.p1_folded);
        assert_eq!(game.phase, 6); // Finished
        assert_eq!(game.winner.unwrap(), player2);
    }

    #[test]
    fn test_place_bet_raise() {
        let (env, contract_id, player1, player2, _admin, session_id) = setup_test();
        start_and_commit(&env, &contract_id, &player1, &player2, session_id);

        let client = ShikharGameContractClient::new(&env, &contract_id);

        // P1 raises to 10
        client.place_bet(&session_id, &player1, &BetAction::Raise, &10);

        let game = client.get_game(&session_id);
        assert_eq!(game.current_bet, 10);
        assert_eq!(game.active_player, 2);
    }

    #[test]
    fn test_advance_round() {
        let (env, contract_id, player1, player2, _admin, session_id) = setup_test();
        start_and_commit(&env, &contract_id, &player1, &player2, session_id);

        let client = ShikharGameContractClient::new(&env, &contract_id);

        // P1 calls, P2 checks → round complete
        client.place_bet(&session_id, &player1, &BetAction::Call, &0);
        client.place_bet(&session_id, &player2, &BetAction::Check, &0);

        // Advance to Flop
        client.advance_round(&session_id, &player1);

        let game = client.get_game(&session_id);
        assert_eq!(game.phase, 2); // Flop
        assert_eq!(game.p1_bet, 0);
        assert_eq!(game.p2_bet, 0);
        assert_eq!(game.current_bet, 0);
    }

    #[test]
    fn test_claim_win() {
        let (env, contract_id, player1, player2, _admin, session_id) = setup_test();
        start_and_commit(&env, &contract_id, &player1, &player2, session_id);

        let client = ShikharGameContractClient::new(&env, &contract_id);

        // Play through to showdown (simplified)
        // P1 calls, P2 checks
        client.place_bet(&session_id, &player1, &BetAction::Call, &0);
        client.place_bet(&session_id, &player2, &BetAction::Check, &0);
        client.advance_round(&session_id, &player1); // Flop

        client.place_bet(&session_id, &player1, &BetAction::Check, &0);
        client.place_bet(&session_id, &player2, &BetAction::Check, &0);
        client.advance_round(&session_id, &player1); // Turn

        client.place_bet(&session_id, &player1, &BetAction::Check, &0);
        client.place_bet(&session_id, &player2, &BetAction::Check, &0);
        client.advance_round(&session_id, &player1); // River

        client.place_bet(&session_id, &player1, &BetAction::Check, &0);
        client.place_bet(&session_id, &player2, &BetAction::Check, &0);
        client.advance_round(&session_id, &player1); // Showdown

        let game = client.get_game(&session_id);
        assert_eq!(game.phase, 5); // Showdown

        // P1 claims win
        let receipt = soroban_sdk::Bytes::from_slice(&env, &[0u8; 32]);
        let inputs = soroban_sdk::Bytes::from_slice(&env, &[0u8; 32]);
        client.claim_win(&session_id, &player1, &receipt, &inputs);

        let game = client.get_game(&session_id);
        assert_eq!(game.phase, 6); // Finished
        assert_eq!(game.winner.unwrap(), player1);
    }
}
