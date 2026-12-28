import React, { useState, useMemo } from 'react';
import { Search, Plus, Sparkles, TrendingUp, Layers, Shield } from 'lucide-react';
import { useAccount } from 'wagmi';
import { useApp } from '../context/AppContext';
import { formatUsd } from '../services/api';

const SYRUP_POOLS = [
  { name: 'Stake PROMPT → Earn PROMPT', apr: 28.4, tvl: '$142.8M', lock: 'Flexible / 52w', badge: 'Auto-Compound' },
  { name: 'Stake PROMPT → Earn USDT', apr: 19.2, tvl: '$64.1M', lock: 'Flexible', badge: 'Stable Yield' },
  { name: 'Stake PROMPT → Earn BNB', apr: 22.8, tvl: '$51.6M', lock: '30 Days', badge: 'Bluechip' },
  { name: 'Stake PROMPT → Earn ETH', apr: 17.5, tvl: '$38.9M', lock: 'Flexible', badge: 'Multi-chain' },
];

const DUAL_INVESTMENT = [
  { pair: 'BNB / USDT', direction: 'Sell High @ $700', apr: 68.5, settlement: '3 Days', min: '0.1 BNB' },
  { pair: 'ETH / USDC', direction: 'Buy Low @ $3,150', apr: 54.2, settlement: '7 Days', min: '100 USDC' },
  { pair: 'BTCB / USDT', direction: 'Sell High @ $102,000', apr: 46.8, settlement: '7 Days', min: '0.005 BTCB' },
  { pair: 'SOL / USDC', direction: 'Buy Low @ $175', apr: 82.4, settlement: '3 Days', min: '50 USDC' },
];

