// ./components/candlestick-chart.tsx

"use client"

import React, { useEffect, useRef, useState } from "react"
import { createChart, CandlestickSeries, IChartApi, ISeriesApi, IPriceLine } from "lightweight-charts"
import { Button } from "@/components/ui/button"
import * as d3 from 'd3';

const TIMEFRAMES = ["1m", "5m", "15m", "1h", "4h", "1d"]

// --- Helper Types & Functions ---

interface HeatmapLevel {
  price: number;
  volume: number;
}

/**
 * Aggregates raw order book levels into larger "buckets" to reduce noise.
 * @param levels - The raw array of bids or asks.
 * @param tickSize - The size of each price bucket.
 * @returns An array of aggregated heatmap levels.
 */
const aggregateLevels = (levels: HeatmapLevel[], tickSize: number): HeatmapLevel[] => {
  const aggregated: { [key: string]: number } = {};
  
  for (const level of levels) {
    // Group levels into buckets based on the tick size
    const group = Math.floor(level.price / tickSize) * tickSize;
    if (!aggregated[group]) {
      aggregated[group] = 0;
    }
    aggregated[group] += level.volume;
  }

  return Object.entries(aggregated).map(([price, volume]) => ({
    price: parseFloat(price),
    volume,
  }));
};

/**
 * Determines a dynamic aggregation level (tick size) based on the asset's price.
 * This ensures the heatmap is readable for both high-price (BTC) and low-price assets.
 * @param price - The current price of the asset.
 * @returns A number representing the appropriate tick size for aggregation.
 */
const getTickSize = (price: number): number => {
  if (price > 50000) return 50;   // For BTC
  if (price > 2000) return 10;    // For ETH
  if (price > 100) return 0.5;
  if (price > 10) return 0.1;
  if (price > 1) return 0.01;
  return 0.001;
};

// --- Main Chart Component ---

