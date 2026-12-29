import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { TradeView } from './components/TradeView';
import { StocksView } from './components/StocksView';
import { EarnView } from './components/EarnView';
import { PortfolioView } from './components/PortfolioView';
import { WalletModal } from './components/WalletModal';
import { AICopilot } from './components/AICopilot';
import { CenterMenuModal } from './components/CenterMenuModal';
import { ActionModals } from './components/ActionModals';
import VerifyModal from './components/VerifyModal';

const PromptSwapShell: React.FC = () => {
  const { mainTab, verifyOpen, setVerifyOpen, verifyAddress } = useApp();

  return (
    <div className="min-h-screen bg-[#1c1c28] text-[#f4eeff] relative overflow-x-hidden">
      {/* Subtle radial cyan/purple ambient glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-96 bg-[radial-gradient(ellipse_at_top,rgba(31,199,212,0.12),rgba(118,69,217,0.06)_45%,transparent_75%)]" />

      <Header />

      <main className="relative z-10">
        {mainTab === 'trade' && <TradeView />}
        {mainTab === 'stocks' && <StocksView />}
        {mainTab === 'earn' && <EarnView />}
        {mainTab === 'portfolio' && <PortfolioView />}
      </main>

      <BottomNav />
      <WalletModal />
      <AICopilot />
      <CenterMenuModal />
      <ActionModals />
      <VerifyModal
        open={verifyOpen}
        onClose={() => setVerifyOpen(false)}
        address={verifyAddress ?? undefined}
      />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <PromptSwapShell />
    </AppProvider>
  );
}
