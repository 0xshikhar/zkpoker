/**
 * pokerEngine.ts — Full Texas Hold'em Poker Engine
 *
 * Handles deck creation, shuffling, dealing, hand evaluation,
 * winner determination, and card display helpers.
 */

// ============================================================================
// Types
// ============================================================================

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;
// 11=J, 12=Q, 13=K, 14=A

export interface Card {
    suit: Suit;
    rank: Rank;
    id: number; // 0-51 unique identifier
}

export enum HandRank {
    HighCard = 0,
    OnePair = 1,
    TwoPair = 2,
    ThreeOfAKind = 3,
    Straight = 4,
    Flush = 5,
    FullHouse = 6,
    FourOfAKind = 7,
    StraightFlush = 8,
    RoyalFlush = 9,
}

export interface EvaluatedHand {
    rank: HandRank;
    name: string;
    /** Kickers for tiebreaking, highest first */
    kickers: number[];
    /** The 5 cards that make the best hand */
    bestCards: Card[];
}

export type BettingAction = 'check' | 'call' | 'raise' | 'fold' | 'allin';

export interface PlayerState {
    address: string;
    holeCards: Card[];
    chips: number;
    currentBet: number;
    folded: boolean;
    isAllIn: boolean;
    hand?: EvaluatedHand;
}

export interface PokerGameState {
    deck: Card[];
    deckIndex: number;
    communityCards: Card[];
    pot: number;
    currentBet: number;
    player1: PlayerState;
    player2: PlayerState;
    phase: 'preflop' | 'flop' | 'turn' | 'river' | 'showdown' | 'complete';
    activePlayer: 1 | 2; // whose turn to bet
    lastAggressor: 1 | 2 | null;
    roundActions: number; // number of actions taken this betting round
    winner: 1 | 2 | 'tie' | null;
    winnerHand: string | null;
}

// ============================================================================
// Deck Management
// ============================================================================

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export function createDeck(): Card[] {
    const deck: Card[] = [];
    let id = 0;
    for (const suit of SUITS) {
        for (const rank of RANKS) {
            deck.push({ suit, rank, id: id++ });
        }
    }
    return deck;
}

/**
 * Deterministic Fisher-Yates shuffle using a seed derived from sessionId.
 * Both players will get the same deck from the same sessionId.
 */
