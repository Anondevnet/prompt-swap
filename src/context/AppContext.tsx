import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAccount, useSwitchChain } from 'wagmi';
import {
  TOKENS_BY_CHAIN,
  type TokenInfo,
  SOLANA_CHAIN_ID,
} from '../config/chains';
import {
  fetchLivePools,
  fetchProtocolStats,
  fetchTokenPrices,
  type LivePool,
  type ProtocolStats,
} from '../services/api';

export type MainTab = 'trade' | 'stocks' | 'earn' | 'portfolio';
export type TradeSubTab = 'swap' | 'twap' | 'limit' | 'bridge';
export type EarnSubTab = 'pools' | 'syrup' | 'dual';
export type CenterFeatureId =
  | null
  | 'app'
  | 'syrup'
  | 'prediction'
  | 'lottery'
  | 'campaign'
  | 'preaccess'
  | 'voting';

export interface TxRecord {
  id: string;
  type: 'swap' | 'bridge' | 'liquidity' | 'deposit' | 'withdraw' | 'approve' | 'revoke' | 'limit' | 'twap';
  summary: string;
  chainId: number;
  txHash?: string;
  timestamp: number;
  status: 'confirmed' | 'pending' | 'failed';
  usdValue?: number;
}

interface AppContextValue {
  mainTab: MainTab;
  setMainTab: (t: MainTab) => void;
  tradeSubTab: TradeSubTab;
  setTradeSubTab: (t: TradeSubTab) => void;
  earnSubTab: EarnSubTab;
  setEarnSubTab: (t: EarnSubTab) => void;

  selectedChainId: number;
  selectChain: (chainId: number) => void;

  fromToken: TokenInfo;
  setFromToken: (t: TokenInfo) => void;
  toToken: TokenInfo;
  setToToken: (t: TokenInfo) => void;
  fromAmount: string;
  setFromAmount: (v: string) => void;

  slippage: number; // percent e.g. 0.5
  setSlippage: (v: number) => void;
  autoSlippage: boolean;
  setAutoSlippage: (v: boolean) => void;

  customTokens: TokenInfo[];
  addCustomToken: (t: TokenInfo) => void;

  prices: Record<string, number>;
  getTokenUsdPrice: (t: TokenInfo) => number;
  pools: LivePool[];
  poolsLoading: boolean;
  protocolStats: ProtocolStats;

  // Solana wallet support
  solanaAddress: string | null;
  solanaWalletName: string | null;
  connectSolana: (preferred?: 'phantom' | 'solflare') => Promise<void>;
  disconnectSolana: () => void;

  // Transaction history
  txHistory: TxRecord[];
  addTxRecord: (rec: Omit<TxRecord, 'id' | 'timestamp'>) => void;

  // Modals
  walletModalOpen: boolean;
  verifyOpen: boolean;
  setVerifyOpen: (open: boolean) => void;
  verifyAddress: string | null;
  setVerifyAddress: (address: string | null) => void;
  setWalletModalOpen: (v: boolean) => void;
  searchModalOpen: boolean;
  setSearchModalOpen: (v: boolean) => void;
  settingsModalOpen: boolean;
  setSettingsModalOpen: (v: boolean) => void;
  aiDrawerOpen: boolean;
  setAiDrawerOpen: (v: boolean) => void;
  aiInitialPrompt: string;
  openAiWithPrompt: (prompt: string) => void;
  centerMenuOpen: boolean;
  setCenterMenuOpen: (v: boolean) => void;
  centerFeature: CenterFeatureId;
  setCenterFeature: (f: CenterFeatureId) => void;
  depositModalOpen: boolean;
  setDepositModalOpen: (v: boolean) => void;
  withdrawModalOpen: boolean;
  setWithdrawModalOpen: (v: boolean) => void;
  liquidityModalMode: null | 'add' | 'create';
  setLiquidityModalMode: (m: null | 'add' | 'create') => void;
  selectedPoolForLiquidity: LivePool | null;
  setSelectedPoolForLiquidity: (p: LivePool | null) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const TX_STORAGE_KEY = 'promptswap_tx_history_v1';

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { chainId: connectedChainId, isConnected } = useAccount();
  const { switchChain } = useSwitchChain();

