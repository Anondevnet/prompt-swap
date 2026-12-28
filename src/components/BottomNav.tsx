import React, { useState, useRef, useEffect } from 'react';
import { ArrowLeftRight, CandlestickChart, PiggyBank, PieChart } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const BottomNav: React.FC = () => {
  const {
    mainTab,
    setMainTab,
    setEarnSubTab,
    centerMenuOpen,
    setCenterMenuOpen,
  } = useApp();

  const [earnTooltipOpen, setEarnTooltipOpen] = useState(false);
  const earnRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (earnRef.current && !earnRef.current.contains(e.target as Node)) {
        setEarnTooltipOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#383241] bg-[#1e1d26]/95 backdrop-blur-xl md:bottom-4 md:left-1/2 md:right-auto md:-translate-x-1/2 md:rounded-3xl md:border md:px-3 md:shadow-2xl">
      <div className="mx-auto flex h-16 max-w-md items-center justify-around px-2 md:gap-2">
        {/* Trade */}
        <button
          onClick={() => {
            setMainTab('trade');
            setEarnTooltipOpen(false);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-xl transition-colors cursor-pointer ${
            mainTab === 'trade' ? 'text-[#1fc7d4]' : 'text-[#b8add2] hover:text-white'
          }`}
        >
          <ArrowLeftRight className="h-5 w-5" />
          <span className="text-[11px] font-semibold">Trade</span>
        </button>

        {/* Stocks */}
        <button
          onClick={() => {
            setMainTab('stocks');
            setEarnTooltipOpen(false);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-xl transition-colors cursor-pointer ${
            mainTab === 'stocks' ? 'text-[#1fc7d4]' : 'text-[#b8add2] hover:text-white'
          }`}
        >
          <CandlestickChart className="h-5 w-5" />
          <span className="text-[11px] font-semibold">Stocks</span>
        </button>

        {/* Prominent Cyan Center Button with PromptSwap >S Logo */}
        <button
          onClick={() => {
            setCenterMenuOpen(!centerMenuOpen);
            setEarnTooltipOpen(false);
          }}
          className="relative -mt-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1fc7d4] to-[#0da9b8] p-1 shadow-[0_0_24px_rgba(31,199,212,0.55)] ring-4 ring-[#1c1c28] hover:scale-105 active:scale-95 transition-transform cursor-pointer"
          aria-label="PromptSwap Hub Menu"
        >
          <img
            src="/brand/emblem.png"
            alt="PromptSwap Menu"
            className="h-full w-full rounded-xl object-cover"
          />
        </button>

        {/* Earn (with Tooltip Menu: Pools & Dual Investment) */}
        <div className="relative" ref={earnRef}>
          {earnTooltipOpen && (
            <div className="absolute bottom-16 left-1/2 -translate-x-1/2 w-44 rounded-2xl border border-[#383241] bg-[#27262c] p-1.5 shadow-2xl">
              <button
                onClick={() => {
                  setMainTab('earn');
                  setEarnSubTab('pools');
                  setEarnTooltipOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold text-white hover:bg-[#353342] hover:text-[#1fc7d4] cursor-pointer"
              >
                <span>Pools</span>
                <span className="text-[10px] rounded-md bg-[#31d0aa]/20 text-[#31d0aa] px-1.5 py-0.5">Live</span>
              </button>
              <button
                onClick={() => {
                  setMainTab('earn');
                  setEarnSubTab('dual');
                  setEarnTooltipOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold text-white hover:bg-[#353342] hover:text-[#1fc7d4] cursor-pointer"
              >
                <span>Dual Investment</span>
                <span className="text-[10px] rounded-md bg-[#7645d9]/30 text-[#c9b2ff] px-1.5 py-0.5">APR</span>
              </button>
            </div>
          )}

          <button
            onClick={() => {
              if (mainTab === 'earn') {
                setEarnTooltipOpen((o) => !o);
              } else {
                setMainTab('earn');
                setEarnTooltipOpen(true);
              }
            }}
            className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-xl transition-colors cursor-pointer ${
              mainTab === 'earn' ? 'text-[#1fc7d4]' : 'text-[#b8add2] hover:text-white'
            }`}
          >
            <PiggyBank className="h-5 w-5" />
            <span className="text-[11px] font-semibold">Earn</span>
          </button>
        </div>

        {/* Portfolio */}
        <button
          onClick={() => {
            setMainTab('portfolio');
            setEarnTooltipOpen(false);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-xl transition-colors cursor-pointer ${
            mainTab === 'portfolio' ? 'text-[#1fc7d4]' : 'text-[#b8add2] hover:text-white'
          }`}
        >
          <PieChart className="h-5 w-5" />
          <span className="text-[11px] font-semibold">Portfolio</span>
        </button>
      </div>
    </div>
  );
};
