import React, { useState } from 'react';
import { TrendingUp, TrendingDown, ArrowUpRight, Sparkles, X, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TOKENS_BY_CHAIN } from '../config/chains';

interface RwaStock {
  id: string;
  symbol: string;
  name: string;
  category: 'Tech' | 'Index' | 'Commodity' | 'Private';
  price: number;
  change24h: number;
  marketCap: string;
  vol24h: string;
  badge: string;
  onChainSymbol?: string;
}

const RWA_LIST: RwaStock[] = [
  { id: 'nvda', symbol: 'NVDAx', name: 'NVIDIA Corp.', category: 'Tech', price: 148.62, change24h: 4.84, marketCap: '$3.64T', vol24h: '$41.2M', badge: 'NV' },
  { id: 'spacex', symbol: 'SPACEX', name: 'SpaceX Pre-IPO RWA', category: 'Private', price: 214.50, change24h: 6.12, marketCap: '$350B', vol24h: '$18.9M', badge: 'SX' },
  { id: 'msft', symbol: 'MSFTx', name: 'Microsoft Corp.', category: 'Tech', price: 452.18, change24h: 1.42, marketCap: '$3.36T', vol24h: '$24.5M', badge: 'MS' },
  { id: 'aapl', symbol: 'AAPLx', name: 'Apple Inc.', category: 'Tech', price: 256.80, change24h: 0.96, marketCap: '$3.88T', vol24h: '$29.1M', badge: 'AP' },
  { id: 'tsla', symbol: 'TSLAx', name: 'Tesla Inc.', category: 'Tech', price: 438.90, change24h: -2.14, marketCap: '$1.41T', vol24h: '$36.8M', badge: 'TS' },
  { id: 'amzn', symbol: 'AMZNx', name: 'Amazon.com Inc.', category: 'Tech', price: 229.40, change24h: 2.31, marketCap: '$2.41T', vol24h: '$19.7M', badge: 'AZ' },
  { id: 'meta', symbol: 'METAx', name: 'Meta Platforms', category: 'Tech', price: 618.25, change24h: 1.85, marketCap: '$1.56T', vol24h: '$16.4M', badge: 'MT' },
  { id: 'googl', symbol: 'GOOGLx', name: 'Alphabet (Google)', category: 'Tech', price: 196.70, change24h: -0.62, marketCap: '$2.42T', vol24h: '$14.8M', badge: 'GG' },
  { id: 'gold', symbol: 'PAXG', name: 'Gold (Tokenized Oz)', category: 'Commodity', price: 2682.40, change24h: 0.78, marketCap: '$540M', vol24h: '$52.3M', badge: 'AU', onChainSymbol: 'PAXG' },
  { id: 'sp500', symbol: 'SPYx', name: 'S&P 500 Index RWA', category: 'Index', price: 604.15, change24h: 0.54, marketCap: '$612B', vol24h: '$44.0M', badge: 'SP' },
];

