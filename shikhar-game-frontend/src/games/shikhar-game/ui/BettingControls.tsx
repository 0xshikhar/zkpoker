import { useState } from 'react';
import type { BettingAction, PokerGameState } from '../engine/pokerEngine';
import { getAvailableActions, getMinRaise, getCallAmount } from '../engine/gameStateMachine';

interface BettingControlsProps {
    game: PokerGameState;
    onAction: (action: BettingAction, amount?: number) => void;
}

export function BettingControls({ game, onAction }: BettingControlsProps) {
    const actions = getAvailableActions(game);
    const callAmt = getCallAmount(game);
    const minRaise = getMinRaise(game);
    const player = game.activePlayer === 1 ? game.player1 : game.player2;
    const maxRaise = player.currentBet + player.chips;

    const [raiseVal, setRaiseVal] = useState(minRaise);

    // Update raise slider when minRaise changes
    const effectiveRaise = Math.max(raiseVal, minRaise);

    if (actions.length === 0) return null;

    return (
        <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl">
            <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-2">
                Player {game.activePlayer} — Your Action
            </div>

            <div className="flex flex-wrap gap-2 items-center">
                {actions.includes('check') && (
                    <button onClick={() => onAction('check')}
                        className="px-4 py-2 rounded-lg font-bold text-sm bg-white border-2 border-gray-300 text-gray-700 hover:border-green-400 hover:bg-green-50 active:scale-95 transition-all">
                        ✓ Check
                    </button>
                )}

                {actions.includes('call') && (
                    <button onClick={() => onAction('call')}
                        className="px-4 py-2 rounded-lg font-bold text-sm bg-blue-500 text-white hover:bg-blue-600 active:scale-95 transition-all shadow-md">
                        📞 Call {callAmt}
                    </button>
                )}

                {actions.includes('raise') && (
                    <div className="flex items-center gap-1.5">
                        <button onClick={() => onAction('raise', effectiveRaise)}
                            className="px-4 py-2 rounded-lg font-bold text-sm bg-green-500 text-white hover:bg-green-600 active:scale-95 transition-all shadow-md">
                            📈 Raise to {effectiveRaise}
                        </button>
                        <input
                            type="range"
                            min={minRaise}
                            max={maxRaise}
                            value={effectiveRaise}
                            onChange={(e) => setRaiseVal(Number(e.target.value))}
                            className="w-20 h-1.5 bg-gray-200 rounded-full appearance-none cursor-pointer accent-green-500"
                        />
                        <input
                            type="number"
                            min={minRaise}
                            max={maxRaise}
                            value={effectiveRaise}
                            onChange={(e) => setRaiseVal(Math.max(minRaise, Number(e.target.value) || minRaise))}
                            className="w-14 px-1.5 py-1.5 rounded-lg border border-gray-300 text-xs font-mono text-center focus:outline-none focus:border-green-400"
                        />
                    </div>
                )}

                {actions.includes('allin') && (
                    <button onClick={() => onAction('allin')}
                        className="px-4 py-2 rounded-lg font-bold text-sm text-white bg-gradient-to-r from-red-500 to-pink-600 hover:from-red-600 hover:to-pink-700 active:scale-95 transition-all shadow-md">
                        🔥 All-In ({player.chips})
                    </button>
                )}

                {actions.includes('fold') && (
                    <button onClick={() => onAction('fold')}
                        className="px-4 py-2 rounded-lg font-bold text-sm text-gray-400 bg-white border border-gray-200 hover:border-red-300 hover:text-red-500 active:scale-95 transition-all ml-auto">
                        ✕ Fold
                    </button>
                )}
            </div>
        </div>
    );
}
