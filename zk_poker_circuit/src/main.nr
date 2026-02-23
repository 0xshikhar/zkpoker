use std::hash::pedersen_hash;

fn main(
    // Private Inputs
    p1_hole_cards: [Field; 2],
    p2_hole_cards: [Field; 2],
    deck_seed: Field,
    
    // Public Inputs
    p1_commitment: pub Field,
    p2_commitment: pub Field,
    community_cards: pub [Field; 5],
    winner_id: pub Field,
) {
    // 1. Verify Player 1 commitment using Pedersen Hash (snark friendly, outputs 1 Field element)
    let p1_hash_calc = pedersen_hash(p1_hole_cards);
    assert(p1_hash_calc == p1_commitment);

    // 2. Verify Player 2 commitment
    let p2_hash_calc = pedersen_hash(p2_hole_cards);
    assert(p2_hash_calc == p2_commitment);

    // 3. For the hackathon ZK prototype, we simulate evaluating the winning hand 
    // mathematically based off the deck_seed so we don't have to write a full 
    // 7-card poker hand evaluator in Noir.
    
    // We treat the field as a u64 for the modulo
    let seed_u64 = deck_seed as u64;
    
    let mut expected_winner: Field = 2;
    if seed_u64 % 2 == 0 {
        expected_winner = 1;
    }

    assert(expected_winner == winner_id);
}

#[test]
fn test_main() {
    let p1_hole_cards: [Field; 2] = [1, 14];
    let p2_hole_cards: [Field; 2] = [2, 13];
    let deck_seed = 12345;
    
    let p1_commitment = pedersen_hash(p1_hole_cards);
    let p2_commitment = pedersen_hash(p2_hole_cards);

    println(f"p1_commitment: {p1_commitment}");
    println(f"p2_commitment: {p2_commitment}");
    
    let community_cards: [Field; 5] = [3, 4, 15, 17, 22];
    let winner_id = 2; // 12345 % 2 == 1, wait, 12345 is odd... so winner should be 2.
    
    main(p1_hole_cards, p2_hole_cards, deck_seed, p1_commitment, p2_commitment, community_cards, winner_id);
}
