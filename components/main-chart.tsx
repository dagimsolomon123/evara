"use client"

import { Line, LineChart, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip } from "recharts"
import { Button } from "@/components/ui/button"

const generateChartData = () => {
  const data = []
  const basePrice = 67000
  for (let i = 0; i < 100; i++) {
    data.push({
      time: `${i}m`,
      price: basePrice + Math.random() * 2000 - 1000,
    })
  }
  return data
}

interface MainChartProps {
  coin: string
}

export function MainChart({ coin }: MainChartProps) {
  const data = generateChartData()

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between p-3 border-b border-border">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-foreground">Price Chart</span>
        </div>
        <div className="flex items-center gap-1">
          {["1m", "5m", "15m", "1h", "4h", "1d"].map((interval) => (
            <Button
              key={interval}
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              {interval}
            </Button>
          ))}
        </div>
      </div>
      <div className="flex-1 p-4">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.01 240)" />
            <XAxis dataKey="time" stroke="oklch(0.55 0.01 240)" tick={{ fontSize: 11 }} />
            <YAxis stroke="oklch(0.55 0.01 240)" tick={{ fontSize: 11 }} domain={["dataMin", "dataMax"]} />
            <Tooltip
              contentStyle={{
                backgroundColor: "oklch(0.15 0.01 240)",
                border: "1px solid oklch(0.22 0.01 240)",
                borderRadius: "6px",
                color: "oklch(0.95 0.01 240)",
              }}
            />
            <Line type="monotone" dataKey="price" stroke="oklch(0.65 0.25 240)" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