  const [mainTab, setMainTab] = useState<MainTab>('trade');
  const [tradeSubTab, setTradeSubTab] = useState<TradeSubTab>('swap');
  const [earnSubTab, setEarnSubTab] = useState<EarnSubTab>('pools');

  const [selectedChainId, setSelectedChainId] = useState<number>(56);
  const [fromToken, setFromToken] = useState<TokenInfo>(TOKENS_BY_CHAIN[56][0]);
  const [toToken, setToToken] = useState<TokenInfo>(TOKENS_BY_CHAIN[56][1]);
  const [fromAmount, setFromAmount] = useState<string>('');

  const [slippage, setSlippage] = useState<number>(0.5);
  const [autoSlippage, setAutoSlippage] = useState<boolean>(true);
  const [customTokens, setCustomTokens] = useState<TokenInfo[]>([]);

  const [prices, setPrices] = useState<Record<string, number>>({
    binancecoin: 645,
    ethereum: 3380,
    bitcoin: 96500,
    tether: 1,
    'usd-coin': 1,
    dai: 1,
    solana: 192,
    arbitrum: 0.78,
    'pancakeswap-token': 2.45,
    'pax-gold': 2680,
    ripple: 2.35,
    zksync: 0.19,
  });
  const [pools, setPools] = useState<LivePool[]>([]);
  const [poolsLoading, setPoolsLoading] = useState<boolean>(true);
  const [protocolStats, setProtocolStats] = useState<ProtocolStats>({
    totalTvl: 1890000000,
    volume24h: 1240000000,
    infinityTvl: 453600000,
  });

  // Solana state
  const [solanaAddress, setSolanaAddress] = useState<string | null>(null);
  const [solanaWalletName, setSolanaWalletName] = useState<string | null>(null);

