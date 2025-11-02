"use client"

import { Line, LineChart, ResponsiveContainer } from "recharts"
import { TrendingUp, TrendingDown } from "lucide-react"

const generateMiniData = () => {
  return Array.from({ length: 30 }, () => ({
    value: Math.random() * 100,
  }))
}

interface MiniChartProps {
  coin: string
  title: string
}

export function MiniChart({ coin, title }: MiniChartProps) {
  const data = generateMiniData()
  const change = (Math.random() * 10 - 5).toFixed(2)
  const isPositive = Number.parseFloat(change) >= 0

  return (
    <div className="h-full flex flex-col p-3">
      <div className="flex items-center justify-between mb-2">
        <div>
          <div className="text-sm font-semibold text-foreground">{title}</div>
          <div className="text-xs text-muted-foreground">{coin}</div>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold font-mono text-foreground">${(Math.random() * 5000).toFixed(2)}</div>
          <div
            className={`text-xs font-medium flex items-center gap-1 ${isPositive ? "text-success" : "text-destructive"}`}
          >
            {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {Math.abs(Number.parseFloat(change))}%
          </div>
        </div>
      </div>
      <div className="flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <Line
              type="monotone"
              dataKey="value"
              stroke={isPositive ? "oklch(0.60 0.18 145)" : "oklch(0.55 0.22 15)"}
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
