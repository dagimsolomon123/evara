// ./app/page.tsx (or your dashboard route)

"use client"

import { CandlestickChart } from "@/components/candlestick-chart"
import { FootprintChart } from "@/components/footprint-chart"
import { PriceHeader } from "@/components/price-header"
import { VolumeProfile } from "@/components/volume-profile" // New Import
import { OrderBook } from "@/components/order-book"       // New Import

export default function TradingDashboard() {
  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      <div className="flex-1 flex flex-col overflow-hidden">
        <PriceHeader />
        
        {/* --- Updated to a 2x2 grid layout --- */}
        <div className="flex-1 grid grid-cols-2 grid-rows-2 gap-[1px] bg-border p-[1px] overflow-hidden">
          
          <ChartContainer>
            <CandlestickChart key="candlestick-main" coin="BTCUSDT" />
          </ChartContainer>

          <ChartContainer>
            {/* New Volume Profile Component */}
            <VolumeProfile key="volume-profile-main" coin="BTCUSDT" />
          </ChartContainer>

          <ChartContainer>
            <FootprintChart key="footprint-main" coin="BTCUSDT" />
          </ChartContainer>
          
          <ChartContainer>
             {/* New Order Book Component */}
            <OrderBook key="order-book-main" coin="BTCUSDT" />
          </ChartContainer>

        </div>
      </div>
    </div>
  )
}

function ChartContainer({ children }: { children: React.ReactNode }) {
  // We removed rounded-lg as it doesn't look as good in a tight grid
  return (
    <div className="bg-card p-2 flex flex-col overflow-hidden min-h-0"> 
      {children}
    </div>
  )
}