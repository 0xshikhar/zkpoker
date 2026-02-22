import { useState } from 'react';

interface LandingPageProps {
    onPlay: () => void;
}

export function LandingPage({ onPlay }: LandingPageProps) {
    const [mode, setMode] = useState<'1player' | 'multiplayer'>('1player');

    return (
        <div className="w-full min-h-screen flex bg-[#0f0f0f] text-white font-sans overflow-hidden">
            {/* Left Column (Black) */}
            <div className="w-full md:w-[55%] flex flex-col justify-between p-8 md:p-14">
                {/* Header */}
                <header className="flex justify-between items-center">
                    <div className="flex items-center gap-2 font-bold text-lg tracking-wider">
                        <div className="w-4 h-4 bg-white rotate-45"></div>
                        Pokerland
                    </div>
                    <nav className="hidden md:flex gap-8 text-xs font-bold tracking-widest uppercase">
                        <a href="#" className="hover:text-[#fdda24]">Home</a>
                        <a href="#" className="hover:text-[#fdda24]">Community</a>
                        <a href="#" className="hover:text-[#fdda24]">Challenges</a>
                        <a href="#" className="hover:text-[#fdda24]">About Us</a>
                    </nav>
                    <div className="w-6 h-4 border-y-2 border-white md:hidden"></div>
                </header>

                {/* Main Content */}
                <main className="mt-16 flex-1">
                    {/* Typographic Hero */}
                    <h1 className="text-6xl md:text-8xl font-black uppercase leading-[0.85] tracking-tighter" style={{ fontFamily: 'var(--font-display)', transform: 'scaleY(1.3)' }}>
                        <span className="relative inline-block">
                            PLAY POKER
                            {/* Abstract orbit drawing simulated with svg */}
                            <svg className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[150%] pointer-events-none stroke-white" viewBox="0 0 100 50" fill="none">
                                <ellipse cx="50" cy="25" rx="45" ry="15" strokeWidth="0.5" transform="rotate(-10 50 25)" />
                                <circle cx="95" cy="18" r="1.5" fill="white" />
                            </svg>
                        </span>
                    </h1>

                    <p className="mt-12 text-gray-300 max-w-md text-sm md:text-base leading-relaxed">
                        Come here and play the best online Poker games like a professional player and become millionnare!
                    </p>

                    <div className="mt-16 flex flex-col md:flex-row gap-12 items-start">
                        {/* Game mode abstract bubbles */}
                        <div className="relative w-64 h-48 border border-neutral-700/30 rounded-3xl p-4 hidden md:block">
                            <div className="absolute top-4 left-6 bg-neutral-800 text-neutral-400 text-xs py-2 px-6 rounded-full -rotate-3 border border-neutral-700">Texas Hold'em</div>
                            <div className="absolute top-20 left-2 bg-[#fdda24] text-black font-bold text-xs py-2 px-6 rounded-full shadow-lg border border-black cursor-pointer hover:scale-105 transition-transform">7-Card Stud</div>
                            <div className="absolute top-24 right-4 bg-neutral-800 text-neutral-400 text-xs py-4 px-6 rounded-[2rem] border border-neutral-700">Omaha Hi</div>
                            <div className="absolute bottom-2 left-8 bg-neutral-800 text-neutral-400 text-xs py-2 px-6 rounded-full border border-neutral-700">5-Card Draw</div>

                            {/* Hand cursor icon */}
                            <svg className="absolute top-24 left-16 w-8 h-8 drop-shadow-md z-10" viewBox="0 0 24 24" fill="white" stroke="black" strokeWidth="1.5">
                                <path d="M14.5 9.5L14 15.5L11 16H8C7.5 16 7 15.5 7 15V13C7 12.5 7.5 12 8 12H9C9.5 12 10 11.5 10 11V6C10 5.5 10.5 5 11 5C11.5 5 12 5.5 12 6V9.5Z" />
                                <path d="M12 9.5C12.5 9.5 13 9 13 8.5V6C13 5.5 13.5 5 14 5C14.5 5 15 5.5 15 6V9.5Z" />
                                <path d="M15 9.5C15.5 9.5 16 9 16 8.5V6.5C16 6 16.5 5.5 17 5.5C17.5 5.5 18 6 18 6.5V11" />
                            </svg>
                        </div>

                        {/* Selection Options */}
                        <div className="flex flex-col gap-6 font-bold text-xl uppercase tracking-widest w-full md:w-auto">
                            {/* Atom icon mock */}
                            <div className="mb-4">
                                <svg className="w-12 h-12 stroke-white" viewBox="0 0 50 50" fill="none">
                                    <ellipse cx="25" cy="25" rx="20" ry="8" strokeWidth="1" transform="rotate(30 25 25)" />
                                    <ellipse cx="25" cy="25" rx="20" ry="8" strokeWidth="1" transform="rotate(-30 25 25)" />
                                    <circle cx="25" cy="25" r="2" fill="white" />
                                    <circle cx="10" cy="15" r="1.5" fill="#fdda24" />
                                    <circle cx="42" cy="36" r="1.5" fill="#fdda24" />
                                </svg>
                            </div>

                            <div
                                className={`flex items-center gap-3 cursor-pointer border-b border-gray-700 pb-2 transition-colors ${mode === '1player' ? 'text-white' : 'text-gray-500'}`}
                                onClick={() => setMode('1player')}
                            >
                                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${mode === '1player' ? 'border-white' : 'border-gray-500'}`}>
                                    {mode === '1player' && <div className="w-2 h-2 bg-white rounded-full"></div>}
                                </div>
                                1 Player
                            </div>
                            <div
                                className={`flex items-center gap-3 cursor-pointer border-b border-gray-700 pb-2 transition-colors ${mode === 'multiplayer' ? 'text-white' : 'text-gray-500'}`}
                                onClick={() => setMode('multiplayer')}
                            >
                                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${mode === 'multiplayer' ? 'border-white' : 'border-gray-500'}`}>
                                    {mode === 'multiplayer' && <div className="w-2 h-2 bg-white rounded-full"></div>}
                                </div>
                                Multi Player
                            </div>

                            <button
                                onClick={onPlay}
                                className="mt-4 flex items-center gap-4 text-green-400 font-black text-2xl uppercase hover:translate-x-2 transition-transform bg-transparent border-none p-0 w-fit cursor-pointer"
                                style={{ boxShadow: 'none' }}
                            >
                                <span className="text-xl">▶</span> PLAY <span className="text-white font-light text-3xl">→</span>
                            </button>
                        </div>
                    </div>
                </main>
            </div>

            {/* Right Column (Yellow Art) */}
            <div className="hidden md:flex flex-col w-[45%] bg-[#fdda24] border-l-[16px] border-[#0f0f0f] relative p-8">
                <div
                    className="absolute inset-x-0 inset-y-0 w-full h-[calc(100%-80px)] bg-cover bg-center border-b-[16px] border-[#0f0f0f]"
                    style={{ backgroundImage: 'url(/landing-art.png)' }}
                ></div>

                {/* Footer Area of right panel */}
                <div className="absolute bottom-0 left-0 w-full h-[80px] bg-black text-white flex items-center justify-between px-8">
                    <span className="text-sm font-medium">Download from:</span>
                    <div className="flex gap-4">
                        {/* Mock App Store Buttons */}
                        <div className="flex items-center gap-2 border border-white rounded px-3 py-1 bg-black text-xs cursor-pointer hover:bg-neutral-900 transition-colors">
                            ▶ Google Play
                        </div>
                        <div className="flex items-center gap-2 border border-white rounded px-3 py-1 bg-black text-xs cursor-pointer hover:bg-neutral-900 transition-colors">
                             App Store
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
