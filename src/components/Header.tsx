import React, { useState, useRef, useEffect } from 'react';
import { useAccount, useBalance } from 'wagmi';
import { formatUnits } from 'viem';
import { Search, Settings, Sparkles, ChevronDown, Wallet } from 'lucide-react';
import { ALL_CHAIN_IDS, CHAIN_META, shortAddress, SOLANA_CHAIN_ID } from '../config/chains';
import { useApp } from '../context/AppContext';

export const Header: React.FC = () => {
  const {
    selectedChainId,
    selectChain,
    setWalletModalOpen,
    setSearchModalOpen,
    setSettingsModalOpen,
    setAiDrawerOpen,
    setMainTab,
    mainTab,
    solanaAddress,
  } = useApp();

  const { address, isConnected } = useAccount();
  const { data: nativeBal } = useBalance({
    address,
    chainId: selectedChainId !== SOLANA_CHAIN_ID ? selectedChainId : 56,
    query: { enabled: !!address && selectedChainId !== SOLANA_CHAIN_ID },
  });

  const [chainOpen, setChainOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setChainOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const currentChain = CHAIN_META[selectedChainId] || CHAIN_META[56];
  const displayAddr = address || solanaAddress;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#383241]/80 bg-[#1c1c28]/92 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-3 sm:px-5">
        {/* Left: Brand + Desktop Nav */}
        <div className="flex items-center gap-6">
          <button
            onClick={() => setMainTab('trade')}
            className="flex items-center gap-2.5 group cursor-pointer"
          >
            <img
              src="/brand/emblem.png"
              alt="PromptSwap"
              className="h-9 w-9 rounded-xl border border-[#1fc7d4]/40 object-cover shadow-[0_0_15px_rgba(31,199,212,0.3)] group-hover:scale-105 transition-transform"
            />
            <div className="flex flex-col text-left leading-none">
              <span className="text-lg font-bold tracking-tight">
                <span className="text-white">Prompt</span>
                <span className="bg-gradient-to-r from-[#1fc7d4] to-[#7ef757] bg-clip-text text-transparent">
                  Swap
                </span>
              </span>
              <span className="hidden sm:block text-[9px] font-medium tracking-[0.16em] text-[#b8add2] uppercase mt-0.5">
                AI Powered DeFi
              </span>
            </div>
          </button>

          {/* Desktop Quick Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {(
              [
                { id: 'trade', label: 'Trade' },
                { id: 'stocks', label: 'Stocks / RWAs' },
                { id: 'earn', label: 'Earn' },
                { id: 'portfolio', label: 'Portfolio' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => setMainTab(item.id)}
                className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  mainTab === item.id
                    ? 'bg-[#27262c] text-[#1fc7d4]'
                    : 'text-[#b8add2] hover:text-white hover:bg-[#27262c]/60'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Right: Chain Switcher, AI, Settings, Search, Connect */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Chain Switcher */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setChainOpen((o) => !o)}
              className="flex items-center gap-1.5 rounded-2xl border border-[#383241] bg-[#27262c] px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-white hover:border-[#1fc7d4]/60 transition-colors cursor-pointer"
              title="Switch Network"
            >
              <img
                src={currentChain.icon}
                alt={currentChain.shortName}
                className="h-5 w-5 rounded-full object-cover"
              />
              <span className="hidden sm:inline">{currentChain.shortName}</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#b8add2]" />
            </button>

            {chainOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#383241] bg-[#27262c] p-2 shadow-2xl z-50">
                <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#b8add2]">
                  Select Mainnet
                </div>
                <div className="max-h-72 overflow-y-auto space-y-0.5">
                  {ALL_CHAIN_IDS.map((cid) => {
                    const meta = CHAIN_META[cid];
                    const active = cid === selectedChainId;
                    return (
                      <button
                        key={cid}
                        onClick={() => {
                          selectChain(cid);
                          setChainOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1fc7d4]/15 text-[#1fc7d4]'
                            : 'text-[#f4eeff] hover:bg-[#353342]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <img src={meta.icon} alt={meta.name} className="h-5 w-5 rounded-full" />
                          <span>{meta.shortName}</span>
                        </span>
                        {active && <span className="h-2 w-2 rounded-full bg-[#31d0aa]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* AI Copilot Quick Button */}
          <button
            onClick={() => setAiDrawerOpen(true)}
            className="flex items-center gap-1.5 rounded-2xl border border-[#1fc7d4]/40 bg-gradient-to-r from-[#1fc7d4]/15 to-[#7645d9]/25 px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-[#1fc7d4] hover:border-[#1fc7d4] transition-all cursor-pointer"
            title="PromptSwap 2027 AI Copilot"
          >
            <Sparkles className="h-4 w-4 text-[#7ef757]" />
            <span className="hidden lg:inline">AI Copilot</span>
          </button>

          {/* Search */}
          <button
            onClick={() => setSearchModalOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-2xl border border-[#383241] bg-[#27262c] text-[#b8add2] hover:text-white hover:border-[#1fc7d4]/50 transition-colors cursor-pointer"
            title="Search tokens & pools"
          >
            <Search className="h-4 w-4" />
          </button>

          {/* Settings */}
          <button
            onClick={() => setSettingsModalOpen(true)}
            className="hidden sm:flex h-9 w-9 items-center justify-center rounded-2xl border border-[#383241] bg-[#27262c] text-[#b8add2] hover:text-white hover:border-[#1fc7d4]/50 transition-colors cursor-pointer"
            title="Settings"
          >
            <Settings className="h-4 w-4" />
          </button>

          {/* Connect Wallet CTA */}
          <button
            onClick={() => setWalletModalOpen(true)}
            className={`flex items-center gap-2 rounded-2xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              isConnected || solanaAddress
                ? 'border border-[#1fc7d4]/50 bg-[#27262c] text-white hover:border-[#1fc7d4]'
                : 'bg-[#1fc7d4] text-[#13131d] hover:bg-[#33d6e2] shadow-[0_0_16px_rgba(31,199,212,0.35)]'
            }`}
          >
            {displayAddr ? (
              <>
                <span className="h-2 w-2 rounded-full bg-[#31d0aa]" />
                <span className="font-mono-num">{shortAddress(displayAddr, 3)}</span>
                {nativeBal && (
                  <span className="hidden md:inline rounded-lg bg-[#1c1c28] px-1.5 py-0.5 text-[11px] text-[#1fc7d4] font-mono-num">
                    {Number(formatUnits(nativeBal.value, nativeBal.decimals)).toFixed(3)} {nativeBal.symbol}
                  </span>
                )}
              </>
            ) : (
              <>
                <Wallet className="h-4 w-4" />
                <span>Connect</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
