// ./components/volume-profile.tsx

"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"

interface ProfileData {
  price: number
  volume: number
}

// Volume Profile calculation constants
const VALUE_AREA_PERCENT = 0.70; // 70% for Value Area

export function VolumeProfile({ coin = "BTCUSDT" }: { coin?: string }) {
  // --- NEW: State for symbol management and search ---
  const [symbol, setSymbol] = useState(coin)
  const [allSymbols, setAllSymbols] = useState<string[]>([])
  const [searchInput, setSearchInput] = useState(coin)
  const [filteredSymbols, setFilteredSymbols] = useState<string[]>([])
  const [isInputFocused, setIsInputFocused] = useState(false)

  // --- Main component state ---
  const [profileData, setProfileData] = useState<ProfileData[]>([])
  const [poc, setPoc] = useState<number | null>(null)
  const [valueArea, setValueArea] = useState<{ high: number; low: number } | null>(null)
  
  const tradeDataRef = useRef<Map<number, number>>(new Map())
  const wsRef = useRef<WebSocket | null>(null)

  // --- NEW: Effect to fetch all available symbols once on mount ---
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
        console.error("Failed to fetch exchange info for Volume Profile:", error);
      }
    };
    fetchAllSymbols();
  }, []);

  // --- UPDATED: Main Logic now depends on internal `symbol` state ---
  useEffect(() => {
    // Cleanup previous connection and state
    if (wsRef.current) wsRef.current.close()
    tradeDataRef.current.clear()
    setProfileData([]); setPoc(null); setValueArea(null);
    setSearchInput(symbol); // Sync input field with the active symbol

    const getTickSize = (price: number): number => {
        if (price > 50000) return 10;
        if (price > 2000) return 1;
        if (price > 100) return 0.1;
        return 0.01;
    };

    // Use internal `symbol` state for the connection
    const ws = new WebSocket(`wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@aggTrade`)
    wsRef.current = ws;

    ws.onmessage = (event) => {
      const trade = JSON.parse(event.data)
      const price = parseFloat(trade.p)
      const quantity = parseFloat(trade.q)
      const tickSize = getTickSize(price);
      
      const groupedPrice = Math.floor(price / tickSize) * tickSize;
      const currentVolume = tradeDataRef.current.get(groupedPrice) || 0;
      tradeDataRef.current.set(groupedPrice, currentVolume + quantity);
    };

    const intervalId = setInterval(() => {
        // ... (The processing logic inside the interval remains exactly the same)
        if (tradeDataRef.current.size === 0) return;
        const dataArray = Array.from(tradeDataRef.current.entries()).map(([price, volume]) => ({ price, volume }))
        let totalVolume = 0;
        let pocPrice: number | null = null;
        let maxVolume = 0;
        dataArray.forEach(item => {
            totalVolume += item.volume;
            if (item.volume > maxVolume) {
            maxVolume = item.volume;
            pocPrice = item.price;
            }
        });
        setPoc(pocPrice);
        if (pocPrice) {
            const vaVolume = totalVolume * VALUE_AREA_PERCENT;
            let currentVaVolume = dataArray.find(d => d.price === pocPrice)!.volume;
            let high = pocPrice;
            let low = pocPrice;
            const sortedByPrice = [...dataArray].sort((a, b) => a.price - b.price);
            let pocIndex = sortedByPrice.findIndex(d => d.price === pocPrice);
            let i = pocIndex - 1;
            let j = pocIndex + 1;
            while (currentVaVolume < vaVolume && (i >= 0 || j < sortedByPrice.length)) {
                const volAbove = j < sortedByPrice.length ? sortedByPrice[j].volume : -1;
                const volBelow = i >= 0 ? sortedByPrice[i].volume : -1;
                if (volAbove > volBelow) {
                    currentVaVolume += volAbove;
                    high = sortedByPrice[j].price;
                    j++;
                } else {
                    currentVaVolume += volBelow;
                    low = sortedByPrice[i].price;
                    i--;
                }
            }
            setValueArea({ high, low });
        }
        setProfileData(dataArray.sort((a, b) => b.price - a.price));
    }, 2000);

    return () => {
      clearInterval(intervalId);
      if (ws) ws.close();
    }
  }, [symbol]) // CRITICAL: Dependency is now `symbol` state, not `coin` prop

  // --- NEW: Handlers for search input and symbol selection ---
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
  
  const handleReset = () => {
    tradeDataRef.current.clear();
    setProfileData([]);
    setPoc(null);
    setValueArea(null);
  }

  const maxVolume = Math.max(...profileData.map(d => d.volume), 0);

  return (
    <div className="h-full flex flex-col bg-card text-foreground">
      {/* --- UPDATED: Header now includes the search input --- */}
      <div className="p-3 border-b border-border flex justify-between items-center gap-2">
        <div className="flex items-center gap-2">
            <div className="relative">
                <input
                    type="text"
                    value={searchInput}
                    onChange={handleSearchChange}
                    onFocus={() => setIsInputFocused(true)}
                    onBlur={() => setTimeout(() => setIsInputFocused(false), 150)}
                    placeholder="Search..."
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
            <span className="text-xs text-muted-foreground">Profile</span>
        </div>
        <Button variant="outline" size="sm" onClick={handleReset} className="h-7 px-2 text-xs">
          Reset
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-px">
        {/* The rendering logic for the profile bars remains the same */}
        {profileData.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm">
            Aggregating live trades for {symbol}...
          </div>
        ) : profileData.map(({ price, volume }) => {
          const isPoc = price === poc;
          const isInValueArea = valueArea && price >= valueArea.low && price <= valueArea.high;
          const barWidth = maxVolume > 0 ? (volume / maxVolume) * 100 : 0;
          
          return (
            <div key={price} className="flex items-center text-xs font-mono">
              <span className="w-20 text-right pr-2 text-muted-foreground">{price.toFixed(2)}</span>
              <div className="flex-1 relative h-4">
                <div 
                  className={`absolute left-0 top-0 bottom-0 ${isPoc ? 'bg-yellow-500/50' : isInValueArea ? 'bg-blue-500/40' : 'bg-muted/30'}`}
                  style={{ width: `${barWidth}%` }}
                />
                {isPoc && <div className="absolute left-0 top-0 bottom-0 border-l-2 border-yellow-400" style={{ width: `${barWidth}%` }} />}
                {price === valueArea?.high && <div className="absolute left-0 top-0 bottom-0 border-l-2 border-blue-400 opacity-70" style={{ width: `${barWidth}%` }} />}
                {price === valueArea?.low && <div className="absolute left-0 top-0 bottom-0 border-l-2 border-blue-400 opacity-70" style={{ width: `${barWidth}%` }} />}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}