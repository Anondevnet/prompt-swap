import React, { useState } from 'react';
import {
  X,
  Smartphone,
  Coins,
  TrendingUp,
  Ticket,
  Trophy,
  Rocket,
  Vote,
  CheckCircle2,
} from 'lucide-react';
import { useApp, type CenterFeatureId } from '../context/AppContext';

const MENU_ITEMS: {
  id: Exclude<CenterFeatureId, null>;
  label: string;
  badge?: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'app', label: 'App', badge: 'New', desc: 'Install PromptSwap PWA & Mobile', icon: Smartphone },
  { id: 'syrup', label: 'Syrup Pools', desc: 'Stake PROMPT for multi-token APR', icon: Coins },
  { id: 'prediction', label: 'Prediction', desc: '5-min BNB & ETH Up/Down rounds', icon: TrendingUp },
  { id: 'lottery', label: 'Lottery', desc: 'On-chain prize pool draw', icon: Ticket },
  { id: 'campaign', label: 'Campaign Hub', desc: 'Quests, trading rewards & XP', icon: Trophy },
  { id: 'preaccess', label: 'Pre-Access', desc: 'Early IFO & launchpad allocations', icon: Rocket },
  { id: 'voting', label: 'Voting', desc: 'PromptSwap DAO governance', icon: Vote },
];

