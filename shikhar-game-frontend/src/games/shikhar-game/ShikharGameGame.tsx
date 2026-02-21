import { useState, useEffect, useCallback, useRef } from 'react';
import { useWallet } from '@/hooks/useWallet';
import { ShikharGameService } from './shikharGameService';
import { SHIKHAR_GAME_CONTRACT } from '@/utils/constants';
import { type Game, GAME_PHASES, BET_ACTION_MAP, type BetActionString as BetAction } from './bindings';
import { devWalletService } from '@/services/devWalletService';
import {
  type Card, type PokerGameState,
  initializePokerGame,
} from './engine/pokerEngine';
import { determineWinner, getAvailableActions, getCallAmount } from './engine/gameStateMachine';
import { simulateProofGeneration, verifyProof, type ZKProof } from './zk/proofSimulator';
import { PokerTable } from './ui/PokerTable';
import { WinnerAnnouncement, ZKProofOverlay, DemoToggles } from './ui/GameStatus';

// ============================================================================
// Service
// ============================================================================

const service = new ShikharGameService(SHIKHAR_GAME_CONTRACT);

// ============================================================================
// Component
// ============================================================================

interface ShikharGameGameProps {
  userAddress: string;
  currentEpoch: number;
  availablePoints: bigint;
  initialXDR?: string | null;
  initialSessionId?: number | null;
  onStandingsRefresh: () => void;
  onGameComplete: () => void;
}

const STARTING_CHIPS = 100;

