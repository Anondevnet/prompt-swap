import React, { useState, useMemo } from 'react';
import { X, Search, ShieldAlert, ShieldCheck, Plus, Loader2 } from 'lucide-react';
import { isAddress } from 'viem';
import { usePublicClient } from 'wagmi';
import {
  ALL_CHAIN_IDS,
  CHAIN_META,
  TOKENS_BY_CHAIN,
  type TokenInfo,
  shortAddress,
  SOLANA_CHAIN_ID,
} from '../config/chains';
import { ERC20_ABI } from '../config/abis';
import { fetchGoPlusSecurity, type GoPlusSecurityReport } from '../services/api';
import { useApp } from '../context/AppContext';

interface Props {
  open: boolean;
  onClose: () => void;
  chainId: number;
  onSelectChain?: (cid: number) => void;
  onSelectToken: (token: TokenInfo) => void;
  selectedAddress?: string;
}

export const TokenSelectorModal: React.FC<Props> = ({
  open,
  onClose,
  chainId,
  onSelectChain,
  onSelectToken,
  selectedAddress,
}) => {
  const { customTokens, addCustomToken, getTokenUsdPrice } = useApp();
  const [query, setQuery] = useState('');
  const [importing, setImporting] = useState(false);
  const [importedToken, setImportedToken] = useState<TokenInfo | null>(null);
  const [importSecurity, setImportSecurity] = useState<GoPlusSecurityReport | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const publicClient = usePublicClient({ chainId: chainId !== SOLANA_CHAIN_ID ? chainId : 56 });

  const allChainTokens = useMemo(() => {
    const base = TOKENS_BY_CHAIN[chainId] || [];
    const custom = customTokens.filter((t) => t.chainId === chainId);
    return [...base, ...custom];
  }, [chainId, customTokens]);

  const popularTokens = useMemo(
    () => allChainTokens.filter((t) => t.popular).slice(0, 6),
    [allChainTokens]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allChainTokens;
    return allChainTokens.filter(
      (t) =>
        t.symbol.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.address.toLowerCase().includes(q)
    );
  }, [allChainTokens, query]);

  const handleLookupContract = async (addr: string) => {
    if (!isAddress(addr) || !publicClient || chainId === SOLANA_CHAIN_ID) return;
    setImporting(true);
    setImportError(null);
    setImportedToken(null);
    setImportSecurity(null);
    try {
      const [symbol, name, decimals] = await Promise.all([
        publicClient.readContract({ address: addr, abi: ERC20_ABI, functionName: 'symbol' }),
        publicClient.readContract({ address: addr, abi: ERC20_ABI, functionName: 'name' }),
        publicClient.readContract({ address: addr, abi: ERC20_ABI, functionName: 'decimals' }),
      ]);
      const tok: TokenInfo = {
        chainId,
        address: addr,
        symbol: String(symbol),
        name: String(name),
        decimals: Number(decimals),
        logoURI: '/brand/emblem.png',
      };
      setImportedToken(tok);
      const sec = await fetchGoPlusSecurity(chainId, addr).catch(() => null);
      setImportSecurity(sec);
    } catch {
      setImportError('Could not read ERC-20 metadata on this network. Verify the contract address.');
    } finally {
      setImporting(false);
    }
  };

  if (!open) return null;

  const canLookup =
    query.trim().startsWith('0x') &&
    isAddress(query.trim()) &&
    filtered.length === 0 &&
    chainId !== SOLANA_CHAIN_ID;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-[#383241] bg-[#27262c] shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-[#383241] px-5 py-4">
          <h3 className="text-lg font-bold text-white">Select a Token</h3>
          <button
            onClick={onClose}
            className="rounded-xl p-1 text-[#b8add2] hover:bg-[#353342] hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3.5 p-4 overflow-y-auto">
          {/* Search input */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#b8add2]" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setImportedToken(null);
                setImportError(null);
              }}
              placeholder="Search name, symbol, or paste 0x address"
              className="w-full rounded-2xl border border-[#383241] bg-[#1c1c28] py-3 pl-10 pr-4 text-sm text-white placeholder-[#7a6eaa] focus:border-[#1fc7d4] focus:outline-none"
            />
          </div>

          {/* Horizontal scrollable network icons */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {ALL_CHAIN_IDS.map((cid) => {
              const meta = CHAIN_META[cid];
              const active = cid === chainId;
              return (
                <button
                  key={cid}
                  onClick={() => onSelectChain?.(cid)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-2xl border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'border-[#1fc7d4] bg-[#1fc7d4]/15 text-[#1fc7d4]'
                      : 'border-[#383241] bg-[#1c1c28] text-[#b8add2] hover:text-white'
                  }`}
                >
                  <img src={meta.icon} alt={meta.shortName} className="h-4 w-4 rounded-full" />
                  <span>{meta.shortName}</span>
                </button>
              );
            })}
          </div>

          {/* Popular Tokens 2-column grid with partial contract addresses */}
          {!query && popularTokens.length > 0 && (
            <div>
              <div className="mb-2 text-xs font-semibold text-[#b8add2]">Popular Tokens</div>
              <div className="grid grid-cols-2 gap-2">
                {popularTokens.map((t) => {
                  const active = t.address.toLowerCase() === selectedAddress?.toLowerCase();
                  return (
                    <button
                      key={`pop-${t.chainId}-${t.address}`}
                      onClick={() => {
                        onSelectToken(t);
                        onClose();
                      }}
                      className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#1fc7d4] bg-[#1fc7d4]/15'
                          : 'border-[#383241] bg-[#1c1c28] hover:border-[#1fc7d4]/50'
                      }`}
                    >
                      <img src={t.logoURI} alt={t.symbol} className="h-7 w-7 rounded-full object-cover" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white">{t.symbol}</div>
                        <div className="truncate font-mono-num text-[10px] text-[#b8add2]">
                          {t.isNative ? 'Native' : shortAddress(t.address, 4)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Custom Contract Import + GoPlus AI Security Check */}
          {canLookup && !importedToken && (
            <div className="rounded-2xl border border-[#1fc7d4]/40 bg-[#1c1c28] p-3.5 text-center space-y-2">
              <p className="text-xs text-[#b8add2]">
                Contract not in default list. Inspect on-chain & run PromptSwap AI Security Scan?
              </p>
              <button
                onClick={() => handleLookupContract(query.trim())}
                disabled={importing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1fc7d4] px-4 py-2 text-xs font-bold text-[#13131d] cursor-pointer"
              >
                {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                Inspect & Import Token
              </button>
              {importError && <div className="text-xs text-[#ed4b9e]">{importError}</div>}
            </div>
          )}

          {importedToken && (
            <div className="rounded-2xl border border-[#383241] bg-[#1c1c28] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-white">
                    {importedToken.symbol} <span className="text-xs font-normal text-[#b8add2]">({importedToken.name})</span>
                  </div>
                  <div className="font-mono-num text-[11px] text-[#b8add2]">{shortAddress(importedToken.address, 6)}</div>
                </div>
                <button
                  onClick={() => {
                    addCustomToken(importedToken);
                    onSelectToken(importedToken);
                    onClose();
                  }}
                  className="rounded-xl bg-[#1fc7d4] px-3 py-1.5 text-xs font-bold text-[#13131d] cursor-pointer"
                >
                  Import
                </button>
              </div>
              {importSecurity && (
                <div
                  className={`flex items-start gap-2 rounded-xl p-2.5 text-xs ${
                    importSecurity.verdict === 'SAFE'
                      ? 'bg-[#31d0aa]/15 text-[#31d0aa]'
                      : importSecurity.verdict === 'CAUTION'
                      ? 'bg-amber-500/15 text-amber-300'
                      : 'bg-[#ed4b9e]/15 text-[#ed4b9e]'
                  }`}
                >
                  {importSecurity.verdict === 'SAFE' ? (
                    <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold">
                      AI Risk Score: {importSecurity.riskScore}/100 ({importSecurity.verdict})
                    </div>
                    <div className="opacity-90 mt-0.5">{importSecurity.summary}</div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* All Tokens list */}
          <div>
            <div className="mb-1.5 text-xs font-semibold text-[#b8add2]">
              All Tokens ({filtered.length})
            </div>
            <div className="space-y-1">
              {filtered.map((t) => {
                const active = t.address.toLowerCase() === selectedAddress?.toLowerCase();
                const usd = getTokenUsdPrice(t);
                return (
                  <button
                    key={`all-${t.chainId}-${t.address}`}
                    onClick={() => {
                      onSelectToken(t);
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      active ? 'bg-[#1fc7d4]/15' : 'hover:bg-[#313038]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img src={t.logoURI} alt={t.symbol} className="h-8 w-8 rounded-full object-cover" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white">{t.symbol}</div>
                        <div className="truncate text-xs text-[#b8add2]">{t.name}</div>
                      </div>
                    </div>
                    <div className="text-right font-mono-num">
                      {usd > 0 && (
                        <div className="text-xs font-semibold text-white">
                          ${usd < 1 ? usd.toFixed(4) : usd.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                        </div>
                      )}
                      <div className="text-[10px] text-[#b8add2]">
                        {t.isNative ? 'Native' : shortAddress(t.address, 4)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
