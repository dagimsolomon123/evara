"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface TradingPanelProps {
  coin: string
}

export function TradingPanel({ coin }: TradingPanelProps) {
  const [amount, setAmount] = useState("")
  const [price, setPrice] = useState("")

  return (
    <div className="h-full flex flex-col">
      <div className="p-3 border-b border-border">
        <h3 className="text-sm font-semibold text-foreground">Trade</h3>
      </div>
      <div className="flex-1 p-3">
        <Tabs defaultValue="buy" className="h-full flex flex-col">
          <TabsList className="grid w-full grid-cols-2 bg-secondary">
            <TabsTrigger
              value="buy"
              className="data-[state=active]:bg-success data-[state=active]:text-success-foreground"
            >
              Buy
            </TabsTrigger>
            <TabsTrigger
              value="sell"
              className="data-[state=active]:bg-destructive data-[state=active]:text-destructive-foreground"
            >
              Sell
            </TabsTrigger>
          </TabsList>
          <TabsContent value="buy" className="flex-1 space-y-3 mt-3">
            <div className="space-y-2">
              <Label htmlFor="buy-price" className="text-xs text-muted-foreground">
                Price (USDT)
              </Label>
              <Input
                id="buy-price"
                placeholder="0.00"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="font-mono bg-secondary border-border text-foreground"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="buy-amount" className="text-xs text-muted-foreground">
                Amount (BTC)
              </Label>
              <Input
                id="buy-amount"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="font-mono bg-secondary border-border text-foreground"
              />
            </div>
            <div className="flex gap-2">
              {["25%", "50%", "75%", "100%"].map((percent) => (
                <Button key={percent} variant="outline" size="sm" className="flex-1 text-xs bg-transparent">
                  {percent}
                </Button>
              ))}
            </div>
            <div className="pt-2">
              <div className="flex justify-between text-xs mb-2">
                <span className="text-muted-foreground">Total</span>
                <span className="font-mono text-foreground">0.00 USDT</span>
              </div>
              <Button className="w-full bg-success hover:bg-success/90 text-success-foreground">
                Buy {coin.replace("USDT", "")}
              </Button>
            </div>
          </TabsContent>
          <TabsContent value="sell" className="flex-1 space-y-3 mt-3">
            <div className="space-y-2">
              <Label htmlFor="sell-price" className="text-xs text-muted-foreground">
                Price (USDT)
              </Label>
              <Input
                id="sell-price"
                placeholder="0.00"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="font-mono bg-secondary border-border text-foreground"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sell-amount" className="text-xs text-muted-foreground">
                Amount (BTC)
              </Label>
              <Input
                id="sell-amount"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="font-mono bg-secondary border-border text-foreground"
              />
            </div>
            <div className="flex gap-2">
              {["25%", "50%", "75%", "100%"].map((percent) => (
                <Button key={percent} variant="outline" size="sm" className="flex-1 text-xs bg-transparent">
                  {percent}
                </Button>
              ))}
            </div>
            <div className="pt-2">
              <div className="flex justify-between text-xs mb-2">
                <span className="text-muted-foreground">Total</span>
                <span className="font-mono text-foreground">0.00 USDT</span>
              </div>
              <Button className="w-full bg-destructive hover:bg-destructive/90 text-destructive-foreground">
                Sell {coin.replace("USDT", "")}
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
