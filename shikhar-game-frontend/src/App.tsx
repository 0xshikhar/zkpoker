import { config } from './config';
import { Layout } from './components/Layout';
import { useWallet } from './hooks/useWallet';
import { ShikharGameGame } from './games/shikhar-game/ShikharGameGame';

const GAME_ID = 'shikhar-game';
const GAME_TITLE = import.meta.env.VITE_GAME_TITLE || 'zkPoker Game';
const GAME_TAGLINE = import.meta.env.VITE_GAME_TAGLINE || 'On-chain game on Stellar';

import { LandingPage } from './components/LandingPage';
import { useState, useEffect } from 'react';

export default function App() {
  const { publicKey, isConnected, isConnecting, error, isDevModeAvailable } = useWallet();
  const userAddress = publicKey ?? '';
  const contractId = config.contractIds[GAME_ID] || '';
  const hasContract = contractId && contractId !== 'YOUR_CONTRACT_ID';
  const devReady = isDevModeAvailable();

  const [currentView, setCurrentView] = useState<'landing' | 'game'>('landing');

  // Apply theme class to body based on current view
  useEffect(() => {
    if (currentView === 'landing') {
      document.body.classList.remove('theme-casino');
      document.body.classList.add('theme-brutalist');
    } else {
      document.body.classList.remove('theme-brutalist');
      document.body.classList.add('theme-casino');
    }
  }, [currentView]);

  if (currentView === 'landing') {
    return <LandingPage onPlay={() => setCurrentView('game')} />;
  }

  return (
    <Layout title={GAME_TITLE} subtitle={GAME_TAGLINE}>
      {!hasContract ? (
        <div className="card theme-brutalist-card">
          <h3 className="gradient-text">Contract Not Configured</h3>
          <p style={{ color: 'var(--color-ink-muted)', marginTop: '1rem' }}>
            Run <code>bun run setup</code> to deploy and configure testnet contract IDs, or set
            <code>VITE_SHIKHAR_GAME_CONTRACT_ID</code> in the root <code>.env</code>.
          </p>
        </div>
      ) : !devReady ? (
        <div className="card theme-brutalist-card">
          <h3 className="gradient-text">Dev Wallets Missing</h3>
          <p style={{ color: 'var(--color-ink-muted)', marginTop: '0.75rem' }}>
            Run <code>bun run setup</code> to generate dev wallets for Player 1 and Player 2.
          </p>
        </div>
      ) : !isConnected ? (
        <div className="card theme-brutalist-card">
          <h3 className="gradient-text">Connecting Dev Wallet</h3>
          <p style={{ color: 'var(--color-ink-muted)', marginTop: '0.75rem' }}>
            The dev wallet switcher auto-connects Player 1. Use the switcher to toggle players.
          </p>
          {error && <div className="notice error" style={{ marginTop: '1rem' }}>{error}</div>}
          {isConnecting && <div className="notice info" style={{ marginTop: '1rem' }}>Connecting...</div>}
        </div>
      ) : (
        <ShikharGameGame
          userAddress={userAddress}
          currentEpoch={1}
          availablePoints={1000000000n}
          onStandingsRefresh={() => { }}
          onGameComplete={() => { }}
        />
      )}
    </Layout>
  );
}