export function ShikharGameGame({ userAddress, onGameComplete }: ShikharGameGameProps) {
  const { getContractSigner } = useWallet();

  // ---- State ----
  const [mode, setMode] = useState<'lobby' | 'playing'>('lobby');
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [sessionInput, setSessionInput] = useState('');
  const [onChainGame, setOnChainGame] = useState<Game | null>(null);
  const [localGame, setLocalGame] = useState<PokerGameState | null>(null);
  const [myPlayerNum, setMyPlayerNum] = useState<1 | 2>(1);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // ZK state
  const [zkEnabled, setZkEnabled] = useState(true);
  const [onChainEnabled, setOnChainEnabled] = useState(true);
  const [zkProving, setZkProving] = useState(false);
  const [zkProgress, setZkProgress] = useState(0);
  const [zkProof, setZkProof] = useState<ZKProof | null>(null);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ---- Derive local poker state from on-chain game ----
  const syncLocalFromChain = useCallback((g: Game) => {
    const seed = Number(g.deck_seed) || (sessionId ?? 1);
    const base = initializePokerGame(seed, g.player1, g.player2, STARTING_CHIPS);

    const phaseMap: Record<number, PokerGameState['phase']> = {
      [GAME_PHASES.Setup]: 'WAITING',
      [GAME_PHASES.PreFlop]: 'PREFLOP',
      [GAME_PHASES.Flop]: 'FLOP',
      [GAME_PHASES.Turn]: 'TURN',
      [GAME_PHASES.River]: 'RIVER',
      [GAME_PHASES.Showdown]: 'SHOWDOWN',
      [GAME_PHASES.Finished]: 'FINISHED',
    };

    // Deal community cards based on phase
    let deckIndex = base.deckIndex;
    let communityCards: Card[] = [];
    if (g.phase >= GAME_PHASES.Flop) {
      communityCards = base.deck.slice(deckIndex, deckIndex + 3);
      deckIndex += 3;
    }
    if (g.phase >= GAME_PHASES.Turn) {
      communityCards.push(base.deck[deckIndex]);
      deckIndex++;
    }
    if (g.phase >= GAME_PHASES.River || g.phase >= GAME_PHASES.Showdown) {
      communityCards.push(base.deck[deckIndex]);
      deckIndex++;
    }

    let winner: 1 | 2 | 'tie' | null = null;
    let winnerHand: string | null = null;
    if (g.winner) {
      winner = g.winner === g.player1 ? 1 : 2;
      winnerHand = g.p1_folded ? 'Opponent Folded' : g.p2_folded ? 'Opponent Folded' : 'Best Hand';
    }

    const local: PokerGameState = {
      ...base,
      deckIndex,
      communityCards,
      pot: Number(g.pot),
      currentBet: Number(g.current_bet),
      lastRaiseAmount: Number(g.current_bet) || 2,
      player1: {
        ...base.player1,
        chips: Number(g.p1_chips),
        currentBet: Number(g.p1_bet),
        totalBetThisHand: STARTING_CHIPS - Number(g.p1_chips),
        folded: g.p1_folded,
        isAllIn: Number(g.p1_chips) === 0 && !g.p1_folded,
      },
      player2: {
        ...base.player2,
        chips: Number(g.p2_chips),
        currentBet: Number(g.p2_bet),
        totalBetThisHand: STARTING_CHIPS - Number(g.p2_chips),
        folded: g.p2_folded,
        isAllIn: Number(g.p2_chips) === 0 && !g.p2_folded,
      },
      phase: phaseMap[g.phase] || 'WAITING',
      activePlayer: (g.active_player === 1 ? 1 : 2) as 1 | 2,
      roundActions: g.round_actions,
      winner,
      winnerHand,
    };

    if (g.phase >= GAME_PHASES.Showdown && communityCards.length === 5 && !g.p1_folded && !g.p2_folded) {
      const evaluated = determineWinner(local);
      setLocalGame(evaluated);
    } else {
      setLocalGame(local);
    }
  }, [sessionId]);

  // ---- Poll on-chain game state ----
  const pollGame = useCallback(async () => {
    if (!sessionId) return;
    try {
      const g = await service.getGame(sessionId);
      if (g) {
        setOnChainGame(g);
        syncLocalFromChain(g);

        if (g.phase === GAME_PHASES.Setup) {
          const committed = (g.p1_commitment ? 1 : 0) + (g.p2_commitment ? 1 : 0);
          setStatusMsg(committed < 2 ? 'Waiting for both players to commit...' : 'Starting...');
        } else if (g.winner) {
          setStatusMsg(g.winner === userAddress ? '🏆 You won!' : '😔 You lost');
        } else if (Number(g.active_player) === myPlayerNum) {
          setStatusMsg('🎯 Your turn — make your move!');
        } else {
          setStatusMsg('⏳ Waiting for opponent...');
        }
      }
    } catch {
      // Game not found yet
    }
  }, [sessionId, userAddress, myPlayerNum, syncLocalFromChain]);

  useEffect(() => {
    if (mode === 'playing' && sessionId) {
      pollGame();
      pollRef.current = setInterval(pollGame, 3000);
      return () => { if (pollRef.current) clearInterval(pollRef.current); };
    }
  }, [mode, sessionId, pollGame]);

  // ---- Actions ----

  const createGame = async () => {
    setLoading(true);
    setError('');
    try {
      const sid = Math.floor(Math.random() * 1000000) + 1;
      setSessionId(sid);
      setMyPlayerNum(1);

      const p2Addr = devWalletService.getPlayer2Address();
      if (!p2Addr) {
        setError('Player 2 wallet not found. Run "bun run setup" first.');
        setLoading(false);
        return;
      }

      setStatusMsg('Creating game on-chain...');

      const signer = getContractSigner();

      // Multi-sig: P1 prepares auth, P2 signs, then finalize
      const xdr = await service.prepareStartGame(
        sid, userAddress, p2Addr, 100n, 100n, signer
      );

      const p2Signer = devWalletService.getPlayer2Signer();
      const finalXdr = await service.importAndSignAuthEntry(
        xdr, p2Addr, 100n, p2Signer
      );
      await service.finalizeStartGame(finalXdr, p2Addr, p2Signer);

      // Commit decks (both players)
      try {
        const commitment1 = new Uint8Array(32);
        crypto.getRandomValues(commitment1);
        const client1 = service.createSigningClient(userAddress, signer);
        const commitTx1 = await client1.commit_deck({
          session_id: sid,
          player: userAddress,
          commitment: Buffer.from(commitment1),
        });
        await commitTx1.signAndSend();
      } catch (e) { console.log('P1 commit:', e); }

      try {
        const commitment2 = new Uint8Array(32);
        crypto.getRandomValues(commitment2);
        const client2 = service.createSigningClient(p2Addr, p2Signer);
        const commitTx2 = await client2.commit_deck({
          session_id: sid,
          player: p2Addr,
          commitment: Buffer.from(commitment2),
        });
        await commitTx2.signAndSend();
      } catch (e) { console.log('P2 commit:', e); }

      setMode('playing');
      setStatusMsg(`Game created! Session: ${sid}`);
    } catch (e: any) {
      console.error('Create game error:', e);
      setError(e?.message || 'Failed to create game');
    }
    setLoading(false);
  };

  const joinGame = async () => {
    const sid = parseInt(sessionInput);
    if (!sid) { setError('Enter a valid session ID'); return; }
    setSessionId(sid);
    setLoading(true);
    setError('');

    try {
      let g = await service.getGame(sid);
      // Testnet reads can lag briefly after create/finalize; retry before failing.
      for (let i = 0; !g && i < 4; i++) {
        await new Promise((r) => setTimeout(r, 1200));
        g = await service.getGame(sid);
      }
      if (!g) { setError('Game not found'); setLoading(false); return; }

      if (userAddress === g.player1) setMyPlayerNum(1);
      else if (userAddress === g.player2) setMyPlayerNum(2);
      else { setError('You are not a player in this game'); setLoading(false); return; }

      setMode('playing');
      setStatusMsg('Joined game!');
    } catch (e: any) {
      setError(e?.message || 'Failed to join game');
    }
    setLoading(false);
  };

  const handleBet = async (action: BetAction, amount?: number) => {
    if (!sessionId || !localGame) return;
    setLoading(true);
    setError('');

    try {
      const signer = getContractSigner();
      const actionNum = BET_ACTION_MAP[action];

      // Submit bet on-chain via service
      await service.placeBet(sessionId, userAddress, actionNum, BigInt(amount || 0), signer);

      // After bet, check if round should advance
      await new Promise(r => setTimeout(r, 1500));
      const updatedGame = await service.getGame(sessionId);
      if (updatedGame && updatedGame.round_actions >= 2 && updatedGame.phase !== GAME_PHASES.Finished) {
        const p1m = Number(updatedGame.p1_bet) >= Number(updatedGame.current_bet) || Number(updatedGame.p1_chips) === 0;
        const p2m = Number(updatedGame.p2_bet) >= Number(updatedGame.current_bet) || Number(updatedGame.p2_chips) === 0;
        if (p1m && p2m) {
          try {
            await service.advanceRound(sessionId, userAddress, signer);
          } catch (e) { console.log('Advance:', e); }
        }
      }

      await pollGame();
    } catch (e: any) {
      console.error('Bet error:', e);
      setError(e?.message || 'Bet failed');
    }
    setLoading(false);
  };

  const handleShowdown = async () => {
    if (!localGame || !sessionId) return;
    setZkProving(true);
    setZkProgress(0);

    let proof = await simulateProofGeneration(localGame, setZkProgress);
    proof = await verifyProof(proof);
    setZkProof(proof);
    setZkProving(false);

    const result = determineWinner(localGame);
    setLocalGame(result);

    // Claim win on-chain
    if (result.winner && result.winner !== 'tie') {
      const winnerAddr = result.winner === 1 ? result.player1.address : result.player2.address;
      if (winnerAddr === userAddress) {
        try {
          const signer = getContractSigner();
          const zkReceipt = Buffer.from(JSON.stringify(proof));
          const publicInputs = Buffer.from(JSON.stringify({
            sessionId,
            claimedWinner: winnerAddr,
            communityCards: result.communityCards.map((c) => `${c.rank}${c.suit}`),
          }));
          await service.claimWin(sessionId, userAddress, zkReceipt, publicInputs, signer);
          setStatusMsg('🏆 You won! Claimed on-chain.');
        } catch (e) { console.log('Claim:', e); }
      }
    }
    await pollGame();
  };

  const isMyTurn = onChainGame ? Number(onChainGame.active_player) === myPlayerNum : false;
  const isFinished = onChainGame?.phase === GAME_PHASES.Finished;
  const isShowdown = onChainGame?.phase === GAME_PHASES.Showdown;
  const showOpponentCards = isFinished || (isShowdown && localGame?.winner !== null);

  // =====================================================================
  // RENDER: Lobby
  // =====================================================================
  if (mode === 'lobby') {
    return (
      <div className="bg-white/80 backdrop-blur-xl rounded-2xl p-8 shadow-xl border border-gray-200">
        <div className="text-center py-4">
          <h2 className="text-4xl font-black bg-gradient-to-r from-emerald-600 via-green-600 to-teal-600 bg-clip-text text-transparent mb-1">
            ZK Texas Hold'em ♠
          </h2>
          <p className="text-sm text-gray-600 font-semibold">
            Trustless poker on Stellar • Soroban + RiscZero
          </p>
          <p className="text-xs text-gray-400 mt-0.5 mb-6">
            Connected: <span className="font-mono text-purple-600">{userAddress.slice(0, 8)}...{userAddress.slice(-4)}</span>
          </p>

          <div className="flex justify-center mb-5">
            <DemoToggles
              zkEnabled={zkEnabled}
              onChainEnabled={onChainEnabled}
              onToggleZK={() => setZkEnabled(!zkEnabled)}
              onToggleOnChain={() => setOnChainEnabled(!onChainEnabled)}
            />
          </div>

          <div className="max-w-sm mx-auto space-y-3">
            <button onClick={createGame} disabled={loading}
              className="w-full py-4 rounded-xl font-bold text-lg text-white bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 disabled:opacity-50 active:scale-[0.98] transition-all shadow-xl">
              {loading ? '⏳ Creating Game...' : '🎲 Create Game'}
            </button>

            <div className="flex gap-2">
              <input
                type="text"
                value={sessionInput}
                onChange={(e) => setSessionInput(e.target.value)}
                placeholder="Session ID"
                className="flex-1 px-3 py-3 rounded-xl border-2 border-gray-200 text-sm font-mono text-center focus:outline-none focus:border-green-400"
              />
              <button onClick={joinGame} disabled={loading || !sessionInput}
                className="px-5 py-3 rounded-xl font-bold text-sm text-white bg-blue-500 hover:bg-blue-600 disabled:opacity-50 active:scale-95 transition-all">
                Join
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 font-medium">{error}</div>
          )}

          <div className="mt-8 grid grid-cols-3 gap-2.5 max-w-md mx-auto">
            {[
              { icon: '🔗', title: 'On-Chain', desc: 'Soroban state sync' },
              { icon: '♠', title: '2 Windows', desc: 'Real multiplayer' },
              { icon: '🔐', title: 'ZK Proofs', desc: 'RiscZero STARK' },
            ].map((f, i) => (
              <div key={i} className="p-2.5 bg-gray-50 rounded-xl border border-gray-100 text-center">
                <div className="text-xl">{f.icon}</div>
                <div className="text-[10px] font-bold text-gray-800 mt-0.5">{f.title}</div>
                <div className="text-[9px] text-gray-400">{f.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // =====================================================================
  // RENDER: Playing
  // =====================================================================
  return (
    <div className="bg-white/80 backdrop-blur-xl rounded-2xl p-5 shadow-xl border border-gray-200">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="text-xl font-black bg-gradient-to-r from-emerald-600 to-green-600 bg-clip-text text-transparent">
            ZK Texas Hold'em ♠
          </h2>
          <p className="text-[10px] text-gray-400 font-mono">
            Session #{sessionId} • You are Player {myPlayerNum} • {zkEnabled ? '🔐 ZK' : ''} {onChainEnabled ? '🔗 On-Chain' : ''}
          </p>
        </div>
        <DemoToggles
          zkEnabled={zkEnabled}
          onChainEnabled={onChainEnabled}
          onToggleZK={() => setZkEnabled(!zkEnabled)}
          onToggleOnChain={() => setOnChainEnabled(!onChainEnabled)}
        />
      </div>

      {/* Status */}
      <div className={`mb-3 p-2 rounded-lg text-center text-xs font-bold ${isMyTurn ? 'bg-yellow-50 text-yellow-800 border border-yellow-200' :
        isFinished ? 'bg-green-50 text-green-800 border border-green-200' :
          'bg-blue-50 text-blue-700 border border-blue-200'
        }`}>
        {statusMsg || 'Loading game...'}
      </div>

      {/* Waiting */}
      {(!localGame || onChainGame?.phase === GAME_PHASES.Setup) && (
        <div className="text-center py-8">
          <div className="text-4xl mb-3 animate-pulse">⏳</div>
          <p className="text-sm text-gray-600 font-bold">Waiting for both players to commit...</p>
          <p className="text-xs text-gray-400 mt-1">
            Share session ID <span className="font-mono font-bold text-purple-600">#{sessionId}</span> with your opponent
          </p>
        </div>
      )}

      {/* Poker Table */}
      {localGame && onChainGame && onChainGame.phase > GAME_PHASES.Setup && (
        <>
          <PokerTable
            game={localGame}
            viewingPlayer={myPlayerNum}
            showOpponentCards={showOpponentCards}
            onAction={(action, amount) => handleBet(action as BetAction, amount)}
          />

          {loading && (
            <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-xl text-center">
              <div className="text-sm font-bold text-blue-700 animate-pulse">⏳ Submitting to Soroban...</div>
            </div>
          )}

          {/* Showdown */}
          {isShowdown && zkEnabled && !zkProving && !zkProof && localGame.winner === null && (
            <div className="mt-3 p-5 bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-300 rounded-xl text-center">
              <div className="text-3xl mb-2">🔐</div>
              <h3 className="text-lg font-black text-gray-900 mb-1">Showdown!</h3>
              <p className="text-xs text-gray-500 mb-3">Generate a ZK proof to reveal hands and claim victory.</p>
              <button onClick={handleShowdown}
                className="px-8 py-3 rounded-xl font-bold text-white bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 active:scale-95 transition-all shadow-lg">
                ⚡ Generate ZK Proof & Reveal
              </button>
            </div>
          )}

          {isShowdown && !zkEnabled && localGame.winner === null && (
            <div className="mt-3 p-5 bg-gradient-to-r from-yellow-50 to-amber-50 border border-yellow-300 rounded-xl text-center">
              <button onClick={() => { const r = determineWinner(localGame); setLocalGame(r); }}
                className="px-8 py-3 rounded-xl font-bold text-white bg-gradient-to-r from-yellow-500 to-amber-600 active:scale-95 transition-all shadow-lg">
                Reveal Hands
              </button>
            </div>
          )}

          {zkProving && <div className="mt-3"><ZKProofOverlay progress={zkProgress} proof={null} /></div>}
          {zkProof?.verified && <div className="mt-3"><ZKProofOverlay progress={100} proof={zkProof} /></div>}

          {(isFinished || localGame.phase === 'FINISHED') && localGame.winner && (
            <div className="mt-3 space-y-3">
              <WinnerAnnouncement winner={localGame.winner} winnerHand={localGame.winnerHand || ''} pot={localGame.pot} />
              <button onClick={() => { setMode('lobby'); setLocalGame(null); setOnChainGame(null); setSessionId(null); setZkProof(null); }}
                className="w-full py-3 rounded-xl font-bold text-sm text-gray-700 bg-gradient-to-r from-gray-200 to-gray-300 hover:from-gray-300 hover:to-gray-400 active:scale-[0.98] transition-all shadow-lg">
                🃏 Back to Lobby
              </button>
            </div>
          )}
        </>
      )}

      {error && (
        <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 font-medium">{error}</div>
      )}
    </div>
  );
}
