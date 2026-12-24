import React from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

interface Props {
  counts: Record<string, number>;
  shots: number;
  nQubits: number;
}

export default function MeasurementHistogram({ counts, shots, nQubits }: Props) {
  // Sort bitstrings by their integer value for a stable, readable x-axis.
  const data = Object.entries(counts)
    .sort(([a], [b]) => parseInt(a, 2) - parseInt(b, 2))
    .map(([bits, c]) => ({
      bits: `|${bits}⟩`,
      count: c,
      prob: c / shots,
    }));

  return (
    <div>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="#E0E6F0" vertical={false} />
          <XAxis
            dataKey="bits"
            tick={{ fill: "#58636F", fontSize: nQubits > 3 ? 13 : 14 }}
            axisLine={{ stroke: "#E0E6F0" }}
            tickLine={false}
            angle={nQubits > 3 ? -45 : 0}
            textAnchor={nQubits > 3 ? "end" : "middle"}
            height={nQubits > 3 ? 48 : 24}
            interval={0}
          />
          <YAxis
            tick={{ fill: "#58636F", fontSize: 14 }}
            axisLine={false}
            tickLine={false}
            width={44}
          />
          <Tooltip
            cursor={{ fill: "#ECF0F6" }}
            content={({ active, payload }: any) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload;
              return (
                <div className="chart-tip">
                  <p style={{ color: "#1F2731", fontWeight: 600 }}>{d.bits}</p>
                  <p style={{ color: "#58636F" }}>
                    {d.count} shots · {(d.prob * 100).toFixed(1)}%
                  </p>
                </div>
              );
            }}
          />
          <Bar dataKey="count" fill="#6A7BA3" maxBarSize={96} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
      <p className="text-small text-mute mt-2 tabular-nums">
        {shots.toLocaleString()} shots · {data.length} distinct outcome{data.length !== 1 ? "s" : ""} · sampled from optimal state
      </p>
    </div>
  );
}
