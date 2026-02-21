/**
 * handEvaluator.ts — Texas Hold'em Hand Evaluation Engine
 *
 * Evaluates the best 5-card hand from 7 cards, supports all 10 hand rankings,
 * and includes full tie-breaker logic via kicker comparison.
 */

import type { Card } from './pokerEngine';

// ============================================================================
// Types
// ============================================================================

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
    kickers: number[];
    bestCards: Card[];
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

// ============================================================================
// Public API
// ============================================================================

/**
 * Evaluate the best 5-card hand from up to 7 cards.
 * Uses combinatorial approach: all C(7,5) = 21 combinations.
 */
export function evaluateHand(cards: Card[]): EvaluatedHand {
    if (cards.length < 5) {
        return {
            rank: HandRank.HighCard,
            name: 'High Card',
            kickers: cards.map(c => c.rank).sort((a, b) => b - a),
            bestCards: cards,
        };
    }

    const combos = getCombinations(cards, 5);
    let best: EvaluatedHand | null = null;

    for (const combo of combos) {
        const hand = evaluate5Cards(combo);
        if (!best || compareHands(hand, best) > 0) {
            best = hand;
        }
    }

    return best!;
}

/**
 * Compare two hands.
 * Returns > 0 if hand1 wins, < 0 if hand2 wins, 0 if tie.
 */
export function compareHands(h1: EvaluatedHand, h2: EvaluatedHand): number {
    if (h1.rank !== h2.rank) return h1.rank - h2.rank;
    for (let i = 0; i < Math.min(h1.kickers.length, h2.kickers.length); i++) {
        if (h1.kickers[i] !== h2.kickers[i]) return h1.kickers[i] - h2.kickers[i];
    }
    return 0;
}

// ============================================================================
// Internals
// ============================================================================

function getCombinations(arr: Card[], k: number): Card[][] {
    const results: Card[][] = [];
    const combo: Card[] = [];
    function recurse(start: number, depth: number) {
        if (depth === k) { results.push([...combo]); return; }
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
    const isWheel = checkWheel(ranks);

    const rankCounts: Record<number, number> = {};
    for (const r of ranks) rankCounts[r] = (rankCounts[r] || 0) + 1;
    const counts = Object.entries(rankCounts)
        .map(([rank, count]) => ({ rank: Number(rank), count }))
        .sort((a, b) => b.count - a.count || b.rank - a.rank);

    if (isFlush && isStraight && ranks[0] === 14)
        return { rank: HandRank.RoyalFlush, name: 'Royal Flush', kickers: ranks, bestCards: sorted };

    if (isFlush && (isStraight || isWheel))
        return { rank: HandRank.StraightFlush, name: 'Straight Flush', kickers: [isWheel ? 5 : ranks[0]], bestCards: sorted };

    if (counts[0].count === 4)
        return { rank: HandRank.FourOfAKind, name: 'Four of a Kind', kickers: [counts[0].rank, counts[1].rank], bestCards: sorted };

    if (counts[0].count === 3 && counts[1].count === 2)
        return { rank: HandRank.FullHouse, name: 'Full House', kickers: [counts[0].rank, counts[1].rank], bestCards: sorted };

    if (isFlush)
        return { rank: HandRank.Flush, name: 'Flush', kickers: ranks, bestCards: sorted };

    if (isStraight || isWheel)
        return { rank: HandRank.Straight, name: 'Straight', kickers: [isWheel ? 5 : ranks[0]], bestCards: sorted };

    if (counts[0].count === 3) {
        const k = counts.filter(c => c.count === 1).map(c => c.rank).sort((a, b) => b - a);
        return { rank: HandRank.ThreeOfAKind, name: 'Three of a Kind', kickers: [counts[0].rank, ...k], bestCards: sorted };
    }

    if (counts[0].count === 2 && counts[1].count === 2) {
        const hi = Math.max(counts[0].rank, counts[1].rank);
        const lo = Math.min(counts[0].rank, counts[1].rank);
        return { rank: HandRank.TwoPair, name: 'Two Pair', kickers: [hi, lo, counts[2].rank], bestCards: sorted };
    }

    if (counts[0].count === 2) {
        const k = counts.filter(c => c.count === 1).map(c => c.rank).sort((a, b) => b - a);
        return { rank: HandRank.OnePair, name: 'One Pair', kickers: [counts[0].rank, ...k], bestCards: sorted };
    }

    return { rank: HandRank.HighCard, name: 'High Card', kickers: ranks, bestCards: sorted };
}

function checkStraight(sorted: number[]): boolean {
    for (let i = 0; i < sorted.length - 1; i++) {
        if (sorted[i] - sorted[i + 1] !== 1) return false;
    }
    return true;
}

function checkWheel(sorted: number[]): boolean {
    return sorted[0] === 14 && sorted[1] === 5 && sorted[2] === 4 && sorted[3] === 3 && sorted[4] === 2;
}
