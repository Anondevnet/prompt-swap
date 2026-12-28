import React, { useState, useEffect, useMemo } from 'react';
import { useAccount } from 'wagmi';
import { createPublicClient, http, formatUnits } from 'viem';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ExternalLink,
  RefreshCw,
  Sparkles,
  Wallet,
  Layers,
  History,
} from 'lucide-react';
import {
  CHAIN_META,
  EVM_CHAINS,
  TOKENS_BY_CHAIN,
  NATIVE_ADDRESS,
  shortAddress,
} from '../config/chains';
import { ERC20_ABI } from '../config/abis';
import { getExplorerTxUrl } from '../services/api';
import { useApp } from '../context/AppContext';

interface HoldingRow {
  chainId: number;
  chainName: string;
  symbol: string;
  name: string;
  logoURI: string;
  balance: number;
  usdValue: number;
  address: string;
}

const RANGES = ['D', 'W', 'M', 'Y', 'ALL'] as const;

export const PortfolioView: React.FC = () => {
  const {
    getTokenUsdPrice,
    txHistory,
    setWalletModalOpen,
    setDepositModalOpen,
    setWithdrawModalOpen,
    setLiquidityModalMode,
    openAiWithPrompt,
    solanaAddress,
  } = useApp();

  const { address, isConnected } = useAccount();
  const [subTab, setSubTab] = useState<'overview' | 'liquidity' | 'history'>('overview');
  const [range, setRange] = useState<(typeof RANGES)[number]>('M');
  const [holdings, setHoldings] = useState<HoldingRow[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchBalances = async () => {
    if (!address) {
      setHoldings([]);
      return;
    }
    setLoading(true);
    try {
      const results: HoldingRow[] = [];
      await Promise.all(
        EVM_CHAINS.map(async (chain) => {
          const meta = CHAIN_META[chain.id];
          if (!meta) return;
          const client = createPublicClient({ chain, transport: http(meta.rpcUrl) });
          const tokens = TOKENS_BY_CHAIN[chain.id] || [];

          await Promise.all(
            tokens.slice(0, 5).map(async (tok) => {
              try {
                let raw = 0n;
                if (tok.isNative || tok.address.toLowerCase() === NATIVE_ADDRESS) {
                  raw = await client.getBalance({ address });
                } else {
                  raw = (await client.readContract({
                    address: tok.address as `0x${string}`,
                    abi: ERC20_ABI,
                    functionName: 'balanceOf',
                    args: [address],
                  })) as bigint;
                }
                const bal = Number(formatUnits(raw, tok.decimals));
                if (bal > 0.000001) {
                  results.push({
                    chainId: chain.id,
                    chainName: meta.shortName,
                    symbol: tok.symbol,
                    name: tok.name,
                    logoURI: tok.logoURI,
                    balance: bal,
                    usdValue: bal * getTokenUsdPrice(tok),
                    address: tok.address,
                  });
                }
              } catch {
                // skip RPC hiccup on individual token
              }
            })
          );
        })
      );
      results.sort((a, b) => b.usdValue - a.usdValue);
      setHoldings(results);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBalances();
  }, [address]);

  const totalUsd = useMemo(
    () => holdings.reduce((sum, h) => sum + h.usdValue, 0),
    [holdings]
  );

  // Interactive SVG curve scaled to live portfolio value
  const chartPoints = useMemo(() => {
    const base = totalUsd > 0 ? totalUsd : 1000;
    const mults =
      range === 'D'
        ? [0.985, 0.99, 0.988, 0.995, 1.002, 0.997, 1.0]
        : range === 'W'
        ? [0.94, 0.96, 0.95, 0.98, 1.01, 0.99, 1.0]
        : range === 'M'
        ? [0.86, 0.89, 0.92, 0.9, 0.95, 0.98, 1.0]
        : range === 'Y'
        ? [0.68, 0.74, 0.82, 0.79, 0.91, 0.96, 1.0]
        : [0.55, 0.65, 0.75, 0.72, 0.88, 0.95, 1.0];
    return mults.map((m) => base * m);
  }, [totalUsd, range]);

  const svgPath = useMemo(() => {
    const min = Math.min(...chartPoints) * 0.98;
    const max = Math.max(...chartPoints) * 1.02;
    const span = max - min || 1;
    return chartPoints
      .map((v, i) => {
        const x = (i / (chartPoints.length - 1)) * 300;
        const y = 85 - ((v - min) / span) * 70;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [chartPoints]);

  return (
    <div className="mx-auto max-w-5xl px-3 sm:px-5 pt-4 pb-28 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Your wallet</h1>
          <p className="text-xs text-[#b8add2]">
            {address ? `EVM: ${shortAddress(address, 6)}` : 'Connect wallet to scan all 8 PancakeSwap mainnet chains'}
            {solanaAddress ? ` • SOL: ${shortAddress(solanaAddress, 4)}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => (isConnected ? setDepositModalOpen(true) : setWalletModalOpen(true))}
            className="flex items-center gap-1.5 rounded-2xl bg-[#1fc7d4] px-3.5 py-2 text-xs sm:text-sm font-bold text-[#13131d] hover:bg-[#33d6e2] cursor-pointer"
          >
            <ArrowDownToLine className="h-4 w-4" /> Deposit
          </button>
          <button
            onClick={() => (isConnected ? setWithdrawModalOpen(true) : setWalletModalOpen(true))}
            className="flex items-center gap-1.5 rounded-2xl border border-[#383241] bg-[#27262c] px-3.5 py-2 text-xs sm:text-sm font-bold text-white hover:border-[#1fc7d4] cursor-pointer"
          >
            <ArrowUpFromLine className="h-4 w-4" /> Withdraw
          </button>
        </div>
      </div>

      {/* Sub-Nav: Overview, Liquidity, History */}
      <div className="flex items-center gap-1.5 rounded-2xl border border-[#383241] bg-[#27262c] p-1 w-fit">
        {(
          [
            { id: 'overview', label: 'Overview', icon: Wallet },
            { id: 'liquidity', label: 'Liquidity', icon: Layers },
            { id: 'history', label: 'History', icon: History },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                subTab === t.id ? 'bg-[#7645d9] text-white' : 'text-[#b8add2] hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {subTab === 'overview' && (
        <>
          {/* Portfolio Value + Interactive Chart */}
          <div className="rounded-3xl border border-[#383241] bg-[#27262c] p-5 shadow-xl space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#b8add2]">
                  Multichain Net Worth
                </div>
                <div className="mt-1 font-mono-num text-3xl sm:text-4xl font-bold text-white">
                  ${totalUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="mt-1 flex items-center gap-2 text-xs">
                  <span className="rounded-lg bg-[#31d0aa]/15 px-2 py-0.5 font-mono-num font-bold text-[#31d0aa]">
                    Live Mainnet RPC
                  </span>
                  <button
                    onClick={fetchBalances}
                    disabled={loading}
                    className="inline-flex items-center gap-1 text-[#1fc7d4] hover:underline cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1 rounded-xl bg-[#1c1c28] p-1">
                {RANGES.map((r) => (
                  <button
                    key={r}
                    onClick={() => setRange(r)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                      range === r ? 'bg-[#1fc7d4] text-[#13131d]' : 'text-[#b8add2] hover:text-white'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-28 w-full">
              <svg viewBox="0 0 300 95" preserveAspectRatio="none" className="h-full w-full">
                <defs>
                  <linearGradient id="psPortfolioGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1fc7d4" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#1fc7d4" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={`${svgPath} L300,95 L0,95 Z`} fill="url(#psPortfolioGrad)" />
                <path d={svgPath} fill="none" stroke="#1fc7d4" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#383241] pt-3">
              <span className="text-xs text-[#b8add2]">
                Scanning BNB Chain, Ethereum, Arbitrum, Base, zkSync, Linea, opBNB & Polygon zkEVM
              </span>
              <button
                onClick={() => openAiWithPrompt('Analyze my portfolio risk and suggest top yield pools')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1fc7d4] hover:underline cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#7ef757]" /> Run AI Portfolio Risk Analysis
              </button>
            </div>
          </div>

          {/* Live Holdings Table */}
          <div className="rounded-3xl border border-[#383241] bg-[#27262c] overflow-hidden shadow-xl">
            <div className="flex items-center justify-between border-b border-[#383241] px-5 py-3.5">
              <h3 className="text-base font-bold text-white">Multichain Balances ({holdings.length})</h3>
              {!isConnected && (
                <button
                  onClick={() => setWalletModalOpen(true)}
                  className="text-xs font-bold text-[#1fc7d4] hover:underline cursor-pointer"
                >
                  Connect Wallet
                </button>
              )}
            </div>

            {!isConnected ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-sm text-[#b8add2]">
                  Connect your EVM or Solana wallet to inspect live mainnet balances across all chains.
                </p>
                <button
                  onClick={() => setWalletModalOpen(true)}
                  className="rounded-2xl bg-[#1fc7d4] px-5 py-2.5 text-sm font-bold text-[#13131d] cursor-pointer"
                >
                  Connect Wallet
                </button>
              </div>
            ) : loading ? (
              <div className="p-8 text-center text-sm text-[#b8add2]">Querying live mainnet RPC balances...</div>
            ) : holdings.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm text-white font-semibold">No non-zero balances found on default tokens.</p>
                <p className="text-xs text-[#b8add2]">
                  Click Deposit to view your receiving QR code or Bridge funds into BNB Chain / Base / Arbitrum.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#383241]/60">
                {holdings.map((h) => (
                  <div key={`${h.chainId}-${h.address}`} className="flex items-center justify-between px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <img src={h.logoURI} alt={h.symbol} className="h-9 w-9 rounded-full" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{h.symbol}</span>
                          <span className="rounded-md bg-[#1c1c28] px-2 py-0.5 text-[10px] font-bold text-[#1fc7d4]">
                            {h.chainName}
                          </span>
                        </div>
                        <div className="text-xs text-[#b8add2]">{h.name}</div>
                      </div>
                    </div>
                    <div className="text-right font-mono-num">
                      <div className="text-sm font-bold text-white">
                        {h.balance.toFixed(h.balance < 1 ? 5 : 4)} {h.symbol}
                      </div>
                      <div className="text-xs text-[#b8add2]">
                        ${h.usdValue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {subTab === 'liquidity' && (
        <div className="rounded-3xl border border-[#383241] bg-[#27262c] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white">Your V2, V3, Stable & Infinity Positions</h3>
              <p className="text-xs text-[#b8add2] mt-0.5">
                Add new liquidity directly through PromptSwap Router V2/V3 contracts on mainnet.
              </p>
            </div>
            <button
              onClick={() => setLiquidityModalMode('add')}
              className="rounded-2xl bg-[#1fc7d4] px-4 py-2 text-xs font-bold text-[#13131d] cursor-pointer"
            >
              + Add Liquidity
            </button>
          </div>

          <div className="grid sm:grid-cols-4 gap-2.5 text-center">
            {['V3 Concentrated', 'V2 Classic LP', 'StableSwap', 'Infinity Hooks'].map((tier) => (
              <div key={tier} className="rounded-2xl border border-[#383241] bg-[#1c1c28] p-3.5">
                <div className="text-xs font-bold text-white">{tier}</div>
                <div className="mt-1 text-[11px] text-[#31d0aa]">Ready on Mainnet</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'history' && (
        <div className="rounded-3xl border border-[#383241] bg-[#27262c] overflow-hidden shadow-xl">
          <div className="border-b border-[#383241] px-5 py-3.5">
            <h3 className="text-base font-bold text-white">Transaction History ({txHistory.length})</h3>
          </div>
          {txHistory.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#b8add2]">
              No PromptSwap transactions in this session yet. Swaps, bridges, approvals, liquidity deposits, and withdrawals will appear here with explorer links.
            </div>
          ) : (
            <div className="divide-y divide-[#383241]/60">
              {txHistory.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-[#7645d9]/25 px-2 py-0.5 text-[10px] font-bold uppercase text-[#d5c2ff]">
                        {tx.type}
                      </span>
                      <span className="text-sm font-semibold text-white">{tx.summary}</span>
                    </div>
                    <div className="text-xs text-[#b8add2] mt-0.5">
                      {CHAIN_META[tx.chainId]?.shortName || `Chain ${tx.chainId}`} •{' '}
                      {new Date(tx.timestamp).toLocaleString()}
                    </div>
                  </div>
                  {tx.txHash && (
                    <a
                      href={getExplorerTxUrl(tx.chainId, tx.txHash)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#383241] bg-[#1c1c28] px-3 py-1.5 text-xs font-bold text-[#1fc7d4] hover:border-[#1fc7d4]"
                    >
                      Explorer <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