export function shuffleDeck(deck: Card[], seed: number): Card[] {
    const shuffled = [...deck];
    let s = seed;

    // Simple seeded PRNG (mulberry32)
    function nextRandom(): number {
        s |= 0;
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(nextRandom() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

export function dealCards(deck: Card[], startIndex: number, count: number): { cards: Card[]; nextIndex: number } {
    const cards = deck.slice(startIndex, startIndex + count);
    return { cards, nextIndex: startIndex + count };
}

// ============================================================================
// Card Display Helpers
// ============================================================================

const RANK_NAMES: Record<number, string> = {
    2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9',
    10: '10', 11: 'J', 12: 'Q', 13: 'K', 14: 'A',
};

const SUIT_SYMBOLS: Record<Suit, string> = {
    spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣',
};

const SUIT_COLORS: Record<Suit, string> = {
    spades: '#1a1a2e', hearts: '#e63946', diamonds: '#e63946', clubs: '#1a1a2e',
};

export function cardToString(card: Card): string {
    return `${RANK_NAMES[card.rank]}${SUIT_SYMBOLS[card.suit]}`;
}

export function getRankName(rank: Rank): string {
    return RANK_NAMES[rank];
}

export function getSuitSymbol(suit: Suit): string {
    return SUIT_SYMBOLS[suit];
}

export function getSuitColor(suit: Suit): string {
    return SUIT_COLORS[suit];
}

export function isRedSuit(suit: Suit): boolean {
    return suit === 'hearts' || suit === 'diamonds';
}

// ============================================================================
// Hand Evaluation
// ============================================================================

/**
 * Evaluate the best 5-card hand from 7 cards (2 hole + 5 community).
 * Uses combinatorial approach: check all C(7,5) = 21 combinations.
 */
export function evaluateHand(cards: Card[]): EvaluatedHand {
    if (cards.length < 5) {
        return { rank: HandRank.HighCard, name: 'High Card', kickers: cards.map(c => c.rank).sort((a, b) => b - a), bestCards: cards };
    }

    const combinations = getCombinations(cards, 5);
    let bestHand: EvaluatedHand | null = null;

    for (const combo of combinations) {
        const hand = evaluate5Cards(combo);
        if (!bestHand || compareHands(hand, bestHand) > 0) {
            bestHand = hand;
        }
    }

    return bestHand!;
}

function getCombinations(arr: Card[], k: number): Card[][] {
    const results: Card[][] = [];
    const combo: Card[] = [];

    function recurse(start: number, depth: number) {
        if (depth === k) {
            results.push([...combo]);
            return;
        }
        for (let i = start; i < arr.length; i++) {
            combo.push(arr[i]);
            recurse(i + 1, depth + 1);
            combo.pop();
        }
    }

    recurse(0, 0);
    return results;
}

function evaluate5Cards(cards: Card[]): EvaluatedHand {
    const sorted = [...cards].sort((a, b) => b.rank - a.rank);
    const ranks = sorted.map(c => c.rank);
    const suits = sorted.map(c => c.suit);

    const isFlush = suits.every(s => s === suits[0]);
    const isStraight = checkStraight(ranks);
    const isWheel = checkWheel(ranks); // A-2-3-4-5

    // Count rank occurrences
    const rankCounts: Record<number, number> = {};
    for (const r of ranks) {
        rankCounts[r] = (rankCounts[r] || 0) + 1;
    }
    const counts = Object.entries(rankCounts)
        .map(([rank, count]) => ({ rank: Number(rank), count }))
        .sort((a, b) => b.count - a.count || b.rank - a.rank);

    // Royal Flush
    if (isFlush && isStraight && ranks[0] === 14) {
        return { rank: HandRank.RoyalFlush, name: 'Royal Flush', kickers: ranks, bestCards: sorted };
    }

    // Straight Flush
    if (isFlush && (isStraight || isWheel)) {
        const highCard = isWheel ? 5 : ranks[0];
        return { rank: HandRank.StraightFlush, name: 'Straight Flush', kickers: [highCard], bestCards: sorted };
    }

    // Four of a Kind
    if (counts[0].count === 4) {
        const quadRank = counts[0].rank;
        const kicker = counts[1].rank;
        return { rank: HandRank.FourOfAKind, name: 'Four of a Kind', kickers: [quadRank, kicker], bestCards: sorted };
    }

    // Full House
    if (counts[0].count === 3 && counts[1].count === 2) {
        return { rank: HandRank.FullHouse, name: 'Full House', kickers: [counts[0].rank, counts[1].rank], bestCards: sorted };
    }

    // Flush
    if (isFlush) {
        return { rank: HandRank.Flush, name: 'Flush', kickers: ranks, bestCards: sorted };
    }

    // Straight
    if (isStraight || isWheel) {
        const highCard = isWheel ? 5 : ranks[0];
        return { rank: HandRank.Straight, name: 'Straight', kickers: [highCard], bestCards: sorted };
    }

    // Three of a Kind
    if (counts[0].count === 3) {
        const tripRank = counts[0].rank;
        const kickers = counts.filter(c => c.count === 1).map(c => c.rank).sort((a, b) => b - a);
        return { rank: HandRank.ThreeOfAKind, name: 'Three of a Kind', kickers: [tripRank, ...kickers], bestCards: sorted };
    }

    // Two Pair
    if (counts[0].count === 2 && counts[1].count === 2) {
        const highPair = Math.max(counts[0].rank, counts[1].rank);
        const lowPair = Math.min(counts[0].rank, counts[1].rank);
        const kicker = counts[2].rank;
        return { rank: HandRank.TwoPair, name: 'Two Pair', kickers: [highPair, lowPair, kicker], bestCards: sorted };
    }

    // One Pair
    if (counts[0].count === 2) {
        const pairRank = counts[0].rank;
        const kickers = counts.filter(c => c.count === 1).map(c => c.rank).sort((a, b) => b - a);
        return { rank: HandRank.OnePair, name: 'One Pair', kickers: [pairRank, ...kickers], bestCards: sorted };
    }

    // High Card
    return { rank: HandRank.HighCard, name: 'High Card', kickers: ranks, bestCards: sorted };
}

function checkStraight(sortedRanks: number[]): boolean {
    for (let i = 0; i < sortedRanks.length - 1; i++) {
        if (sortedRanks[i] - sortedRanks[i + 1] !== 1) return false;
    }
    return true;
}

function checkWheel(sortedRanks: number[]): boolean {
    // A-2-3-4-5 (sorted desc: 14, 5, 4, 3, 2)
    return sortedRanks[0] === 14 && sortedRanks[1] === 5 && sortedRanks[2] === 4 &&
        sortedRanks[3] === 3 && sortedRanks[4] === 2;
}

/**
 * Compare two hands. Returns:
 *  > 0 if hand1 wins
 *  < 0 if hand2 wins
 *  0 if tie
 */
export function compareHands(hand1: EvaluatedHand, hand2: EvaluatedHand): number {
    if (hand1.rank !== hand2.rank) {
        return hand1.rank - hand2.rank;
    }
    // Same rank — compare kickers
    for (let i = 0; i < Math.min(hand1.kickers.length, hand2.kickers.length); i++) {
        if (hand1.kickers[i] !== hand2.kickers[i]) {
            return hand1.kickers[i] - hand2.kickers[i];
        }
    }
    return 0;
}

// ============================================================================
// Full Game Flow
// ============================================================================

export function initializePokerGame(sessionId: number, p1Address: string, p2Address: string, startingChips: number): PokerGameState {
    const deck = shuffleDeck(createDeck(), sessionId);

    // Deal: burn 0, p1 gets 2, p2 gets 2
    const p1Cards = deck.slice(0, 2);
    const p2Cards = deck.slice(2, 4);
    // Community cards will come from index 4+
    // (In real poker there's a burn card before each street, but for simplicity we skip burns)

    return {
        deck,
        deckIndex: 4,
        communityCards: [],
        pot: 0,
        currentBet: 0,
        player1: {
            address: p1Address,
            holeCards: p1Cards,
            chips: startingChips,
            currentBet: 0,
            folded: false,
            isAllIn: false,
        },
        player2: {
            address: p2Address,
            holeCards: p2Cards,
            chips: startingChips,
            currentBet: 0,
            folded: false,
            isAllIn: false,
        },
        phase: 'preflop',
        activePlayer: 1, // Player 1 acts first pre-flop (small blind)
        lastAggressor: null,
        roundActions: 0,
        winner: null,
        winnerHand: null,
    };
}

export function dealCommunityCards(game: PokerGameState, count: number): PokerGameState {
    const newCards = game.deck.slice(game.deckIndex, game.deckIndex + count);
    return {
        ...game,
        communityCards: [...game.communityCards, ...newCards],
        deckIndex: game.deckIndex + count,
    };
}

export function advancePhase(game: PokerGameState): PokerGameState {
    let updated: PokerGameState = { ...game, currentBet: 0, roundActions: 0, lastAggressor: null as 1 | 2 | null };
    updated.player1 = { ...updated.player1, currentBet: 0 };
    updated.player2 = { ...updated.player2, currentBet: 0 };
    // Reset active player to player 1 for post-flop
    updated.activePlayer = 1;

    switch (game.phase) {
        case 'preflop':
            updated = dealCommunityCards(updated, 3);
            updated.phase = 'flop';
            break;
        case 'flop':
            updated = dealCommunityCards(updated, 1);
            updated.phase = 'turn';
            break;
        case 'turn':
            updated = dealCommunityCards(updated, 1);
            updated.phase = 'river';
            break;
        case 'river':
            updated.phase = 'showdown';
            break;
        default:
            break;
    }

    return updated;
}

/**
 * Process a betting action. Returns the updated game state.
 */
export function processBet(game: PokerGameState, playerNum: 1 | 2, action: BettingAction, raiseAmount?: number): PokerGameState {
    const updated = { ...game };
    const player = playerNum === 1 ? { ...updated.player1 } : { ...updated.player2 };
    const opponent = playerNum === 1 ? updated.player2 : updated.player1;

    if (playerNum === 1) updated.player1 = player;
    else updated.player2 = player;

    switch (action) {
        case 'fold':
            player.folded = true;
            updated.winner = playerNum === 1 ? 2 : 1;
            updated.winnerHand = 'Opponent Folded';
            updated.phase = 'complete';
            break;

        case 'check':
            // Can only check if no current bet or player already matched
            updated.roundActions++;
            updated.activePlayer = playerNum === 1 ? 2 : 1;
            break;

        case 'call': {
            const callAmount = Math.min(updated.currentBet - player.currentBet, player.chips);
            player.chips -= callAmount;
            player.currentBet += callAmount;
            updated.pot += callAmount;
            if (player.chips === 0) player.isAllIn = true;
            updated.roundActions++;
            updated.activePlayer = playerNum === 1 ? 2 : 1;
            break;
        }

        case 'raise': {
            const amount = raiseAmount || updated.currentBet * 2 || Math.floor(player.chips * 0.1);
            const totalNeeded = amount;
            const actualAmount = Math.min(totalNeeded, player.chips);
            // First match the current bet
            const callPortion = updated.currentBet - player.currentBet;
            player.chips -= actualAmount;
            player.currentBet += actualAmount;
            updated.pot += actualAmount;
            updated.currentBet = player.currentBet;
            updated.lastAggressor = playerNum;
            if (player.chips === 0) player.isAllIn = true;
            updated.roundActions++;
            updated.activePlayer = playerNum === 1 ? 2 : 1;
            break;
        }

        case 'allin': {
            const allInAmount = player.chips;
            updated.pot += allInAmount;
            player.currentBet += allInAmount;
            if (player.currentBet > updated.currentBet) {
                updated.currentBet = player.currentBet;
                updated.lastAggressor = playerNum;
            }
            player.chips = 0;
            player.isAllIn = true;
            updated.roundActions++;
            updated.activePlayer = playerNum === 1 ? 2 : 1;
            break;
        }
    }

    return updated;
}

/**
 * Check if the current betting round is complete.
 * A round is complete when:
 * 1. Both players have acted at least once, AND
 * 2. Both players have matched the current bet (or are all-in/folded)
 */
export function isBettingRoundComplete(game: PokerGameState): boolean {
    const p1 = game.player1;
    const p2 = game.player2;

    // If someone folded, game is over
    if (p1.folded || p2.folded) return true;

    // If both are all-in, round is done
    if (p1.isAllIn && p2.isAllIn) return true;

    // Need at least 2 actions (both players acted)
    if (game.roundActions < 2) return false;

    // Both players must have matched the current bet (or be all-in)
    const p1Matched = p1.currentBet === game.currentBet || p1.isAllIn;
    const p2Matched = p2.currentBet === game.currentBet || p2.isAllIn;

    return p1Matched && p2Matched;
}

/**
 * Determine the winner at showdown by evaluating both hands.
 */
export function determineWinner(game: PokerGameState): PokerGameState {
    const updated = { ...game };
    const allCards1 = [...game.player1.holeCards, ...game.communityCards];
    const allCards2 = [...game.player2.holeCards, ...game.communityCards];

    const hand1 = evaluateHand(allCards1);
    const hand2 = evaluateHand(allCards2);

    updated.player1 = { ...updated.player1, hand: hand1 };
    updated.player2 = { ...updated.player2, hand: hand2 };

    const comparison = compareHands(hand1, hand2);

    if (comparison > 0) {
        updated.winner = 1;
        updated.winnerHand = hand1.name;
    } else if (comparison < 0) {
        updated.winner = 2;
        updated.winnerHand = hand2.name;
    } else {
        updated.winner = 'tie';
        updated.winnerHand = `Tie — ${hand1.name}`;
    }

    updated.phase = 'complete';
    return updated;
}

/**
 * Get available actions for the active player.
 */
export function getAvailableActions(game: PokerGameState): BettingAction[] {
    const player = game.activePlayer === 1 ? game.player1 : game.player2;
    if (player.folded || player.isAllIn) return [];

    const actions: BettingAction[] = ['fold'];

    if (game.currentBet === 0 || player.currentBet === game.currentBet) {
        // No bet to match — can check or bet (raise)
        actions.push('check');
        if (player.chips > 0) actions.push('raise');
    } else {
        // There's a bet to match
        const callAmount = game.currentBet - player.currentBet;
        if (callAmount >= player.chips) {
            // Can only call all-in
            actions.push('allin');
        } else {
            actions.push('call');
            if (player.chips > callAmount) actions.push('raise');
        }
    }

    if (player.chips > 0 && !actions.includes('allin')) {
        actions.push('allin');
    }

    return actions;
}

/**
 * Generate a SHA-256 commitment hash for a deck seed (for on-chain commit).
 */
export async function generateCommitment(seed: number): Promise<Uint8Array> {
    const encoder = new TextEncoder();
    const data = encoder.encode(`deck-seed-${seed}-${Date.now()}`);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return new Uint8Array(hashBuffer);
}

export const HAND_RANK_NAMES: Record<HandRank, string> = {
    [HandRank.HighCard]: 'High Card',
    [HandRank.OnePair]: 'One Pair',
    [HandRank.TwoPair]: 'Two Pair',
    [HandRank.ThreeOfAKind]: 'Three of a Kind',
    [HandRank.Straight]: 'Straight',
    [HandRank.Flush]: 'Flush',
    [HandRank.FullHouse]: 'Full House',
    [HandRank.FourOfAKind]: 'Four of a Kind',
    [HandRank.StraightFlush]: 'Straight Flush',
    [HandRank.RoyalFlush]: 'Royal Flush',
};
