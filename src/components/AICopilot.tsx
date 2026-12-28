import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  Fuel,
  PieChart,
  Send,
  Loader2,
  ExternalLink,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { useAccount, useSendTransaction, useWriteContract, useSwitchChain } from 'wagmi';
import { createPublicClient, http, formatGwei, parseUnits, formatUnits, isAddress } from 'viem';
import {
  CHAIN_META,
  EVM_CHAINS,
  EVM_CHAIN_IDS,
  POPULAR_SPENDERS,
  TOKENS_BY_CHAIN,
  shortAddress,
  type TokenInfo,
} from '../config/chains';
import { ERC20_ABI } from '../config/abis';
import {
  fetchGoPlusSecurity,
  fetchLifiQuote,
  formatUsd,
  getExplorerTxUrl,
  type GoPlusSecurityReport,
  type LifiQuoteResult,
} from '../services/api';
import { useApp } from '../context/AppContext';

type AiTab = 'prompt' | 'security' | 'approvals' | 'gas' | 'yield';

interface ParsedIntent {
  kind: 'swap' | 'bridge' | 'send' | 'pools' | 'unknown';
  amount?: string;
  fromToken?: TokenInfo;
  toToken?: TokenInfo;
  fromChainId?: number;
  toChainId?: number;
  recipient?: string;
  poolFilter?: string;
  explanation: string;
}

const CHAIN_KEYWORDS: Record<string, number> = {
  bnb: 56,
  bsc: 56,
  binance: 56,
  ethereum: 1,
  eth: 1,
  arbitrum: 42161,
  arb: 42161,
  base: 8453,
  zksync: 324,
  linea: 59144,
  opbnb: 204,
  polygon: 1101,
};

function findTokenBySymbol(chainId: number, sym: string): TokenInfo | undefined {
  const list = TOKENS_BY_CHAIN[chainId] || [];
  return list.find((t) => t.symbol.toLowerCase() === sym.toLowerCase());
}

