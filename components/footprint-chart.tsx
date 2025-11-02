"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"

interface FootprintData {
  price: number; buyVolume: number; sellVolume: number; totalVolume: number;
}
interface SymbolInfo {
  symbol: string; tickSize: string;
}

const getGroupedPrice = (price: number, tickSize: number): number => {
  if (tickSize === 0) return price;
  return Math.floor(price / tickSize) * tickSize;
};

const calculateImbalanceInfo = (buyVol: number, sellVol: number) => {
  const bigger = Math.max(buyVol, sellVol);
  const smaller = Math.min(buyVol, sellVol);
  if (smaller === 0 && bigger === 0) return { ratio: 1, dominantSide: 'none' };
  if (smaller === 0) return { ratio: Infinity, dominantSide: buyVol > sellVol ? 'buy' : 'sell' };
  const ratio = bigger / smaller;
  const dominantSide = buyVol > sellVol ? 'buy' : 'sell';
  return { ratio, dominantSide };
};

const TIMEFRAMES = ["5s", "15s", "30s"] as const;
type Timeframe = typeof TIMEFRAMES[number];

const SIGNIFICANT_IMBALANCE_RATIO = 3.0;
const VISIBLE_PRICE_LEVELS = 40;
const MAX_DATA_LEVELS = 200;

