// ./components/order-book.tsx

"use client"

import { useState, useEffect, useRef } from "react"
import { cn } from "@/lib/utils" // Assuming you have a utility for classnames

interface OrderBookLevel {
  price: string
  quantity: string
}

const MAX_LEVELS = 15; // Number of levels to display on each side

export function OrderBook({ coin = "BTCUSDT" }: { coin?: string }) {
  const [bids, setBids] = useState<OrderBookLevel[]>([])
  const [asks, setAsks] = useState<OrderBookLevel[]>([])
  const [spread, setSpread] = useState<number | null>(null)
  const wsRef = useRef<WebSocket | null>(null)

  useEffect(() => {
    // 1. Close any existing connection
    if (wsRef.current) {
      wsRef.current.close()
    }
    setBids([]); setAsks([]); // Clear old data

    // 2. Connect to the WebSocket depth stream
    const ws = new WebSocket(`wss://stream.binance.com:9443/ws/${coin.toLowerCase()}@depth`)
    wsRef.current = ws

    ws.onopen = () => console.log(`OrderBook WebSocket connected for ${coin}`)
    ws.onerror = (error) => console.error("OrderBook WebSocket error:", error)
    ws.onclose = () => console.log(`OrderBook WebSocket disconnected for ${coin}`)

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      // 'b' for bids, 'a' for asks
      if (data.b && data.a) {
        const processedBids = data.b.slice(0, MAX_LEVELS).filter((level: any[]) => parseFloat(level[1]) > 0)
        const processedAsks = data.a.slice(0, MAX_LEVELS).filter((level: any[]) => parseFloat(level[1]) > 0)
        
        setBids(processedBids.map(([price, quantity]: any[]) => ({ price, quantity })))
        setAsks(processedAsks.map(([price, quantity]: any[]) => ({ price, quantity })))
        
        // Calculate spread
        if (processedBids.length > 0 && processedAsks.length > 0) {
          const highestBid = parseFloat(processedBids[0].price)
          const lowestAsk = parseFloat(processedAsks[0].price)
          setSpread(lowestAsk - highestBid)
        }
      }
    }

    // 3. Cleanup on component unmount or coin change
    return () => {
      if (ws) ws.close()
    }
  }, [coin])

  const formatPrice = (price: string) => {
    return parseFloat(price).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  }
  
  // Calculate total volumes for depth visualization
  const bidTotalVolume = bids.reduce((acc, level) => acc + parseFloat(level.quantity), 0);
  const askTotalVolume = asks.reduce((acc, level) => acc + parseFloat(level.quantity), 0);
  const maxCumulativeVolume = Math.max(bidTotalVolume, askTotalVolume);

  const renderLevels = (levels: OrderBookLevel[], isBids: boolean) => {
    let cumulativeVolume = 0;
    const sortedLevels = isBids ? levels : [...levels].reverse();

    return sortedLevels.map((level, index) => {
        cumulativeVolume += parseFloat(level.quantity);
        const depthPercentage = (cumulativeVolume / maxCumulativeVolume) * 100;

        return (
            <div key={index} className="relative flex justify-between text-xs font-mono h-5 items-center px-2">
                <div 
                    className={cn("absolute top-0 bottom-0", isBids ? "left-0 bg-green-500/10" : "right-0 bg-red-500/10")}
                    style={{ width: `${depthPercentage}%` }}
                />
                <span className={cn("relative", isBids ? "text-green-400" : "text-foreground")}>{formatPrice(level.price)}</span>
                <span className="relative">{parseFloat(level.quantity).toFixed(3)}</span>
                <span className={cn("relative", isBids ? "text-foreground" : "text-red-400")}>{cumulativeVolume.toFixed(3)}</span>
            </div>
        )
    });
  }

  return (
    <div className="h-full flex flex-col bg-card text-foreground">
      <div className="p-3 border-b border-border">
        <h3 className="text-sm font-semibold">Order Book <span className="text-muted-foreground">{coin}</span></h3>
      </div>
      <div className="grid grid-cols-3 text-xs text-muted-foreground px-2 py-1 border-b border-border font-sans">
        <span>Price (USDT)</span>
        <span className="text-center">Size ({coin.replace('USDT', '')})</span>
        <span className="text-right">Total</span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {/* Asks */}
        <div className="flex flex-col-reverse">
            {renderLevels(asks, false)}
        </div>
        
        {/* Spread */}
        <div className="py-1 px-2 my-1 border-y border-border text-center font-bold text-lg">
            {spread !== null ? spread.toFixed(2) : '---'}
        </div>
        
        {/* Bids */}
        <div>
            {renderLevels(bids, true)}
        </div>
      </div>
    </div>
  )
}