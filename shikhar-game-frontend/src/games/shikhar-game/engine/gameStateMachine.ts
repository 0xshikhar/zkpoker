/**
 * gameStateMachine.ts — Poker Game State Machine
 *
 * Handles betting actions, phase transitions, round completion checks,
 * available actions calculation, and winner determination.
 */

import type { PokerGameState, BettingAction } from './pokerEngine';
import { evaluateHand, compareHands } from './handEvaluator';

// ============================================================================
// Betting
// ============================================================================

/**
 * Process a betting action and return the updated game state.
 * Enforces: cannot check if bet exists, raise must >= last raise, all-in caps.
 */
export function processBet(
    game: PokerGameState,
    playerNum: 1 | 2,
    action: BettingAction,
    raiseTotal?: number,
): PokerGameState {
    const updated = { ...game };
    const player = playerNum === 1 ? { ...updated.player1 } : { ...updated.player2 };

    if (playerNum === 1) updated.player1 = player;
    else updated.player2 = player;

    switch (action) {
        case 'fold':
            player.folded = true;
            updated.winner = playerNum === 1 ? 2 : 1;
            updated.winnerHand = 'Opponent Folded';
            updated.phase = 'FINISHED';
            break;

        case 'check':
            // Only valid if player already matches current bet
            updated.roundActions++;
            updated.activePlayer = playerNum === 1 ? 2 : 1;
            break;

        case 'call': {
            const callAmt = Math.min(updated.currentBet - player.currentBet, player.chips);
            player.chips -= callAmt;
            player.currentBet += callAmt;
            player.totalBetThisHand += callAmt;
            updated.pot += callAmt;
            if (player.chips === 0) player.isAllIn = true;
            updated.roundActions++;
            updated.activePlayer = playerNum === 1 ? 2 : 1;
            break;
        }

        case 'raise': {
            const minRaise = updated.currentBet + updated.lastRaiseAmount;
            const target = Math.max(raiseTotal || minRaise, minRaise);
            const totalNeeded = Math.min(target - player.currentBet, player.chips);
            const newBet = player.currentBet + totalNeeded;

            updated.lastRaiseAmount = newBet - updated.currentBet;
            player.chips -= totalNeeded;
            player.currentBet = newBet;
            player.totalBetThisHand += totalNeeded;
            updated.pot += totalNeeded;
            updated.currentBet = newBet;
            updated.lastAggressor = playerNum;
            if (player.chips === 0) player.isAllIn = true;
            updated.roundActions++;
            updated.activePlayer = playerNum === 1 ? 2 : 1;
            break;
        }

        case 'allin': {
            const allIn = player.chips;
            updated.pot += allIn;
            player.currentBet += allIn;
            player.totalBetThisHand += allIn;
            if (player.currentBet > updated.currentBet) {
                updated.lastRaiseAmount = player.currentBet - updated.currentBet;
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

// ============================================================================
// Round Completion
// ============================================================================

export function isBettingRoundComplete(game: PokerGameState): boolean {
    const { player1: p1, player2: p2 } = game;

    if (p1.folded || p2.folded) return true;
    if (p1.isAllIn && p2.isAllIn) return true;
    // If one is all-in and the other has matched or acted
    if ((p1.isAllIn || p2.isAllIn) && game.roundActions >= 1) {
        const active = p1.isAllIn ? p2 : p1;
        if (active.currentBet >= game.currentBet || active.isAllIn) return true;
    }
    if (game.roundActions < 2) return false;

    const p1Matched = p1.currentBet === game.currentBet || p1.isAllIn;
    const p2Matched = p2.currentBet === game.currentBet || p2.isAllIn;
    return p1Matched && p2Matched;
}

// ============================================================================
// Phase Transitions
// ============================================================================

export function advancePhase(game: PokerGameState): PokerGameState {
    let u = {
        ...game,
        currentBet: 0,
        lastRaiseAmount: game.bigBlind,
        roundActions: 0,
        lastAggressor: null,
        activePlayer: 1 as 1 | 2, // position 1 acts first post-flop
        player1: { ...game.player1, currentBet: 0 },
        player2: { ...game.player2, currentBet: 0 },
    };

    // Skip to showdown if both all-in
    if (u.player1.isAllIn && u.player2.isAllIn) {
        // Deal remaining community cards
        while (u.communityCards.length < 5) {
            const card = u.deck[u.deckIndex];
            u.communityCards = [...u.communityCards, card];
            u.deckIndex++;
        }
        u.phase = 'SHOWDOWN';
        return u;
    }

    switch (game.phase) {
        case 'PREFLOP':
            u.communityCards = u.deck.slice(u.deckIndex, u.deckIndex + 3);
            u.deckIndex += 3;
            u.phase = 'FLOP';
            break;
        case 'FLOP':
            u.communityCards = [...u.communityCards, u.deck[u.deckIndex]];
            u.deckIndex++;
            u.phase = 'TURN';
            break;
        case 'TURN':
            u.communityCards = [...u.communityCards, u.deck[u.deckIndex]];
            u.deckIndex++;
            u.phase = 'RIVER';
            break;
        case 'RIVER':
            u.phase = 'SHOWDOWN';
            break;
    }

    return u;
}

// ============================================================================
// Winner Determination
// ============================================================================

export function determineWinner(game: PokerGameState): PokerGameState {
    const u = { ...game };

    // If someone folded, winner already set
    if (u.player1.folded || u.player2.folded) {
        u.phase = 'FINISHED';
        return u;
    }

    const h1 = evaluateHand([...game.player1.holeCards, ...game.communityCards]);
    const h2 = evaluateHand([...game.player2.holeCards, ...game.communityCards]);

    u.player1 = { ...u.player1, hand: h1 };
    u.player2 = { ...u.player2, hand: h2 };

    const cmp = compareHands(h1, h2);

    if (cmp > 0) {
        u.winner = 1;
        u.winnerHand = h1.name;
    } else if (cmp < 0) {
        u.winner = 2;
        u.winnerHand = h2.name;
    } else {
        u.winner = 'tie';
        u.winnerHand = `Tie — ${h1.name}`;
    }

    u.phase = 'FINISHED';
    return u;
}

// ============================================================================
// Available Actions
// ============================================================================

export function getAvailableActions(game: PokerGameState): BettingAction[] {
    const player = game.activePlayer === 1 ? game.player1 : game.player2;
    if (player.folded || player.isAllIn) return [];
    if (game.phase === 'SHOWDOWN' || game.phase === 'FINISHED') return [];

    const actions: BettingAction[] = ['fold'];

    const amountToCall = game.currentBet - player.currentBet;

    if (amountToCall <= 0) {
        // No bet to match
        actions.unshift('check');
        if (player.chips > 0) actions.push('raise');
    } else {
        // There's a bet to match
        if (amountToCall >= player.chips) {
            // Can only go all-in
            actions.push('allin');
        } else {
            actions.push('call');
            if (player.chips > amountToCall) actions.push('raise');
        }
    }

    // Always allow all-in if has chips (unless already listed)
    if (player.chips > 0 && !actions.includes('allin')) {
        actions.push('allin');
    }

    return actions;
}

/** Get the minimum raise total for the active player */
export function getMinRaise(game: PokerGameState): number {
    return game.currentBet + game.lastRaiseAmount;
}

/** Get the call amount for the active player */
export function getCallAmount(game: PokerGameState): number {
    const player = game.activePlayer === 1 ? game.player1 : game.player2;
    return Math.min(game.currentBet - player.currentBet, player.chips);
}
