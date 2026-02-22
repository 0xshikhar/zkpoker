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
    // Generate a placeholder avatar from an API
    const avatarUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=PokerPlayer${playerNum}`;

    return (
        <div className={`flex flex-col items-center justify-center transition-all duration-300 relative z-10 
            ${isActive ? 'scale-110' : 'scale-100 opacity-90'}`}>

            {/* Player Label & Chips Floating Above */}
            <div className="flex flex-col items-center mb-2 drop-shadow-lg">
                <span className="text-xs font-semibold text-gray-300 tracking-wide">{label}</span>
                <div className="bg-black/50 backdrop-blur-md rounded-full px-3 py-1 mt-1 border border-white/10 flex items-center gap-1.5">
                    <span className="text-[10px] text-gray-400">$</span>
                    <span className="text-sm font-bold text-white">{player.chips.toFixed(2)}</span>
                </div>
            </div>

            {/* Avatar Ring */}
            <div className="relative">
                <div className={`w-20 h-20 rounded-full overflow-hidden border-[3px] shadow-2xl transition-all duration-500
                    ${isWinner ? 'border-yellow-400 shadow-[0_0_30px_rgba(253,218,36,0.5)]'
                        : isActive ? 'border-purple-500 shadow-[0_0_20px_rgba(168,85,247,0.5)]'
                            : 'border-white/20'}`}>
                    <img src={avatarUrl} alt="Player Avatar" className="w-full h-full object-cover bg-indigo-900" />
                </div>

                {/* Status Badges */}
                {player.folded && (
                    <div className="absolute -bottom-2 font-black text-[9px] bg-red-600 text-white px-2 py-0.5 rounded-full border border-black z-20">FOLDED</div>
                )}
                {player.isAllIn && !player.folded && (
                    <div className="absolute -bottom-2 font-black text-[9px] bg-orange-600 text-white px-2 py-0.5 rounded-full border border-black z-20">ALL-IN</div>
                )}
                {isWinner && (
                    <div className="absolute -bottom-2 font-black text-[10px] bg-yellow-500 text-black px-2 py-0.5 rounded-full border border-black z-20 shadow-[0_0_10px_#fdda24]">WINNER!</div>
                )}

                {/* Overlapping Hole Cards */}
                <div className="absolute top-[60%] -right-4 flex -space-x-3 rotate-12 z-10 w-24">
                    {player.holeCards.map((c, i) => (
                        <div key={i} className={`transform transition-transform ${i === 1 ? 'rotate-12 translate-y-1 translate-x-1' : '-rotate-6'}`}>
                            {/* Make cards smaller for avatar overlap */}
                            <div className="scale-[0.5] origin-top-left drop-shadow-xl">
                                <PlayingCard card={c} faceDown={!showCards} highlight={showCards && isWinner} />
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Current Bet Amount */}
            {player.currentBet > 0 && (
                <div className="mt-4 flex items-center gap-1.5 bg-purple-900/60 border border-purple-500/30 rounded-full px-3 pt-0.5 pb-1 backdrop-blur-sm">
                    <div className="w-3 h-3 rounded-full bg-purple-500 text-[8px] flex items-center justify-center font-bold text-white shadow-lg">B</div>
                    <span className="text-xs font-bold text-purple-100">Bet: ${player.currentBet.toFixed(2)}</span>
                </div>
            )}

            {/* Hand Name */}
            {player.hand && showCards && (
                <div className="mt-2 text-[10px] font-bold text-purple-200 bg-purple-900/40 px-2 py-0.5 rounded-md border border-purple-500/20">
                    {player.hand.name}
                </div>
            )}
        </div>
    );
}
