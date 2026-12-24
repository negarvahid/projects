import React from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceLine, ResponsiveContainer,
} from "recharts";
import type { VQEIteration } from "../types";

interface Props {
  iterations: VQEIteration[];
  currentIdx: number;
  groundTruth?: number;
  units: string;
}

export default function EnergyPlot({ iterations, currentIdx, groundTruth, units }: Props) {
  const visible = iterations.slice(0, currentIdx + 1);
  const minE = Math.min(...visible.map((i) => i.energy));
  const maxE = Math.max(...visible.map((i) => i.energy));
  const pad = (maxE - minE) * 0.15 || 0.1;

  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={iterations} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="#E0E6F0" vertical={false} />
        <XAxis
          dataKey="iteration"
          tick={{ fill: "#58636F", fontSize: 14 }}
          axisLine={{ stroke: "#E0E6F0" }}
          tickLine={false}
          height={46}
          label={{ value: "Iteration", position: "insideBottom", offset: 2, fill: "#58636F", fontSize: 14 }}
        />
        <YAxis
          domain={[minE - pad, maxE + pad]}
          tick={{ fill: "#58636F", fontSize: 14 }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v: number) => v.toFixed(2)}
          width={52}
        />
        {/* Inline tooltip to avoid Recharts overload on typed content prop */}
        <Tooltip
          content={({ active, payload, label }: any) => {
            if (!active || !payload?.length) return null;
            return (
              <div className="chart-tip">
                <p style={{ color: "#58636F" }}>Iteration {label}</p>
                <p style={{ color: "#1F2731", fontWeight: 600 }}>
                  E = {Number(payload[0].value).toFixed(5)} {units}
                </p>
              </div>
            );
          }}
        />
        {groundTruth !== undefined && (
          <ReferenceLine
            y={groundTruth}
            stroke="#58636F"
            strokeDasharray="5 3"
            strokeWidth={1.5}
            label={{ value: `FCI ${groundTruth.toFixed(3)}`, fill: "#58636F", fontSize: 14, position: "insideBottomRight", offset: 6 }}
          />
        )}
        <Line
          type="monotone"
          dataKey="energy"
          stroke="#2A4172"
          strokeWidth={2}
          /* Use any to bypass strict Recharts dot prop overloads */
          dot={((props: any) => {
            const { cx, cy, index } = props;
            if (cx == null || cy == null) return null;
            if (index === currentIdx) return (
              <g key={index}>
                <circle cx={cx} cy={cy} r={7} fill="#2A4172" />
              </g>
            );
            if (index < currentIdx) return <circle key={index} cx={cx} cy={cy} r={2.5} fill="#6A7BA3" />;
            return <g key={index} />;
          }) as any}
          activeDot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
