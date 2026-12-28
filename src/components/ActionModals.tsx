import React, { useState } from 'react';
import { X, Copy, Check, Search, ExternalLink, Loader2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useAccount, useSendTransaction, useWriteContract, useSwitchChain } from 'wagmi';
import { isAddress, parseUnits } from 'viem';
import {
  ALL_CHAIN_IDS,
  CHAIN_META,
  NATIVE_ADDRESS,
  TOKENS_BY_CHAIN,
  SOLANA_CHAIN_ID,
} from '../config/chains';
import { ERC20_ABI, PANCAKE_V2_ROUTER_ABI } from '../config/abis';
import { formatUsd, getExplorerTxUrl } from '../services/api';
import { useApp } from '../context/AppContext';

export const ActionModals: React.FC = () => {
  const {
    searchModalOpen,
    setSearchModalOpen,
    settingsModalOpen,
    setSettingsModalOpen,
    depositModalOpen,
    setDepositModalOpen,
    withdrawModalOpen,
    setWithdrawModalOpen,
    liquidityModalMode,
    setLiquidityModalMode,
    selectedPoolForLiquidity,
    slippage,
    setSlippage,
    autoSlippage,
    setAutoSlippage,
    selectedChainId,
    selectChain,
    setFromToken,
    setMainTab,
    pools,
    solanaAddress,
    addTxRecord,
    setWalletModalOpen,
  } = useApp();

  const { address, isConnected, chainId: walletChainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const { sendTransactionAsync } = useSendTransaction();
  const { writeContractAsync } = useWriteContract();

  const [globalQuery, setGlobalQuery] = useState('');
  const [copied, setCopied] = useState(false);

  // Withdraw state
  const [sendChainId, setSendChainId] = useState<number>(selectedChainId !== SOLANA_CHAIN_ID ? selectedChainId : 56);
  const [sendTokenIdx, setSendTokenIdx] = useState(0);
  const [sendTo, setSendTo] = useState('');
  const [sendAmount, setSendAmount] = useState('');
  const [sendBusy, setSendBusy] = useState(false);
  const [sendResult, setSendResult] = useState<{ ok: boolean; msg: string; hash?: string } | null>(null);

  // Liquidity state
  const [lpChainId, setLpChainId] = useState<number>(selectedChainId !== SOLANA_CHAIN_ID ? selectedChainId : 56);
  const [lpAmountA, setLpAmountA] = useState('0.1');
  const [lpAmountB, setLpAmountB] = useState('60');
  const [lpBusy, setLpBusy] = useState(false);
  const [lpMsg, setLpMsg] = useState<{ ok: boolean; msg: string; hash?: string } | null>(null);

  const sendTokens = TOKENS_BY_CHAIN[sendChainId] || TOKENS_BY_CHAIN[56];
  const selectedSendToken = sendTokens[sendTokenIdx] || sendTokens[0];

  const handleWithdraw = async () => {
    if (!isConnected || !address) {
      setWalletModalOpen(true);
      return;
    }
    if (!isAddress(sendTo.trim()) || !sendAmount || Number(sendAmount) <= 0) {
      setSendResult({ ok: false, msg: 'Enter a valid 0x recipient address and amount.' });
      return;
    }
    setSendBusy(true);
    setSendResult(null);
    try {
      if (walletChainId !== sendChainId && switchChainAsync) {
        await switchChainAsync({ chainId: sendChainId });
      }
      const raw = parseUnits(sendAmount, selectedSendToken.decimals);
      const isNative = selectedSendToken.isNative || selectedSendToken.address.toLowerCase() === NATIVE_ADDRESS;
      const hash = isNative
        ? await sendTransactionAsync({
            to: sendTo.trim() as `0x${string}`,
            value: raw,
            chainId: sendChainId,
          })
        : await writeContractAsync({
            address: selectedSendToken.address as `0x${string}`,
            abi: ERC20_ABI,
            functionName: 'transfer',
            args: [sendTo.trim() as `0x${string}`, raw],
            chainId: sendChainId,
          });
      addTxRecord({
        type: 'withdraw',
        summary: `Sent ${sendAmount} ${selectedSendToken.symbol} to ${sendTo.slice(0, 8)}...`,
        chainId: sendChainId,
        txHash: hash,
        status: 'confirmed',
      });
      setSendResult({ ok: true, msg: 'Mainnet withdrawal sent!', hash });
      setSendAmount('');
    } catch (e: any) {
      setSendResult({ ok: false, msg: e?.shortMessage || e?.message || 'Withdrawal rejected' });
    } finally {
      setSendBusy(false);
    }
  };

  const handleAddLiquidity = async () => {
    if (!isConnected || !address) {
      setWalletModalOpen(true);
      return;
    }
    const router = CHAIN_META[lpChainId]?.pancakeV2Router;
    const tokens = TOKENS_BY_CHAIN[lpChainId] || [];
    const tokenB = tokens[1];
    if (!router || !tokenB) {
      setLpMsg({ ok: false, msg: 'Direct V2 Router liquidity available on BNB Chain, Ethereum, Arbitrum, and Base.' });
      return;
    }
    setLpBusy(true);
    setLpMsg(null);
    try {
      if (walletChainId !== lpChainId && switchChainAsync) {
        await switchChainAsync({ chainId: lpChainId });
      }
      const amtEth = parseUnits(lpAmountA || '0', 18);
      const amtTok = parseUnits(lpAmountB || '0', tokenB.decimals);
      const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200);
      const hash = await writeContractAsync({
        address: router,
        abi: PANCAKE_V2_ROUTER_ABI,
        functionName: 'addLiquidityETH',
        args: [tokenB.address as `0x${string}`, amtTok, 0n, 0n, address, deadline],
        value: amtEth,
        chainId: lpChainId,
      });
      addTxRecord({
        type: 'liquidity',
        summary: `Added LP: ${lpAmountA} ${CHAIN_META[lpChainId].symbol} + ${lpAmountB} ${tokenB.symbol}`,
        chainId: lpChainId,
        txHash: hash,
        status: 'confirmed',
      });
      setLpMsg({ ok: true, msg: 'Liquidity added on mainnet!', hash });
    } catch (e: any) {
      setLpMsg({ ok: false, msg: e?.shortMessage || e?.message || 'Liquidity transaction rejected (ensure token approved first)' });
    } finally {
      setLpBusy(false);
    }
  };

  const allTokens = Object.values(TOKENS_BY_CHAIN).flat();
  const matchedTokens = globalQuery.trim()
    ? allTokens
        .filter(
          (t) =>
            t.symbol.toLowerCase().includes(globalQuery.toLowerCase()) ||
            t.name.toLowerCase().includes(globalQuery.toLowerCase())
        )
        .slice(0, 6)
    : allTokens.slice(0, 6);

  const matchedPools = globalQuery.trim()
    ? pools.filter((p) => p.symbol.toLowerCase().includes(globalQuery.toLowerCase())).slice(0, 4)
    : pools.slice(0, 4);

  return (
    <>
      {/* GLOBAL SEARCH MODAL */}
      {searchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 p-4 pt-16 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-[#383241] bg-[#27262c] p-4 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 border-b border-[#383241] pb-3">
              <Search className="h-5 w-5 text-[#1fc7d4]" />
              <input
                autoFocus
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search tokens, chains, or PromptSwap pools..."
                className="flex-1 bg-transparent text-sm text-white placeholder-[#7a6eaa] focus:outline-none"
              />
              <button onClick={() => setSearchModalOpen(false)} className="text-[#b8add2] hover:text-white cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto">
              <div className="text-[11px] font-bold uppercase text-[#b8add2]">Tokens</div>
              {matchedTokens.map((t) => (
                <button
                  key={`gs-${t.chainId}-${t.address}`}
                  onClick={() => {
                    selectChain(t.chainId);
                    setFromToken(t);
                    setMainTab('trade');
                    setSearchModalOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-2xl px-3 py-2 hover:bg-[#313038] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <img src={t.logoURI} alt={t.symbol} className="h-7 w-7 rounded-full" />
                    <div className="text-left">
                      <div className="text-sm font-bold text-white">{t.symbol}</div>
                      <div className="text-xs text-[#b8add2]">{t.name}</div>
                    </div>
                  </div>
                  <span className="rounded-lg bg-[#1c1c28] px-2 py-0.5 text-[10px] font-bold text-[#1fc7d4]">
                    {CHAIN_META[t.chainId]?.shortName}
                  </span>
                </button>
              ))}

              <div className="text-[11px] font-bold uppercase text-[#b8add2] pt-2">Pools</div>
              {matchedPools.map((p) => (
                <button
                  key={`gp-${p.pool}`}
                  onClick={() => {
                    setMainTab('earn');
                    setSearchModalOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-2xl px-3 py-2 hover:bg-[#313038] cursor-pointer"
                >
                  <div className="text-left">
                    <div className="text-sm font-bold text-white">{p.symbol}</div>
                    <div className="text-xs text-[#b8add2]">{p.chain} • TVL {formatUsd(p.tvlUsd)}</div>
                  </div>
                  <span className="font-mono-num text-xs font-bold text-[#31d0aa]">{p.apy.toFixed(1)}% APR</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {settingsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-[#383241] bg-[#27262c] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Swap & Gas Settings</h3>
              <button onClick={() => setSettingsModalOpen(false)} className="text-[#b8add2] hover:text-white cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#b8add2]">Slippage Tolerance</span>
                <button
                  onClick={() => {
                    setAutoSlippage(true);
                    setSlippage(0.5);
                  }}
                  className={`rounded-lg px-2 py-0.5 font-bold cursor-pointer ${
                    autoSlippage ? 'bg-[#1fc7d4] text-[#13131d]' : 'bg-[#1c1c28] text-[#b8add2]'
                  }`}
                >
                  Auto
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {[0.1, 0.5, 1.0].map((v) => (
                  <button
                    key={v}
                    onClick={() => {
                      setAutoSlippage(false);
                      setSlippage(v);
                    }}
                    className={`rounded-xl py-2 text-xs font-bold cursor-pointer ${
                      !autoSlippage && slippage === v ? 'bg-[#7645d9] text-white' : 'bg-[#1c1c28] text-[#b8add2]'
                    }`}
                  >
                    {v}%
                  </button>
                ))}
                <input
                  type="number"
                  step="0.1"
                  min="0.05"
                  max="50"
                  value={slippage}
                  onChange={(e) => {
                    setAutoSlippage(false);
                    setSlippage(Math.max(0.05, Math.min(50, Number(e.target.value) || 0.5)));
                  }}
                  className="rounded-xl border border-[#383241] bg-[#1c1c28] px-2 text-center font-mono-num text-xs font-bold text-white"
                />
              </div>
            </div>
            <button
              onClick={() => setSettingsModalOpen(false)}
              className="w-full rounded-2xl bg-[#1fc7d4] py-2.5 text-sm font-bold text-[#13131d] cursor-pointer"
            >
              Save Settings
            </button>
          </div>
        </div>
      )}

      {/* DEPOSIT (RECEIVE) MODAL */}
      {depositModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-[#383241] bg-[#27262c] p-5 shadow-2xl space-y-4 text-center">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Deposit / Receive</h3>
              <button onClick={() => setDepositModalOpen(false)} className="text-[#b8add2] hover:text-white cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-[#b8add2]">
              Send mainnet tokens on {CHAIN_META[selectedChainId]?.name} to your self-custodial address below.
            </p>
            <div className="mx-auto w-fit rounded-2xl bg-white p-3">
              <QRCodeSVG
                value={(selectedChainId === SOLANA_CHAIN_ID ? solanaAddress : address) || 'Connect Wallet'}
                size={168}
              />
            </div>
            <div className="rounded-2xl border border-[#383241] bg-[#1c1c28] p-3 font-mono-num text-xs break-all text-white">
              {(selectedChainId === SOLANA_CHAIN_ID ? solanaAddress : address) || 'No wallet connected'}
            </div>
            <button
              onClick={() => {
                const val = (selectedChainId === SOLANA_CHAIN_ID ? solanaAddress : address) || '';
                if (val) {
                  navigator.clipboard.writeText(val);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1fc7d4] py-3 text-sm font-bold text-[#13131d] cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Address Copied!' : 'Copy Deposit Address'}
            </button>
          </div>
        </div>
      )}

      {/* WITHDRAW (SEND) MODAL */}
      {withdrawModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-[#383241] bg-[#27262c] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Withdraw / Send on Mainnet</h3>
              <button onClick={() => setWithdrawModalOpen(false)} className="text-[#b8add2] hover:text-white cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-[#b8add2]">Network</label>
                  <select
                    value={sendChainId}
                    onChange={(e) => {
                      setSendChainId(Number(e.target.value));
                      setSendTokenIdx(0);
                    }}
                    className="mt-1 w-full rounded-xl border border-[#383241] bg-[#1c1c28] px-3 py-2 text-xs font-bold text-white"
                  >
                    {ALL_CHAIN_IDS.filter((id) => id !== SOLANA_CHAIN_ID).map((cid) => (
                      <option key={cid} value={cid}>
                        {CHAIN_META[cid].shortName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-[#b8add2]">Token</label>
                  <select
                    value={sendTokenIdx}
                    onChange={(e) => setSendTokenIdx(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-[#383241] bg-[#1c1c28] px-3 py-2 text-xs font-bold text-white"
                  >
                    {sendTokens.map((t, i) => (
                      <option key={t.address} value={i}>
                        {t.symbol}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs text-[#b8add2]">Recipient Address (0x...)</label>
                <input
                  value={sendTo}
                  onChange={(e) => setSendTo(e.target.value)}
                  placeholder="0x..."
                  className="mt-1 w-full rounded-xl border border-[#383241] bg-[#1c1c28] px-3 py-2.5 font-mono-num text-xs text-white focus:border-[#1fc7d4] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs text-[#b8add2]">Amount ({selectedSendToken.symbol})</label>
                <input
                  type="number"
                  step="any"
                  value={sendAmount}
                  onChange={(e) => setSendAmount(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 w-full rounded-xl border border-[#383241] bg-[#1c1c28] px-3 py-2.5 font-mono-num text-sm font-bold text-white focus:border-[#1fc7d4] focus:outline-none"
                />
              </div>

              {sendResult && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs flex items-center justify-between ${
                    sendResult.ok ? 'bg-[#31d0aa]/15 text-[#31d0aa]' : 'bg-[#ed4b9e]/15 text-[#ff8ac4]'
                  }`}
                >
                  <span>{sendResult.msg}</span>
                  {sendResult.hash && (
                    <a
                      href={getExplorerTxUrl(sendChainId, sendResult.hash)}
                      target="_blank"
                      rel="noreferrer"
                      className="underline font-bold inline-flex items-center gap-1"
                    >
                      Explorer <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}

              <button
                onClick={handleWithdraw}
                disabled={sendBusy}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1fc7d4] py-3 text-sm font-bold text-[#13131d] cursor-pointer"
              >
                {sendBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                Send {selectedSendToken.symbol} on Mainnet
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD LIQUIDITY / CREATE POOL MODAL */}
      {liquidityModalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-[#383241] bg-[#27262c] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {liquidityModalMode === 'create' ? 'Create New Liquidity Pool' : 'Add Mainnet Liquidity'}
              </h3>
              <button onClick={() => setLiquidityModalMode(null)} className="text-[#b8add2] hover:text-white cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            {selectedPoolForLiquidity && liquidityModalMode === 'add' && (
              <div className="rounded-2xl bg-[#1c1c28] px-3.5 py-2.5 text-xs flex items-center justify-between">
                <span className="font-bold text-white">{selectedPoolForLiquidity.symbol}</span>
                <span className="font-mono-num font-bold text-[#31d0aa]">
                  {selectedPoolForLiquidity.apy.toFixed(2)}% APR
                </span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="text-xs text-[#b8add2]">Mainnet Router Network</label>
                <select
                  value={lpChainId}
                  onChange={(e) => setLpChainId(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-[#383241] bg-[#1c1c28] px-3 py-2 text-xs font-bold text-white"
                >
                  {[56, 1, 42161, 8453].map((cid) => (
                    <option key={cid} value={cid}>
                      {CHAIN_META[cid].name} (V2/V3 Router)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs text-[#b8add2]">{CHAIN_META[lpChainId]?.symbol} Amount</label>
                  <input
                    type="number"
                    step="any"
                    value={lpAmountA}
                    onChange={(e) => setLpAmountA(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#383241] bg-[#1c1c28] px-3 py-2 font-mono-num text-sm font-bold text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#b8add2]">
                    {TOKENS_BY_CHAIN[lpChainId]?.[1]?.symbol || 'USDT'} Amount
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={lpAmountB}
                    onChange={(e) => setLpAmountB(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#383241] bg-[#1c1c28] px-3 py-2 font-mono-num text-sm font-bold text-white"
                  />
                </div>
              </div>

              {lpMsg && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs flex items-center justify-between ${
                    lpMsg.ok ? 'bg-[#31d0aa]/15 text-[#31d0aa]' : 'bg-[#ed4b9e]/15 text-[#ff8ac4]'
                  }`}
                >
                  <span>{lpMsg.msg}</span>
                  {lpMsg.hash && (
                    <a
                      href={getExplorerTxUrl(lpChainId, lpMsg.hash)}
                      target="_blank"
                      rel="noreferrer"
                      className="underline font-bold inline-flex items-center gap-1"
                    >
                      Explorer <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}

              <button
                onClick={handleAddLiquidity}
                disabled={lpBusy}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1fc7d4] py-3 text-sm font-bold text-[#13131d] cursor-pointer"
              >
                {lpBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                {liquidityModalMode === 'create' ? 'Create Pool & Supply LP' : 'Supply Liquidity on Mainnet'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