  // History
  const [txHistory, setTxHistory] = useState<TxRecord[]>(() => {
    try {
      const saved = localStorage.getItem(TX_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Modals
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyAddress, setVerifyAddress] = useState<string | null>(null);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState('');
  const [centerMenuOpen, setCenterMenuOpen] = useState(false);
  const [centerFeature, setCenterFeature] = useState<CenterFeatureId>(null);
  const [depositModalOpen, setDepositModalOpen] = useState(false);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [liquidityModalMode, setLiquidityModalMode] = useState<null | 'add' | 'create'>(null);
  const [selectedPoolForLiquidity, setSelectedPoolForLiquidity] = useState<LivePool | null>(null);

  // Sync when user switches wallet network
  useEffect(() => {
    if (isConnected && connectedChainId && TOKENS_BY_CHAIN[connectedChainId]) {
      setSelectedChainId(connectedChainId);
    }
  }, [isConnected, connectedChainId]);

  const selectChain = useCallback(
    (chainId: number) => {
      setSelectedChainId(chainId);
      const list = TOKENS_BY_CHAIN[chainId];
      if (list && list.length >= 2) {
        setFromToken(list[0]);
        setToToken(list[1]);
      }
      if (isConnected && chainId !== SOLANA_CHAIN_ID && switchChain) {
        try {
          switchChain({ chainId });
        } catch {
          // ignore if user rejects
        }
      }
    },
    [isConnected, switchChain]
  );

  // Load live market prices, pools, and protocol stats
  useEffect(() => {
    let active = true;
    const allIds = Object.values(TOKENS_BY_CHAIN)
      .flat()
      .map((t) => t.coingeckoId || '')
      .filter(Boolean);

    fetchTokenPrices(allIds).then((p) => {
      if (active) setPrices(p);
    });
    fetchProtocolStats().then((s) => {
      if (active) setProtocolStats(s);
    });
    fetchLivePools().then((list) => {
      if (active) {
        setPools(list);
        setPoolsLoading(false);
      }
    });

    const interval = setInterval(() => {
      fetchTokenPrices(allIds).then((p) => {
        if (active) setPrices(p);
      });
    }, 45000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const getTokenUsdPrice = useCallback(
    (t: TokenInfo): number => {
      if (t.symbol === 'USDT' || t.symbol === 'USDC' || t.symbol === 'DAI') return 1;
      if (t.coingeckoId && prices[t.coingeckoId]) return prices[t.coingeckoId];
      return 0;
    },
    [prices]
  );

  const addCustomToken = useCallback((token: TokenInfo) => {
    setCustomTokens((prev) => {
      if (prev.some((x) => x.chainId === token.chainId && x.address.toLowerCase() === token.address.toLowerCase())) {
        return prev;
      }
      return [...prev, token];
    });
  }, []);

  const addTxRecord = useCallback((rec: Omit<TxRecord, 'id' | 'timestamp'>) => {
    setTxHistory((prev) => {
      const next: TxRecord[] = [
        { ...rec, id: crypto.randomUUID(), timestamp: Date.now() },
        ...prev.slice(0, 49),
      ];
      try {
        localStorage.setItem(TX_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  }, []);

  const connectSolana = useCallback(async (preferred?: 'phantom' | 'solflare') => {
    const win = window as any;
    const provider =
      preferred === 'solflare'
        ? win.solflare
        : win.phantom?.solana || win.solana || win.solflare;

    if (!provider) {
      window.open(preferred === 'solflare' ? 'https://solflare.com/' : 'https://phantom.app/', '_blank');
      return;
    }
    try {
      const resp = await provider.connect();
      const pubkey = resp?.publicKey?.toString() || provider.publicKey?.toString();
      if (pubkey) {
        setSolanaAddress(pubkey);
        setSolanaWalletName(provider.isPhantom ? 'Phantom (Solana)' : 'Solflare (Solana)');
      }
    } catch {
      // user cancelled
    }
  }, []);

  const disconnectSolana = useCallback(() => {
    const win = window as any;
    try {
      win.phantom?.solana?.disconnect?.();
      win.solflare?.disconnect?.();
    } catch {
      // ignore
    }
    setSolanaAddress(null);
    setSolanaWalletName(null);
  }, []);

  const openAiWithPrompt = useCallback((prompt: string) => {
    setAiInitialPrompt(prompt);
    setAiDrawerOpen(true);
  }, []);

  return (
    <AppContext.Provider
      value={{
        mainTab,
        setMainTab,
        tradeSubTab,
        setTradeSubTab,
        earnSubTab,
        setEarnSubTab,
        selectedChainId,
        selectChain,
        fromToken,
        setFromToken,
        toToken,
        setToToken,
        fromAmount,
        setFromAmount,
        slippage,
        setSlippage,
        autoSlippage,
        setAutoSlippage,
        customTokens,
        addCustomToken,
        prices,
        getTokenUsdPrice,
        pools,
        poolsLoading,
        protocolStats,
        solanaAddress,
        solanaWalletName,
        connectSolana,
        disconnectSolana,
        txHistory,
        addTxRecord,
        walletModalOpen,
        verifyOpen,
        setVerifyOpen,
        verifyAddress,
        setVerifyAddress,
        setWalletModalOpen,
        searchModalOpen,
        setSearchModalOpen,
        settingsModalOpen,
        setSettingsModalOpen,
        aiDrawerOpen,
        setAiDrawerOpen,
        aiInitialPrompt,
        openAiWithPrompt,
        centerMenuOpen,
        setCenterMenuOpen,
        centerFeature,
        setCenterFeature,
        depositModalOpen,
        setDepositModalOpen,
        withdrawModalOpen,
        setWithdrawModalOpen,
        liquidityModalMode,
        setLiquidityModalMode,
        selectedPoolForLiquidity,
        setSelectedPoolForLiquidity,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
