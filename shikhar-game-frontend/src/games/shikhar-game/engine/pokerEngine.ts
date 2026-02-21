/**
 * pokerEngine.ts — Core Poker Types, Deck Management & Game Initialization
 *
 * Provides: Card types, deck creation, deterministic shuffle, dealing,
 * card display helpers, and game initialization with blinds.
 */

// ============================================================================
// Types
// ============================================================================

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
    suit: Suit;
    rank: Rank;
    id: number;
}

export type GamePhase =
    | 'WAITING'
    | 'DEALING'
    | 'PREFLOP'
    | 'FLOP'
    | 'TURN'
    | 'RIVER'
    | 'SHOWDOWN'
    | 'FINISHED';

export type BettingAction = 'check' | 'call' | 'raise' | 'fold' | 'allin';

export interface PlayerState {
    address: string;
    holeCards: Card[];
    chips: number;
    currentBet: number;
    totalBetThisHand: number;
    folded: boolean;
    isAllIn: boolean;
    hand?: import('./handEvaluator').EvaluatedHand;
}

export interface PokerGameState {
    deck: Card[];
    deckIndex: number;
    communityCards: Card[];
    pot: number;
    currentBet: number;
    lastRaiseAmount: number;
    player1: PlayerState;
    player2: PlayerState;
    phase: GamePhase;
    activePlayer: 1 | 2;
    lastAggressor: 1 | 2 | null;
    roundActions: number;
    winner: 1 | 2 | 'tie' | null;
    winnerHand: string | null;
    smallBlind: number;
    bigBlind: number;
    handNumber: number;
    sessionId: number;
    deckCommitment?: string;
}

// ============================================================================
// Constants
// ============================================================================

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

const RANK_NAMES: Record<number, string> = {
    2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9',
    10: '10', 11: 'J', 12: 'Q', 13: 'K', 14: 'A',
};

const SUIT_SYMBOLS: Record<Suit, string> = {
    spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣',
};

// ============================================================================
// Deck Management
// ============================================================================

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

/** Deterministic Fisher-Yates shuffle using mulberry32 PRNG */
export function shuffleDeck(deck: Card[], seed: number): Card[] {
    const shuffled = [...deck];
    let s = seed;
    function next(): number {
        s |= 0;
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

// ============================================================================
// Card Display Helpers
// ============================================================================

export function getRankName(rank: Rank): string { return RANK_NAMES[rank]; }
export function getSuitSymbol(suit: Suit): string { return SUIT_SYMBOLS[suit]; }
export function isRedSuit(suit: Suit): boolean { return suit === 'hearts' || suit === 'diamonds'; }
export function cardToString(card: Card): string { return `${RANK_NAMES[card.rank]}${SUIT_SYMBOLS[card.suit]}`; }

// ============================================================================
// Game Initialization
// ============================================================================

const SMALL_BLIND = 1;
const BIG_BLIND = 2;

export function initializePokerGame(
    sessionId: number,
    p1Address: string,
    p2Address: string,
    startingChips: number,
    handNumber: number = 1,
): PokerGameState {
    const deck = shuffleDeck(createDeck(), sessionId + handNumber);

    // Deal 2 cards each
    const p1Cards = deck.slice(0, 2);
    const p2Cards = deck.slice(2, 4);

    // Post blinds: P1 = small blind (dealer), P2 = big blind
    const sb = Math.min(SMALL_BLIND, startingChips);
    const bb = Math.min(BIG_BLIND, startingChips);

    return {
        deck,
        deckIndex: 4,
        communityCards: [],
        pot: sb + bb,
        currentBet: bb,
        lastRaiseAmount: bb,
        player1: {
            address: p1Address,
            holeCards: p1Cards,
            chips: startingChips - sb,
            currentBet: sb,
            totalBetThisHand: sb,
            folded: false,
            isAllIn: startingChips <= sb,
        },
        player2: {
            address: p2Address,
            holeCards: p2Cards,
            chips: startingChips - bb,
            currentBet: bb,
            totalBetThisHand: bb,
            folded: false,
            isAllIn: startingChips <= bb,
        },
        phase: 'PREFLOP',
        activePlayer: 1, // SB acts first preflop
        lastAggressor: 2, // BB is considered the last aggressor preflop
        roundActions: 0,
        winner: null,
        winnerHand: null,
        smallBlind: SMALL_BLIND,
        bigBlind: BIG_BLIND,
        handNumber,
        sessionId,
    };
}
