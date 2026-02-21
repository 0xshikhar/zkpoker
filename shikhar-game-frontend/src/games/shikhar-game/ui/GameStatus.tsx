import type { GamePhase } from '../engine/pokerEngine';
import type { ZKProof } from '../zk/proofSimulator';

// ============================================================================
// Phase Badge
// ============================================================================

const PHASE_CONFIG: Record<GamePhase, { label: string; color: string; bg: string }> = {
    WAITING: { label: 'Waiting', color: 'text-gray-600', bg: 'bg-gray-100' },
    DEALING: { label: 'Dealing', color: 'text-blue-600', bg: 'bg-blue-100' },
    PREFLOP: { label: 'Pre-Flop', color: 'text-indigo-700', bg: 'bg-indigo-100' },
    FLOP: { label: 'Flop', color: 'text-green-700', bg: 'bg-green-100' },
    TURN: { label: 'Turn', color: 'text-amber-700', bg: 'bg-amber-100' },
    RIVER: { label: 'River', color: 'text-red-700', bg: 'bg-red-100' },
    SHOWDOWN: { label: 'Showdown', color: 'text-purple-700', bg: 'bg-purple-100' },
    FINISHED: { label: 'Complete', color: 'text-emerald-700', bg: 'bg-emerald-100' },
};

export function PhaseBadge({ phase }: { phase: GamePhase }) {
    const cfg = PHASE_CONFIG[phase];
    return (
        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${cfg.color} ${cfg.bg}`}>
            {cfg.label}
        </span>
    );
}

// ============================================================================
// ZK Proof Overlay
// ============================================================================

export function ZKProofOverlay({ progress, proof }: { progress: number; proof: ZKProof | null }) {
    if (proof?.verified) {
        return (
            <div className="p-4 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-300 rounded-xl text-center">
                <div className="text-2xl mb-1">✅</div>
                <div className="text-sm font-black text-green-700">ZK Proof Verified On-Chain</div>
                <div className="text-[10px] text-gray-500 font-mono mt-1 break-all">
                    Proof: {proof.proofId} | Deck: {proof.deckCommitment.slice(0, 12)}...
                </div>
            </div>
        );
    }

    return (
        <div className="p-4 bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-300 rounded-xl text-center">
            <div className="text-2xl mb-1 animate-spin inline-block">⚙️</div>
            <div className="text-sm font-bold text-indigo-700 mb-2">Generating RiscZero STARK Proof...</div>
            <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden mb-1">
                <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-150"
                    style={{ width: `${progress}%` }}
                />
            </div>
            <div className="text-[10px] text-gray-400">{progress}% — proving hand evaluation circuit</div>
        </div>
    );
}

// ============================================================================
// Winner Announcement
// ============================================================================

export function WinnerAnnouncement({
    winner,
    winnerHand,
    pot,
}: {
    winner: 1 | 2 | 'tie';
    winnerHand: string;
    pot: number;
}) {
    return (
        <div className="p-5 bg-gradient-to-br from-yellow-50 via-amber-50 to-orange-50 border-2 border-yellow-300 rounded-xl text-center">
            <div className="text-4xl mb-2">🏆</div>
            <h3 className="text-xl font-black text-gray-900 mb-1">
                {winner === 'tie' ? 'Split Pot!' : `Player ${winner} Wins!`}
            </h3>
            <p className="text-sm font-bold text-purple-700 mb-2">{winnerHand}</p>
            <div className="inline-block px-4 py-1.5 bg-yellow-100 text-yellow-800 text-sm font-black rounded-full">
                Pot: {pot} chips
            </div>
        </div>
    );
}

// ============================================================================
// Demo Mode Toggles
// ============================================================================

export function DemoToggles({
    zkEnabled,
    onChainEnabled,
    onToggleZK,
    onToggleOnChain,
}: {
    zkEnabled: boolean;
    onChainEnabled: boolean;
    onToggleZK: () => void;
    onToggleOnChain: () => void;
}) {
    return (
        <div className="flex items-center gap-4">
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                    type="checkbox"
                    checked={zkEnabled}
                    onChange={onToggleZK}
                    className="w-3.5 h-3.5 rounded accent-purple-500"
                />
                <span className="text-[10px] font-bold text-gray-600">🔐 ZK Proof</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
                <input
                    type="checkbox"
                    checked={onChainEnabled}
                    onChange={onToggleOnChain}
                    className="w-3.5 h-3.5 rounded accent-blue-500"
                />
                <span className="text-[10px] font-bold text-gray-600">🔗 On-Chain</span>
            </label>
        </div>
    );
}
