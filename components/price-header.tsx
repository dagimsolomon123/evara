"use client"

import { useState, useEffect, useRef } from "react";
import { Wifi, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";

// --- TRADING SESSION DEFINITIONS (in UTC hours) ---
const SESSIONS = [
  { name: "London", openUTC: 8, closeUTC: 17, color: "bg-blue-500", textColor: "text-blue-50" },
  { name: "New York", openUTC: 13, closeUTC: 22, color: "bg-green-500", textColor: "text-green-50" },
  { name: "Asia", openUTC: 0, closeUTC: 9, color: "bg-red-500", textColor: "text-red-50" },
];

// --- HELPER FUNCTION to format time from milliseconds ---
const formatDuration = (ms: number) => {
  if (ms < 0) ms = 0;
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};

// --- MAIN COMPONENT ---
export function PriceHeader() {
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [lastPrice, setLastPrice] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [sessionData, setSessionData] = useState<any[]>([]);

  // Search state
  const [allSymbols, setAllSymbols] = useState<string[]>([]);
  const [searchInput, setSearchInput] = useState(symbol);
  const [filteredSymbols, setFilteredSymbols] = useState<string[]>([]);
  const [isInputFocused, setIsInputFocused] = useState(false);
  
  const wsRef = useRef<WebSocket | null>(null);

  // Effect to fetch all symbols once on mount
  useEffect(() => {
    const fetchAllSymbols = async () => {
      try {
        const res = await fetch('https://api.binance.com/api/v3/exchangeInfo');
        const data = await res.json();
        const usdtSymbols = data.symbols.filter((s: any) => s.quoteAsset === 'USDT' && s.status === 'TRADING').map((s: any) => s.symbol);
        setAllSymbols(usdtSymbols);
      } catch (error) { console.error("Failed to fetch symbols:", error); }
    };
    fetchAllSymbols();
  }, []);

  // Effect for the live WebSocket price feed
  useEffect(() => {
    if (wsRef.current) wsRef.current.close(1000, "Symbol changed");
    
    setLastPrice(0);
    setIsConnected(false);
    setSearchInput(symbol);
    
    const wsUrl = `wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@aggTrade`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => setIsConnected(true);
    ws.onclose = () => setIsConnected(false);
    ws.onerror = () => setIsConnected(false);
    
    ws.onmessage = (event) => {
      try {
        const trade = JSON.parse(event.data);
        setLastPrice(parseFloat(trade.p));
      } catch (e) { console.error("Parse error:", e); }
    };

    return () => { ws.close(1000, "Component unmounting"); };
  }, [symbol]);

  // --- THE FIX: The session timer logic is now correctly structured ---
  useEffect(() => {
    const intervalId = setInterval(() => {
      // All calculation logic is now directly inside the interval
      const now = new Date();
      
      const updatedSessions = SESSIONS.map(session => {
        // Use a consistent UTC-based "now" for all calculations
        const nowUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), now.getUTCHours(), now.getUTCMinutes(), now.getUTCSeconds()));
        
        const openTime = new Date(nowUTC);
        openTime.setUTCHours(session.openUTC, 0, 0, 0);

        const closeTime = new Date(nowUTC);
        closeTime.setUTCHours(session.closeUTC, 0, 0, 0);
        
        // Handle overnight sessions like Asia
        if (session.openUTC > session.closeUTC) { // i.e., opens at 00:00, closes at 09:00
            if (nowUTC.getUTCHours() < session.closeUTC) { // If it's 03:00, the session started yesterday
                openTime.setUTCDate(openTime.getUTCDate() - 1);
            }
            if (nowUTC.getUTCHours() >= session.openUTC) { // If it's 23:00, the session will close tomorrow
                closeTime.setUTCDate(closeTime.getUTCDate() + 1);
            }
        }
        
        const isActive = nowUTC >= openTime && nowUTC < closeTime;
        let countdown = 0;
        let status: 'ACTIVE' | 'UPCOMING';

        if (isActive) {
          status = 'ACTIVE';
          countdown = closeTime.getTime() - nowUTC.getTime();
        } else {
          status = 'UPCOMING';
          let nextOpen = openTime;
          if (nowUTC >= closeTime) {
            nextOpen.setUTCDate(nextOpen.getUTCDate() + 1);
          }
          countdown = nextOpen.getTime() - nowUTC.getTime();
        }
        return { ...session, status, countdown };
      });
      // This state update will now correctly trigger a re-render every second
      setSessionData(updatedSessions);
    }, 1000); // Update every second

    return () => clearInterval(intervalId); // Cleanup on unmount
  }, []); // Empty array is correct here, as the interval contains all it needs

  const formatPrice = (price: number) => {
    if (price === 0) return '...';
    const decimals = price > 10 ? 2 : price > 1 ? 3 : 4;
    return price.toFixed(decimals);
  }

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value.toUpperCase();
    setSearchInput(query);
    if (query) setFilteredSymbols(allSymbols.filter(s => s.startsWith(query)).slice(0, 5));
    else setFilteredSymbols([]);
  };

  const handleSymbolSelect = (selectedSymbol: string) => {
    setSymbol(selectedSymbol);
    setIsInputFocused(false);
  };

  return (
    <div className="bg-card border-b border-border px-4 py-2 flex items-center justify-between gap-6 text-sm">
      {/* Left Side: Symbol & Price */}
      <div className="flex items-center gap-4">
        <div className="relative">
          <input type="text" value={searchInput} onChange={handleSearchChange} onFocus={() => setIsInputFocused(true)} onBlur={() => setTimeout(() => setIsInputFocused(false), 150)} placeholder="Search..." className="border rounded px-2 py-1 bg-background border-border font-semibold w-32 text-sm"/>
          {isInputFocused && filteredSymbols.length > 0 && (<ul className="absolute z-20 top-full mt-1 w-full bg-card border rounded-md shadow-lg max-h-60 overflow-y-auto">{filteredSymbols.map(s => (<li key={s} onMouseDown={() => handleSymbolSelect(s)} className="px-3 py-2 text-sm cursor-pointer hover:bg-muted">{s}</li>))}</ul>)}
        </div>
        <div className="flex items-baseline gap-2">
            <span className={`text-xl font-bold font-mono`}>${formatPrice(lastPrice)}</span>
            {isConnected ? <Wifi className="h-4 w-4 text-green-500"/> : <WifiOff className="h-4 w-4 text-red-500"/>}
        </div>
      </div>

      {/* Right Side: Compact Session Timers */}
      <div className="flex items-center gap-4">
        {sessionData.map(session => (
          <div key={session.name} className={cn("flex items-center gap-2 transition-opacity", session.status !== 'ACTIVE' && 'opacity-40')}>
            <span className={cn("px-2 py-0.5 rounded text-xs font-bold", session.color, session.textColor)}>
              {session.name}
            </span>
            <div className="flex flex-col items-start leading-tight">
                <span className="text-xs text-muted-foreground -mb-0.5">
                    {session.status === 'ACTIVE' ? 'Closes' : 'Opens'}
                </span>
                <span className="font-mono font-semibold text-base">
                    {formatDuration(session.countdown)}
                </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}