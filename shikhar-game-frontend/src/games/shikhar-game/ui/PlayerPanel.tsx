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

const AVATARS = [
    'https://api.dicebear.com/7.x/avataaars/svg?seed=Alena&backgroundColor=fdda24',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=Moonking&backgroundColor=fdda24',
];

export function PlayerPanel({ player, playerNum, isActive, showCards, isWinner, label }: PlayerPanelProps) {
    const avatarUrl = AVATARS[playerNum - 1];

    // Theme colors: Active gets bright yellow, inactive gets white/gray
    const themeBorder = isWinner ? 'border-[#fdda24]' : isActive ? 'border-white' : 'border-gray-600';
    const themeBg = isWinner ? 'bg-[#fdda24] text-black' : isActive ? 'bg-white text-black' : 'bg-black text-gray-400';
    const shadowClass = isWinner || isActive ? 'shadow-[4px_4px_0_#fdda24]' : 'shadow-none';

    return (
        <div className={`flex flex-col items-center gap-3 transition-transform duration-100 ${isActive ? '-translate-y-2' : ''}`}>

            {/* Info Badge */}
            <div className={`flex flex-col items-center px-4 py-1.5 border-4 ${themeBorder} ${themeBg} ${shadowClass} z-10`}>
                <span className="text-[10px] font-black uppercase tracking-widest">{label}</span>
                <span className="text-sm font-black">${player.chips.toFixed(2)}</span>
            </div>

            {/* Avatar block */}
            <div className="relative flex justify-center w-full">
                <div className={`w-16 h-16 border-4 ${themeBorder} ${themeBg} ${shadowClass} overflow-hidden`}>
                    <img src={avatarUrl} alt={label} className="w-full h-full object-cover mix-blend-multiply" />
                </div>

                {/* Status flags */}
                {player.folded && !isWinner && (
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-red-600 text-white border-2 border-white px-3 py-1 text-xs font-black uppercase tracking-widest rotate-[-10deg] shadow-[2px_2px_0_white]">
                        FOLDED
                    </div>
                )}
                {player.isAllIn && !player.folded && !isWinner && (
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-orange-500 text-white border-2 border-white px-3 py-1 text-xs font-black uppercase tracking-widest rotate-[5deg] shadow-[2px_2px_0_white]">
                        ALL-IN
                    </div>
                )}
                {isWinner && (
                    <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-[#fdda24] text-black border-2 border-black px-3 py-1 text-[10px] font-black uppercase tracking-widest whitespace-nowrap shadow-[2px_2px_0_black]">
                        WINNER
                    </div>
                )}
            </div>

            {/* Cards arranged flat horizontally instead of overlapping */}
            {player.holeCards.length > 0 && (
                <div className="flex gap-2">
                    {player.holeCards.map((c, i) => (
                        <PlayingCard key={i} card={c} faceDown={!showCards} highlight={isWinner} />
                    ))}
                </div>
            )}

            {/* Bet Indicator */}
            {player.currentBet > 0 && (
                <div className="absolute -right-24 top-8 flex items-center gap-2 px-3 py-1.5 bg-black border-4 border-[#fdda24] text-[#fdda24] shadow-[4px_4px_0_#fdda24]">
                    <span className="text-xs font-black uppercase tracking-wider">BET</span>
                    <span className="text-sm font-black">${player.currentBet.toFixed(2)}</span>
                </div>
            )}
        </div>
    );
}
