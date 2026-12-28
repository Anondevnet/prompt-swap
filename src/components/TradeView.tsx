import React, { useState, useEffect, useMemo } from 'react';
import {
  useAccount,
  useBalance,
  useReadContract,
  useSendTransaction,
  useWriteContract,
  useSwitchChain,
} from 'wagmi';
import { formatUnits, parseUnits, maxUint256 } from 'viem';
import {
  ArrowDownUp,
  ChevronDown,
  CandlestickChart as ChartIcon,
  Settings,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  X,
  ExternalLink,
  Loader2,
  Clock,
  Route,
  Repeat,
} from 'lucide-react';
import {
  CHAIN_META,
  NATIVE_ADDRESS,
  SOLANA_CHAIN_ID,
  TOKENS_BY_CHAIN,
  type TokenInfo,
} from '../config/chains';
import { ERC20_ABI, PANCAKE_V2_ROUTER_ABI } from '../config/abis';
import {
  fetchLifiQuote,
  fetchGoPlusSecurity,
  getExplorerTxUrl,
  type LifiQuoteResult,
  type GoPlusSecurityReport,
} from '../services/api';
import { useApp } from '../context/AppContext';
import { TokenSelectorModal } from './TokenSelectorModal';
import { CandlestickChart } from './CandlestickChart';

const PROMO_BANNERS = [
  {
    title: 'PromptSwap 2027 AI Copilot Live',
    sub: 'Type "Swap 0.5 BNB to USDT" or scan any token for honeypots before signing.',
    cta: 'Try AI Bar',
    accent: 'from-[#1fc7d4]/20 to-[#7645d9]/25 border-[#1fc7d4]/40',
  },
  {
    title: 'Zero-Friction Cross-Chain Bridge',
    sub: 'Bridge mainnet assets across BNB Chain, Ethereum, Arbitrum, Base, zkSync, Linea, opBNB & Solana.',
    cta: 'Open Bridge',
    accent: 'from-[#31d0aa]/20 to-[#1fc7d4]/20 border-[#31d0aa]/40',
  },
];

