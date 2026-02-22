import { useState } from 'react';
import type { BettingAction, PokerGameState } from '../engine/pokerEngine';
import { getAvailableActions, getMinRaise, getCallAmount } from '../engine/gameStateMachine';
import { useWallet } from '@/hooks/useWallet';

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

    return (
        <div className="w-full flex justify-center pb-8 pt-4 pointer-events-auto z-40 relative">
            <div className="bg-[#140b2e]/90 backdrop-blur-xl border border-white/10 rounded-full px-6 py-3 flex items-center gap-4 shadow-[0_10px_40px_rgba(0,0,0,0.6)]">

                {/* Left side actions */}
                <div className="flex items-center gap-2 border-r border-white/10 pr-4">
                    {actions.includes('allin') && (
                        <button onClick={() => onAction('allin')}
                            className="bg-transparent border border-white/20 text-gray-300 hover:text-white hover:border-white/40 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all">
                            ALL IN
                        </button>
                    )}
                    {actions.includes('fold') && (
                        <button onClick={() => onAction('fold')}
                            className="bg-[#2a1b54] hover:bg-[#38266b] text-orange-400 border border-orange-500/30 px-6 py-2 rounded-full text-xs font-bold uppercase tracking-wider shadow-inner transition-all flex items-center gap-2">
                            <span className="text-lg leading-none mb-0.5 opacity-80">🏃</span> FOLD
                        </button>
                    )}
                    {actions.includes('check') && (
                        <button onClick={() => onAction('check')}
                            className="bg-transparent border border-white/20 text-gray-300 hover:text-white hover:border-white/40 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all">
                            CHECK
                        </button>
                    )}
                    {actions.includes('call') && !actions.includes('check') && (
                        <button onClick={() => onAction('call')}
                            className="bg-transparent border border-white/20 text-gray-300 hover:text-white hover:border-white/40 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all">
                            CALL
                        </button>
                    )}
                </div>

                {/* Center Bet Slider */}
                <div className="flex flex-col items-center min-w-[200px] px-2">
                    <div className="flex justify-between w-full text-[10px] text-gray-400 font-medium mb-1 px-1">
                        <span>$0</span>
                        <span className="text-white font-bold tracking-wide">${effectiveRaise.toFixed(2)}</span>
                        <span>${maxRaise}</span>
                    </div>
                    {actions.includes('raise') ? (
                        <input
                            type="range"
                            min={minRaise}
                            max={maxRaise}
                            value={effectiveRaise}
                            onChange={(e) => setRaiseVal(Number(e.target.value))}
                            className="w-full h-1.5 bg-[#2a1b54] rounded-full appearance-none cursor-pointer accent-[#00f0ff] hover:accent-[#4dffff] transition-colors shadow-[0_0_10px_rgba(0,240,255,0.3)]"
                        />
                    ) : (
                        <div className="w-full h-1.5 bg-[#2a1b54] rounded-full opacity-50 relative overflow-hidden">
                            <div className="absolute inset-y-0 left-0 bg-[#00f0ff] w-0"></div>
                        </div>
                    )}
                </div>

                {/* Right side actions */}
                <div className="flex items-center gap-2 border-l border-white/10 pl-4">
                    {actions.includes('raise') && (
                        <button onClick={() => onAction('raise', effectiveRaise)}
                            className="bg-gradient-to-r from-[#00bfff] to-[#00f0ff] hover:from-[#1ac6ff] hover:to-[#1affff] text-[#0a051c] px-6 py-2 rounded-full text-xs font-black uppercase tracking-wider shadow-[0_0_15px_rgba(0,240,255,0.4)] transition-all flex items-center gap-2">
                            RISE <span className="text-lg leading-none mb-0.5 text-[#0a051c]">⬆</span>
                        </button>
                    )}
                    {actions.includes('call') && actions.includes('check') && (
                        <button onClick={() => onAction('call')}
                            className="bg-transparent border border-white/20 text-gray-300 hover:text-white hover:border-white/40 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all">
                            CALL
                        </button>
                    )}
                    <button disabled className="bg-transparent border border-white/5 text-gray-600 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider cursor-not-allowed hidden sm:block">
                        POT
                    </button>
                </div>

            </div>
        </div>
    );
}
