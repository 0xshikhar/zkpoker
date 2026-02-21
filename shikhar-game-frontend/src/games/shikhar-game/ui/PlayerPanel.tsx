import type { PlayerState } from '../engine/pokerEngine';
import { PlayingCard } from './CommunityCards';

interface PlayerPanelProps {
    player: PlayerState;
    playerNum: 1 | 2;
    isActive: boolean;
    showCards: boolean;
    isWinner: boolean;
    label: string;
}

export function PlayerPanel({ player, playerNum, isActive, showCards, isWinner, label }: PlayerPanelProps) {
    return (
        <div className={`relative p-3 rounded-xl transition-all duration-300 ${isWinner
                ? 'bg-gradient-to-r from-yellow-50 to-amber-50 border-2 border-yellow-400 shadow-lg shadow-yellow-200/50'
                : isActive
                    ? 'bg-gradient-to-r from-purple-50 to-indigo-50 border-2 border-purple-400 shadow-lg shadow-purple-200/50'
                    : 'bg-white/80 border border-gray-200'
            }`}>
            {/* Header row */}
            <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-black uppercase tracking-wider ${isActive ? 'text-purple-600' : 'text-gray-500'}`}>
                        {label}
                    </span>
                    {player.folded && (
                        <span className="text-[9px] font-bold text-red-700 bg-red-100 px-1.5 py-0.5 rounded-md">FOLDED</span>
                    )}
                    {player.isAllIn && !player.folded && (
                        <span className="text-[9px] font-bold text-orange-700 bg-orange-100 px-1.5 py-0.5 rounded-md animate-pulse">ALL-IN</span>
                    )}
                    {isWinner && (
                        <span className="text-[9px] font-bold text-yellow-700 bg-yellow-100 px-1.5 py-0.5 rounded-md">🏆 WINNER</span>
                    )}
                </div>
                <div className="flex items-center gap-1">
                    <span className="text-amber-600 text-sm">💰</span>
                    <span className="text-sm font-black text-gray-800">{player.chips}</span>
                </div>
            </div>

            {/* Cards */}
            <div className="flex gap-1.5 mb-1">
                {player.holeCards.map((c, i) => (
                    <PlayingCard key={i} card={c} faceDown={!showCards} highlight={showCards && isActive} />
                ))}
                {player.currentBet > 0 && (
                    <div className="ml-2 flex items-end">
                        <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                            Bet: {player.currentBet}
                        </span>
                    </div>
                )}
            </div>

            {/* Hand evaluation */}
            {player.hand && showCards && (
                <div className="mt-1 text-xs font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded inline-block">
                    {player.hand.name}
                </div>
            )}
        </div>
    );
}
