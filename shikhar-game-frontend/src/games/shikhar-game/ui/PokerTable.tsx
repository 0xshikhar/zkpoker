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
        <div className="space-y-3">
            {/* Opponent */}
            <PlayerPanel
                player={oppPlayer}
                playerNum={oppNum}
                isActive={game.activePlayer === oppNum && !isFinished}
                showCards={showOpponentCards || isFinished}
                isWinner={game.winner === oppNum}
                label={`Player ${oppNum}`}
            />

            {/* The Felt */}
            <div
                className="relative rounded-2xl p-5 shadow-xl overflow-hidden"
                style={{
                    background: 'linear-gradient(135deg, #1b5e20 0%, #2e7d32 30%, #1b5e20 70%, #194d19 100%)',
                    boxShadow: 'inset 0 2px 20px rgba(0,0,0,0.3), 0 4px 15px rgba(0,0,0,0.2)',
                }}
            >
                {/* Subtle felt texture */}
                <div className="absolute inset-0 opacity-[0.03]"
                    style={{ backgroundImage: 'radial-gradient(circle, white 1px, transparent 1px)', backgroundSize: '8px 8px' }}
                />

                {/* Phase + Pot */}
                <div className="relative flex items-center justify-between mb-3">
                    <PhaseBadge phase={game.phase} />
                    <div className="px-3 py-1 bg-black/30 backdrop-blur-sm rounded-full">
                        <span className="text-[10px] text-green-200 font-semibold mr-1">POT</span>
                        <span className="text-lg font-black text-yellow-300">{game.pot}</span>
                    </div>
                </div>

                {/* Community Cards */}
                <div className="relative flex justify-center min-h-[92px] items-center">
                    <CommunityCards cards={game.communityCards} />
                </div>

                {/* Turn indicator */}
                {!isFinished && (
                    <div className="relative text-center mt-3">
                        <span className={`text-xs font-bold px-3 py-1 rounded-full ${isMyTurn ? 'bg-yellow-400 text-yellow-900' : 'bg-white/15 text-green-200'
                            }`}>
                            {isMyTurn ? `🎯 Your Turn (Player ${myNum})` : `⏳ Player ${game.activePlayer}'s Turn`}
                        </span>
                    </div>
                )}
            </div>

            {/* My Panel */}
            <PlayerPanel
                player={myPlayer}
                playerNum={myNum}
                isActive={isMyTurn}
                showCards={true}
                isWinner={game.winner === myNum}
                label={`Player ${myNum} (You)`}
            />

            {/* Betting Controls */}
            {isMyTurn && !myPlayer.folded && !myPlayer.isAllIn && (
                <BettingControls game={game} onAction={onAction} />
            )}
        </div>
    );
}
