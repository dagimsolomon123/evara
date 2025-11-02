"use client"

import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts"

const generateDepthData = () => {
  const data = []
  for (let i = 0; i < 50; i++) {
    data.push({
      price: 67000 - 500 + i * 20,
      buyDepth: Math.random() * 100,
      sellDepth: Math.random() * 100,
    })
  }
  return data
}

interface MarketDepthProps {
  coin: string
}

export function MarketDepth({ coin }: MarketDepthProps) {
  const data = generateDepthData()

  return (
    <div className="h-full flex flex-col">
      <div className="p-3 border-b border-border">
        <h3 className="text-sm font-semibold text-foreground">Market Depth</h3>
      </div>
      <div className="flex-1 p-4">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <XAxis dataKey="price" stroke="oklch(0.55 0.01 240)" tick={{ fontSize: 10 }} />
            <YAxis stroke="oklch(0.55 0.01 240)" tick={{ fontSize: 10 }} />
            <Tooltip
              contentStyle={{
                backgroundColor: "oklch(0.15 0.01 240)",
                border: "1px solid oklch(0.22 0.01 240)",
                borderRadius: "6px",
                color: "oklch(0.95 0.01 240)",
              }}
            />
            <Area
              type="stepAfter"
              dataKey="buyDepth"
              stroke="oklch(0.60 0.18 145)"
              fill="oklch(0.60 0.18 145)"
              fillOpacity={0.3}
            />
            <Area
              type="stepBefore"
              dataKey="sellDepth"
              stroke="oklch(0.55 0.22 15)"
              fill="oklch(0.55 0.22 15)"
              fillOpacity={0.3}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
