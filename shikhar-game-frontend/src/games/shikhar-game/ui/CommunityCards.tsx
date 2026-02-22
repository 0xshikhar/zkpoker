import type { Card } from '../engine/pokerEngine';
import { getRankName, getSuitSymbol, isRedSuit } from '../engine/pokerEngine';

// ─────────────────────────────────────────────────────────────────────
// PlayingCard
// ─────────────────────────────────────────────────────────────────────
export function PlayingCard({ card, faceDown = false, highlight = false }: {
    card: Card;
    faceDown?: boolean;
    highlight?: boolean;
}) {
    // Brutalist face down card
    if (faceDown) {
        return (
            <div className="w-[48px] h-[68px] bg-[#fdda24] border-2 border-black flex flex-col items-center justify-center select-none shrink-0 shadow-[2px_2px_0_black]">
                <span className="text-black font-black text-xl">ZK</span>
            </div>
        );
    }

    const red = isRedSuit(card.suit);
    const color = red ? '#dc2626' : '#111827';

    // Highlight logic
    const borderClass = highlight ? 'border-4 border-[#fdda24] shadow-[4px_4px_0_#fdda24] -translate-y-2' : 'border-2 border-black shadow-[2px_2px_0_black]';

    return (
        <div className={`w-[48px] h-[68px] bg-white flex flex-col select-none shrink-0 overflow-hidden transition-all duration-200 ${borderClass}`}>
            <div className="flex flex-col items-start px-1 pt-1">
                <span className="text-[14px] font-black leading-none" style={{ color }}>{getRankName(card.rank)}</span>
                <span className="text-[12px] font-black leading-none -mt-1" style={{ color }}>{getSuitSymbol(card.suit)}</span>
            </div>
            <div className="flex-1 flex items-center justify-center">
                <span className="text-2xl font-black" style={{ color }}>{getSuitSymbol(card.suit)}</span>
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────
// CommunityCards  
// ─────────────────────────────────────────────────────────────────────
export function CommunityCards({ cards }: { cards: Card[] }) {
    const slots = Array.from({ length: 5 }, (_, i) => cards[i] ?? null);

    return (
        <div className="flex justify-center gap-3 items-center">
            {slots.map((card, i) => (
                card
                    ? <PlayingCard key={i} card={card} />
                    : (
                        <div
                            key={i}
                            className="w-[48px] h-[68px] bg-transparent border-2 border-dashed border-[#fdda24]/40 shrink-0"
                        />
                    )
            ))}
        </div>
    );
}
