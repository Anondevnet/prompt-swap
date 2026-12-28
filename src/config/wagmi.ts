import { createConfig, http } from 'wagmi';
import {
  bsc,
  mainnet,
  arbitrum,
  base,
  zksync,
  linea,
  opBNB,
  polygonZkEvm,
} from 'wagmi/chains';
import { injected, coinbaseWallet, walletConnect } from '@wagmi/connectors';
import { EVM_CHAINS } from './chains';

// Uses user-supplied VITE_WALLETCONNECT_PROJECT_ID if set on Render/env,
// otherwise uses a public WalletConnect demo project ID so QR modal always initializes.
export const WALLETCONNECT_PROJECT_ID =
  import.meta.env.VITE_WALLETCONNECT_PROJECT_ID || '3a8170812b534d0ff9d794f19a901d64';

export const wagmiConfig = createConfig({
  chains: EVM_CHAINS,
  multiInjectedProviderDiscovery: true,
  connectors: [
    injected({ shimDisconnect: true }),
    coinbaseWallet({
      appName: 'PromptSwap',
      appLogoUrl: typeof window !== 'undefined' ? `${window.location.origin}/brand/emblem.png` : undefined,
    }),
    walletConnect({
      projectId: WALLETCONNECT_PROJECT_ID,
      showQrModal: true,
      metadata: {
        name: 'PromptSwap',
        description: 'AI Powered. Liquidity Unlocked. Multichain Mainnet DeFi DEX & Bridge',
        url: typeof window !== 'undefined' ? window.location.origin : 'https://prompt-swap.onrender.com',
        icons: [typeof window !== 'undefined' ? `${window.location.origin}/brand/emblem.png` : 'https://prompt-swap.onrender.com/brand/emblem.png'],
      },
    }),
  ],
  transports: {
    [bsc.id]: http('https://bsc-dataseed1.binance.org'),
    [mainnet.id]: http('https://ethereum-rpc.publicnode.com'),
    [arbitrum.id]: http('https://arb1.arbitrum.io/rpc'),
    [base.id]: http('https://mainnet.base.org'),
    [zksync.id]: http('https://mainnet.era.zksync.io'),
    [linea.id]: http('https://rpc.linea.build'),
    [opBNB.id]: http('https://opbnb-mainnet-rpc.bnbchain.org'),
    [polygonZkEvm.id]: http('https://zkevm-rpc.com'),
  },
});
