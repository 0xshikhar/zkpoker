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
    const effectiveRaise = Math.max(raiseVal, minRaise);

    if (actions.length === 0) return null;

    const baseBtn = "font-black uppercase tracking-widest text-lg px-8 py-4 border-4 border-black hover:translate-y-1 active:translate-y-2 active:shadow-none transition-all";

    return (
        <div className="flex justify-center w-full px-4 pb-8 z-50">
            <div className="flex flex-wrap justify-center gap-4 bg-[#f4f4f4] p-6 border-4 border-black shadow-[8px_8px_0_#fdda24] w-full max-w-4xl">

                {/* ALL IN */}
                {actions.includes('allin') && (
                    <button
                        onClick={() => onAction('allin')}
                        className={`${baseBtn} bg-[#0f0f0f] text-white shadow-[4px_4px_0_black] hover:shadow-[2px_2px_0_black]`}
                    >
                        ALL IN (${player.chips})
                    </button>
                )}

                {/* FOLD */}
                {actions.includes('fold') && (
                    <button
                        onClick={() => onAction('fold')}
                        className={`${baseBtn} bg-red-500 text-white shadow-[4px_4px_0_black] hover:shadow-[2px_2px_0_black]`}
                    >
                        FOLD
                    </button>
                )}

                {/* CALL */}
                {actions.includes('call') && (
                    <button
                        onClick={() => onAction('call')}
                        className={`${baseBtn} bg-[#fdda24] text-black shadow-[4px_4px_0_black] hover:shadow-[2px_2px_0_black]`}
                    >
                        CALL ${callAmt}
                    </button>
                )}

                {/* CHECK */}
                {actions.includes('check') && (
                    <button
                        onClick={() => onAction('check')}
                        className={`${baseBtn} bg-white text-black shadow-[4px_4px_0_black] hover:shadow-[2px_2px_0_black]`}
                    >
                        CHECK
                    </button>
                )}

                {/* RAISE BLOCK */}
                {actions.includes('raise') && (
                    <div className="flex flex-col sm:flex-row items-center gap-4 border-l-4 border-black pl-4 ml-2">

                        {/* Slider section */}
                        <div className="flex flex-col items-center min-w-[140px] bg-white border-4 border-black p-3 shadow-[4px_4px_0_black]">
                            <span className="text-xl font-black text-black mb-1">${effectiveRaise.toFixed(2)}</span>
                            <div className="flex items-center gap-2 w-full">
                                <span className="text-xs font-bold font-mono">Min</span>
                                <input
                                    type="range"
                                    min={minRaise} max={maxRaise}
                                    value={effectiveRaise}
                                    onChange={(e) => setRaiseVal(Number(e.target.value))}
                                    className="w-full h-2 bg-black appearance-none"
                                />
                                <span className="text-xs font-bold font-mono">Max</span>
                            </div>
                        </div>

                        {/* RISE action */}
                        <button
                            onClick={() => onAction('raise', effectiveRaise)}
                            className={`${baseBtn} bg-[#0f0f0f] text-[#fdda24] shadow-[4px_4px_0_black] hover:shadow-[2px_2px_0_black]`}
                        >
                            RAISE TO ${effectiveRaise}
                        </button>

                        {/* POT action */}
                        <button
                            onClick={() => onAction('raise', game.pot)}
                            className={`${baseBtn} bg-white text-black shadow-[4px_4px_0_black] hover:shadow-[2px_2px_0_black] text-sm px-4`}
                        >
                            POT BET
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
