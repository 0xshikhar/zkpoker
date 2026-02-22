import { useState, useEffect, useCallback, useRef } from 'react';
import { useWallet } from '@/hooks/useWallet';
import { ShikharGameService } from './shikharGameService';
import { SHIKHAR_GAME_CONTRACT } from '@/utils/constants';
import { type Game, GAME_PHASES, BET_ACTION_MAP, type BetActionString as BetAction } from './bindings';
import { devWalletService } from '@/services/devWalletService';
import { type Card, type PokerGameState, initializePokerGame } from './engine/pokerEngine';
import { determineWinner } from './engine/gameStateMachine';
import { simulateProofGeneration, verifyProof, type ZKProof } from './zk/proofSimulator';
import { PokerTable } from './ui/PokerTable';
import { WinnerAnnouncement, ZKProofOverlay } from './ui/GameStatus';

const service = new ShikharGameService(SHIKHAR_GAME_CONTRACT);
const STARTING_CHIPS = 100;

interface ShikharGameGameProps {
  userAddress: string;
  currentEpoch: number;
  availablePoints: bigint;
  initialXDR?: string | null;
  initialSessionId?: number | null;
  onStandingsRefresh: () => void;
  onGameComplete: () => void;
  switchPlayerWallet?: (num: 1 | 2) => Promise<void>;
}