export function CandlestickChart({ coin = "BTCUSDT" }: { coin?: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null)
  const priceLinesRef = useRef<IPriceLine[]>([]);

  // Component State
  const [timeframe, setTimeframe] = useState("5m")
  const [symbol, setSymbol] = useState(coin)
  const [isLoading, setIsLoading] = useState(true);

  // Search State
  const [allSymbols, setAllSymbols] = useState<string[]>([]);
  const [searchInput, setSearchInput] = useState(symbol);
  const [filteredSymbols, setFilteredSymbols] = useState<string[]>([]);
  const [isInputFocused, setIsInputFocused] = useState(false);

  // Sync search input with the current symbol
  useEffect(() => {
    setSearchInput(symbol);
  }, [symbol]);
  
  // Fetch all available trading symbols on component mount
  useEffect(() => {
    const fetchAllSymbols = async () => {
      try {
        const response = await fetch('https://api.binance.com/api/v3/exchangeInfo');
        const exchangeInfo = await response.json();
        const usdtSymbols = exchangeInfo.symbols
          .filter((s: any) => s.quoteAsset === 'USDT' && s.status === 'TRADING')
          .map((s: any) => s.symbol);
        setAllSymbols(usdtSymbols);
      } catch (error) {
        console.error("Failed to fetch exchange info:", error);
      }
    };
    fetchAllSymbols();
  }, []);

  // Initialize the Lightweight Chart
  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      layout: { background: { type: "solid", color: "transparent" }, textColor: "#d1d5db" },
      rightPriceScale: { visible: true },
      timeScale: { rightOffset: 12, barSpacing: 8, timeVisible: true },
      crosshair: { mode: 1 },
      handleScroll: { mouseWheel: true, pressedMouseMove: true },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true },
    });
    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#26a69a", downColor: "#ef5350", borderVisible: false,
      wickUpColor: '#26a69a', wickDownColor: '#ef5350',
    });
    chartRef.current = chart;
    seriesRef.current = candleSeries;
    const ro = new ResizeObserver(() => {
      if (containerRef.current) {
        const { width, height } = containerRef.current.getBoundingClientRect();
        chart.resize(width, height);
      }
    });
    ro.observe(containerRef.current);
    return () => { ro.disconnect(); chart.remove(); };
  }, []);

  // Fetch and update candlestick data
  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;
    setIsLoading(true); series.setData([]);
    const controller = new AbortController();
    let ws: WebSocket | null = null;
    const load = async () => {
      try {
        const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${timeframe}&limit=500`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error('Network response was not ok');
        const arr = await res.json();
        if (controller.signal.aborted) return;
        const mapped = arr.map((d: any) => ({
          time: Math.floor(d[0] / 1000), open: parseFloat(d[1]), 
          high: parseFloat(d[2]), low: parseFloat(d[3]), close: parseFloat(d[4]),
        }));
        series.setData(mapped);
        chartRef.current?.timeScale().fitContent();
        const wsUrl = `wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@kline_${timeframe}`;
        ws = new WebSocket(wsUrl);
        ws.onmessage = (evt) => {
          if (seriesRef.current) {
            const msg = JSON.parse(evt.data);
            if (msg.k) seriesRef.current.update({
              time: Math.floor(msg.k.t / 1000), open: parseFloat(msg.k.o), 
              high: parseFloat(msg.k.h), low: parseFloat(msg.k.l), close: parseFloat(msg.k.c),
            });
          }
        };
      } catch (error: any) {
        if (error.name !== 'AbortError') console.error("Chart data error:", error);
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };
    load();
    return () => { controller.abort(); if (ws) ws.close(); };
  }, [symbol, timeframe]);

  // Fetch, process, and display heatmap data
  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;

    const controller = new AbortController();
    let ws: WebSocket | null = null;
    let currentBids: Map<string, number> = new Map();
    let currentAsks: Map<string, number> = new Map();
    let currentPrice = 0;

    const clearPriceLines = () => {
      priceLinesRef.current.forEach(line => series.removePriceLine(line));
      priceLinesRef.current = [];
    };

    const updateHeatmap = () => {
      if (currentBids.size === 0 || currentAsks.size === 0 || !currentPrice) return;
      clearPriceLines();

      const tickSize = getTickSize(currentPrice);

      // 1. Aggregate the raw data
      const bidsArray: HeatmapLevel[] = Array.from(currentBids.entries()).map(([price, volume]) => ({ price: parseFloat(price), volume }));
      const asksArray: HeatmapLevel[] = Array.from(currentAsks.entries()).map(([price, volume]) => ({ price: parseFloat(price), volume }));
      
      const aggregatedBids = aggregateLevels(bidsArray, tickSize);
      const aggregatedAsks = aggregateLevels(asksArray, tickSize);

      // 2. Filter for the most significant levels
      const topBids = aggregatedBids.sort((a, b) => b.volume - a.volume).slice(0, 20);
      const topAsks = aggregatedAsks.sort((a, b) => b.volume - a.volume).slice(0, 20);

      const allVolumes = [...topBids.map(b => b.volume), ...topAsks.map(a => a.volume)];
      const maxVolume = d3.max(allVolumes) || 1;

      // 3. Create dynamic visual scales
      const widthScale = d3.scaleLinear().domain([0, maxVolume]).range([2, 20]);
      const opacityScale = d3.scaleLinear().domain([0, maxVolume]).range([0.2, 0.6]);

      // 4. Render the filtered and scaled lines
      [...topBids, ...topAsks].forEach(level => {
        const isBid = level.price < currentPrice;
        const line = series.createPriceLine({
          price: level.price,
          color: isBid ? `rgba(0, 150, 255, ${opacityScale(level.volume)})` : `rgba(255, 82, 82, ${opacityScale(level.volume)})`,
          lineWidth: Math.round(widthScale(level.volume)),
          lineStyle: 0, // Solid
          axisLabelVisible: false,
        });
        priceLinesRef.current.push(line);
      });
    };

    const connect = async () => {
      try {
        // Fetch initial order book snapshot
        const depthUrl = `https://api.binance.com/api/v3/depth?symbol=${symbol}&limit=1000`;
        const res = await fetch(depthUrl, { signal: controller.signal });
        if (!res.ok) throw new Error('Depth snapshot fetch failed');
        const snapshot = await res.json();
        
        if (controller.signal.aborted) return;

        currentBids = new Map(snapshot.bids.map((b: [string, string]) => [b[0], parseFloat(b[1])]));
        currentAsks = new Map(snapshot.asks.map((a: [string, string]) => [a[0], parseFloat(a[1])]));
        
        // Fetch initial price to determine bid/ask side
        const tickerRes = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${symbol}`);
        const ticker = await tickerRes.json();
        currentPrice = parseFloat(ticker.price);

        updateHeatmap();

        // Connect to WebSocket for real-time depth updates
        const wsUrl = `wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@depth`;
        ws = new WebSocket(wsUrl);
        ws.onmessage = (evt) => {
          const msg = JSON.parse(evt.data);
          
          if(seriesRef.current){
              const data = seriesRef.current.data();
              if (data.length > 0) {
                 const lastCandle = data[data.length - 1];
                 if (lastCandle) currentPrice = lastCandle.close;
              }
          }

          const updateLevels = (levels: [string, string][], book: Map<string, number>) => {
            for (const [price, volume] of levels) {
              if (parseFloat(volume) === 0) book.delete(price);
              else book.set(price, parseFloat(volume));
            }
          };
          
          updateLevels(msg.b, currentBids);
          updateLevels(msg.a, currentAsks);

          requestAnimationFrame(updateHeatmap);
        };

      } catch (error: any) {
        if (error.name !== 'AbortError') console.error("Heatmap data error:", error);
      }
    };

    connect();

    return () => {
      controller.abort();
      if (ws) ws.close();
      clearPriceLines();
    };
  }, [symbol]);

  // --- Handlers ---

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value.toUpperCase();
    setSearchInput(query);
    if (query) {
        setFilteredSymbols(allSymbols.filter(s => s.startsWith(query)).slice(0, 5));
    } else {
        setFilteredSymbols([]);
    }
  };

  const handleSymbolSelect = (selectedSymbol: string) => {
    setSymbol(selectedSymbol);
    setSearchInput(selectedSymbol);
    setFilteredSymbols([]);
    setIsInputFocused(false);
  };

  // --- Render JSX ---

  return (
    <div className="h-full flex flex-col bg-zinc-900 text-gray-300">
      <div className="flex flex-wrap items-center justify-between p-3 border-b border-zinc-800 gap-2">
        <div className="flex items-center gap-2">
          <div className="relative">
            <input
              type="text"
              value={searchInput}
              onChange={handleSearchChange}
              onFocus={() => setIsInputFocused(true)}
              onBlur={() => setTimeout(() => setIsInputFocused(false), 150)}
              placeholder="Search coin..."
              className="border rounded px-2 py-1 text-sm bg-zinc-800 border-zinc-700 text-gray-200 w-32"
            />
            {isInputFocused && filteredSymbols.length > 0 && (
              <ul className="absolute z-10 top-full mt-1 w-full bg-zinc-900 border border-zinc-700 rounded-md shadow-lg max-h-40 overflow-y-auto">
                {filteredSymbols.map(s => (
                  <li key={s} onMouseDown={() => handleSymbolSelect(s)} className="px-3 py-2 text-sm cursor-pointer hover:bg-zinc-800">{s}</li>
                ))}
              </ul>
            )}
          </div>
          {TIMEFRAMES.map(tf => (
            <Button key={tf} size="sm" variant={tf === timeframe ? "default" : "ghost"} onClick={() => setTimeframe(tf)}>{tf}</Button>
          ))}
        </div>
      </div>
      <div className="flex-1 relative">
        <div ref={containerRef} className="absolute inset-0" />
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-zinc-900/80 backdrop-blur-sm">
            <div className="text-gray-200 font-semibold">Loading {symbol}...</div>
          </div>
        )}
      </div>
    </div>
  );
}