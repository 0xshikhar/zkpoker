import type { Card } from '../engine/pokerEngine';
import { getRankName, getSuitSymbol, isRedSuit } from '../engine/pokerEngine';

// ============================================================================
// PlayingCard — renders a single card (face-up or face-down)
// ============================================================================

export function PlayingCard({ card, faceDown = false, highlight = false }: {
    card: Card;
    faceDown?: boolean;
    highlight?: boolean;
}) {
    if (faceDown) {
        return (
            <div className="w-[58px] h-[84px] rounded-lg shadow-lg flex items-center justify-center select-none shrink-0 border border-blue-400/30"
                style={{
                    background: 'linear-gradient(145deg, #1e40af, #312e81)',
                    backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 3px, rgba(255,255,255,0.03) 3px, rgba(255,255,255,0.03) 6px)',
                }}>
                <div className="w-[42px] h-[62px] rounded border border-blue-300/20 flex items-center justify-center">
                    <span className="text-blue-200/50 text-lg font-bold">♠</span>
                </div>
            </div>
        );
    }

    const red = isRedSuit(card.suit);
    const color = red ? '#dc2626' : '#111827';

    return (
        <div className={`w-[58px] h-[84px] rounded-lg shadow-lg bg-white flex flex-col select-none shrink-0 overflow-hidden transition-all duration-200 ${highlight ? 'ring-2 ring-yellow-400 shadow-yellow-400/30 scale-105' : 'border border-gray-200'}`}>
            <div className="flex flex-col items-start px-1.5 pt-1">
                <span className="text-[15px] font-black leading-none" style={{ color }}>{getRankName(card.rank)}</span>
                <span className="text-[13px] leading-none -mt-0.5" style={{ color }}>{getSuitSymbol(card.suit)}</span>
            </div>
            <div className="flex-1 flex items-center justify-center">
                <span className="text-2xl" style={{ color }}>{getSuitSymbol(card.suit)}</span>
            </div>
        </div>
    );
}

// ============================================================================
// CommunityCards — the 5 slots on the felt
// ============================================================================

export function CommunityCards({ cards }: { cards: Card[] }) {
    const slots = Array.from({ length: 5 }, (_, i) => cards[i] ?? null);

    return (
        <div className="flex justify-center gap-2">
            {slots.map((card, i) => (
                card
                    ? <PlayingCard key={i} card={card} />
                    : (
                        <div key={i} className="w-[58px] h-[84px] rounded-lg border border-dashed border-white/20 shrink-0" />
                    )
            ))}
        </div>
    );
}
