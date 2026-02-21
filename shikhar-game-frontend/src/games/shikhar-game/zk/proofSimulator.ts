/**
 * proofSimulator.ts — ZK Proof Simulation for Poker
 *
 * Simulates RiscZero STARK proof generation for:
 * - Deck commitment (verifiable shuffle)
 * - Hand commitment (private hole cards)
 * - Winner computation proof
 */

import type { Card, PokerGameState } from '../engine/pokerEngine';

export interface ZKCommitment {
    hash: string;
    timestamp: number;
}

export interface ZKProof {
    proofId: string;
    deckCommitment: string;
    p1HandCommitment: string;
    p2HandCommitment: string;
    communityHash: string;
    winnerClaim: 1 | 2 | 'tie';
    timestamp: number;
    verified: boolean;
}

// ============================================================================
// Commitment Generation
// ============================================================================

async function sha256(data: string): Promise<string> {
    const encoded = new TextEncoder().encode(data);
    const buffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

/** Generate commitment hash for the shuffled deck */
export async function generateDeckCommitment(sessionId: number, handNumber: number): Promise<ZKCommitment> {
    const hash = await sha256(`deck-${sessionId}-hand-${handNumber}-${Date.now()}`);
    return { hash, timestamp: Date.now() };
}

/** Generate commitment hash for a player's hole cards */
export async function generateHandCommitment(cards: Card[]): Promise<ZKCommitment> {
    const cardStr = cards.map(c => `${c.rank}-${c.suit}`).join(',');
    const hash = await sha256(`hand-${cardStr}-${Date.now()}`);
    return { hash, timestamp: Date.now() };
}

// ============================================================================
// Proof Simulation
// ============================================================================

/**
 * Simulate ZK proof generation with progress callback.
 * In production this would call the RiscZero prover.
 */
export async function simulateProofGeneration(
    game: PokerGameState,
    onProgress: (pct: number) => void,
): Promise<ZKProof> {
    const steps = 25;
    for (let i = 0; i <= steps; i++) {
        await new Promise(r => setTimeout(r, 60 + Math.random() * 40));
        onProgress(Math.min(Math.round((i / steps) * 100), 100));
    }

    const deckHash = await sha256(`deck-${game.sessionId}-${game.handNumber}`);
    const p1Hash = await sha256(game.player1.holeCards.map(c => `${c.rank}${c.suit}`).join(''));
    const p2Hash = await sha256(game.player2.holeCards.map(c => `${c.rank}${c.suit}`).join(''));
    const commHash = await sha256(game.communityCards.map(c => `${c.rank}${c.suit}`).join(''));

    return {
        proofId: `zk-${Date.now().toString(36)}`,
        deckCommitment: deckHash,
        p1HandCommitment: p1Hash,
        p2HandCommitment: p2Hash,
        communityHash: commHash,
        winnerClaim: game.winner ?? 'tie',
        timestamp: Date.now(),
        verified: false,
    };
}

/** Simulate on-chain proof verification */
export async function verifyProof(proof: ZKProof): Promise<ZKProof> {
    await new Promise(r => setTimeout(r, 800));
    return { ...proof, verified: true };
}
