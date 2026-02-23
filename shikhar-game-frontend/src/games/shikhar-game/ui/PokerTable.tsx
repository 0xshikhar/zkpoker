import type { PokerGameState, BettingAction } from '../engine/pokerEngine';
import { PlayerPanel } from './PlayerPanel';
import { CommunityCards } from './CommunityCards';

interface PokerTableProps {
    game: PokerGameState;
    viewingPlayer: 1 | 2;
    showOpponentCards: boolean;
}

export function PokerTable({ game, viewingPlayer, showOpponentCards }: PokerTableProps) {
    const isFinished = game.phase === 'FINISHED' || game.phase === 'SHOWDOWN';
    const myNum = viewingPlayer;
    const oppNum = myNum === 1 ? 2 : 1;
    const myPlayer = myNum === 1 ? game.player1 : game.player2;
    const oppPlayer = oppNum === 1 ? game.player1 : game.player2;
    const isMyTurn = game.activePlayer === myNum && !isFinished;

    return (
        <div className="flex flex-col items-center justify-center w-full grow max-w-6xl mx-auto py-8">

            {/* ── Opponent (top) ─────────────────────────────────────────── */}
            <div className="z-20 mb-[-60px]">
                <PlayerPanel
                    player={oppPlayer} playerNum={oppNum}
                    isActive={game.activePlayer === oppNum && !isFinished}
                    showCards={showOpponentCards} isWinner={game.winner === oppNum}
                    label={oppNum === 2 ? 'P2: Moonking' : 'P2: Alena'}
                />
            </div>

            {/* ── 3D Glassmorphic Brutalist Table ────────────────────────── */}
            <div className="relative z-10 w-full px-4">
                <div
                    className="w-full h-[380px] rounded-[190px] border-[6px] border-[#fdda24] flex flex-col items-center justify-center gap-8 relative"
                    style={{
                        background: 'linear-gradient(180deg, rgba(8,8,8,0.95) 0%, rgba(2,2,2,0.98) 100%)',
                        boxShadow: '0 30px 60px rgba(0,0,0,0.9), inset 0 4px 30px rgba(253,218,36,0.15), 16px 16px 0px rgba(253,218,36,0.2)'
                    }}
                >
                    {/* Ring decals around the table edge */}
                    <div className="absolute top-4 bottom-4 left-10 right-10 rounded-[150px] border opacity-[0.05] border-white pointer-events-none" />
                    <div className="absolute top-8 bottom-8 left-16 right-16 rounded-[130px] border-2 border-dashed border-[#fdda24]/10 pointer-events-none" />

                    {/* Subtle grid texture overlay for the "ZK" tech feel */}
                    <div
                        className="absolute inset-0 rounded-[190px] opacity-[0.04] pointer-events-none mix-blend-overlay"
                        style={{
                            backgroundImage: 'linear-gradient(#fdda24 1px, transparent 1px), linear-gradient(90deg, #fdda24 1px, transparent 1px)',
                            backgroundSize: '24px 24px'
                        }}
                    />

                    {/* Left/Right Table ZK Tech Accents */}
                    <div className="absolute left-8 top-1/2 -translate-y-1/2 flex flex-col items-center gap-2 opacity-20 pointer-events-none hidden md:flex">
                        <span className="font-mono text-xs text-[#fdda24] rotate-[-90deg] tracking-widest whitespace-nowrap">ZERO-KNOWLEDGE TRUSS</span>
                        <div className="w-1 h-32 bg-[#fdda24]" />
                    </div>
                    <div className="absolute right-8 top-1/2 -translate-y-1/2 flex flex-col items-center gap-2 opacity-20 pointer-events-none hidden md:flex">
                        <span className="font-mono text-xs text-[#fdda24] rotate-[90deg] tracking-widest whitespace-nowrap">CRYPTOGRAPHIC PROOFS</span>
                        <div className="w-1 h-32 bg-[#fdda24]" />
                    </div>

                    {/* Central Area: Pot & Community Cards */}
                    <div className="relative z-10 flex flex-col items-center gap-6 w-full px-12">

                        {/* Phase & Pot Badge */}
                        <div className="flex items-center gap-6 bg-black/80 backdrop-blur-xl px-10 py-4 border-2 border-white/10 shadow-[0_12px_24px_rgba(0,0,0,0.8)] rounded-full">
                            <span className="text-base font-black uppercase text-[#fdda24] tracking-widest bg-[#fdda24]/10 px-4 py-1.5 rounded-sm border border-[#fdda24]/30">
                                {game.phase}
                            </span>
                            <div className="w-px h-8 bg-white/20" />
                            <div className="flex items-baseline gap-3">
                                <span className="text-xs font-bold text-gray-500 tracking-widest uppercase">Total Pot</span>
                                <span className="text-4xl font-black text-white">${game.pot.toFixed(2)}</span>
                            </div>
                        </div>

                        {/* Community Cards */}
                        <div className="relative z-10 bg-black/60 p-5 rounded-2xl border border-white/5 backdrop-blur-md shadow-inner">
                            <CommunityCards cards={game.communityCards} />
                        </div>
                    </div>

                </div>
            </div>

            {/* ── My Player (bottom) ─────────────────────────────────────── */}
            <div className="z-20 mt-[-60px]">
                <PlayerPanel
                    player={myPlayer} playerNum={myNum}
                    isActive={isMyTurn} showCards={true}
                    isWinner={game.winner === myNum} label="P1: You"
                />
            </div>

        </div>
    );
}
