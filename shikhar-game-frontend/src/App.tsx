import { useState, useEffect, useRef } from 'react';
import { config } from './config';
import { useWallet } from './hooks/useWallet';
import { ShikharGameGame } from './games/shikhar-game/ShikharGameGame';
import { LandingPage } from './components/LandingPage';

const GAME_ID = 'shikhar-game';

export default function App() {
  const { publicKey, isConnected, isConnecting, error, isDevModeAvailable, connectDev, switchPlayer } = useWallet();
  const userAddress = publicKey ?? '';
  const contractId = config.contractIds[GAME_ID] || '';
  const hasContract = contractId && contractId !== 'YOUR_CONTRACT_ID';
  const devReady = isDevModeAvailable();

  const [currentView, setCurrentView] = useState<'landing' | 'game'>('landing');

  // Auto-connect dev wallet when app mounts
  const hasAttemptedConnection = useRef(false);
  useEffect(() => {
    if (!isConnected && !isConnecting && !hasAttemptedConnection.current) {
      hasAttemptedConnection.current = true;
      connectDev(1).catch(console.error);
    }
  }, [isConnected, isConnecting, connectDev]);

  // ─── Landing ──────────────────────────────────────────────────────────────
  if (currentView === 'landing') {
    return <LandingPage onPlay={() => setCurrentView('game')} />;
  }

  // ─── Game ─────────────────────────────────────────────────────────────────
  // If setup not complete, show a blocking screen inside the casino frame
  if (!hasContract || !devReady || !isConnected) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#090614]">
        <div className="bg-[#140b2e]/90 border border-white/10 rounded-2xl p-10 max-w-sm w-full text-center space-y-4 shadow-2xl">
          <div className="text-4xl">
            {!hasContract ? '⚙️' : !devReady ? '💼' : '🔌'}
          </div>
          <h3 className="text-white font-black text-xl">
            {!hasContract ? 'Contract Not Configured' : !devReady ? 'Dev Wallets Missing' : 'Connecting Wallet'}
          </h3>
          <p className="text-gray-400 text-sm leading-relaxed">
            {!hasContract
              ? 'Run bun run setup to deploy and configure testnet contract IDs.'
              : !devReady
                ? 'Run bun run setup to generate dev wallets for Player 1 and Player 2.'
                : 'The dev wallet switcher is auto-connecting…'}
          </p>
          {error && <p className="text-red-400 text-xs">{error}</p>}
          {isConnecting && <p className="text-blue-400 text-xs animate-pulse">Connecting…</p>}
          <button
            onClick={() => setCurrentView('landing')}
            className="mt-2 text-xs text-gray-500 underline hover:text-white"
          >
            ← Back to Landing
          </button>
        </div>
      </div>
    );
  }

  return (
    <ShikharGameGame
      userAddress={userAddress}
      currentEpoch={1}
      availablePoints={1000000000n}
      onStandingsRefresh={() => { }}
      onGameComplete={() => { }}
      switchPlayerWallet={switchPlayer}
    />
  );
}
