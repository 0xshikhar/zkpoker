import { useState } from 'react';

interface LandingPageProps {
  onPlay: () => void;
}

type Mode = '1player' | 'multiplayer';

const featureCloud = [
  { label: "Heads-Up", w: 140, h: 48, x: 20, y: 10, rot: -5 },
  { label: "Soroban", w: 110, h: 44, x: 120, y: 70, rot: 15 },
  { label: "ZK Hold’em", w: 130, h: 48, x: 0, y: 80, rot: -10, active: true },
  { label: "Testnet", w: 90, h: 36, x: 210, y: 40, rot: 25 },
  { label: "Proof Claim", w: 110, h: 40, x: 20, y: 140, rot: -20 },
  { label: "Commit / Reveal", w: 150, h: 40, x: 80, y: 170, rot: 5 },
  { label: "Showdown", w: 100, h: 36, x: 190, y: 120, rot: -15 },
];

export function LandingPage({ onPlay }: LandingPageProps) {
  const [mode, setMode] = useState<Mode>('multiplayer');
  const [activeChip, setActiveChip] = useState('ZK Hold’em');

  return (
    <div className="relative flex min-h-screen w-full flex-col md:flex-row bg-[#000000] text-white overflow-hidden">

      {/* Global Header */}
      <header className="absolute top-0 left-0 right-0 z-50 flex items-center justify-between px-8 py-8 md:px-12 pointer-events-none">
        <div className="flex items-center gap-3 w-auto md:w-[20%] pointer-events-auto">
          <div className="w-3 h-3 bg-white rotate-45 flex items-center justify-center">
            <div className="w-1.5 h-1.5 bg-black rotate-45" />
          </div>
          <span className="tracking-tight text-lg font-bold">zkPoker</span>
        </div>

        <div className="flex justify-end w-auto md:w-[20%] pointer-events-auto">
          <button className="flex flex-col gap-[6px] items-end hover:opacity-70 transition-opacity p-2">
            <div className="w-8 h-[1.5px] bg-white"></div>
            <div className="w-8 h-[1.5px] bg-white"></div>
          </button>
        </div>
      </header>

      {/* Left Panel */}
      <div className="relative z-10 w-full md:w-[55%] flex flex-col justify-center px-8 md:pl-[6vw] lg:pl-[8vw] pt-32 pb-16 min-h-screen">
        <div className="w-full max-w-[650px] mr-auto h-full flex flex-col justify-center">

          <div className="relative">
            {/* Top Atom SVG */}
            <svg className="absolute -top-12 left-[30%] opacity-80" width="120" height="40" viewBox="0 0 120 40" fill="none">
              <ellipse cx="60" cy="20" rx="50" ry="12" stroke="white" strokeWidth="1" transform="rotate(-5 60 20)" />
              <circle cx="110" cy="15" r="3" fill="white" />
              <path d="M57 17l6 6M63 17l-6 6" stroke="white" strokeWidth="1" />
            </svg>

            <h1 className="text-[clamp(4.5rem,8.5vw,9.5rem)] font-black uppercase leading-[0.8] tracking-[-0.03em] mb-6 scale-y-110 origin-left"
              style={{ fontFamily: "'Space Grotesk', 'Inter', sans-serif" }}>
              PLAY<br />
              ZKPOKER
            </h1>
          </div>

          <p className="max-w-[440px] text-[15px] md:text-[17px] leading-[1.6] text-white/90 mb-16 lg:mb-28 antialiased">
            Heads-up poker on Stellar with Soroban-based betting, deterministic state sync, and a zero-knowledge showdown claim path for private outcome verification.
          </p>

          {/* Bottom Area: Feature Cloud + Mode Selector */}
          <div className="flex flex-col lg:flex-row gap-16 lg:gap-12 items-end justify-between w-full">

            {/* Feature Cloud */}
            <div className="relative w-full max-w-[320px] h-[260px] hidden sm:block">
              {featureCloud.map((f, i) => (
                <div
                  key={i}
                  onMouseEnter={() => setActiveChip(f.label)}
                  className={`absolute rounded-full flex items-center justify-center text-[12px] px-4 transition-all cursor-pointer shadow-sm
                    ${activeChip === f.label ? 'bg-[#ffcf33] text-black z-10 font-bold scale-105 shadow-[0_0_30px_rgba(255,207,51,0.2)]' : 'bg-[#222222] text-white/50 hover:bg-[#333] hover:text-white'}
                  `}
                  style={{
                    width: f.w,
                    height: f.h,
                    left: f.x,
                    top: f.y,
                    transform: `rotate(${f.rot}deg)`,
                  }}
                >
                  {f.label}
                  {activeChip === f.label && (
                    <svg className="absolute -bottom-6 right-0 w-8 h-8 text-black drop-shadow-md z-20 pointer-events-none" viewBox="0 0 24 24" fill="white" stroke="black" strokeWidth="1.5">
                      <path d="M4 4L11 20L14 14L20 19L22 17L16 12L21 10L4 4Z" />
                    </svg>
                  )}
                </div>
              ))}
            </div>

            {/* Mode Selector */}
            <div className="flex flex-col gap-6 font-bold text-[20px] md:text-[24px] tracking-wide w-full max-w-[280px]">
              {/* Atom SVG for Mode selector */}
              <div className="mb-2 relative -left-6">
                <svg width="60" height="60" viewBox="0 0 100 100" fill="none">
                  <ellipse cx="50" cy="50" rx="40" ry="12" stroke="white" strokeWidth="1" transform="rotate(-30 50 50)" />
                  <ellipse cx="50" cy="50" rx="40" ry="12" stroke="white" strokeWidth="1" transform="rotate(30 50 50)" />
                  <circle cx="21" cy="33" r="4" fill="#ffcf33" />
                  <circle cx="85" cy="55" r="3" fill="#ef4444" />
                </svg>
              </div>

              {/* Options */}
              <div className="flex flex-col w-full">
                <button onClick={() => setMode('1player')} className="flex items-center gap-5 text-left pb-5 border-b border-white/20 group w-full">
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${mode === '1player' ? 'border-white bg-[#000]' : 'border-white/40 group-hover:border-white/70'}`}>
                    {mode === '1player' && <div className="w-[8px] h-[8px] bg-white rounded-full"></div>}
                  </div>
                  <span className={`transition-colors flex-1 ${mode === '1player' ? 'text-white' : 'text-white/50'}`}>1 Player
                    <br />
                    <span className="text-[10px] text-white/50">for strategy testing etc  </span>
                  </span>
                </button>
                <button onClick={() => setMode('multiplayer')} className="flex items-center gap-5 text-left py-5 border-b border-white/20 group w-full">
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${mode === 'multiplayer' ? 'border-white bg-[#000]' : 'border-white/40 group-hover:border-white/70'}`}>
                    {mode === 'multiplayer' && <div className="w-[8px] h-[8px] bg-white rounded-full"></div>}
                  </div>
                  <span className={`transition-colors flex-1 ${mode === 'multiplayer' ? 'text-white' : 'text-white/50'}`}>Multi Player
                    <br />
                    <span className="text-[10px] text-white/50">2 player real game play</span>
                  </span>
                </button>
              </div>

              {/* Play Button */}
              <button onClick={onPlay} className="flex items-center gap-3 text-left pt-4 text-[#26f59a] hover:text-[#42fca9] transition-colors group w-full mt-2">
                <span className="text-[12px]">▶</span>
                <span className="text-[20px] uppercase flex items-center gap-4 whitespace-nowrap tracking-widest">
                  PLAY <span className="font-mono font-light opacity-50 tracking-[-0.25em] relative top-px group-hover:opacity-80 transition-opacity">───────&gt;</span>
                </span>
              </button>
            </div>

          </div>
        </div>
      </div>

      {/* Right Panel */}
      <div className="relative z-0 w-full md:w-[45%] bg-[#000000] flex flex-col min-h-[50vh] md:min-h-screen">
        {/* Main Artwork container bounds the image */}
        <div className="relative flex-1 w-full bg-[#000000]">
          <div
            className="absolute inset-0 bg-cover bg-center md:bg-[center_top]"
            style={{ backgroundImage: 'url(/landing-art.png)' }}
          />
        </div>

        {/* Bottom Footer block inside right panel */}
        <div className="relative z-10 bg-[#000000] pt-6 pb-8 px-10 w-full flex flex-col xl:flex-row items-start xl:items-center justify-start gap-4 border-t border-white/10 md:border-none">
          <div className="text-[14px] text-white/90 mr-2 xl:mr-2">Built for:</div>
          <div className="flex flex-wrap gap-4">
            <div className="border border-white/50 rounded-lg px-4 py-2.5 flex items-center gap-4 hover:bg-white/10 transition-colors cursor-pointer min-w-[160px]">
              <div className="text-xl text-white">✦</div>
              <div className="flex flex-col text-left leading-tight">
                <span className="text-[9px] uppercase tracking-wide text-white/90">Stellar Blockchain</span>
                <span className="text-[14px] font-bold text-white tracking-tight mt-0.5">Testnet</span>
              </div>
            </div>
            <div className="border border-white/50 rounded-lg px-4 py-2.5 flex items-center gap-4 hover:bg-white/10 transition-colors cursor-pointer min-w-[160px]">
              <div className="text-xl text-white">🏁</div>
              <div className="flex flex-col text-left leading-tight">
                <span className="text-[9px] uppercase tracking-wide text-white/90">Hackathon</span>
                <span className="text-[14px] font-bold text-white tracking-tight mt-0.5">DoraHacks</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