export const EarnView: React.FC = () => {
  const {
    earnSubTab,
    setEarnSubTab,
    pools,
    poolsLoading,
    protocolStats,
    setLiquidityModalMode,
    setSelectedPoolForLiquidity,
    setMainTab,
    setWalletModalOpen,
  } = useApp();

  const { isConnected } = useAccount();
  const [search, setSearch] = useState('');
  const [chainFilter, setChainFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'tvl' | 'apy'>('tvl');

  const chains = useMemo(() => {
    const s = new Set(pools.map((p) => p.chain));
    return ['All', ...Array.from(s).slice(0, 7)];
  }, [pools]);

  const picks = useMemo(
    () => [...pools].sort((a, b) => b.apy - a.apy).slice(0, 6),
    [pools]
  );

  const filteredPools = useMemo(() => {
    return pools
      .filter((p) => {
        if (chainFilter !== 'All' && p.chain !== chainFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return p.symbol.toLowerCase().includes(q) || p.chain.toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => (sortBy === 'tvl' ? b.tvlUsd - a.tvlUsd : b.apy - a.apy));
  }, [pools, chainFilter, search, sortBy]);

  return (
    <div className="mx-auto max-w-5xl px-3 sm:px-5 pt-4 pb-36 space-y-5">
      {/* Sub-Nav: Liquidity / Farms (purple gradient active), Syrup Pools, Dual Investment */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setEarnSubTab('pools')}
          className={`rounded-2xl px-4 py-2 text-sm font-bold transition-all cursor-pointer ${
            earnSubTab === 'pools'
              ? 'bg-gradient-to-r from-[#7645d9] to-[#5330a8] text-white shadow-lg'
              : 'bg-[#27262c] text-[#b8add2] border border-[#383241] hover:text-white'
          }`}
        >
          Liquidity / Farms
        </button>
        <button
          onClick={() => setEarnSubTab('syrup')}
          className={`rounded-2xl px-4 py-2 text-sm font-bold transition-all cursor-pointer ${
            earnSubTab === 'syrup'
              ? 'bg-gradient-to-r from-[#7645d9] to-[#5330a8] text-white shadow-lg'
              : 'bg-[#27262c] text-[#b8add2] border border-[#383241] hover:text-white'
          }`}
        >
          Syrup Pools
        </button>
        <button
          onClick={() => setEarnSubTab('dual')}
          className={`rounded-2xl px-4 py-2 text-sm font-bold transition-all cursor-pointer ${
            earnSubTab === 'dual'
              ? 'bg-gradient-to-r from-[#7645d9] to-[#5330a8] text-white shadow-lg'
              : 'bg-[#27262c] text-[#b8add2] border border-[#383241] hover:text-white'
          }`}
        >
          Dual Investment
        </button>
      </div>

      {/* Live Stats Bar */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="rounded-2xl border border-[#383241] bg-[#27262c] p-3.5">
          <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-[#b8add2]">TOTAL TVL</div>
          <div className="mt-1 font-mono-num text-base sm:text-2xl font-bold text-white">
            {formatUsd(protocolStats.totalTvl)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#383241] bg-[#27262c] p-3.5">
          <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-[#b8add2]">24H VOLUME</div>
          <div className="mt-1 font-mono-num text-base sm:text-2xl font-bold text-[#1fc7d4]">
            {formatUsd(protocolStats.volume24h)}
          </div>
        </div>
        <div className="rounded-2xl border border-[#383241] bg-[#27262c] p-3.5">
          <div className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-[#b8add2]">INFINITY TVL</div>
          <div className="mt-1 font-mono-num text-base sm:text-2xl font-bold text-[#31d0aa]">
            {formatUsd(protocolStats.infinityTvl)}
          </div>
        </div>
      </div>

      {/* My Positions Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-3xl border border-[#383241] bg-[#27262c] p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#7645d9]/20 text-[#c9b2ff]">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-white">My Positions</div>
            <div className="text-xs text-[#b8add2]">
              {isConnected
                ? 'Active V2, V3 & Infinity LP balances synced across all PromptSwap chains.'
                : 'Connect your wallet to view & manage your live on-chain LP positions.'}
            </div>
          </div>
        </div>
        <button
          onClick={() => (isConnected ? setMainTab('portfolio') : setWalletModalOpen(true))}
          className="shrink-0 rounded-2xl border border-[#1fc7d4] bg-[#1fc7d4]/10 px-4 py-2 text-xs font-bold text-[#1fc7d4] hover:bg-[#1fc7d4] hover:text-[#13131d] transition-colors cursor-pointer"
        >
          Manage
        </button>
      </div>

      {earnSubTab === 'pools' && (
        <>
          {/* PromptSwap Picks Horizontal Carousel */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#7ef757]" />
              <h2 className="text-base font-bold text-white">PromptSwap Picks</h2>
            </div>
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {picks.map((p) => (
                <div
                  key={`pick-${p.pool}`}
                  className="w-60 shrink-0 rounded-3xl border border-[#383241] bg-gradient-to-b from-[#2c2a38] to-[#24232d] p-4 space-y-3 hover:border-[#1fc7d4]/60 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg bg-[#1c1c28] px-2 py-0.5 text-[10px] font-bold text-[#1fc7d4]">
                      {p.chain}
                    </span>
                    <span className="text-[10px] font-semibold text-[#b8add2]">V3 / Infinity</span>
                  </div>
                  <div className="text-base font-bold text-white truncate">{p.symbol}</div>
                  <div className="flex items-end justify-between">
                    <div>
                      <div className="text-[10px] uppercase text-[#b8add2]">APR</div>
                      <div className="font-mono-num text-xl font-bold text-[#31d0aa]">
                        {p.apy.toFixed(2)}%
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] uppercase text-[#b8add2]">TVL</div>
                      <div className="font-mono-num text-xs font-bold text-white">{formatUsd(p.tvlUsd)}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedPoolForLiquidity(p);
                      setLiquidityModalMode('add');
                    }}
                    className="w-full rounded-xl bg-[#1fc7d4]/15 py-2 text-xs font-bold text-[#1fc7d4] hover:bg-[#1fc7d4] hover:text-[#13131d] transition-colors cursor-pointer"
                  >
                    Add Liquidity
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* All Pools Table */}
          <div className="rounded-3xl border border-[#383241] bg-[#27262c] overflow-hidden shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#383241] p-4">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#b8add2]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search pool pair or chain (e.g. WBNB-USDT, Base)"
                  className="w-full rounded-2xl border border-[#383241] bg-[#1c1c28] py-2 pl-9 pr-3 text-xs sm:text-sm text-white placeholder-[#7a6eaa] focus:border-[#1fc7d4] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {chains.map((c) => (
                  <button
                    key={c}
                    onClick={() => setChainFilter(c)}
                    className={`shrink-0 rounded-xl px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                      chainFilter === c ? 'bg-[#1fc7d4] text-[#13131d]' : 'bg-[#1c1c28] text-[#b8add2] hover:text-white'
                    }`}
                  >
                    {c}
                  </button>
                ))}
                <button
                  onClick={() => setSortBy(sortBy === 'tvl' ? 'apy' : 'tvl')}
                  className="shrink-0 rounded-xl border border-[#383241] bg-[#1c1c28] px-2.5 py-1.5 text-xs font-bold text-[#31d0aa] cursor-pointer"
                >
                  Sort: {sortBy === 'tvl' ? 'TVL' : 'APR'}
                </button>
              </div>
            </div>

            {poolsLoading ? (
              <div className="p-8 text-center text-sm text-[#b8add2]">Loading live mainnet pools...</div>
            ) : (
              <div className="divide-y divide-[#383241]/60">
                {filteredPools.slice(0, 25).map((p) => (
                  <div
                    key={p.pool}
                    className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#313038]/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white truncate">{p.symbol}</span>
                        <span className="rounded-md bg-[#1c1c28] px-2 py-0.5 text-[10px] font-bold text-[#1fc7d4]">
                          {p.chain}
                        </span>
                      </div>
                      <div className="text-xs text-[#b8add2] mt-0.5">
                        TVL {formatUsd(p.tvlUsd)} {p.volumeUsd1d ? `• 24h Vol ${formatUsd(p.volumeUsd1d)}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right font-mono-num">
                        <div className="text-sm font-bold text-[#31d0aa]">{p.apy.toFixed(2)}%</div>
                        <div className="text-[10px] text-[#b8add2]">APR</div>
                      </div>
                      <button
                        onClick={() => {
                          setSelectedPoolForLiquidity(p);
                          setLiquidityModalMode('add');
                        }}
                        className="rounded-xl bg-[#1fc7d4] px-3 py-1.5 text-xs font-bold text-[#13131d] hover:bg-[#33d6e2] cursor-pointer"
                      >
                        Deposit
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {earnSubTab === 'syrup' && (
        <div className="grid sm:grid-cols-2 gap-3">
          {SYRUP_POOLS.map((s) => (
            <div key={s.name} className="rounded-3xl border border-[#383241] bg-[#27262c] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-[#7645d9]/25 px-2.5 py-0.5 text-xs font-bold text-[#d5c2ff]">
                  {s.badge}
                </span>
                <span className="text-xs text-[#b8add2]">{s.lock}</span>
              </div>
              <div className="text-base font-bold text-white">{s.name}</div>
              <div className="flex items-center justify-between font-mono-num">
                <div>
                  <div className="text-[11px] text-[#b8add2]">APR</div>
                  <div className="text-2xl font-bold text-[#31d0aa]">{s.apr}%</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-[#b8add2]">Total Staked</div>
                  <div className="text-sm font-bold text-white">{s.tvl}</div>
                </div>
              </div>
              <button
                onClick={() => (isConnected ? setLiquidityModalMode('add') : setWalletModalOpen(true))}
                className="w-full rounded-2xl bg-[#1fc7d4] py-2.5 text-sm font-bold text-[#13131d] cursor-pointer"
              >
                {isConnected ? 'Stake PROMPT' : 'Connect Wallet to Stake'}
              </button>
            </div>
          ))}
        </div>
      )}

      {earnSubTab === 'dual' && (
        <div className="grid sm:grid-cols-2 gap-3">
          {DUAL_INVESTMENT.map((d) => (
            <div key={d.pair} className="rounded-3xl border border-[#383241] bg-[#27262c] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-sm font-bold text-white">
                  <TrendingUp className="h-4 w-4 text-[#1fc7d4]" /> {d.pair}
                </span>
                <span className="rounded-lg bg-[#1c1c28] px-2 py-0.5 text-xs text-[#b8add2]">{d.settlement}</span>
              </div>
              <div className="text-xs font-semibold text-[#1fc7d4]">{d.direction}</div>
              <div className="flex items-center justify-between font-mono-num">
                <div>
                  <div className="text-[11px] text-[#b8add2]">Target APR</div>
                  <div className="text-2xl font-bold text-[#31d0aa]">{d.apr}%</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-[#b8add2]">Min Deposit</div>
                  <div className="text-sm font-bold text-white">{d.min}</div>
                </div>
              </div>
              <button
                onClick={() => (isConnected ? setLiquidityModalMode('add') : setWalletModalOpen(true))}
                className="w-full rounded-2xl bg-[#7645d9] py-2.5 text-sm font-bold text-white hover:bg-[#8a5cf0] cursor-pointer"
              >
                Subscribe Vault
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Floating Action Buttons: Create Pool & Add Liquidity + */}
      <div className="fixed bottom-20 right-4 z-30 flex items-center gap-2.5 md:bottom-24 md:right-8">
        <button
          onClick={() => setLiquidityModalMode('create')}
          className="flex items-center gap-1.5 rounded-2xl border-2 border-[#1fc7d4] bg-[#1c1c28]/95 px-4 py-2.5 text-xs sm:text-sm font-bold text-[#1fc7d4] shadow-xl backdrop-blur-md hover:bg-[#27262c] cursor-pointer"
        >
          <Shield className="h-4 w-4" /> Create Pool
        </button>
        <button
          onClick={() => setLiquidityModalMode('add')}
          className="flex items-center gap-1.5 rounded-2xl bg-[#1fc7d4] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#13131d] shadow-[0_0_20px_rgba(31,199,212,0.5)] hover:bg-[#33d6e2] cursor-pointer"
        >
          Add Liquidity <Plus className="h-4 w-4 stroke-[2.5]" />
        </button>
      </div>
    </div>
  );
};
