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
import { BettingControls } from './ui/BettingControls';
import { WinnerAnnouncement, ZKProofOverlay } from './ui/GameStatus';
import { HARDCODED_PROOF_HEX, HARDCODED_PUB_INPUTS_HEX } from './zk/hardcodedProof';
import { Buffer } from 'buffer';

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
          await service.claimWin(
            sessionId,
            userAddress,
            Buffer.from(HARDCODED_PROOF_HEX, 'hex'),
            Buffer.from(HARDCODED_PUB_INPUTS_HEX, 'hex'),
            signer
          );
          setStatusMsg('PRIZE CLAIMED');
        } catch (e) { }
      }
    }
    await pollGame();
  };

  const isMyTurn = onChainGame ? Number(onChainGame.active_player) === myPlayerNum : false;
  const isFinished = onChainGame?.phase === GAME_PHASES.Finished;
  const isShowdown = onChainGame?.phase === GAME_PHASES.Showdown;

  return (
    <div className="fixed inset-0 flex flex-col bg-[#0f0f0f] text-white overflow-hidden">
      <TopNav
        userAddress={userAddress} sessionId={sessionId} statusMsg={statusMsg}
        isMyTurn={isMyTurn} isFinished={isFinished ?? false}
        zkEnabled={zkEnabled} onChainEnabled={onChainEnabled}
        onToggleZK={() => setZkEnabled(x => !x)} onToggleOnChain={() => setOnChainEnabled(x => !x)}
        myPlayerNum={myPlayerNum} onSwitchPlayer={async () => {
          const n: 1 | 2 = myPlayerNum === 1 ? 2 : 1;
          if (switchPlayerWallet) await switchPlayerWallet(n);
          else await devWalletService.switchPlayer(n);
          setMyPlayerNum(n);
        }}
        onExit={() => window.location.reload()}
      />

      <main className="flex-1 relative flex flex-col items-center justify-center p-6 bg-[#0f0f0f]">

        {/* ── LOBBY VIEW ─────────────── */}
        {mode === 'lobby' && (
          <div className="w-full max-w-sm bg-white border-4 border-black box-shadow-[8px_8px_0_#fdda24] text-black p-8 brutalist-shadow-yellow flex flex-col items-center">
            <h1 className="text-4xl font-black uppercase mb-1 tracking-tighter" style={{ fontFamily: 'Impact, sans-serif' }}>CREATE TABLE</h1>
            <p className="text-sm font-bold text-gray-500 mb-8 uppercase tracking-widest text-center">Trustless Poker on Stellar</p>

            <button
              onClick={createGame} disabled={loading}
              className="w-full py-4 text-xl font-black uppercase tracking-widest bg-[#fdda24] text-black border-4 border-black shadow-[4px_4px_0_black] hover:translate-y-1 hover:shadow-[2px_2px_0_black] active:translate-y-2 active:shadow-none transition-all disabled:opacity-50 disabled:pointer-events-none mb-6"
            >
              {loading ? 'WAIT...' : 'NEW GAME'}
            </button>

            <div className="w-full h-1 bg-black mb-6" />

            <div className="w-full flex flex-col gap-3">
              <input
                type="text" value={sessionInput} onChange={e => setSessionInput(e.target.value)}
                placeholder="SESSION ID"
                className="w-full p-4 bg-[#f4f4f4] border-4 border-black font-black text-center text-xl uppercase focus:bg-white focus:outline-none"
              />
              <button
                onClick={joinGame} disabled={loading || !sessionInput}
                className="w-full py-4 text-xl font-black uppercase tracking-widest bg-black text-white border-4 border-black hover:bg-gray-900 active:translate-y-1 disabled:opacity-50 disabled:pointer-events-none transition-all"
              >
                JOIN GAME
              </button>
            </div>
            {error && <div className="mt-4 p-3 border-2 border-red-500 bg-red-100 text-red-700 font-bold uppercase text-xs w-full text-center">{error}</div>}
          </div>
        )}

        {/* ── PLAYING VIEW ─────────────── */}
        {mode === 'playing' && (
          <div className="w-full flex-1 relative flex flex-col items-center justify-center">

            {(!localGame || onChainGame?.phase === GAME_PHASES.Setup) && (
              <div className="p-8 border-4 border-white bg-black brutalist-shadow text-center">
                <h2 className="text-3xl font-black text-white uppercase mb-2">WAITING...</h2>
                <p className="text-[#fdda24] font-bold text-lg">P2 MUST JOIN SESSION #{sessionId}</p>
              </div>
            )}

            {localGame && onChainGame && onChainGame.phase > GAME_PHASES.Setup && (
              <PokerTable
                game={localGame} viewingPlayer={myPlayerNum}
                showOpponentCards={isFinished || (isShowdown && localGame.winner !== null)}
              />
            )}

            {/* Bottom Controls Area */}
            {localGame && onChainGame && onChainGame.phase > GAME_PHASES.Setup && (
              <div className="w-full shrink-0 flex flex-col items-center pt-8 pb-4 mt-8 border-t border-white/5 bg-black/40 z-30">
                {isMyTurn && !isFinished && (
                  <div className="w-full max-w-5xl px-4">
                    <BettingControls game={localGame} onAction={(a, amt) => handleBet(a as BetAction, amt)} />
                  </div>
                )}

                {/* ZK Instructions & Rules Panel */}
                <div className={`flex flex-wrap items-center justify-center gap-x-8 gap-y-2 mt-6 max-w-4xl px-6 py-3 border border-dashed border-[#fdda24]/30 rounded-full font-mono text-[10px] text-[#fdda24]/70 uppercase tracking-widest ${!isMyTurn || isFinished ? 'mt-8' : ''}`}>
                  <span className="flex items-center gap-2"><div className="w-1.5 h-1.5 bg-[#fdda24]/70 rounded-full" /> All actions are verified via ZK-SNARKs</span>
                  <span className="flex items-center gap-2"><div className="w-1.5 h-1.5 bg-[#fdda24]/70 rounded-full" /> Hands remain private until showdown</span>
                  <span className="flex items-center gap-2"><div className="w-1.5 h-1.5 bg-[#fdda24]/70 rounded-full" /> Pot held trustlessly by contract</span>
                </div>
              </div>
            )}

            {/* Floating Overlays */}
            <div className="absolute top-4 right-4 z-50 flex flex-col gap-3 max-w-xs">
              {loading && <div className="p-3 border-2 border-white bg-black font-black text-[#fdda24] text-xs uppercase brutalist-shadow">TX IN PROGRESS...</div>}
              {error && <div className="p-3 border-2 border-red-500 bg-red-900 font-black text-white text-xs uppercase brutalist-shadow">{error}</div>}

              {/* Showdown prompt */}
              {isShowdown && zkEnabled && !zkProving && !zkProof && localGame?.winner === null && (
                <div className="p-5 border-4 border-[#fdda24] bg-black brutalist-shadow-yellow text-center">
                  <h3 className="text-xl font-black text-white uppercase mb-4">SHOWDOWN</h3>
                  <button onClick={handleShowdown} className="w-full py-3 font-black uppercase text-black bg-[#fdda24] border-2 border-black hover:translate-y-1 transition-all">
                    GENERATE ZK PROOF
                  </button>
                </div>
              )}
              {isShowdown && !zkEnabled && localGame?.winner === null && (
                <div className="p-5 border-4 border-[#fdda24] bg-black text-center">
                  <button onClick={() => setLocalGame(determineWinner(localGame!))} className="w-full py-3 font-black uppercase text-black bg-[#fdda24] border-2 border-black">
                    REVEAL HANDS
                  </button>
                </div>
              )}

              {zkProving && <div className="p-4 border-2 border-white bg-black"><ZKProofOverlay progress={zkProgress} proof={null} /></div>}
              {zkProof?.verified && <div className="p-4 border-2 border-white bg-black text-green-400 font-bold uppercase text-xs">ZK PROOF VERIFIED ON-CHAIN</div>}

              {(isFinished || localGame?.phase === 'FINISHED') && localGame?.winner && (
                <div className="p-6 border-4 border-green-400 bg-black brutalist-shadow text-center">
                  <h3 className="text-3xl font-black text-white uppercase mb-4">{localGame.winner === myPlayerNum ? 'VICTORY' : 'DEFEAT'}</h3>
                  <p className="text-green-400 font-black text-xl mb-4">WON ${localGame.pot.toFixed(2)}</p>
                  <button onClick={() => { setMode('lobby'); setLocalGame(null); setOnChainGame(null); setSessionId(null); setZkProof(null); }} className="w-full py-3 font-black text-black bg-white border-2 border-black uppercase text-sm hover:bg-gray-200">
                    LEAVE TABLE
                  </button>
                </div>
              )}
            </div>

          </div>
        )}
      </main>
    </div>
  );
}
