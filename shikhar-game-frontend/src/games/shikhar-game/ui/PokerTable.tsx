import type { PokerGameState, BettingAction } from '../engine/pokerEngine';
import { PlayerPanel } from './PlayerPanel';
import { CommunityCards } from './CommunityCards';
import { BettingControls } from './BettingControls';

interface PokerTableProps {
    game: PokerGameState;
    viewingPlayer: 1 | 2;
    showOpponentCards: boolean;
    onAction: (action: BettingAction, amount?: number) => void;
}

export function PokerTable({ game, viewingPlayer, showOpponentCards, onAction }: PokerTableProps) {
    const isFinished = game.phase === 'FINISHED' || game.phase === 'SHOWDOWN';
    const myNum = viewingPlayer;
    const oppNum = myNum === 1 ? 2 : 1;
    const myPlayer = myNum === 1 ? game.player1 : game.player2;
    const oppPlayer = oppNum === 1 ? game.player1 : game.player2;
    const isMyTurn = game.activePlayer === myNum && !isFinished;

    return (
        <div className="relative flex flex-col items-center w-full max-w-5xl mx-auto" style={{ minHeight: '600px' }}>

            {/* ── Opponent (top) ─────────────────────────────────────────── */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20">
                <PlayerPanel
                    player={oppPlayer} playerNum={oppNum}
                    isActive={game.activePlayer === oppNum && !isFinished}
                    showCards={showOpponentCards} isWinner={game.winner === oppNum}
                    label={oppNum === 2 ? 'P2: Moonking' : 'P2: Alena'}
                />
            </div>

            {/* ── 3D Glassmorphic Brutalist Table ────────────────────────── */}
            <div className="relative z-10 w-full px-4" style={{ marginTop: '160px', marginBottom: '160px' }}>
                <div
                    className="w-full h-[280px] rounded-[140px] border-4 border-[#fdda24] flex flex-col items-center justify-center gap-6 relative"
                    style={{
                        background: 'linear-gradient(180deg, rgba(15,15,15,0.9) 0%, rgba(0,0,0,0.95) 100%)',
                        boxShadow: '0 20px 40px rgba(0,0,0,0.8), inset 0 2px 20px rgba(253,218,36,0.15), 12px 12px 0px rgba(253,218,36,0.2)'
                    }}
                >
                    {/* Inner felt outline */}
                    <div className="absolute inset-6 rounded-[120px] border-2 border-dashed border-white/20 pointer-events-none" />

                    {/* Subtle grid texture overlay for the "ZK" tech feel */}
                    <div
                        className="absolute inset-0 rounded-[140px] opacity-[0.03] pointer-events-none"
                        style={{
                            backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
                            backgroundSize: '20px 20px'
                        }}
                    />

                    {/* Central Area: Pot & Community Cards */}
                    <div className="relative z-10 flex flex-col items-center gap-4 w-full px-12 mt-4">

                        {/* Phase & Pot Badge */}
                        <div className="flex items-center gap-4 bg-black/60 backdrop-blur-md px-8 py-3 border-2 border-white/20 shadow-[0_8px_16px_rgba(0,0,0,0.5)] rounded-full">
                            <span className="text-sm font-black uppercase text-[#fdda24] tracking-widest bg-[#fdda24]/10 px-3 py-1 rounded">
                                {game.phase}
                            </span>
                            <div className="w-px h-6 bg-white/20" />
                            <div className="flex items-baseline gap-2">
                                <span className="text-sm font-bold text-gray-400">TOTAL POT</span>
                                <span className="text-3xl font-black text-white">${game.pot.toFixed(2)}</span>
                            </div>
                        </div>

                        {/* Community Cards */}
                        <div className="relative z-10 bg-black/40 p-4 rounded-2xl border border-white/5 backdrop-blur-sm shadow-inner w-auto">
                            <CommunityCards cards={game.communityCards} />
                        </div>
                    </div>

                    {/* Turn Indicator */}
                    {!isFinished && (
                        <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 z-20">
                            <div className={`px-8 py-3 rounded-full border-2 font-black uppercase text-sm tracking-widest whitespace-nowrap shadow-xl backdrop-blur-md ${isMyTurn ? 'bg-[#fdda24]/90 border-[#fdda24] text-black shadow-[0_0_20px_rgba(253,218,36,0.4)]' : 'bg-black/80 border-gray-600 text-gray-400'}`}>
                                {isMyTurn ? 'YOUR TURN TO ACT' : `WAITING FOR PLAYER ${game.activePlayer}`}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* ── My Player (bottom) ─────────────────────────────────────── */}
            <div className="absolute bottom-28 left-1/2 -translate-x-1/2 z-20">
                <PlayerPanel
                    player={myPlayer} playerNum={myNum}
                    isActive={isMyTurn} showCards={true}
                    isWinner={game.winner === myNum} label="P1: You"
                />
            </div>

            {/* ── Betting Controls ───────────────────────────────────────── */}
            <div className="absolute bottom-0 w-full z-30">
                {isMyTurn && !myPlayer.folded && !myPlayer.isAllIn && (
                    <BettingControls game={game} onAction={onAction} />
                )}
            </div>
        </div>
    );
}
