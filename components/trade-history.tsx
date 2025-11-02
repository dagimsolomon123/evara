"use client"

import { ScrollArea } from "@/components/ui/scroll-area"

const generateTrades = () => {
  return Array.from({ length: 30 }, (_, i) => ({
    time: new Date(Date.now() - i * 60000).toLocaleTimeString(),
    price: (67000 + Math.random() * 500 - 250).toFixed(2),
    amount: (Math.random() * 2).toFixed(4),
    type: Math.random() > 0.5 ? "buy" : "sell",
  }))
}

interface TradeHistoryProps {
  coin: string
}

export function TradeHistory({ coin }: TradeHistoryProps) {
  const trades = generateTrades()

  return (
    <div className="h-full flex flex-col">
      <div className="p-3 border-b border-border">
        <h3 className="text-sm font-semibold text-foreground">Recent Trades</h3>
      </div>
      <div className="grid grid-cols-3 gap-2 px-3 py-2 text-xs text-muted-foreground border-b border-border">
        <div>Time</div>
        <div className="text-right">Price (USDT)</div>
        <div className="text-right">Amount</div>
      </div>
      <ScrollArea className="flex-1">
        <div className="px-3">
          {trades.map((trade, i) => (
            <div key={i} className="grid grid-cols-3 gap-2 py-1.5 text-xs font-mono border-b border-border/50">
              <div className="text-muted-foreground">{trade.time}</div>
              <div className={`text-right ${trade.type === "buy" ? "text-success" : "text-destructive"}`}>
                {trade.price}
              </div>
              <div className="text-right text-foreground">{trade.amount}</div>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}