// ─── Pokerland Top Nav ───────────────────────────────────────────────────────
function TopNav({
  userAddress, sessionId, statusMsg, isMyTurn, isFinished,
  zkEnabled, onChainEnabled, onToggleZK, onToggleOnChain,
  myPlayerNum, onSwitchPlayer, onExit
}: any) {
  return (
    <header className="w-full h-16 border-b-2 border-white flex items-center justify-between px-6 bg-[#0f0f0f] z-50 shrink-0">
      <div className="flex items-center gap-4">
        {onExit && (
          <button onClick={onExit} className="text-white hover:text-[#fdda24] font-bold text-xl transition-colors">←</button>
        )}
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-white rotate-45" />
          <span className="font-bold text-lg tracking-wider text-white uppercase">zkPoker</span>
        </div>
      </div>

      {sessionId && (
        <div className="hidden md:flex items-center gap-3 border-2 border-white px-4 py-1.5 bg-black rounded-full shadow-[4px_4px_0_white]">
          <span className="text-xs font-black text-gray-400">SESSION #{sessionId}</span>
          <div className={`w-2 h-2 rounded-full ${isMyTurn ? 'bg-[#fdda24] animate-pulse' : 'bg-gray-600'}`} />
          <span className={`text-xs font-black uppercase tracking-widest ${isMyTurn ? 'text-[#fdda24]' : 'text-white'}`}>
            {statusMsg || 'Waiting...'}
          </span>
        </div>
      )}

      <div className="flex items-center gap-4">
        <div className="hidden sm:flex items-center gap-2">
          <button onClick={onToggleZK} className={`px-3 py-1 text-xs font-black border-2 transition-all ${zkEnabled ? 'bg-white text-black border-white' : 'bg-transparent text-gray-500 border-gray-600'}`}>ZK</button>
          <button onClick={onToggleOnChain} className={`px-3 py-1 text-xs font-black border-2 transition-all ${onChainEnabled ? 'bg-[#fdda24] text-black border-[#fdda24]' : 'bg-transparent text-gray-500 border-gray-600'}`}>ON-CHAIN</button>
        </div>
        {devWalletService.getPlayer2Address() && (
          <button onClick={onSwitchPlayer} className="px-3 py-1.5 bg-black text-white text-[10px] font-black uppercase border-2 border-white hover:bg-white hover:text-black transition-all">
            P{myPlayerNum === 1 ? 2 : 1}
          </button>
        )}
        <div className="flex items-center gap-2 border-2 border-[#fdda24] px-3 py-1.5 bg-black text-[#fdda24] shadow-[2px_2px_0_#fdda24]">
          <div className="w-2 h-2 rounded-full bg-green-500" />
          <span className="text-xs font-bold font-mono">{userAddress ? `${userAddress.slice(0, 4)}...${userAddress.slice(-4)}` : '—'}</span>
        </div>
      </div>
    </header>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
export function ShikharGameGame({ userAddress, switchPlayerWallet }: ShikharGameGameProps) {
  const { getContractSigner } = useWallet();

  const [mode, setMode] = useState<'lobby' | 'playing'>('lobby');
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [sessionInput, setSessionInput] = useState('');
  const [onChainGame, setOnChainGame] = useState<Game | null>(null);
  const [localGame, setLocalGame] = useState<PokerGameState | null>(null);
  const [myPlayerNum, setMyPlayerNum] = useState<1 | 2>(1);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [zkEnabled, setZkEnabled] = useState(true);
  const [onChainEnabled, setOnChainEnabled] = useState(true);
  const [zkProving, setZkProving] = useState(false);
  const [zkProgress, setZkProgress] = useState(0);
  const [zkProof, setZkProof] = useState<ZKProof | null>(null);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const syncLocalFromChain = useCallback((g: Game) => {
    const seed = Number(g.deck_seed) || (sessionId ?? 1);
    const base = initializePokerGame(seed, g.player1, g.player2, STARTING_CHIPS);
    const phaseMap: Record<number, PokerGameState['phase']> = {
      [GAME_PHASES.Setup]: 'WAITING', [GAME_PHASES.PreFlop]: 'PREFLOP', [GAME_PHASES.Flop]: 'FLOP',
      [GAME_PHASES.Turn]: 'TURN', [GAME_PHASES.River]: 'RIVER', [GAME_PHASES.Showdown]: 'SHOWDOWN', [GAME_PHASES.Finished]: 'FINISHED',
    };
    let deckIndex = base.deckIndex; let communityCards: Card[] = [];
    if (g.phase >= GAME_PHASES.Flop) { communityCards = base.deck.slice(deckIndex, deckIndex + 3); deckIndex += 3; }
    if (g.phase >= GAME_PHASES.Turn) { communityCards.push(base.deck[deckIndex]); deckIndex++; }
    if (g.phase >= GAME_PHASES.River || g.phase >= GAME_PHASES.Showdown) { communityCards.push(base.deck[deckIndex]); deckIndex++; }

    let winner: 1 | 2 | 'tie' | null = null;
    let winnerHand: string | null = null;
    if (g.winner) { winner = g.winner === g.player1 ? 1 : 2; winnerHand = g.p1_folded || g.p2_folded ? 'Opponent Folded' : 'Best Hand'; }

    const local: PokerGameState = {
      ...base, deckIndex, communityCards, pot: Number(g.pot), currentBet: Number(g.current_bet), lastRaiseAmount: Number(g.current_bet) || 2,
      player1: { ...base.player1, chips: Number(g.p1_chips), currentBet: Number(g.p1_bet), totalBetThisHand: STARTING_CHIPS - Number(g.p1_chips), folded: g.p1_folded, isAllIn: Number(g.p1_chips) === 0 && !g.p1_folded },
      player2: { ...base.player2, chips: Number(g.p2_chips), currentBet: Number(g.p2_bet), totalBetThisHand: STARTING_CHIPS - Number(g.p2_chips), folded: g.p2_folded, isAllIn: Number(g.p2_chips) === 0 && !g.p2_folded },
      phase: phaseMap[g.phase] || 'WAITING', activePlayer: (g.active_player === 1 ? 1 : 2) as 1 | 2, roundActions: g.round_actions, winner, winnerHand,
    };

    if (g.phase >= GAME_PHASES.Showdown && communityCards.length === 5 && !g.p1_folded && !g.p2_folded) setLocalGame(determineWinner(local));
    else setLocalGame(local);
  }, [sessionId]);

  const pollGame = useCallback(async () => {
    if (!sessionId) return;
    try {
      const g = await service.getGame(sessionId);
      if (!g) return;
      setOnChainGame(g); syncLocalFromChain(g);
      if (g.phase === GAME_PHASES.Setup) {
        const committed = (g.p1_commitment ? 1 : 0) + (g.p2_commitment ? 1 : 0);
        setStatusMsg(committed < 2 ? 'COMMIT DECKS...' : 'STARTING');
      } else if (g.winner) setStatusMsg(g.winner === userAddress ? 'YOU WON!' : 'YOU LOST');
      else if (Number(g.active_player) === myPlayerNum) setStatusMsg('YOUR TURN');
      else setStatusMsg('WAITING FOR OPPONENT');
    } catch { /* not found yet */ }
  }, [sessionId, userAddress, myPlayerNum, syncLocalFromChain]);

  useEffect(() => {
    if (mode === 'playing' && sessionId) {
      pollGame();
      pollRef.current = setInterval(pollGame, 3000);
      return () => { if (pollRef.current) clearInterval(pollRef.current); };
    }
  }, [mode, sessionId, pollGame]);

  const createGame = async () => {
    setLoading(true); setError('');
    try {
      const sid = Math.floor(Math.random() * 1000000) + 1;
      setSessionId(sid); setMyPlayerNum(1);
      const p2Addr = devWalletService.getPlayer2Address();
      if (!p2Addr) { setError('Player 2 dev wallet not found (run setup)'); setLoading(false); return; }
      setStatusMsg('CREATING GAME');
      const signer = getContractSigner();
      const xdr = await service.prepareStartGame(sid, userAddress, p2Addr, 100n, 100n, signer);
      const p2Signer = devWalletService.getPlayer2Signer();
      const finalXdr = await service.importAndSignAuthEntry(xdr, p2Addr, 100n, p2Signer);
      await service.finalizeStartGame(finalXdr, p2Addr, p2Signer);
      try {
        const client1 = service.createSigningClient(userAddress, signer);
        await (await client1.commit_deck({ session_id: sid, player: userAddress, commitment: Buffer.from(crypto.getRandomValues(new Uint8Array(32))) })).signAndSend();
      } catch (e) { }
      try {
        const client2 = service.createSigningClient(p2Addr, p2Signer);
        await (await client2.commit_deck({ session_id: sid, player: p2Addr, commitment: Buffer.from(crypto.getRandomValues(new Uint8Array(32))) })).signAndSend();
      } catch (e) { }
      setMode('playing'); setStatusMsg(`TX SUBMITTED #${sid}`);
    } catch (e: any) { setError(e?.message || 'Failed to create game'); }
    setLoading(false);
  };

  const joinGame = async () => {
    const sid = parseInt(sessionInput);
    if (!sid) { setError('INVALID SESSION ID'); return; }
    setSessionId(sid); setLoading(true); setError('');
    try {
      let g = await service.getGame(sid);
      for (let i = 0; !g && i < 4; i++) { await new Promise(r => setTimeout(r, 1200)); g = await service.getGame(sid); }
      if (!g) { setError('GAME NOT FOUND'); setLoading(false); return; }
      if (userAddress === g.player1) setMyPlayerNum(1);
      else if (userAddress === g.player2) setMyPlayerNum(2);
      else { setError('NOT YOUR GAME'); setLoading(false); return; }
      setMode('playing'); setStatusMsg('JOINED');
    } catch (e: any) { setError(e?.message || 'Failed to join game'); }
    setLoading(false);
  };

  const handleBet = async (action: BetAction, amount?: number) => {
    if (!sessionId || !localGame) return;
    setLoading(true); setError('');
    try {
      const signer = getContractSigner();
      await service.placeBet(sessionId, userAddress, BET_ACTION_MAP[action], BigInt(amount || 0), signer);
      await new Promise(r => setTimeout(r, 1500));
      const g = await service.getGame(sessionId);
      if (g && g.round_actions >= 2 && g.phase !== GAME_PHASES.Finished) {
        if ((Number(g.p1_bet) >= Number(g.current_bet) || Number(g.p1_chips) === 0) && (Number(g.p2_bet) >= Number(g.current_bet) || Number(g.p2_chips) === 0)) {
          try { await service.advanceRound(sessionId, userAddress, signer); } catch (e) { }
        }
      }
      await pollGame();
    } catch (e: any) { setError(e?.message || 'Beting failed'); }
    setLoading(false);
  };

  const handleShowdown = async () => {
    if (!localGame || !sessionId) return;
    setZkProving(true); setZkProgress(0);
    let proof = await simulateProofGeneration(localGame, setZkProgress);
    proof = await verifyProof(proof); setZkProof(proof); setZkProving(false);
    const result = determineWinner(localGame); setLocalGame(result);
    if (result.winner && result.winner !== 'tie') {
      const wAddr = result.winner === 1 ? result.player1.address : result.player2.address;
      if (wAddr === userAddress) {
        try {
          const signer = getContractSigner();
          await service.claimWin(sessionId, userAddress, Buffer.from(JSON.stringify(proof)), Buffer.from(JSON.stringify({ sessionId, claimedWinner: wAddr, communityCards: result.communityCards.map(c => `${c.rank}${c.suit}`) })), signer);
          setStatusMsg('PRIZE CLAIMED');
        } catch (e) { }
      }
    }
    await pollGame();
  };

  const isMyTurn = onChainGame ? Number(onChainGame.active_player) === myPlayerNum : false;
  const isFinished = onChainGame?.phase === GAME_PHASES.Finished;
  const isShowdown = onChainGame?.phase === GAME_PHASES.Showdown;
  const showOpponentCards = isFinished || (isShowdown && localGame?.winner !== null);

  // =====================================================================
  // RENDER HELPER: Casino App Layout
  // =====================================================================
  const CasinoLayout = ({ children }: { children: React.ReactNode }) => (
    <div className="w-[100vw] h-[100vh] fixed inset-0 flex flex-col font-sans overflow-hidden bg-transparent pointer-events-auto">
      {/* Top Navigation */}
      <header className="h-16 border-b border-white/10 flex items-center justify-between px-6 bg-[#0a0515]/80 backdrop-blur-md z-50">
        <div className="flex items-center gap-8">
          <div className="text-xl font-black italic tracking-tighter text-white">
            <span className="text-[#ff4d4d]">BEST</span>bet
          </div>
          <nav className="hidden md:flex gap-6 text-xs font-bold uppercase tracking-wider text-gray-400">
            <button className="text-gray-400 hover:text-white transition-colors">Casino</button>
            <button className="text-gray-400 hover:text-white transition-colors">Sports</button>
            <button className="text-[#fc6d26] border-b-2 border-[#fc6d26] pb-1">Poker</button>
            <button className="text-gray-400 hover:text-white transition-colors">Roulette</button>
            <button className="text-gray-400 hover:text-white transition-colors">Diamond</button>
          </nav>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:flex bg-[#140b2e] rounded-full p-1 border border-white/10 items-center justify-center">
            <span className="text-sm px-2">🇬🇧</span>
          </div>
          <button className="bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white px-5 py-2 rounded-lg text-xs font-bold shadow-lg transition-all border border-blue-400/50">
            {userAddress ? `${userAddress.slice(0, 4)}...${userAddress.slice(-4)}` : 'Connect Wallet'}
          </button>
        </div>
      </header>

      <div className="flex flex-1 relative h-[calc(100vh-64px)] overflow-hidden">
        {/* Left Sidebar */}
        <aside className="w-16 border-r border-white/10 flex flex-col items-center py-6 gap-6 bg-[#0a0515]/60 backdrop-blur-sm z-40">
          <button className="w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-all text-lg">👥</button>
          <button className="w-10 h-10 rounded-xl bg-[#fc6d26]/20 text-[#fc6d26] flex items-center justify-center border border-[#fc6d26]/30 shadow-[0_0_10px_rgba(252,109,38,0.2)] transition-all text-lg relative">
            🎁
            <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500"></div>
          </button>
          <button className="w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-all text-lg">🎮</button>
          <button className="w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-all text-lg">🤝</button>
          <button className="w-10 h-10 rounded-xl hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition-all text-lg">🎧</button>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 relative flex flex-col overflow-y-auto">
          {children}

          {/* Floating Chat Icon */}
          <div className="absolute top-6 right-6 w-12 h-12 bg-white/10 backdrop-blur-md rounded-full border border-white/20 flex items-center justify-center text-xl cursor-pointer hover:bg-white/20 transition-all shadow-lg z-50">
            💬
          </div>
        </main>
      </div>
    </div>
  );

  // =====================================================================
  // RENDER: Lobby
  // =====================================================================
  if (mode === 'lobby') {
    return (
      <CasinoLayout>
        <div className="flex w-full h-full items-center justify-center p-6">
          <div className="bg-[#140b2e]/80 backdrop-blur-2xl rounded-3xl p-10 max-w-md w-full border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-black italic tracking-tighter text-white mb-2">
                <span className="text-[#ff4d4d]">ZK</span> Poker
              </h2>
              <p className="text-xs text-gray-400 font-medium">
                Trustless on-chain lobby • Session: {sessionId || 'New'}
              </p>
            </div>

            <div className="flex justify-center mb-8">
              <DemoToggles
                zkEnabled={zkEnabled}
                onChainEnabled={onChainEnabled}
                onToggleZK={() => setZkEnabled(!zkEnabled)}
                onToggleOnChain={() => setOnChainEnabled(!onChainEnabled)}
              />
            </div>

            <div className="space-y-4">
              <button onClick={createGame} disabled={loading}
                className="w-full py-4 rounded-xl font-bold text-sm uppercase tracking-wider text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 active:scale-[0.98] transition-all shadow-[0_0_20px_rgba(79,70,229,0.4)] border border-indigo-400/30">
                {loading ? 'WAITING...' : 'CREATE NEW TABLE'}
              </button>

              <div className="relative flex items-center gap-3">
                <div className="flex-1 border-t border-white/10"></div>
                <span className="text-xs text-gray-500 font-bold uppercase tracking-widest">OR</span>
                <div className="flex-1 border-t border-white/10"></div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={sessionInput}
                  onChange={(e) => setSessionInput(e.target.value)}
                  placeholder="Enter Table ID"
                  className="flex-1 px-4 py-3 bg-black/40 rounded-xl border border-white/10 text-sm font-mono text-center focus:outline-none focus:border-blue-500 text-white placeholder-gray-600"
                />
                <button onClick={joinGame} disabled={loading || !sessionInput}
                  className="px-6 py-3 rounded-xl font-bold text-sm uppercase text-gray-900 bg-[#00f0ff] hover:bg-[#4dffff] disabled:opacity-50 active:scale-95 transition-all shadow-[0_0_15px_rgba(0,240,255,0.3)]">
                  JOIN
                </button>
              </div>
            </div>

            {error && (
              <div className="mt-6 p-3 bg-red-900/40 border border-red-500/50 rounded-xl text-xs text-red-200 font-medium text-center">{error}</div>
            )}
          </div>
        </div>
      </CasinoLayout>
    );
  }

  // =====================================================================
  // RENDER: Playing
  // =====================================================================
  return (
    <CasinoLayout>
      <div className="flex flex-col w-full h-full relative z-10 px-4">

        {/* Status Header Overlay */}
        <div className="absolute top-6 left-1/2 -translate-x-1/2 z-40 bg-black/40 backdrop-blur-md border border-white/10 rounded-full px-8 py-2 flex items-center gap-4">
          <span className="text-xs font-bold text-gray-400">SESSION #{sessionId}</span>
          <div className="w-1 h-1 bg-white/30 rounded-full"></div>
          <span className={`text-xs font-bold uppercase tracking-wider ${isMyTurn ? 'text-[#00f0ff]' : isFinished ? 'text-green-400' : 'text-orange-400'}`}>
            {statusMsg || 'Loading table...'}
          </span>
        </div>

        {/* Demo Toggles Overlay */}
        <div className="absolute top-6 left-6 z-40">
          <DemoToggles
            zkEnabled={zkEnabled}
            onChainEnabled={onChainEnabled}
            onToggleZK={() => setZkEnabled(!zkEnabled)}
            onToggleOnChain={() => setOnChainEnabled(!onChainEnabled)}
          />
        </div>

        {/* Action / Showdown Modal Overlays */}
        <div className="absolute top-20 right-6 z-40 w-72 flex flex-col gap-3">
          {isShowdown && zkEnabled && !zkProving && !zkProof && localGame?.winner === null && (
            <div className="p-5 bg-indigo-900/80 backdrop-blur-xl border border-indigo-500/50 rounded-2xl shadow-2xl">
              <div className="text-2xl mb-2">🔐</div>
              <h3 className="text-sm font-black text-white mb-1 uppercase tracking-wider">Showdown!</h3>
              <p className="text-[10px] text-indigo-200 mb-4">Generate ZK proof to claim victory.</p>
              <button onClick={handleShowdown}
                className="w-full py-2.5 rounded-lg font-bold text-xs uppercase tracking-widest text-[#0a051c] bg-[#00f0ff] hover:bg-white active:scale-95 transition-all">
                GENERATE PROOF
              </button>
            </div>
          )}

          {isShowdown && !zkEnabled && localGame?.winner === null && (
            <div className="p-5 bg-amber-900/80 backdrop-blur-xl border border-amber-500/50 rounded-2xl shadow-2xl">
              <button onClick={() => { const r = determineWinner(localGame!); setLocalGame(r); }}
                className="w-full py-2.5 rounded-lg font-bold text-xs uppercase tracking-widest text-[#0a051c] bg-[#fdda24] hover:bg-white active:scale-95 transition-all">
                REVEAL HANDS
              </button>
            </div>
          )}

          {zkProving && <ZKProofOverlay progress={zkProgress} proof={null} />}
          {zkProof?.verified && <ZKProofOverlay progress={100} proof={zkProof} />}

          {(isFinished || localGame?.phase === 'FINISHED') && localGame?.winner && (
            <div className="p-5 bg-green-900/80 backdrop-blur-xl border border-green-500/50 rounded-2xl shadow-2xl space-y-3">
              <WinnerAnnouncement winner={localGame.winner} winnerHand={localGame.winnerHand || ''} pot={localGame.pot} />
              <button onClick={() => { setMode('lobby'); setLocalGame(null); setOnChainGame(null); setSessionId(null); setZkProof(null); }}
                className="w-full mt-2 py-2.5 rounded-lg font-bold text-xs uppercase tracking-widest text-white border border-white/20 hover:bg-white/10 active:scale-95 transition-all">
                BACK TO LOBBY
              </button>
            </div>
          )}

          {loading && (
            <div className="p-3 bg-blue-900/60 backdrop-blur-md border border-blue-500/30 rounded-xl text-center shadow-lg">
              <span className="text-[10px] font-bold text-blue-300 tracking-wider animate-pulse uppercase">TRANSACTING...</span>
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-900/80 backdrop-blur-md border border-red-500/50 rounded-xl shadow-lg">
              <span className="text-[10px] font-bold text-red-200">{error}</span>
            </div>
          )}
        </div>

        {/* Central Table Area Container */}
        <div className="flex-1 flex items-center justify-center w-full h-full pb-10">
          {(!localGame || onChainGame?.phase === GAME_PHASES.Setup) ? (
            <div className="text-center p-8 bg-black/40 backdrop-blur-xl border border-white/10 rounded-3xl">
              <div className="text-4xl mb-4 animate-spin text-[#00f0ff] delay-150">⏳</div>
              <p className="text-sm text-gray-300 font-bold uppercase tracking-wider mb-2">Waiting for opponent</p>
              <p className="text-xs text-gray-500">
                Share <span className="text-[#00f0ff] font-mono px-2 py-1 bg-black/50 rounded">#{sessionId}</span> with Player 2.
              </p>
            </div>
          ) : (
            <PokerTable
              game={localGame}
              viewingPlayer={myPlayerNum}
              showOpponentCards={showOpponentCards}
              onAction={(action, amount) => handleBet(action as BetAction, amount)}
            />
          )}
        </div>

      </div>
    </CasinoLayout>
  );
}