export function FootprintChart({ coin = "BTCUSDT" }: { coin?: string }) {
  const [data, setData] = useState<FootprintData[]>([])
  const [activeTimeframe, setActiveTimeframe] = useState<Timeframe>("5s")
  const [symbol, setSymbol] = useState(coin)
  
  const [allSymbols, setAllSymbols] = useState<SymbolInfo[]>([]);
  const [searchInput, setSearchInput] = useState(coin);
  const [filteredSymbols, setFilteredSymbols] = useState<string[]>([]);
  const [isInputFocused, setIsInputFocused] = useState(false);
  
  const tradeDataBucket = useRef(new Map<number, { buyVolume: number; sellVolume: number }>());
  const lastTradedPriceRef = useRef<number | null>(null);

  useEffect(() => {
    setSearchInput(symbol);
  }, [symbol]);

  useEffect(() => {
    const fetchAllSymbols = async () => {
      try {
        const response = await fetch('https://api.binance.com/api/v3/exchangeInfo');
        const exchangeInfo = await response.json();
        const usdtSymbols = exchangeInfo.symbols
          .filter((s: any) => s.quoteAsset === 'USDT' && s.status === 'TRADING')
          .map((s: any) => {
            const priceFilter = s.filters.find((f: any) => f.filterType === 'PRICE_FILTER');
            return {
              symbol: s.symbol,
              tickSize: priceFilter ? priceFilter.tickSize : '0.01'
            };
          });
        setAllSymbols(usdtSymbols);
      } catch (error) {
        console.error("Failed to fetch exchange info:", error);
      }
    };
    fetchAllSymbols();
  }, []);

  const getTickSize = (symbol: string): number => {
    const symbolInfo = allSymbols.find(s => s.symbol === symbol);
    if (symbolInfo) return parseFloat(symbolInfo.tickSize);
    if (symbol.includes('BTC')) return 1;
    if (symbol.includes('ETH')) return 0.5;
    return 0.01;
  };

  useEffect(() => {
    setData([]);
    tradeDataBucket.current.clear();
    lastTradedPriceRef.current = null;
    const tickSize = getTickSize(symbol);
    const ws = new WebSocket(`wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@aggTrade`);
    ws.onopen = () => console.log(`WebSocket connected for ${symbol}`);
    ws.onmessage = (event) => {
      const trade = JSON.parse(event.data);
      const price = parseFloat(trade.p);
      const quantity = parseFloat(trade.q);
      const isBuyerMaker = trade.m;
      lastTradedPriceRef.current = price;
      const groupedPrice = getGroupedPrice(price, tickSize);
      if (!tradeDataBucket.current.has(groupedPrice)) {
        tradeDataBucket.current.set(groupedPrice, { buyVolume: 0, sellVolume: 0 });
      }
      const priceLevelData = tradeDataBucket.current.get(groupedPrice)!;
      if (isBuyerMaker) priceLevelData.sellVolume += quantity;
      else priceLevelData.buyVolume += quantity;
    };
    const aggregationInterval = parseInt(activeTimeframe.replace('s', '')) * 1000;
    const intervalId = setInterval(() => {
      const newTrades = new Map(tradeDataBucket.current);
      tradeDataBucket.current.clear();
      if (newTrades.size === 0 && data.length === 0) return;
      setData(prevData => {
        const dataMap = new Map<number, FootprintData>();
        prevData.forEach(row => dataMap.set(row.price, row));
        newTrades.forEach((volumes, price) => {
          const existingRow = dataMap.get(price) || { price, buyVolume: 0, sellVolume: 0, totalVolume: 0 };
          existingRow.buyVolume += volumes.buyVolume;
          existingRow.sellVolume += volumes.sellVolume;
          existingRow.totalVolume = existingRow.buyVolume + existingRow.sellVolume;
          dataMap.set(price, existingRow);
        });
        let processedRows = Array.from(dataMap.values());
        const lastPrice = lastTradedPriceRef.current;
        if (lastPrice && processedRows.length > MAX_DATA_LEVELS) {
            const groupedLastPrice = getGroupedPrice(lastPrice, tickSize);
            const range = (MAX_DATA_LEVELS / 2) * tickSize;
            const lowerBound = groupedLastPrice - range;
            const upperBound = groupedLastPrice + range;
            processedRows = processedRows.filter(row => row.price >= lowerBound && row.price <= upperBound);
        }
        const allNonZeroRows = processedRows.filter(row => row.totalVolume > 0.0001).sort((a, b) => b.price - a.price);
        if (!lastPrice || allNonZeroRows.length <= VISIBLE_PRICE_LEVELS) {
          return allNonZeroRows;
        }
        const groupedLastPrice = getGroupedPrice(lastPrice, tickSize);
        let closestIndex = allNonZeroRows.findIndex(row => row.price <= groupedLastPrice);
        if (closestIndex === -1) closestIndex = allNonZeroRows.length - 1;
        const halfRange = Math.floor(VISIBLE_PRICE_LEVELS / 2);
        let startIndex = Math.max(0, closestIndex - halfRange);
        let endIndex = startIndex + VISIBLE_PRICE_LEVELS;
        if (endIndex > allNonZeroRows.length) {
            endIndex = allNonZeroRows.length;
            startIndex = Math.max(0, endIndex - VISIBLE_PRICE_LEVELS);
        }
        return allNonZeroRows.slice(startIndex, endIndex);
      });
    }, aggregationInterval);
    return () => { ws.close(); clearInterval(intervalId); };
  }, [symbol, activeTimeframe]);

  const handleReset = () => { setData([]); };
  const isLoading = data.length === 0;
  
  const formatPrice = (price: number) => {
    const tickSize = getTickSize(symbol);
    const decimalPlaces = tickSize < 1 ? Math.max(2, -Math.log10(tickSize)) : 2;
    return price.toFixed(decimalPlaces);
  }

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value.toUpperCase();
    setSearchInput(query);
    if (query) {
      setFilteredSymbols(
        allSymbols
          .map(s => s.symbol)
          .filter(s => s.startsWith(query))
          .slice(0, 5)
      );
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
  
  return (
    <div className="h-full flex flex-col bg-background text-foreground">
      <div className="flex flex-wrap items-center justify-between p-3 border-b border-border gap-2">
        <div className="flex items-center gap-2">
          <div className="relative">
            <input
              type="text"
              value={searchInput}
              onChange={handleSearchChange}
              onFocus={() => setIsInputFocused(true)}
              onBlur={() => setTimeout(() => setIsInputFocused(false), 150)}
              placeholder="Search coin..."
              className="border rounded px-2 py-1 text-sm bg-background border-border font-semibold w-32"
            />
            {isInputFocused && filteredSymbols.length > 0 && (
              <ul className="absolute z-10 top-full mt-1 w-full bg-card border border-border rounded-md shadow-lg max-h-40 overflow-y-auto">
                {filteredSymbols.map(s => (
                  <li
                    key={s}
                    onMouseDown={() => handleSymbolSelect(s)}
                    className="px-3 py-2 text-sm cursor-pointer hover:bg-muted"
                  >
                    {s}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <span className="text-xs text-muted-foreground">Footprint</span>
        </div>
        <div className="flex items-center gap-1">
          {TIMEFRAMES.map((interval) => (
            <Button key={interval} variant={activeTimeframe === interval ? "default" : "ghost"} size="sm" onClick={() => setActiveTimeframe(interval)} className="h-7 px-2 text-xs">
              {interval}
            </Button>
          ))}
          <Button variant="outline" size="sm" onClick={handleReset} className="h-7 px-2 text-xs">
            Reset
          </Button>
        </div>
      </div>
      
      {isLoading ? (
        <div className="flex-1 flex items-center justify-center text-muted-foreground">
          Aggregating live trades for {symbol}...
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-2">
          <div className="space-y-[2px]">
            {data.map((row) => {
                const { ratio, dominantSide } = calculateImbalanceInfo(row.buyVolume, row.sellVolume);
                const isSignificant = ratio >= SIGNIFICANT_IMBALANCE_RATIO;
                const maxVolume = Math.max(...data.map(d => d.totalVolume), 1);
                const opacity = 0.2 + (row.totalVolume / maxVolume) * 0.8;
                let barColorClass = "bg-muted/20 border-muted/40";
                if (isSignificant) {
                    if (dominantSide === 'buy') barColorClass = "bg-green-500/30 border-green-500/50";
                    else barColorClass = "bg-red-500/30 border-red-500/50";
                }

                return (
                <div key={row.price} className="flex items-center gap-2 text-xs font-mono">
                    <div className="w-20 text-right text-foreground font-semibold">{formatPrice(row.price)}</div>
                    <div className="flex-1 relative h-6 flex items-center">
                    <div className={`absolute inset-0 border-y border-transparent ${barColorClass}`} style={{ opacity }} />
                    <div className="relative z-10 w-full flex items-center justify-center space-x-3">
                        <span className={`font-medium ${dominantSide === 'buy' && isSignificant ? 'text-green-300 font-bold' : 'text-green-500'}`}>{row.buyVolume.toFixed(2)}</span>
                        {ratio > 2 && ratio !== Infinity && (<span className={`text-xs ${isSignificant ? 'font-bold text-yellow-400' : 'text-muted-foreground'}`}>{Math.round(ratio)}:1</span>)}
                        <span className={`font-medium ${dominantSide === 'sell' && isSignificant ? 'text-red-300 font-bold' : 'text-red-500'}`}>{row.sellVolume.toFixed(2)}</span>
                    </div>
                    </div>
                    <div className="w-16 text-left text-muted-foreground">{row.totalVolume.toFixed(2)}</div>
                </div>
                );
            })}
          </div>
        </div>
      )}
    </div>
  )
}