export const CenterMenuModal: React.FC = () => {
  const {
    centerMenuOpen,
    setCenterMenuOpen,
    centerFeature,
    setCenterFeature,
    setMainTab,
    setEarnSubTab,
  } = useApp();

  const [voteCast, setVoteCast] = useState<string | null>(null);
  const [predPick, setPredPick] = useState<'UP' | 'DOWN' | null>(null);

  return (
    <>
      {/* Center Popup Menu */}
      {centerMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-4 pb-24 backdrop-blur-sm"
          onClick={() => setCenterMenuOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#383241] bg-[#27262c] p-4 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2.5">
                <img src="/brand/emblem.png" alt="PromptSwap" className="h-8 w-8 rounded-xl" />
                <div>
                  <div className="text-sm font-bold text-white">PromptSwap Hub</div>
                  <div className="text-[11px] text-[#b8add2]">AI Powered. Liquidity Unlocked.</div>
                </div>
              </div>
              <button
                onClick={() => setCenterMenuOpen(false)}
                className="rounded-xl p-1 text-[#b8add2] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {MENU_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setCenterMenuOpen(false);
                      if (item.id === 'syrup') {
                        setMainTab('earn');
                        setEarnSubTab('syrup');
                      } else {
                        setCenterFeature(item.id);
                      }
                    }}
                    className="flex items-start gap-2.5 rounded-2xl border border-[#383241] bg-[#1c1c28] p-3 text-left hover:border-[#1fc7d4] transition-colors cursor-pointer"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1fc7d4]/15 text-[#1fc7d4]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-white">{item.label}</span>
                        {item.badge && (
                          <span className="rounded-md bg-[#31d0aa]/20 px-1.5 py-0.5 text-[9px] font-bold text-[#31d0aa]">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#b8add2] mt-0.5 line-clamp-2">{item.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Functional Feature Modal for Selected Hub Item */}
      {centerFeature && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-[#383241] bg-[#27262c] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img src="/brand/emblem.png" alt="PromptSwap" className="h-8 w-8 rounded-xl" />
                <h3 className="text-lg font-bold text-white capitalize">
                  PromptSwap {MENU_ITEMS.find((x) => x.id === centerFeature)?.label}
                </h3>
              </div>
              <button
                onClick={() => setCenterFeature(null)}
                className="rounded-xl p-1 text-[#b8add2] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {centerFeature === 'app' && (
              <div className="space-y-3 text-xs text-[#d6cde8]">
                <img src="/brand/wordmark.png" alt="PromptSwap App" className="w-full rounded-2xl border border-[#383241]" />
                <p>
                  Add PromptSwap to your iOS or Android home screen for instant WalletConnect, Phantom, Trust Wallet & Cake Wallet deep-linking.
                </p>
                <div className="rounded-xl bg-[#1c1c28] p-3 font-mono-num text-[#1fc7d4]">
                  iOS Safari: Share → Add to Home Screen • Android Chrome: Menu → Install App
                </div>
              </div>
            )}

            {centerFeature === 'prediction' && (
              <div className="space-y-3">
                <div className="rounded-2xl bg-[#1c1c28] p-4 text-center space-y-1">
                  <div className="text-xs text-[#b8add2]">LIVE ROUND #482910 • BNB / USD</div>
                  <div className="font-mono-num text-2xl font-bold text-white">Prize Pool: 42.8 BNB</div>
                  <div className="text-xs text-[#31d0aa]">UP 1.92x • DOWN 2.08x</div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => setPredPick('UP')}
                    className={`rounded-2xl py-3 text-sm font-bold cursor-pointer ${
                      predPick === 'UP' ? 'bg-[#31d0aa] text-[#13131d]' : 'bg-[#31d0aa]/20 text-[#31d0aa]'
                    }`}
                  >
                    Enter UP ↑
                  </button>
                  <button
                    onClick={() => setPredPick('DOWN')}
                    className={`rounded-2xl py-3 text-sm font-bold cursor-pointer ${
                      predPick === 'DOWN' ? 'bg-[#ed4b9e] text-white' : 'bg-[#ed4b9e]/20 text-[#ed4b9e]'
                    }`}
                  >
                    Enter DOWN ↓
                  </button>
                </div>
                {predPick && (
                  <div className="text-center text-xs text-[#1fc7d4]">
                    Selected <strong>{predPick}</strong> for next 5-minute BNB Smart Chain round.
                  </div>
                )}
              </div>
            )}

            {centerFeature === 'lottery' && (
              <div className="space-y-3 text-center">
                <div className="rounded-2xl bg-gradient-to-br from-[#7645d9]/30 to-[#1fc7d4]/20 p-5">
                  <div className="text-xs font-bold uppercase text-[#1fc7d4]">Draw #1492 Jackpot</div>
                  <div className="mt-1 font-mono-num text-3xl font-bold text-white">$124,850</div>
                  <div className="mt-1 text-xs text-[#d6cde8]">Ticket Price: $5 in PROMPT • 6-digit provably fair Chainlink VRF</div>
                </div>
                <button
                  onClick={() => {
                    setCenterFeature(null);
                    setMainTab('trade');
                  }}
                  className="w-full rounded-2xl bg-[#1fc7d4] py-3 text-sm font-bold text-[#13131d] cursor-pointer"
                >
                  Get PROMPT Tickets
                </button>
              </div>
            )}

            {centerFeature === 'campaign' && (
              <div className="space-y-2.5 text-xs">
                {[
                  { title: 'Multichain Voyager Quest', reward: '5,000 USDT Pool', status: 'Active' },
                  { title: 'PromptSwap AI Copilot Pioneer', reward: '2,500 PROMPT', status: 'Active' },
                  { title: 'Base & Arbitrum Bridge Sprint', reward: 'Zero Fee Rebate', status: 'Live' },
                ].map((q) => (
                  <div key={q.title} className="flex items-center justify-between rounded-2xl bg-[#1c1c28] p-3.5">
                    <div>
                      <div className="font-bold text-white">{q.title}</div>
                      <div className="text-[#1fc7d4] mt-0.5">{q.reward}</div>
                    </div>
                    <span className="rounded-lg bg-[#31d0aa]/20 px-2.5 py-1 font-bold text-[#31d0aa]">{q.status}</span>
                  </div>
                ))}
              </div>
            )}

            {centerFeature === 'preaccess' && (
              <div className="space-y-3 text-xs">
                <div className="rounded-2xl bg-[#1c1c28] p-4 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-bold text-white">AI-Agent Liquidity Layer (AGNT)</span>
                    <span className="text-[#31d0aa] font-bold">Upcoming</span>
                  </div>
                  <p className="text-[#b8add2]">Commit PROMPT or BNB for early Mainnet allocation with zero lockup.</p>
                </div>
                <button
                  onClick={() => {
                    setCenterFeature(null);
                    setMainTab('earn');
                  }}
                  className="w-full rounded-2xl bg-[#7645d9] py-2.5 font-bold text-white cursor-pointer"
                >
                  Stake PROMPT for Allocation
                </button>
              </div>
            )}

            {centerFeature === 'voting' && (
              <div className="space-y-3 text-xs">
                <div className="rounded-2xl bg-[#1c1c28] p-4 space-y-2">
                  <div className="font-bold text-white">PSP-42: Expand PromptSwap AI Fee Rebates on Base & Arbitrum</div>
                  <div className="text-[#b8add2]">For: 88.4% • Against: 11.6% • Ends in 2d 14h</div>
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => setVoteCast('FOR')}
                      className="flex-1 rounded-xl bg-[#31d0aa]/20 py-2 font-bold text-[#31d0aa] hover:bg-[#31d0aa] hover:text-[#13131d] cursor-pointer"
                    >
                      Vote FOR
                    </button>
                    <button
                      onClick={() => setVoteCast('AGAINST')}
                      className="flex-1 rounded-xl bg-[#ed4b9e]/20 py-2 font-bold text-[#ed4b9e] hover:bg-[#ed4b9e] hover:text-white cursor-pointer"
                    >
                      Vote AGAINST
                    </button>
                  </div>
                  {voteCast && (
                    <div className="flex items-center gap-1.5 text-[#31d0aa] pt-1">
                      <CheckCircle2 className="h-4 w-4" /> Recorded vote: {voteCast}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
