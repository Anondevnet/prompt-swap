import React, { useEffect, useRef, useState } from 'react';
import { createChart, ColorType, type IChartApi, type UTCTimestamp } from 'lightweight-charts';
import { Activity, Layers } from 'lucide-react';
import { fetchCandles, type CandlePoint } from '../services/api';
import type { TokenInfo } from '../config/chains';

interface Props {
  fromToken: TokenInfo;
  toToken: TokenInfo;
}

const TIMEFRAMES: { id: '15m' | '1h' | '4h' | '1d'; label: string }[] = [
  { id: '15m', label: '15m' },
  { id: '1h', label: '1h' },
  { id: '4h', label: '4h' },
  { id: '1d', label: '1D' },
];

export const CandlestickChart: React.FC<Props> = ({ fromToken, toToken }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);

  const [tf, setTf] = useState<'15m' | '1h' | '4h' | '1d'>('1h');
  const [chartType, setChartType] = useState<'candles' | 'area'>('candles');
  const [showMA, setShowMA] = useState(true);
  const [showEMA, setShowEMA] = useState(false);
  const [showBoll, setShowBoll] = useState(false);
  const [aggregatePricing, setAggregatePricing] = useState(true);
  const [loading, setLoading] = useState(true);
  const [candles, setCandles] = useState<CandlePoint[]>([]);

  const symbolForFeed =
    fromToken.binanceSymbol ||
    toToken.binanceSymbol ||
    'BNBUSDT';

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchCandles(symbolForFeed, tf).then((data) => {
      if (active) {
        setCandles(data);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [symbolForFeed, tf]);

  useEffect(() => {
    if (!containerRef.current || candles.length === 0) return;

    if (chartRef.current) {
      chartRef.current.remove();
      chartRef.current = null;
    }

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#1c1c28' },
        textColor: '#b8add2',
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: 'rgba(56, 50, 65, 0.45)' },
        horzLines: { color: 'rgba(56, 50, 65, 0.45)' },
      },
      width: containerRef.current.clientWidth,
      height: 310,
      crosshair: {
        vertLine: { color: '#1fc7d4', width: 1, style: 2 },
        horzLine: { color: '#1fc7d4', width: 1, style: 2 },
      },
      timeScale: {
        borderColor: '#383241',
        timeVisible: true,
      },
      rightPriceScale: {
        borderColor: '#383241',
      },
    });
    chartRef.current = chart;

    if (chartType === 'candles') {
      const series = chart.addCandlestickSeries({
        upColor: '#31d0aa',
        downColor: '#ed4b9e',
        borderUpColor: '#31d0aa',
        borderDownColor: '#ed4b9e',
        wickUpColor: '#31d0aa',
        wickDownColor: '#ed4b9e',
      });
      series.setData(
        candles.map((c) => ({
          time: c.time as UTCTimestamp,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }))
      );
    } else {
      const area = chart.addAreaSeries({
        lineColor: '#1fc7d4',
        topColor: 'rgba(31, 199, 212, 0.35)',
        bottomColor: 'rgba(31, 199, 212, 0.02)',
        lineWidth: 2,
      });
      area.setData(
        candles.map((c) => ({
          time: c.time as UTCTimestamp,
          value: c.close,
        }))
      );
    }

    // MA(14)
    if (showMA && candles.length > 14) {
      const maLine = chart.addLineSeries({ color: '#f0b90b', lineWidth: 1 });
      const maData = [];
      for (let i = 13; i < candles.length; i++) {
        let sum = 0;
        for (let j = i - 13; j <= i; j++) sum += candles[j].close;
        maData.push({ time: candles[i].time as UTCTimestamp, value: sum / 14 });
      }
      maLine.setData(maData);
    }

    // EMA(26)
    if (showEMA && candles.length > 26) {
      const emaLine = chart.addLineSeries({ color: '#7645d9', lineWidth: 1 });
      const k = 2 / (26 + 1);
      let ema = candles[0].close;
      const emaData = candles.map((c) => {
        ema = c.close * k + ema * (1 - k);
        return { time: c.time as UTCTimestamp, value: ema };
      });
      emaLine.setData(emaData);
    }

    // Bollinger Bands (20, 2)
    if (showBoll && candles.length > 20) {
      const upper = chart.addLineSeries({ color: 'rgba(31,199,212,0.5)', lineWidth: 1 });
      const lower = chart.addLineSeries({ color: 'rgba(31,199,212,0.5)', lineWidth: 1 });
      const uData = [];
      const lData = [];
      for (let i = 19; i < candles.length; i++) {
        const slice = candles.slice(i - 19, i + 1).map((x) => x.close);
        const mean = slice.reduce((a, b) => a + b, 0) / 20;
        const std = Math.sqrt(slice.reduce((a, b) => a + (b - mean) ** 2, 0) / 20);
        uData.push({ time: candles[i].time as UTCTimestamp, value: mean + 2 * std });
        lData.push({ time: candles[i].time as UTCTimestamp, value: mean - 2 * std });
      }
      upper.setData(uData);
      lower.setData(lData);
    }

    chart.timeScale().fitContent();

    const handleResize = () => {
      if (containerRef.current && chartRef.current) {
        chartRef.current.applyOptions({ width: containerRef.current.clientWidth });
      }
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, [candles, chartType, showMA, showEMA, showBoll]);

  const last = candles[candles.length - 1];
  const first = candles[Math.max(0, candles.length - 24)];
  const changePct = last && first ? ((last.close - first.open) / first.open) * 100 : 0;
  const high24 = candles.slice(-24).reduce((m, c) => Math.max(m, c.high), 0);
  const low24 = candles.slice(-24).reduce((m, c) => Math.min(m, c.low), Infinity);

  return (
    <div className="rounded-3xl border border-[#383241] bg-[#27262c] p-4 shadow-xl space-y-3">
      {/* Pair & Live Price Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex -space-x-2">
            <img src={fromToken.logoURI} alt={fromToken.symbol} className="h-7 w-7 rounded-full border-2 border-[#27262c]" />
            <img src={toToken.logoURI} alt={toToken.symbol} className="h-7 w-7 rounded-full border-2 border-[#27262c]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-white">
                {fromToken.symbol} / {toToken.symbol}
              </span>
              <span className="rounded-lg bg-[#1c1c28] px-2 py-0.5 text-[10px] font-semibold text-[#1fc7d4]">
                {aggregatePricing ? 'Aggregate Feed' : 'Spot Feed'}
              </span>
            </div>
            {last && (
              <div className="flex items-center gap-2.5 font-mono-num text-xs mt-0.5">
                <span className="text-sm font-bold text-white">
                  ${last.close < 10 ? last.close.toFixed(4) : last.close.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </span>
                <span className={changePct >= 0 ? 'text-[#31d0aa]' : 'text-[#ed4b9e]'}>
                  {changePct >= 0 ? '+' : ''}
                  {changePct.toFixed(2)}%
                </span>
                <span className="hidden sm:inline text-[#b8add2]">
                  24h H: ${high24.toFixed(2)} • L: ${Number.isFinite(low24) ? low24.toFixed(2) : '—'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Timeframe pills */}
        <div className="flex items-center gap-1 rounded-xl bg-[#1c1c28] p-1">
          {TIMEFRAMES.map((item) => (
            <button
              key={item.id}
              onClick={() => setTf(item.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                tf === item.id ? 'bg-[#1fc7d4] text-[#13131d]' : 'text-[#b8add2] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Toolbar: Chart Type, Indicators, Aggregate Pricing */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-y border-[#383241]/70 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setChartType(chartType === 'candles' ? 'area' : 'candles')}
            className="inline-flex items-center gap-1 rounded-lg bg-[#1c1c28] px-2.5 py-1 font-semibold text-white hover:text-[#1fc7d4] cursor-pointer"
          >
            <Activity className="h-3.5 w-3.5 text-[#1fc7d4]" />
            {chartType === 'candles' ? 'Candles' : 'Area'}
          </button>
          <button
            onClick={() => setShowMA((v) => !v)}
            className={`rounded-lg px-2 py-1 font-semibold cursor-pointer ${
              showMA ? 'bg-[#f0b90b]/20 text-[#f0b90b]' : 'bg-[#1c1c28] text-[#b8add2]'
            }`}
          >
            MA
          </button>
          <button
            onClick={() => setShowEMA((v) => !v)}
            className={`rounded-lg px-2 py-1 font-semibold cursor-pointer ${
              showEMA ? 'bg-[#7645d9]/30 text-[#c9b2ff]' : 'bg-[#1c1c28] text-[#b8add2]'
            }`}
          >
            EMA
          </button>
          <button
            onClick={() => setShowBoll((v) => !v)}
            className={`rounded-lg px-2 py-1 font-semibold cursor-pointer ${
              showBoll ? 'bg-[#1fc7d4]/20 text-[#1fc7d4]' : 'bg-[#1c1c28] text-[#b8add2]'
            }`}
          >
            Bollinger
          </button>
        </div>

        <button
          onClick={() => setAggregatePricing((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#b8add2] hover:text-white cursor-pointer"
        >
          <Layers className="h-3.5 w-3.5 text-[#31d0aa]" />
          Aggregate Pricing: <span className="text-[#31d0aa]">{aggregatePricing ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      {/* Chart Canvas / PromptSwap Loading State */}
      <div className="relative min-h-[310px] w-full overflow-hidden rounded-2xl bg-[#1c1c28]">
        {loading && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#1c1c28]/90 backdrop-blur-sm">
            <img
              src="/brand/emblem.png"
              alt="PromptSwap loading"
              className="h-14 w-14 rounded-2xl ps-glow animate-pulse"
            />
            <span className="text-xs font-semibold text-[#1fc7d4]">Loading PromptSwap Live Candles...</span>
          </div>
        )}
        <div ref={containerRef} className="w-full" />
      </div>
    </div>
  );
};