export const AICopilot: React.FC = () => {
  const {
    aiDrawerOpen,
    setAiDrawerOpen,
    aiInitialPrompt,
    selectedChainId,
    selectChain,
    setFromToken,
    setToToken,
    setFromAmount,
    setMainTab,
    setTradeSubTab,
    pools,
    setWalletModalOpen,
    addTxRecord,
  } = useApp();

  const { address, isConnected, chainId: walletChainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { sendTransactionAsync } = useSendTransaction();
  const { writeContractAsync } = useWriteContract();

  const [tab, setTab] = useState<AiTab>('prompt');

  // 1. Prompt-to-Action state
  const [promptInput, setPromptInput] = useState('');
  const [intent, setIntent] = useState<ParsedIntent | null>(null);
  const [intentQuote, setIntentQuote] = useState<LifiQuoteResult | null>(null);
  const [intentSecurity, setIntentSecurity] = useState<GoPlusSecurityReport | null>(null);
  const [intentBusy, setIntentBusy] = useState(false);
  const [execMsg, setExecMsg] = useState<{ ok: boolean; text: string; hash?: string } | null>(null);

  // 2. Security Scanner state
  const [scanChain, setScanChain] = useState<number>(56);
  const [scanAddr, setScanAddr] = useState('0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82');
  const [scanResult, setScanResult] = useState<GoPlusSecurityReport | null>(null);
  const [scanLoading, setScanLoading] = useState(false);

  // 3. Approval Guardian state
  const [approvals, setApprovals] = useState<
    { chainId: number; token: TokenInfo; spenderName: string; spender: `0x${string}`; allowance: bigint; unlimited: boolean }[]
  >([]);
  const [approvalsLoading, setApprovalsLoading] = useState(false);
  const [revokingKey, setRevokingKey] = useState<string | null>(null);

  // 4. Live Gas & MEV state
  const [gasRows, setGasRows] = useState<{ chainId: number; name: string; gwei: number; tip: string }[]>([]);
  const [gasLoading, setGasLoading] = useState(false);

  // 5. Impermanent Loss Simulator state
  const [ilPriceChange, setIlPriceChange] = useState(50); // +50%

  useEffect(() => {
    if (aiDrawerOpen && aiInitialPrompt) {
      setTab('prompt');
      setPromptInput(aiInitialPrompt);
      runIntentParser(aiInitialPrompt);
    }
  }, [aiDrawerOpen, aiInitialPrompt]);

  const runIntentParser = async (raw: string) => {
    const q = raw.trim();
    if (!q) return;
    setIntentBusy(true);
    setIntentQuote(null);
    setIntentSecurity(null);
    setExecMsg(null);

    const lower = q.toLowerCase();

    // Detect pools query
    if (lower.includes('pool') || lower.includes('yield') || lower.includes('apr') || lower.includes('farm')) {
      const symMatch = q.match(/(USDT|USDC|BNB|WBNB|ETH|WETH|BTCB|PROMPT|ARB)/i);
      setIntent({
        kind: 'pools',
        poolFilter: symMatch ? symMatch[1].toUpperCase() : '',
        explanation: `Found top live mainnet pools${symMatch ? ` containing ${symMatch[1].toUpperCase()}` : ''} ranked by APR & TVL.`,
      });
      setIntentBusy(false);
      return;
    }

    // Detect send / withdraw intent
    const sendMatch = q.match(/(?:send|withdraw|transfer)s+([d.]+)s+([a-zA-Z0-9]+)s+(?:tos+)?(0x[a-fA-F0-9]{40})/i);
    if (sendMatch) {
      const amount = sendMatch[1];
      const sym = sendMatch[2];
      const recipient = sendMatch[3];
      const tok = findTokenBySymbol(selectedChainId, sym) || TOKENS_BY_CHAIN[selectedChainId]?.[0];
      setIntent({
        kind: 'send',
        amount,
        fromToken: tok,
        fromChainId: selectedChainId,
        recipient,
        explanation: `Prepared mainnet transfer of ${amount} ${tok?.symbol || sym} to ${shortAddress(recipient, 6)} on ${CHAIN_META[selectedChainId]?.shortName}.`,
      });
      setIntentBusy(false);
      return;
    }

    // Detect bridge intent: "Bridge 100 USDC from Arbitrum to Base"
    const bridgeMatch = q.match(
      /bridges+([d.]+)s+([a-zA-Z0-9]+)(?:s+froms+([a-zA-Z0-9]+))?s+tos+([a-zA-Z0-9]+)/i
    );
    if (bridgeMatch) {
      const amount = bridgeMatch[1];
      const sym = bridgeMatch[2];
      const fromChainId = bridgeMatch[3] ? CHAIN_KEYWORDS[bridgeMatch[3].toLowerCase()] || selectedChainId : selectedChainId;
      const toChainId = CHAIN_KEYWORDS[bridgeMatch[4].toLowerCase()] || 8453;
      const fromTok = findTokenBySymbol(fromChainId, sym) || TOKENS_BY_CHAIN[fromChainId][0];
      const toTok = findTokenBySymbol(toChainId, sym) || TOKENS_BY_CHAIN[toChainId][0];

      setIntent({
        kind: 'bridge',
        amount,
        fromToken: fromTok,
        toToken: toTok,
        fromChainId,
        toChainId,
        explanation: `Cross-chain bridge of ${amount} ${fromTok.symbol} from ${CHAIN_META[fromChainId]?.shortName} → ${CHAIN_META[toChainId]?.shortName}.`,
      });

      try {
        const rawAmt = parseUnits(amount, fromTok.decimals).toString();
        const quote = await fetchLifiQuote({
          fromChain: fromChainId,
          toChain: toChainId,
          fromToken: fromTok.address,
          toToken: toTok.address,
          fromAmount: rawAmt,
          fromAddress: address || '0x000000000000000000000000000000000000dEaD',
        });
        setIntentQuote(quote);
      } catch {
        // quote optional
      }
      setIntentBusy(false);
      return;
    }

    // Detect swap intent: "Swap 0.5 BNB to USDT"
    const swapMatch = q.match(/(?:swap|buy|sell|convert|trade)s+([d.]+)s+([a-zA-Z0-9]+)s+(?:to|for|into)s+([a-zA-Z0-9]+)/i);
    if (swapMatch) {
      const amount = swapMatch[1];
      const fromSym = swapMatch[2];
      const toSym = swapMatch[3];
      // Find chain containing both tokens, preferring selectedChainId
      let targetChain = selectedChainId;
      if (!findTokenBySymbol(targetChain, fromSym)) {
        for (const cid of EVM_CHAIN_IDS) {
          if (findTokenBySymbol(cid, fromSym) && findTokenBySymbol(cid, toSym)) {
            targetChain = cid;
            break;
          }
        }
      }
      const fromTok = findTokenBySymbol(targetChain, fromSym) || TOKENS_BY_CHAIN[targetChain][0];
      const toTok = findTokenBySymbol(targetChain, toSym) || TOKENS_BY_CHAIN[targetChain][1];

      setIntent({
        kind: 'swap',
        amount,
        fromToken: fromTok,
        toToken: toTok,
        fromChainId: targetChain,
        toChainId: targetChain,
        explanation: `Mainnet swap of ${amount} ${fromTok.symbol} → ${toTok.symbol} on ${CHAIN_META[targetChain]?.shortName} with live GoPlus AI security screening.`,
      });

      try {
        const rawAmt = parseUnits(amount, fromTok.decimals).toString();
        const [quote, sec] = await Promise.all([
          fetchLifiQuote({
            fromChain: targetChain,
            toChain: targetChain,
            fromToken: fromTok.address,
            toToken: toTok.address,
            fromAmount: rawAmt,
            fromAddress: address || '0x000000000000000000000000000000000000dEaD',
          }).catch(() => null),
          fetchGoPlusSecurity(targetChain, toTok.address).catch(() => null),
        ]);
        setIntentQuote(quote);
        setIntentSecurity(sec);
      } catch {
        // ignore
      }
      setIntentBusy(false);
      return;
    }

    setIntent({
      kind: 'unknown',
      explanation:
        'Try commands like "Swap 0.5 BNB to USDT", "Bridge 100 USDC from Arbitrum to Base", "Send 0.02 ETH to 0x...", or "Show best USDT pools".',
    });
    setIntentBusy(false);
  };

  const handleExecuteIntent = async () => {
    if (!intent) return;
    if (!isConnected || !address) {
      setWalletModalOpen(true);
      return;
    }
    setExecMsg(null);
    try {
      if (intent.kind === 'send' && intent.recipient && intent.amount && intent.fromToken) {
        const cid = intent.fromChainId || selectedChainId;
        if (walletChainId !== cid && switchChainAsync) await switchChainAsync({ chainId: cid });
        const rawAmt = parseUnits(intent.amount, intent.fromToken.decimals);
        const hash = intent.fromToken.isNative
          ? await sendTransactionAsync({ to: intent.recipient as `0x${string}`, value: rawAmt, chainId: cid })
          : await writeContractAsync({
              address: intent.fromToken.address as `0x${string}`,
              abi: ERC20_ABI,
              functionName: 'transfer',
              args: [intent.recipient as `0x${string}`, rawAmt],
              chainId: cid,
            });
        addTxRecord({
          type: 'withdraw',
          summary: `AI Transfer ${intent.amount} ${intent.fromToken.symbol} → ${shortAddress(intent.recipient)}`,
          chainId: cid,
          txHash: hash,
          status: 'confirmed',
        });
        setExecMsg({ ok: true, text: 'Transfer broadcast on mainnet!', hash });
        return;
      }

      if ((intent.kind === 'swap' || intent.kind === 'bridge') && intentQuote?.transactionRequest) {
        const cid = intent.fromChainId || selectedChainId;
        if (walletChainId !== cid && switchChainAsync) await switchChainAsync({ chainId: cid });
        const tx = intentQuote.transactionRequest;
        const hash = await sendTransactionAsync({
          to: tx.to,
          data: tx.data,
          value: tx.value ? BigInt(tx.value) : 0n,
          chainId: cid,
        });
        addTxRecord({
          type: intent.kind,
          summary: `AI ${intent.kind === 'bridge' ? 'Bridge' : 'Swap'} ${intent.amount} ${intent.fromToken?.symbol} → ${intent.toToken?.symbol}`,
          chainId: cid,
          txHash: hash,
          status: 'confirmed',
        });
        setExecMsg({ ok: true, text: 'Transaction signed & broadcast!', hash });
      }
    } catch (e: any) {
      setExecMsg({ ok: false, text: e?.shortMessage || e?.message || 'Execution failed' });
    }
  };

  const handleLoadIntoTrade = () => {
    if (!intent) return;
    if (intent.fromChainId) selectChain(intent.fromChainId);
    if (intent.fromToken) setFromToken(intent.fromToken);
    if (intent.toToken) setToToken(intent.toToken);
    if (intent.amount) setFromAmount(intent.amount);
    setMainTab('trade');
    setTradeSubTab(intent.kind === 'bridge' ? 'bridge' : 'swap');
    setAiDrawerOpen(false);
  };

  // Run Security Scan
  const runSecurityScan = async () => {
    if (!isAddress(scanAddr.trim())) return;
    setScanLoading(true);
    try {
      const rep = await fetchGoPlusSecurity(scanChain, scanAddr.trim());
      setScanResult(rep);
    } finally {
      setScanLoading(false);
    }
  };

  // Scan Live On-Chain Approvals
  const scanApprovals = async () => {
    if (!address) return;
    setApprovalsLoading(true);
    try {
      const found: typeof approvals = [];
      const chain = EVM_CHAINS.find((c) => c.id === selectedChainId) || EVM_CHAINS[0];
      const meta = CHAIN_META[chain.id];
      const spenders = POPULAR_SPENDERS[chain.id] || [];
      const tokens = (TOKENS_BY_CHAIN[chain.id] || []).filter((t) => !t.isNative);
      const client = createPublicClient({ chain, transport: http(meta.rpcUrl) });

      await Promise.all(
        tokens.flatMap((tok) =>
          spenders.map(async (sp) => {
            try {
              const alw = (await client.readContract({
                address: tok.address as `0x${string}`,
                abi: ERC20_ABI,
                functionName: 'allowance',
                args: [address, sp.address],
              })) as bigint;
              if (alw > 0n) {
                found.push({
                  chainId: chain.id,
                  token: tok,
                  spenderName: sp.name,
                  spender: sp.address,
                  allowance: alw,
                  unlimited: alw > 10n ** 30n,
                });
              }
            } catch {
              // ignore
            }
          })
        )
      );
      setApprovals(found);
    } finally {
      setApprovalsLoading(false);
    }
  };

  const handleRevoke = async (item: (typeof approvals)[number]) => {
    const key = `${item.token.address}-${item.spender}`;
    setRevokingKey(key);
    try {
      if (walletChainId !== item.chainId && switchChainAsync) {
        await switchChainAsync({ chainId: item.chainId });
      }
      const hash = await writeContractAsync({
        address: item.token.address as `0x${string}`,
        abi: ERC20_ABI,
        functionName: 'approve',
        args: [item.spender, 0n],
        chainId: item.chainId,
      });
      addTxRecord({
        type: 'revoke',
        summary: `Revoked ${item.token.symbol} approval for ${item.spenderName}`,
        chainId: item.chainId,
        txHash: hash,
        status: 'confirmed',
      });
      setApprovals((prev) => prev.filter((x) => `${x.token.address}-${x.spender}` !== key));
    } finally {
      setRevokingKey(null);
    }
  };

  // Load Live Gas across all 8 EVM chains
  const loadGasPrices = async () => {
    setGasLoading(true);
    try {
      const rows = await Promise.all(
        EVM_CHAINS.map(async (chain) => {
          const meta = CHAIN_META[chain.id];
          try {
            const client = createPublicClient({ chain, transport: http(meta.rpcUrl) });
            const gp = await client.getGasPrice();
            const gwei = Number(formatGwei(gp));
            const tip =
              gwei < 0.2
                ? 'Ultra-low L2/L1 gas — 0.3% slippage optimal'
                : gwei < 5
                ? 'Normal congestion — 0.5% slippage + MEV protection'
                : 'Elevated gas — use private RPC / limit order';
            return { chainId: chain.id, name: meta.shortName, gwei, tip };
          } catch {
            return { chainId: chain.id, name: meta.shortName, gwei: 0, tip: 'RPC timeout' };
          }
        })
      );
      setGasRows(rows);
    } finally {
      setGasLoading(false);
    }
  };

  useEffect(() => {
    if (!aiDrawerOpen) return;
    if (tab === 'gas' && gasRows.length === 0) loadGasPrices();
    if (tab === 'approvals' && isConnected) scanApprovals();
  }, [aiDrawerOpen, tab, isConnected]);

  if (!aiDrawerOpen) return null;

  // Impermanent Loss formula: 2*sqrt(k)/(1+k) - 1
  const k = Math.max(0.05, 1 + ilPriceChange / 100);
  const ilPct = ((2 * Math.sqrt(k)) / (1 + k) - 1) * 100;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[#383241] bg-[#1c1c28] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#383241] bg-[#13131d] px-5 py-4">
          <div className="flex items-center gap-3">
            <img src="/brand/emblem.png" alt="PromptSwap AI" className="h-10 w-10 rounded-xl border border-[#1fc7d4]/50" />
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-base font-bold text-white">PromptSwap 2027 AI Copilot</h2>
                <span className="rounded-md bg-[#7ef757]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#7ef757]">LIVE</span>
              </div>
              <p className="text-[11px] text-[#b8add2]">Intent Execution • GoPlus Security • Approval Guardian • MEV</p>
            </div>
          </div>
          <button
            onClick={() => setAiDrawerOpen(false)}
            className="rounded-xl p-1.5 text-[#b8add2] hover:bg-[#27262c] hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* AI Feature Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-[#383241] bg-[#22212b] px-3 py-2">
          {(
            [
              { id: 'prompt', label: 'Prompt Action', icon: Sparkles },
              { id: 'security', label: 'Rug Scan', icon: ShieldCheck },
              { id: 'approvals', label: 'Revoker', icon: KeyRound },
              { id: 'gas', label: 'Gas & MEV', icon: Fuel },
              { id: 'yield', label: 'Yield & IL', icon: PieChart },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  tab === t.id ? 'bg-[#1fc7d4] text-[#13131d]' : 'text-[#b8add2] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* TAB 1: PROMPT-TO-ACTION */}
          {tab === 'prompt' && (
            <div className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runIntentParser(promptInput);
                }}
                className="flex gap-2"
              >
                <input
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  placeholder="e.g. Swap 0.5 BNB to USDT"
                  className="flex-1 rounded-2xl border border-[#383241] bg-[#27262c] px-4 py-3 text-sm text-white placeholder-[#7a6eaa] focus:border-[#1fc7d4] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={intentBusy}
                  className="flex items-center justify-center rounded-2xl bg-[#1fc7d4] px-4 text-[#13131d] font-bold hover:bg-[#33d6e2] cursor-pointer"
                >
                  {intentBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </button>
              </form>

              {/* Quick Suggestion Chips */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Swap 0.5 BNB to USDT',
                  'Bridge 100 USDC from Arbitrum to Base',
                  'Show best USDT pools',
                  'Swap 0.1 ETH to USDC',
                ].map((sample) => (
                  <button
                    key={sample}
                    onClick={() => {
                      setPromptInput(sample);
                      runIntentParser(sample);
                    }}
                    className="rounded-xl border border-[#383241] bg-[#27262c] px-2.5 py-1.5 text-[11px] font-semibold text-[#b8add2] hover:border-[#1fc7d4] hover:text-white cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>

              {intent && (
                <div className="rounded-3xl border border-[#1fc7d4]/40 bg-[#27262c] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1fc7d4]">
                    <Sparkles className="h-4 w-4 text-[#7ef757]" /> AI Intent Plan
                  </div>
                  <p className="text-sm text-white">{intent.explanation}</p>

                  {intentQuote && intent.toToken && (
                    <div className="rounded-2xl bg-[#1c1c28] p-3 text-xs space-y-1.5 font-mono-num">
                      <div className="flex justify-between">
                        <span className="text-[#b8add2]">Live Quote Output</span>
                        <span className="font-bold text-[#31d0aa]">
                          {Number(formatUnits(BigInt(intentQuote.estimate.toAmount), intent.toToken.decimals)).toFixed(4)}{' '}
                          {intent.toToken.symbol}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#b8add2]">Route</span>
                        <span className="text-white">{intentQuote.toolDetails?.name || intentQuote.tool}</span>
                      </div>
                    </div>
                  )}

                  {intentSecurity && (
                    <div
                      className={`rounded-2xl p-3 text-xs flex items-start gap-2 ${
                        intentSecurity.verdict === 'SAFE'
                          ? 'bg-[#31d0aa]/15 text-[#31d0aa]'
                          : 'bg-[#ed4b9e]/15 text-[#ed4b9e]'
                      }`}
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
                      <div>
                        <strong>GoPlus Security: {intentSecurity.verdict} ({intentSecurity.riskScore}/100)</strong>
                        <p className="opacity-90 mt-0.5">{intentSecurity.summary}</p>
                      </div>
                    </div>
                  )}

                  {intent.kind === 'pools' && (
                    <div className="space-y-2">
                      {pools
                        .filter((p) => !intent.poolFilter || p.symbol.toUpperCase().includes(intent.poolFilter))
                        .slice(0, 4)
                        .map((p) => (
                          <div key={p.pool} className="flex items-center justify-between rounded-xl bg-[#1c1c28] px-3 py-2 text-xs">
                            <div>
                              <div className="font-bold text-white">{p.symbol}</div>
                              <div className="text-[#b8add2]">{p.chain} • TVL {formatUsd(p.tvlUsd)}</div>
                            </div>
                            <div className="font-mono-num font-bold text-[#31d0aa]">{p.apy.toFixed(1)}% APR</div>
                          </div>
                        ))}
                    </div>
                  )}

                  {(intent.kind === 'swap' || intent.kind === 'bridge' || intent.kind === 'send') && (
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={handleExecuteIntent}
                        className="flex-1 rounded-2xl bg-[#1fc7d4] py-2.5 text-xs font-bold text-[#13131d] hover:bg-[#33d6e2] cursor-pointer"
                      >
                        1-Click Execute Mainnet
                      </button>
                      {intent.kind !== 'send' && (
                        <button
                          onClick={handleLoadIntoTrade}
                          className="inline-flex items-center gap-1 rounded-2xl border border-[#383241] bg-[#1c1c28] px-3.5 py-2.5 text-xs font-bold text-white hover:border-[#1fc7d4] cursor-pointer"
                        >
                          Load Form <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                  {execMsg && (
                    <div
                      className={`rounded-xl px-3 py-2 text-xs flex items-center justify-between ${
                        execMsg.ok ? 'bg-[#31d0aa]/15 text-[#31d0aa]' : 'bg-[#ed4b9e]/15 text-[#ff8ac4]'
                      }`}
                    >
                      <span>{execMsg.text}</span>
                      {execMsg.hash && (
                        <a
                          href={getExplorerTxUrl(intent.fromChainId || selectedChainId, execMsg.hash)}
                          target="_blank"
                          rel="noreferrer"
                          className="underline font-bold inline-flex items-center gap-1"
                        >
                          Tx <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: AI SECURITY & HONEYPOT SCANNER */}
          {tab === 'security' && (
            <div className="space-y-3">
              <p className="text-xs text-[#b8add2]">
                Live GoPlus Security API scan for honeypots, buy/sell taxes, mintable supply, proxy upgrades, and hidden owners.
              </p>
              <div className="flex gap-2">
                <select
                  value={scanChain}
                  onChange={(e) => setScanChain(Number(e.target.value))}
                  className="rounded-2xl border border-[#383241] bg-[#27262c] px-3 py-2.5 text-xs font-bold text-white"
                >
                  {EVM_CHAIN_IDS.map((cid) => (
                    <option key={cid} value={cid}>
                      {CHAIN_META[cid].shortName}
                    </option>
                  ))}
                </select>
                <input
                  value={scanAddr}
                  onChange={(e) => setScanAddr(e.target.value)}
                  placeholder="0x contract address"
                  className="flex-1 rounded-2xl border border-[#383241] bg-[#27262c] px-3 py-2.5 font-mono-num text-xs text-white focus:border-[#1fc7d4] focus:outline-none"
                />
              </div>
              <button
                onClick={runSecurityScan}
                disabled={scanLoading}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1fc7d4] py-3 text-sm font-bold text-[#13131d] cursor-pointer"
              >
                {scanLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                Run Live AI Security Audit
              </button>

              {scanResult && (
                <div className="rounded-3xl border border-[#383241] bg-[#27262c] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-bold text-white">
                        {scanResult.tokenSymbol || 'Token'} {scanResult.tokenName ? `(${scanResult.tokenName})` : ''}
                      </div>
                      <div className="text-xs text-[#b8add2] font-mono-num">{shortAddress(scanResult.address, 6)}</div>
                    </div>
                    <div
                      className={`rounded-2xl px-3 py-1.5 text-xs font-bold ${
                        scanResult.verdict === 'SAFE'
                          ? 'bg-[#31d0aa]/20 text-[#31d0aa]'
                          : scanResult.verdict === 'CAUTION'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-[#ed4b9e]/20 text-[#ed4b9e]'
                      }`}
                    >
                      Risk {scanResult.riskScore}/100 • {scanResult.verdict}
                    </div>
                  </div>
                  <p className="text-xs text-[#d6cde8]">{scanResult.summary}</p>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono-num">
                    <div className="rounded-xl bg-[#1c1c28] p-2.5">
                      <span className="text-[#b8add2]">Honeypot:</span>{' '}
                      <strong className={scanResult.isHoneypot ? 'text-[#ed4b9e]' : 'text-[#31d0aa]'}>
                        {scanResult.isHoneypot ? 'YES' : 'NO'}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-[#1c1c28] p-2.5">
                      <span className="text-[#b8add2]">Buy / Sell Tax:</span>{' '}
                      <strong className="text-white">
                        {scanResult.buyTax.toFixed(1)}% / {scanResult.sellTax.toFixed(1)}%
                      </strong>
                    </div>
                    <div className="rounded-xl bg-[#1c1c28] p-2.5">
                      <span className="text-[#b8add2]">Mintable:</span>{' '}
                      <strong className={scanResult.isMintable ? 'text-amber-300' : 'text-[#31d0aa]'}>
                        {scanResult.isMintable ? 'YES' : 'NO'}
                      </strong>
                    </div>
                    <div className="rounded-xl bg-[#1c1c28] p-2.5">
                      <span className="text-[#b8add2]">Open Source:</span>{' '}
                      <strong className={scanResult.isOpenSource ? 'text-[#31d0aa]' : 'text-[#ed4b9e]'}>
                        {scanResult.isOpenSource ? 'YES' : 'NO'}
                      </strong>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: AI APPROVAL GUARDIAN & ONE-CLICK REVOKER */}
          {tab === 'approvals' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#b8add2]">
                  Live on-chain ERC-20 allowance scan on <strong className="text-white">{CHAIN_META[selectedChainId]?.shortName}</strong>.
                </p>
                <button
                  onClick={scanApprovals}
                  disabled={!isConnected || approvalsLoading}
                  className="rounded-xl bg-[#27262c] border border-[#383241] px-3 py-1.5 text-xs font-bold text-[#1fc7d4] cursor-pointer"
                >
                  Rescan
                </button>
              </div>

              {!isConnected ? (
                <div className="rounded-2xl border border-[#383241] bg-[#27262c] p-6 text-center space-y-2">
                  <p className="text-xs text-[#b8add2]">Connect your wallet to audit & revoke active router approvals.</p>
                  <button
                    onClick={() => setWalletModalOpen(true)}
                    className="rounded-xl bg-[#1fc7d4] px-4 py-2 text-xs font-bold text-[#13131d] cursor-pointer"
                  >
                    Connect Wallet
                  </button>
                </div>
              ) : approvalsLoading ? (
                <div className="p-6 text-center text-xs text-[#b8add2]">Reading on-chain allowances...</div>
              ) : approvals.length === 0 ? (
                <div className="rounded-2xl border border-[#31d0aa]/40 bg-[#31d0aa]/10 p-5 text-center space-y-1">
                  <CheckCircle2 className="mx-auto h-6 w-6 text-[#31d0aa]" />
                  <div className="text-sm font-bold text-white">Zero Active Risky Approvals Found</div>
                  <p className="text-xs text-[#b8add2]">Your tracked tokens on {CHAIN_META[selectedChainId]?.shortName} have clean 0 allowances.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {approvals.map((a) => {
                    const key = `${a.token.address}-${a.spender}`;
                    return (
                      <div key={key} className="flex items-center justify-between rounded-2xl border border-[#383241] bg-[#27262c] p-3.5">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-white">{a.token.symbol}</span>
                            {a.unlimited && (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-[#ed4b9e]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#ed4b9e]">
                                <ShieldAlert className="h-3 w-3" /> Unlimited
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#b8add2] mt-0.5">{a.spenderName}</div>
                        </div>
                        <button
                          onClick={() => handleRevoke(a)}
                          disabled={revokingKey === key}
                          className="rounded-xl bg-[#ed4b9e] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
                        >
                          {revokingKey === key ? 'Revoking...' : 'Revoke'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: AI GAS, SLIPPAGE & MEV OPTIMIZER */}
          {tab === 'gas' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#b8add2]">Live Mainnet RPC Gas Tracker (All 8 EVM Chains)</span>
                <button
                  onClick={loadGasPrices}
                  disabled={gasLoading}
                  className="text-xs font-bold text-[#1fc7d4] hover:underline cursor-pointer"
                >
                  {gasLoading ? 'Fetching...' : 'Refresh'}
                </button>
              </div>
              <div className="space-y-2">
                {gasRows.map((g) => (
                  <div key={g.chainId} className="rounded-2xl border border-[#383241] bg-[#27262c] p-3 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-bold text-white">{g.name}</div>
                      <div className="text-[11px] text-[#b8add2]">{g.tip}</div>
                    </div>
                    <div className="text-right font-mono-num">
                      <div className="text-sm font-bold text-[#31d0aa]">
                        {g.gwei < 0.01 ? g.gwei.toFixed(4) : g.gwei.toFixed(2)} Gwei
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: AI PORTFOLIO RISK & IMPERMANENT LOSS SIMULATOR */}
          {tab === 'yield' && (
            <div className="space-y-4">
              <div className="rounded-3xl border border-[#383241] bg-[#27262c] p-4 space-y-3">
                <div className="text-sm font-bold text-white">Interactive Impermanent Loss (IL) Simulator</div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#b8add2]">Asset Price Move</span>
                  <span className="font-mono-num font-bold text-[#1fc7d4]">
                    {ilPriceChange >= 0 ? '+' : ''}
                    {ilPriceChange}%
                  </span>
                </div>
                <input
                  type="range"
                  min={-80}
                  max={300}
                  value={ilPriceChange}
                  onChange={(e) => setIlPriceChange(Number(e.target.value))}
                  className="ps-slider"
                />
                <div className="flex items-center justify-between rounded-xl bg-[#1c1c28] px-3.5 py-2.5 text-xs">
                  <span className="text-[#b8add2]">Estimated Impermanent Loss vs HODL</span>
                  <span className="font-mono-num text-base font-bold text-[#ed4b9e]">{ilPct.toFixed(2)}%</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-[#b8add2]">
                  Top AI-Matched Yield Pools
                </div>
                {pools.slice(0, 4).map((p) => (
                  <div key={p.pool} className="flex items-center justify-between rounded-2xl border border-[#383241] bg-[#27262c] px-3.5 py-3">
                    <div>
                      <div className="text-sm font-bold text-white">{p.symbol}</div>
                      <div className="text-xs text-[#b8add2]">{p.chain} • TVL {formatUsd(p.tvlUsd)}</div>
                    </div>
                    <div className="font-mono-num text-sm font-bold text-[#31d0aa]">{p.apy.toFixed(1)}% APR</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