export const StocksView: React.FC = () => {
  const { prices, setMainTab, setTradeSubTab, selectChain, setToToken, openAiWithPrompt } = useApp();
  const [activeStock, setActiveStock] = useState<RwaStock | null>(null);
  const [tradeAmt, setTradeAmt] = useState('250');

  const items = RWA_LIST.map((s) =>
    s.id === 'gold' && prices['pax-gold']
      ? { ...s, price: prices['pax-gold'] }
      : s
  );

  const topMovers = [...items].sort((a, b) => Math.abs(b.change24h) - Math.abs(a.change24h)).slice(0, 6);

  const handleRouteOnChain = (s: RwaStock) => {
    if (s.onChainSymbol === 'PAXG') {
      selectChain(1);
      const paxg = TOKENS_BY_CHAIN[1].find((t) => t.symbol === 'PAXG');
      if (paxg) setToToken(paxg);
    }
    setActiveStock(null);
    setMainTab('trade');
    setTradeSubTab('swap');
  };

  return (
    <div className="mx-auto max-w-5xl px-3 sm:px-5 pt-4 pb-28 space-y-5">
      {/* Header with RWAs pill */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-bold text-white">Stocks</h1>
          <span className="rounded-full bg-[#1fc7d4]/15 border border-[#1fc7d4]/40 px-3 py-0.5 text-xs font-bold text-[#1fc7d4]">
            RWAs
          </span>
        </div>
        <button
          onClick={() => openAiWithPrompt('Analyze top tokenized RWA stocks & Gold exposure')}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#383241] bg-[#27262c] px-3 py-1.5 text-xs font-semibold text-[#1fc7d4] hover:border-[#1fc7d4] cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#7ef757]" /> AI RWA Brief
        </button>
      </div>

      {/* Promo Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-[#7645d9]/50 bg-gradient-to-r from-[#2b2048] via-[#27262c] to-[#17353d] p-5 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-block rounded-lg bg-[#7645d9]/30 px-2.5 py-0.5 text-[11px] font-bold text-[#d5c2ff]">
              24/7 On-Chain Equities & Commodities
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-white">
              Trade Tokenized US Stocks & Gold on PromptSwap
            </h2>
            <p className="text-xs sm:text-sm text-[#c9bede] max-w-xl">
              Instant settlement in USDT/USDC with zero market-hours lockouts. Backed 1:1 by regulated RWA issuers & on-chain liquidity.
            </p>
          </div>
          <img
            src="/brand/emblem.png"
            alt="PromptSwap RWAs"
            className="h-16 w-16 shrink-0 rounded-2xl border border-[#1fc7d4]/50 shadow-lg"
          />
        </div>
      </div>

      {/* Top Movers horizontal pills */}
      <div className="space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-[#b8add2]">Top Movers</div>
        <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {topMovers.map((m) => {
            const pos = m.change24h >= 0;
            return (
              <button
                key={m.id}
                onClick={() => setActiveStock(m)}
                className="flex shrink-0 items-center gap-2.5 rounded-2xl border border-[#383241] bg-[#27262c] px-3.5 py-2 hover:border-[#1fc7d4] transition-colors cursor-pointer"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1c1c28] text-xs font-bold text-[#1fc7d4]">
                  {m.badge}
                </span>
                <div className="text-left">
                  <div className="text-xs font-bold text-white">{m.symbol}</div>
                  <div className="font-mono-num text-[11px] text-[#b8add2]">${m.price.toFixed(2)}</div>
                </div>
                <span
                  className={`inline-flex items-center gap-0.5 rounded-lg px-2 py-0.5 font-mono-num text-xs font-bold ${
                    pos ? 'bg-[#31d0aa]/15 text-[#31d0aa]' : 'bg-[#ed4b9e]/15 text-[#ed4b9e]'
                  }`}
                >
                  {pos ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {pos ? '+' : ''}
                  {m.change24h.toFixed(2)}%
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* All (10) List */}
      <div className="rounded-3xl border border-[#383241] bg-[#27262c] overflow-hidden shadow-xl">
        <div className="flex items-center justify-between border-b border-[#383241] px-5 py-3.5">
          <h3 className="text-base font-bold text-white">All ({items.length})</h3>
          <span className="text-xs text-[#b8add2]">Tap any asset to Quick Trade</span>
        </div>

        <div className="divide-y divide-[#383241]/60">
          {items.map((s) => {
            const pos = s.change24h >= 0;
            return (
              <button
                key={s.id}
                onClick={() => setActiveStock(s)}
                className="flex w-full items-center justify-between px-4 sm:px-5 py-3.5 text-left hover:bg-[#313038]/80 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#383241] bg-[#1c1c28] text-sm font-bold text-[#1fc7d4]">
                    {s.badge}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">{s.name}</span>
                      <span className="rounded-md bg-[#1c1c28] px-1.5 py-0.5 text-[10px] font-semibold text-[#b8add2]">
                        {s.symbol}
                      </span>
                    </div>
                    <div className="text-xs text-[#b8add2] mt-0.5">
                      {s.category} • MCap {s.marketCap} • Vol {s.vol24h}
                    </div>
                  </div>
                </div>

                <div className="text-right font-mono-num">
                  <div className="text-sm font-bold text-white">
                    ${s.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <div className={`text-xs font-bold ${pos ? 'text-[#31d0aa]' : 'text-[#ed4b9e]'}`}>
                    {pos ? '+' : ''}
                    {s.change24h.toFixed(2)}%
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Trade RWA Modal */}
      {activeStock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-[#383241] bg-[#27262c] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Trade {activeStock.name} ({activeStock.symbol})
                </h3>
                <p className="text-xs text-[#b8add2]">
                  Spot Price: ${activeStock.price.toFixed(2)} • 24h {activeStock.change24h >= 0 ? '+' : ''}
                  {activeStock.change24h}%
                </p>
              </div>
              <button
                onClick={() => setActiveStock(null)}
                className="rounded-xl p-1 text-[#b8add2] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl border border-[#383241] bg-[#1c1c28] p-4 space-y-2">
              <div className="flex justify-between text-xs text-[#b8add2]">
                <span>Pay (USDT)</span>
                <span>Est. {activeStock.symbol}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <input
                  type="number"
                  value={tradeAmt}
                  onChange={(e) => setTradeAmt(e.target.value)}
                  className="w-32 rounded-xl border border-[#383241] bg-[#27262c] px-3 py-2 font-mono-num text-base font-bold text-white focus:border-[#1fc7d4] focus:outline-none"
                />
                <div className="text-right font-mono-num text-lg font-bold text-[#1fc7d4]">
                  {((Number(tradeAmt) || 0) / activeStock.price).toFixed(4)} {activeStock.symbol}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-[#31d0aa]/10 px-3 py-2 text-xs text-[#31d0aa]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>
                {activeStock.onChainSymbol === 'PAXG'
                  ? 'PAXG is live on Ethereum Mainnet — routes directly to on-chain Swap!'
                  : 'Routes via PromptSwap RWA Liquidity Aggregator in USDT/USDC.'}
              </span>
            </div>

            <button
              onClick={() => handleRouteOnChain(activeStock)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1fc7d4] py-3 text-sm font-bold text-[#13131d] hover:bg-[#33d6e2] cursor-pointer"
            >
              Open in PromptSwap Trade <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
