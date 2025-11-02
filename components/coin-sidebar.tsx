"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Search, TrendingUp, TrendingDown } from "lucide-react"
import { cn } from "@/lib/utils"

const POPULAR_COINS = [
  { symbol: "BTCUSDT", name: "Bitcoin", price: "67,234.50", change: 2.34, volume: "28.5B" },
  { symbol: "ETHUSDT", name: "Ethereum", price: "3,456.78", change: 1.87, volume: "15.2B" },
  { symbol: "BNBUSDT", name: "BNB", price: "589.23", change: -0.45, volume: "2.1B" },
  { symbol: "SOLUSDT", name: "Solana", price: "145.67", change: 5.23, volume: "3.8B" },
  { symbol: "XRPUSDT", name: "Ripple", price: "0.5234", change: -1.23, volume: "1.9B" },
  { symbol: "ADAUSDT", name: "Cardano", price: "0.4567", change: 3.45, volume: "890M" },
  { symbol: "DOGEUSDT", name: "Dogecoin", price: "0.0823", change: 8.92, volume: "1.2B" },
  { symbol: "MATICUSDT", name: "Polygon", price: "0.7845", change: -2.34, volume: "567M" },
  { symbol: "DOTUSDT", name: "Polkadot", price: "6.234", change: 1.56, volume: "432M" },
  { symbol: "AVAXUSDT", name: "Avalanche", price: "34.56", change: 4.23, volume: "678M" },
  { symbol: "LINKUSDT", name: "Chainlink", price: "14.23", change: -0.89, volume: "345M" },
  { symbol: "UNIUSDT", name: "Uniswap", price: "8.456", change: 2.67, volume: "234M" },
]

interface CoinSidebarProps {
  selectedCoin: string
  onSelectCoin: (coin: string) => void
}

export function CoinSidebar({ selectedCoin, onSelectCoin }: CoinSidebarProps) {
  const [search, setSearch] = useState("")

  const filteredCoins = POPULAR_COINS.filter(
    (coin) =>
      coin.symbol.toLowerCase().includes(search.toLowerCase()) ||
      coin.name.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <div className="w-72 bg-card border-r border-border flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-border">
        <h2 className="text-lg font-semibold mb-3 text-foreground">Markets</h2>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search coins..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-secondary border-border text-foreground"
          />
        </div>
      </div>

      {/* Coin List */}
      <ScrollArea className="flex-1">
        <div className="p-2">
          {filteredCoins.map((coin) => (
            <button
              key={coin.symbol}
              onClick={() => onSelectCoin(coin.symbol)}
              className={cn(
                "w-full p-3 rounded-md text-left transition-colors hover:bg-accent",
                selectedCoin === coin.symbol && "bg-accent",
              )}
            >
              <div className="flex items-start justify-between mb-1">
                <div>
                  <div className="font-semibold text-sm text-foreground">{coin.symbol.replace("USDT", "")}</div>
                  <div className="text-xs text-muted-foreground">{coin.name}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm text-foreground">${coin.price}</div>
                  <div
                    className={cn(
                      "text-xs font-medium flex items-center justify-end gap-1",
                      coin.change >= 0 ? "text-success" : "text-destructive",
                    )}
                  >
                    {coin.change >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {Math.abs(coin.change)}%
                  </div>
                </div>
              </div>
              <div className="text-xs text-muted-foreground">Vol: {coin.volume}</div>
            </button>
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}