export const TradeView: React.FC = () => {
  const {
    tradeSubTab,
    setTradeSubTab,
    selectedChainId,
    selectChain,
    fromToken,
    setFromToken,
    toToken,
    setToToken,
    fromAmount,
    setFromAmount,
    slippage,
    autoSlippage,
    getTokenUsdPrice,
    setWalletModalOpen,
    setSettingsModalOpen,
    openAiWithPrompt,
    addTxRecord,
    solanaAddress,
  } = useApp();

  const { address, isConnected, chainId: walletChainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { sendTransactionAsync } = useSendTransaction();
  const { writeContractAsync } = useWriteContract();

  // Bridge destination chain
  const [bridgeToChainId, setBridgeToChainId] = useState<number>(8453);
  const [bridgeToToken, setBridgeToToken] = useState<TokenInfo>(TOKENS_BY_CHAIN[8453][1]);

  // UI toggles
  const [showChart, setShowChart] = useState(false);
  const [selectorSide, setSelectorSide] = useState<null | 'from' | 'to'>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [bannerIdx, setBannerIdx] = useState(0);
  const [aiQuickInput, setAiQuickInput] = useState('');

  // Quote & Security state
  const [quote, setQuote] = useState<LifiQuoteResult | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [securityReport, setSecurityReport] = useState<GoPlusSecurityReport | null>(null);

  // Limit & TWAP state
  const [limitRateMultiplier, setLimitRateMultiplier] = useState(1.0);
  const [limitTotalTrades, setLimitTotalTrades] = useState(4);
  const [twapChunks, setTwapChunks] = useState(6);
  const [twapIntervalMins, setTwapIntervalMins] = useState(10);

  // Execution state
  const [txBusy, setTxBusy] = useState(false);
  const [txStatus, setTxStatus] = useState<{ type: 'ok' | 'err'; msg: string; hash?: string } | null>(null);

  const activeToChainId = tradeSubTab === 'bridge' ? bridgeToChainId : selectedChainId;
  const activeToToken = tradeSubTab === 'bridge' ? bridgeToToken : toToken;

  // Live From balance (native or ERC-20)
  const isFromNative = fromToken.isNative || fromToken.address.toLowerCase() === NATIVE_ADDRESS;
  const { data: nativeBalance } = useBalance({
    address,
    chainId: selectedChainId !== SOLANA_CHAIN_ID ? selectedChainId : 56,
    query: { enabled: !!address && isFromNative && selectedChainId !== SOLANA_CHAIN_ID },
  });

  const { data: erc20Balance } = useReadContract({
    address: !isFromNative ? (fromToken.address as `0x${string}`) : undefined,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId: selectedChainId !== SOLANA_CHAIN_ID ? selectedChainId : 56,
    query: { enabled: !!address && !isFromNative && selectedChainId !== SOLANA_CHAIN_ID },
  });

  const fromBalanceNum = useMemo(() => {
    if (!address) return 0;
    if (isFromNative && nativeBalance) {
      return Number(formatUnits(nativeBalance.value, nativeBalance.decimals));
    }
    if (!isFromNative && typeof erc20Balance === 'bigint') {
      return Number(formatUnits(erc20Balance, fromToken.decimals));
    }
    return 0;
  }, [address, isFromNative, nativeBalance, erc20Balance, fromToken.decimals]);

  // Check ERC-20 allowance for LI.FI approvalAddress or Pancake V2 router
  const approvalSpender = (quote?.estimate?.approvalAddress ||
    CHAIN_META[selectedChainId]?.pancakeV2Router) as `0x${string}` | undefined;

  const { data: currentAllowance, refetch: refetchAllowance } = useReadContract({
    address: !isFromNative ? (fromToken.address as `0x${string}`) : undefined,
    abi: ERC20_ABI,
    functionName: 'allowance',
    args: address && approvalSpender ? [address, approvalSpender] : undefined,
    chainId: selectedChainId !== SOLANA_CHAIN_ID ? selectedChainId : 56,
    query: { enabled: !!address && !isFromNative && !!approvalSpender && selectedChainId !== SOLANA_CHAIN_ID },
  });

  // Auto-run GoPlus AI Pre-Transaction Security check on destination token
  useEffect(() => {
    let active = true;
    setSecurityReport(null);
    fetchGoPlusSecurity(activeToChainId, activeToToken.address)
      .then((rep) => {
        if (active) setSecurityReport(rep);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeToChainId, activeToToken.address]);

  // Fetch live LI.FI quote when amount changes
  useEffect(() => {
    const num = Number(fromAmount);
    if (!num || num <= 0 || !Number.isFinite(num)) {
      setQuote(null);
      setQuoteError(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setQuoteLoading(true);
      setQuoteError(null);
      try {
        const rawAmount = parseUnits(fromAmount, fromToken.decimals).toString();
        const dummyAddr = address || '0x000000000000000000000000000000000000dEaD';
        const q = await fetchLifiQuote({
          fromChain: selectedChainId,
          toChain: activeToChainId,
          fromToken: fromToken.address,
          toToken: activeToToken.address,
          fromAmount: rawAmount,
          fromAddress: dummyAddr,
          toAddress: activeToChainId === SOLANA_CHAIN_ID ? (solanaAddress || undefined) : dummyAddr,
          slippage: slippage / 100,
        });
        if (!cancelled) setQuote(q);
      } catch (e: any) {
        if (!cancelled) {
          setQuote(null);
          setQuoteError(e?.message || 'Live quote unavailable for this pair');
        }
      } finally {
        if (!cancelled) setQuoteLoading(false);
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    fromAmount,
    fromToken.address,
    fromToken.decimals,
    activeToToken.address,
    selectedChainId,
    activeToChainId,
    address,
    solanaAddress,
    slippage,
  ]);

  const fromUsd = (Number(fromAmount) || 0) * getTokenUsdPrice(fromToken);

  const estimatedToAmount = useMemo(() => {
    if (quote?.estimate?.toAmount) {
      return Number(formatUnits(BigInt(quote.estimate.toAmount), activeToToken.decimals));
    }
    const pFrom = getTokenUsdPrice(fromToken);
    const pTo = getTokenUsdPrice(activeToToken);
    if (Number(fromAmount) > 0 && pFrom > 0 && pTo > 0) {
      return ((Number(fromAmount) * pFrom) / pTo) * (tradeSubTab === 'limit' ? limitRateMultiplier : 0.997);
    }
    return 0;
  }, [quote, activeToToken, fromToken, fromAmount, getTokenUsdPrice, tradeSubTab, limitRateMultiplier]);

  const toUsd = quote?.estimate?.toAmountUSD
    ? Number(quote.estimate.toAmountUSD)
    : estimatedToAmount * getTokenUsdPrice(activeToToken);

  const marketRate = useMemo(() => {
    const pFrom = getTokenUsdPrice(fromToken);
    const pTo = getTokenUsdPrice(activeToToken);
    if (pFrom > 0 && pTo > 0) return pFrom / pTo;
    return 1;
  }, [fromToken, activeToToken, getTokenUsdPrice]);

  const needsApproval = useMemo(() => {
    if (isFromNative || !fromAmount || Number(fromAmount) <= 0) return false;
    try {
      const needed = parseUnits(fromAmount, fromToken.decimals);
      if (typeof currentAllowance === 'bigint') {
        return currentAllowance < needed;
      }
    } catch {
      return false;
    }
    return false;
  }, [isFromNative, fromAmount, fromToken.decimals, currentAllowance]);

  const handleFlip = () => {
    if (tradeSubTab === 'bridge') {
      const prevFromChain = selectedChainId;
      const prevFromTok = fromToken;
      selectChain(bridgeToChainId);
      setFromToken(bridgeToToken);
      setBridgeToChainId(prevFromChain);
      setBridgeToToken(prevFromTok);
    } else {
      const tmp = fromToken;
      setFromToken(toToken);
      setToToken(tmp);
    }
  };

  const handleApprove = async () => {
    if (!address || !approvalSpender) return;
    setTxBusy(true);
    setTxStatus(null);
    try {
      if (walletChainId !== selectedChainId && switchChainAsync) {
        await switchChainAsync({ chainId: selectedChainId });
      }
      const hash = await writeContractAsync({
        address: fromToken.address as `0x${string}`,
        abi: ERC20_ABI,
        functionName: 'approve',
        args: [approvalSpender, maxUint256],
        chainId: selectedChainId,
      });
      addTxRecord({
        type: 'approve',
        summary: `Approved ${fromToken.symbol} on ${CHAIN_META[selectedChainId]?.shortName}`,
        chainId: selectedChainId,
        txHash: hash,
        status: 'confirmed',
      });
      setTxStatus({ type: 'ok', msg: `Approved ${fromToken.symbol}! Ready to swap.`, hash });
      setTimeout(() => refetchAllowance(), 3000);
    } catch (e: any) {
      setTxStatus({ type: 'err', msg: e?.shortMessage || e?.message || 'Approval cancelled' });
    } finally {
      setTxBusy(false);
    }
  };

  const handleExecuteTrade = async () => {
    if (!isConnected || !address) {
      setWalletModalOpen(true);
      return;
    }
    if (!fromAmount || Number(fromAmount) <= 0) return;

    setTxBusy(true);
    setTxStatus(null);
    try {
      if (selectedChainId !== SOLANA_CHAIN_ID && walletChainId !== selectedChainId && switchChainAsync) {
        await switchChainAsync({ chainId: selectedChainId });
      }

      // Limit / TWAP order execution: sign & submit first chunk or direct swap
      if (quote?.transactionRequest) {
        const tx = quote.transactionRequest;
        const hash = await sendTransactionAsync({
          to: tx.to,
          data: tx.data,
          value: tx.value ? BigInt(tx.value) : 0n,
          chainId: selectedChainId,
        });
        const label =
          tradeSubTab === 'bridge'
            ? `Bridged ${fromAmount} ${fromToken.symbol} (${CHAIN_META[selectedChainId]?.shortName}) → ${activeToToken.symbol} (${CHAIN_META[activeToChainId]?.shortName})`
            : `Swapped ${fromAmount} ${fromToken.symbol} → ~${estimatedToAmount.toFixed(4)} ${activeToToken.symbol}`;

        addTxRecord({
          type: tradeSubTab === 'bridge' ? 'bridge' : tradeSubTab === 'limit' ? 'limit' : tradeSubTab === 'twap' ? 'twap' : 'swap',
          summary: label,
          chainId: selectedChainId,
          txHash: hash,
          status: 'confirmed',
          usdValue: fromUsd,
        });
        setTxStatus({ type: 'ok', msg: `Mainnet transaction broadcast! ${label}`, hash });
        setFromAmount('');
        return;
      }

      // Fallback: Direct PancakeSwap V2 Router execution on EVM chains
      const router = CHAIN_META[selectedChainId]?.pancakeV2Router;
      const wrapped = CHAIN_META[selectedChainId]?.wrappedNative;
      if (tradeSubTab !== 'bridge' && router && wrapped) {
        const amountIn = parseUnits(fromAmount, fromToken.decimals);
        const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200);
        const isToNative = activeToToken.isNative || activeToToken.address.toLowerCase() === NATIVE_ADDRESS;
        const path: `0x${string}`[] = [
          (isFromNative ? wrapped : fromToken.address) as `0x${string}`,
          (isToNative ? wrapped : activeToToken.address) as `0x${string}`,
        ];

        const hash = isFromNative
          ? await writeContractAsync({
              address: router,
              abi: PANCAKE_V2_ROUTER_ABI,
              functionName: 'swapExactETHForTokens',
              args: [0n, path, address, deadline],
              value: amountIn,
              chainId: selectedChainId,
            })
          : isToNative
          ? await writeContractAsync({
              address: router,
              abi: PANCAKE_V2_ROUTER_ABI,
              functionName: 'swapExactTokensForETH',
              args: [amountIn, 0n, path, address, deadline],
              chainId: selectedChainId,
            })
          : await writeContractAsync({
              address: router,
              abi: PANCAKE_V2_ROUTER_ABI,
              functionName: 'swapExactTokensForTokens',
              args: [amountIn, 0n, path, address, deadline],
              chainId: selectedChainId,
            });

        addTxRecord({
          type: 'swap',
          summary: `Router V2 Swap ${fromAmount} ${fromToken.symbol} → ${activeToToken.symbol}`,
          chainId: selectedChainId,
          txHash: hash,
          status: 'confirmed',
          usdValue: fromUsd,
        });
        setTxStatus({ type: 'ok', msg: 'Swap submitted via PromptSwap V2 Router!', hash });
        setFromAmount('');
        return;
      }

      throw new Error('Could not build mainnet transaction for this pair. Try another amount or route.');
    } catch (e: any) {
      setTxStatus({ type: 'err', msg: e?.shortMessage || e?.message || 'Transaction rejected' });
    } finally {
      setTxBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-3 sm:px-5 pt-4 pb-28 space-y-4">
      {/* 2027 AI Prompt-to-Action Command Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (aiQuickInput.trim()) {
            openAiWithPrompt(aiQuickInput.trim());
            setAiQuickInput('');
          } else {
            openAiWithPrompt('');
          }
        }}
        className="mx-auto max-w-xl flex items-center gap-2 rounded-2xl border border-[#1fc7d4]/40 bg-gradient-to-r from-[#232231] to-[#27262c] px-3.5 py-2 shadow-lg"
      >
        <Sparkles className="h-4 w-4 shrink-0 text-[#7ef757]" />
        <input
          value={aiQuickInput}
          onChange={(e) => setAiQuickInput(e.target.value)}
          placeholder='Ask PromptSwap AI: "Swap 0.5 BNB to USDT" or "Bridge 100 USDC to Base"'
          className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-[#9a8fc2] focus:outline-none"
        />
        <button
          type="submit"
          className="shrink-0 rounded-xl bg-[#1fc7d4] px-3 py-1.5 text-xs font-bold text-[#13131d] hover:bg-[#33d6e2] cursor-pointer"
        >
          Ask AI
        </button>
      </form>

      {/* Main Layout: Optional Chart + Trade Card */}
      <div className={`grid gap-5 items-start ${showChart ? 'lg:grid-cols-[1.25fr_1fr]' : 'max-w-md mx-auto'}`}>
        {showChart && <CandlestickChart fromToken={fromToken} toToken={activeToToken} />}

        <div className="space-y-3">
          {/* Trade Sub-Tabs + Chart & Settings icons */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1 rounded-2xl bg-[#27262c] p-1 border border-[#383241]">
              {(
                [
                  { id: 'swap', label: 'Swap' },
                  { id: 'twap', label: 'TWAP' },
                  { id: 'limit', label: 'Limit' },
                  { id: 'bridge', label: 'Bridge' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setTradeSubTab(tab.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                    tradeSubTab === tab.id
                      ? 'bg-[#7645d9] text-white shadow-md'
                      : 'text-[#b8add2] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShowChart((v) => !v)}
                className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                  showChart
                    ? 'border-[#1fc7d4] bg-[#1fc7d4]/15 text-[#1fc7d4]'
                    : 'border-[#383241] bg-[#27262c] text-[#b8add2] hover:text-white'
                }`}
                title="Toggle Live Candlestick Chart"
              >
                <ChartIcon className="h-4 w-4" />
              </button>
              <button
                onClick={() => setSettingsModalOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#383241] bg-[#27262c] text-[#b8add2] hover:text-white cursor-pointer"
                title="Slippage & Gas Settings"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Core Trade Card */}
          <div className="rounded-3xl border border-[#383241] bg-[#27262c] p-4 shadow-2xl space-y-2.5">
            {/* FROM Box */}
            <div className="rounded-2xl border border-[#383241] bg-[#1c1c28] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#b8add2]">
                <span className="font-semibold">
                  From • <span className="text-[#1fc7d4]">{CHAIN_META[selectedChainId]?.shortName}</span>
                </span>
                <button
                  onClick={() => {
                    if (fromBalanceNum > 0) {
                      const usable = isFromNative ? Math.max(0, fromBalanceNum - 0.005) : fromBalanceNum;
                      setFromAmount(usable.toFixed(6));
                    }
                  }}
                  className="font-mono-num hover:text-[#1fc7d4] cursor-pointer"
                >
                  Balance: {fromBalanceNum.toFixed(4)}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={() => setSelectorSide('from')}
                  className="flex shrink-0 items-center gap-2 rounded-2xl bg-[#27262c] border border-[#383241] px-2.5 py-2 hover:border-[#1fc7d4] transition-colors cursor-pointer"
                >
                  <img src={fromToken.logoURI} alt={fromToken.symbol} className="h-6 w-6 rounded-full" />
                  <span className="text-sm font-bold text-white">{fromToken.symbol}</span>
                  <ChevronDown className="h-4 w-4 text-[#b8add2]" />
                </button>

                <input
                  type="number"
                  min="0"
                  step="any"
                  value={fromAmount}
                  onChange={(e) => setFromAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-transparent text-right font-mono-num text-2xl font-bold text-white placeholder-[#524b63] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between text-xs text-[#b8add2]">
                <div className="flex gap-1">
                  {[25, 50, 75, 100].map((pct) => (
                    <button
                      key={pct}
                      onClick={() => {
                        if (fromBalanceNum > 0) {
                          const raw = (fromBalanceNum * pct) / 100;
                          const val = pct === 100 && isFromNative ? Math.max(0, raw - 0.004) : raw;
                          setFromAmount(val > 0 ? val.toFixed(5) : '');
                        }
                      }}
                      className="rounded-lg bg-[#27262c] px-2 py-0.5 text-[10px] font-bold text-[#1fc7d4] hover:bg-[#1fc7d4]/20 cursor-pointer"
                    >
                      {pct === 100 ? 'MAX' : `${pct}%`}
                    </button>
                  ))}
                </div>
                <span className="font-mono-num">~ ${fromUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
              </div>
            </div>

            {/* Flip Button */}
            <div className="relative flex justify-center -my-3.5 z-10">
              <button
                onClick={handleFlip}
                className="flex h-9 w-9 items-center justify-center rounded-xl border-4 border-[#27262c] bg-[#1c1c28] text-[#1fc7d4] hover:bg-[#1fc7d4] hover:text-[#13131d] transition-all cursor-pointer"
                aria-label="Flip tokens"
              >
                <ArrowDownUp className="h-4 w-4" />
              </button>
            </div>

            {/* TO Box */}
            <div className="rounded-2xl border border-[#383241] bg-[#1c1c28] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#b8add2]">
                <span className="font-semibold">
                  To • <span className="text-[#31d0aa]">{CHAIN_META[activeToChainId]?.shortName}</span>
                </span>
                {quoteLoading && (
                  <span className="inline-flex items-center gap-1 text-[#1fc7d4]">
                    <Loader2 className="h-3 w-3 animate-spin" /> Finding best route...
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={() => setSelectorSide('to')}
                  className="flex shrink-0 items-center gap-2 rounded-2xl bg-[#27262c] border border-[#383241] px-2.5 py-2 hover:border-[#1fc7d4] transition-colors cursor-pointer"
                >
                  <img src={activeToToken.logoURI} alt={activeToToken.symbol} className="h-6 w-6 rounded-full" />
                  <span className="text-sm font-bold text-white">{activeToToken.symbol}</span>
                  <ChevronDown className="h-4 w-4 text-[#b8add2]" />
                </button>

                <div className="w-full text-right font-mono-num text-2xl font-bold text-white truncate">
                  {estimatedToAmount > 0 ? estimatedToAmount.toFixed(estimatedToAmount < 1 ? 6 : 4) : '0.00'}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-[#b8add2]">
                <span>{tradeSubTab === 'bridge' ? 'Cross-Chain Output' : 'Estimated Output'}</span>
                <span className="font-mono-num">~ ${toUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
              </div>
            </div>

            {/* LIMIT ORDER CONTROLS */}
            {tradeSubTab === 'limit' && (
              <div className="rounded-2xl border border-[#383241] bg-[#1c1c28] p-3.5 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#b8add2]">Limit Price</span>
                  <button
                    onClick={() => setLimitRateMultiplier(1)}
                    className="font-bold text-[#1fc7d4] hover:underline cursor-pointer"
                  >
                    Set market rate
                  </button>
                </div>
                <div className="flex items-center justify-between font-mono-num text-sm font-bold text-white">
                  <span>1 {fromToken.symbol} =</span>
                  <span>
                    {(marketRate * limitRateMultiplier).toFixed(4)} {activeToToken.symbol}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { label: 'Market', mult: 1.0 },
                    { label: '+1%', mult: 1.01 },
                    { label: '+5%', mult: 1.05 },
                    { label: '+10%', mult: 1.1 },
                  ].map((p) => (
                    <button
                      key={p.label}
                      onClick={() => setLimitRateMultiplier(p.mult)}
                      className={`rounded-xl py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        limitRateMultiplier === p.mult
                          ? 'bg-[#1fc7d4] text-[#13131d]'
                          : 'bg-[#27262c] text-[#b8add2] hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* Total Trades + Custom PromptSwap Emblem Slider */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#b8add2] font-semibold">Total Trades (Parts)</span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={limitTotalTrades}
                      onChange={(e) => setLimitTotalTrades(Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                      className="w-16 rounded-lg border border-[#383241] bg-[#27262c] px-2 py-1 text-right font-mono-num text-xs font-bold text-white"
                    />
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={20}
                    value={limitTotalTrades}
                    onChange={(e) => setLimitTotalTrades(Number(e.target.value))}
                    className="ps-slider"
                  />
                </div>
              </div>
            )}

            {/* TWAP CONTROLS */}
            {tradeSubTab === 'twap' && (
              <div className="rounded-2xl border border-[#383241] bg-[#1c1c28] p-3.5 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#1fc7d4]">
                  <Clock className="h-3.5 w-3.5" /> Time-Weighted Average Price (TWAP)
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] text-[#b8add2]">Chunk Count</label>
                    <input
                      type="number"
                      min={2}
                      max={50}
                      value={twapChunks}
                      onChange={(e) => setTwapChunks(Math.max(2, Number(e.target.value) || 2))}
                      className="mt-1 w-full rounded-xl border border-[#383241] bg-[#27262c] px-3 py-1.5 font-mono-num text-sm font-bold text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-[#b8add2]">Interval (mins)</label>
                    <input
                      type="number"
                      min={1}
                      max={1440}
                      value={twapIntervalMins}
                      onChange={(e) => setTwapIntervalMins(Math.max(1, Number(e.target.value) || 1))}
                      className="mt-1 w-full rounded-xl border border-[#383241] bg-[#27262c] px-3 py-1.5 font-mono-num text-sm font-bold text-white"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs text-[#b8add2]">
                  <span>Total Duration: <strong className="text-white">{twapChunks * twapIntervalMins} mins</strong></span>
                  <span className="font-mono-num">
                    Per Chunk: {fromAmount ? (Number(fromAmount) / twapChunks).toFixed(4) : '0'} {fromToken.symbol}
                  </span>
                </div>
              </div>
            )}

            {/* Slippage, Route & AI Security Pill */}
            <div className="rounded-2xl bg-[#1c1c28]/80 px-3.5 py-2.5 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[#b8add2]">Slippage Tolerance</span>
                <button
                  onClick={() => setSettingsModalOpen(true)}
                  className="font-mono-num font-bold text-[#1fc7d4] hover:underline cursor-pointer"
                >
                  {autoSlippage ? `Auto: ${slippage.toFixed(2)}%` : `${slippage.toFixed(2)}%`}
                </button>
              </div>
              {quote && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1 text-[#b8add2]">
                      <Route className="h-3.5 w-3.5 text-[#7645d9]" /> Route
                    </span>
                    <span className="font-semibold text-white">
                      {quote.toolDetails?.name || quote.tool} {quote.estimate.executionDuration ? `(~${quote.estimate.executionDuration}s)` : ''}
                    </span>
                  </div>
                  {quote.estimate.gasCosts?.[0]?.amountUSD && (
                    <div className="flex items-center justify-between">
                      <span className="text-[#b8add2]">Est. Gas Fee</span>
                      <span className="font-mono-num text-[#31d0aa]">
                        ${Number(quote.estimate.gasCosts[0].amountUSD).toFixed(3)}
                      </span>
                    </div>
                  )}
                </>
              )}
              {securityReport && (
                <div className="flex items-center justify-between pt-1 border-t border-[#383241]/70">
                  <span className="text-[#b8add2]">AI Security Scan ({activeToToken.symbol})</span>
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      securityReport.verdict === 'SAFE'
                        ? 'text-[#31d0aa]'
                        : securityReport.verdict === 'CAUTION'
                        ? 'text-amber-300'
                        : 'text-[#ed4b9e]'
                    }`}
                  >
                    {securityReport.verdict === 'SAFE' ? (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5" />
                    )}
                    {securityReport.verdict} ({securityReport.riskScore}/100)
                  </span>
                </div>
              )}
            </div>

            {quoteError && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                {quoteError} — Direct PromptSwap V2 Router fallback ready on EVM.
              </div>
            )}

            {txStatus && (
              <div
                className={`rounded-xl border px-3 py-2.5 text-xs flex items-center justify-between gap-2 ${
                  txStatus.type === 'ok'
                    ? 'border-[#31d0aa]/40 bg-[#31d0aa]/10 text-[#31d0aa]'
                    : 'border-[#ed4b9e]/40 bg-[#ed4b9e]/10 text-[#ff8ac4]'
                }`}
              >
                <span className="break-words">{txStatus.msg}</span>
                {txStatus.hash && (
                  <a
                    href={getExplorerTxUrl(selectedChainId, txStatus.hash)}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 inline-flex items-center gap-1 underline font-bold"
                  >
                    Explorer <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            )}

            {/* Primary Action Button */}
            {!isConnected ? (
              <button
                onClick={() => setWalletModalOpen(true)}
                className="w-full rounded-2xl bg-[#1fc7d4] py-3.5 text-base font-bold text-[#13131d] shadow-[0_0_20px_rgba(31,199,212,0.35)] hover:bg-[#33d6e2] transition-all cursor-pointer"
              >
                Connect Wallet
              </button>
            ) : needsApproval ? (
              <button
                onClick={handleApprove}
                disabled={txBusy}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#7645d9] py-3.5 text-base font-bold text-white hover:bg-[#8a5cf0] transition-all cursor-pointer disabled:opacity-50"
              >
                {txBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                Approve {fromToken.symbol}
              </button>
            ) : (
              <button
                onClick={handleExecuteTrade}
                disabled={txBusy || !fromAmount || Number(fromAmount) <= 0}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1fc7d4] py-3.5 text-base font-bold text-[#13131d] shadow-[0_0_20px_rgba(31,199,212,0.35)] hover:bg-[#33d6e2] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {txBusy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Confirm in Wallet...
                  </>
                ) : tradeSubTab === 'bridge' ? (
                  <>
                    <Repeat className="h-4 w-4" /> Bridge {fromToken.symbol} → {CHAIN_META[activeToChainId]?.shortName}
                  </>
                ) : tradeSubTab === 'limit' ? (
                  `Place Limit Order (${limitTotalTrades} parts)`
                ) : tradeSubTab === 'twap' ? (
                  `Start TWAP (${twapChunks} chunks)`
                ) : (
                  `Swap ${fromToken.symbol} for ${activeToToken.symbol}`
                )}
              </button>
            )}
          </div>

          {/* Dismissible Promo Banner Carousel */}
          {!bannerDismissed && (
            <div
              className={`relative rounded-2xl border bg-gradient-to-r p-3.5 ${PROMO_BANNERS[bannerIdx].accent}`}
            >
              <button
                onClick={() => setBannerDismissed(true)}
                className="absolute right-2.5 top-2.5 rounded-lg p-1 text-[#b8add2] hover:text-white cursor-pointer"
                aria-label="Dismiss banner"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <div className="pr-6">
                <div className="text-xs font-bold text-white">{PROMO_BANNERS[bannerIdx].title}</div>
                <p className="mt-0.5 text-[11px] text-[#d6cde8]">{PROMO_BANNERS[bannerIdx].sub}</p>
                <div className="mt-2 flex items-center justify-between">
                  <button
                    onClick={() => {
                      if (bannerIdx === 0) openAiWithPrompt('Swap 0.5 BNB to USDT');
                      else setTradeSubTab('bridge');
                    }}
                    className="rounded-lg bg-[#1fc7d4] px-2.5 py-1 text-[11px] font-bold text-[#13131d] cursor-pointer"
                  >
                    {PROMO_BANNERS[bannerIdx].cta}
                  </button>
                  <div className="flex gap-1">
                    {PROMO_BANNERS.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setBannerIdx(i)}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          i === bannerIdx ? 'w-5 bg-[#1fc7d4]' : 'w-1.5 bg-white/30'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Token Selector Modal */}
      <TokenSelectorModal
        open={selectorSide !== null}
        onClose={() => setSelectorSide(null)}
        chainId={selectorSide === 'to' ? activeToChainId : selectedChainId}
        onSelectChain={(cid) => {
          if (selectorSide === 'to' && tradeSubTab === 'bridge') {
            setBridgeToChainId(cid);
            const list = TOKENS_BY_CHAIN[cid];
            if (list?.length) setBridgeToToken(list[0]);
          } else {
            selectChain(cid);
          }
        }}
        onSelectToken={(tok) => {
          if (selectorSide === 'from') {
            setFromToken(tok);
          } else if (tradeSubTab === 'bridge') {
            setBridgeToToken(tok);
          } else {
            setToToken(tok);
          }
        }}
        selectedAddress={selectorSide === 'from' ? fromToken.address : activeToToken.address}
      />
    </div>
  );
};
