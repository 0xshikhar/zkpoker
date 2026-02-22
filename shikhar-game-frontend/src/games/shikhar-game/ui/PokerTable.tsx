import type { PokerGameState, BettingAction } from '../engine/pokerEngine';
import { PlayerPanel } from './PlayerPanel';
import { CommunityCards } from './CommunityCards';
import { BettingControls } from './BettingControls';
import { PhaseBadge } from './GameStatus';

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
        <div className="relative w-full max-w-5xl mx-auto flex flex-col items-center justify-center min-h-[600px] py-12">

            {/* 3D Poker Table Container */}
            <div className="relative w-[800px] max-w-full h-[400px] rounded-[100px] bg-[#4a2a18] shadow-[0_30px_60px_rgba(0,0,0,0.8),inset_0_-10px_20px_rgba(0,0,0,0.5)] flex items-center justify-center p-6 border-b-[16px] border-[#331c10]">

                {/* The Green Felt */}
                <div className="w-full h-full rounded-[85px] relative overflow-hidden"
                    style={{
                        background: 'radial-gradient(ellipse at center, #2e7d32 0%, #1b5e20 80%, #0d3b0f 100%)',
                        boxShadow: 'inset 0 10px 30px rgba(0,0,0,0.6)'
                    }}>

                    {/* Felt Texture Pattern (subtle grid) */}
                    <div className="absolute inset-0 opacity-[0.05]"
                        style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.2) 1px, transparent 1px)', backgroundSize: '40px 40px' }}
                    />

                    {/* Inner Table Decorative Line */}
                    <div className="absolute inset-4 rounded-[70px] border border-white/10" />

                    {/* Table Center Content wrapper */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10 space-y-4">

                        {/* Phase & Pot Indicator */}
                        <div className="flex flex-col items-center">
                            <PhaseBadge phase={game.phase} />
                            <div className="mt-2 px-6 py-2 bg-black/40 backdrop-blur-md rounded-full border border-white/5 flex items-center gap-2 shadow-xl">
                                <span className="text-[10px] text-gray-400 font-bold tracking-widest uppercase">Total Pot</span>
                                <span className="text-xl font-black text-[#fdda24]">${game.pot.toFixed(2)}</span>
                            </div>
                        </div>

                        {/* Community Cards */}
                        <div className="mt-4 filter drop-shadow-[0_10px_20px_rgba(0,0,0,0.4)]">
                            <CommunityCards cards={game.communityCards} />
                        </div>

                        {/* Turn indicator text on felt */}
                        {!isFinished && (
                            <div className="absolute bottom-10">
                                <span className={`text-xs font-bold px-4 py-1.5 rounded-full backdrop-blur-md uppercase tracking-widest ${isMyTurn ? 'bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/30 shadow-[0_0_15px_rgba(0,240,255,0.3)]' : 'bg-black/20 text-white/50 border border-white/10'}`}>
                                    {isMyTurn ? `🎯 Your Turn` : `⏳ Waiting for Player ${game.activePlayer}`}
                                </span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Opponent Avatar (Top edge of table) */}
                <div className="absolute -top-16 left-1/2 -translate-x-1/2 z-20">
                    <PlayerPanel
                        player={oppPlayer}
                        playerNum={oppNum}
                        isActive={game.activePlayer === oppNum && !isFinished}
                        showCards={showOpponentCards || isFinished}
                        isWinner={game.winner === oppNum}
                        label={oppNum === 1 ? 'Alena' : 'Moonking'}
                    />
                </div>

                {/* My Avatar (Bottom edge of table) */}
                <div className="absolute -bottom-16 left-1/2 -translate-x-1/2 z-20">
                    <PlayerPanel
                        player={myPlayer}
                        playerNum={myNum}
                        isActive={isMyTurn}
                        showCards={true}
                        isWinner={game.winner === myNum}
                        label="You"
                    />
                </div>
            </div>

            {/* Betting Controls */}
            {isMyTurn && !myPlayer.folded && !myPlayer.isAllIn && (
                <div className="absolute bottom-0 w-full z-30 transform translate-y-6">
                    <BettingControls game={game} onAction={onAction} />
                </div>
            )}
        </div>
    );
}
