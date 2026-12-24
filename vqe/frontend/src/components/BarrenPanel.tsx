import React, { useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { Loader2 } from "lucide-react";
import { api } from "../api";
import type { BarrenResult } from "../types";

export default function BarrenPanel() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<BarrenResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setLoading(true); setError(null);
    try {
      setData(await api.barrenScan({ n_samples: 200, seed: 1 }));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally { setLoading(false); }
  }

  // Least-squares fit of ln(variance) vs n to estimate the decay exponent.
  let slope: number | null = null;
  if (data && data.points.length > 1) {
    const xs = data.points.map((p) => p.n_qubits);
    const ys = data.points.map((p) => Math.log(p.variance));
    const n = xs.length;
    const mx = xs.reduce((a, b) => a + b, 0) / n;
    const my = ys.reduce((a, b) => a + b, 0) / n;
    const num = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0);
    const den = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
    slope = num / den;
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <button className="btn-primary text-base" onClick={run} disabled={loading}>
          {loading
            ? <><Loader2 size={16} className="animate-spin" /> Scanning…</>
            : "Run barren-plateau scan"}
        </button>
        <span className="text-small text-mute">
          Gradient variance of ⟨Z₀Z₁⟩ over random initializations vs qubit count (hardware-efficient ansatz).
        </span>
      </div>
      {error && <p className="text-ink text-base mb-2">{error}</p>}

      {data && (
        <div >
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={data.points} margin={{ top: 8, right: 16, bottom: 4, left: 8 }}>
              <CartesianGrid stroke="#E0E6F0" vertical={false} />
              <XAxis dataKey="n_qubits" tick={{ fill: "#58636F", fontSize: 14 }} axisLine={{ stroke: "#E0E6F0" }}
                tickLine={false} height={46} label={{ value: "number of qubits n", position: "insideBottom", offset: 2, fill: "#58636F", fontSize: 14 }} />
              <YAxis scale="log" domain={["auto", "auto"]} allowDataOverflow tick={{ fill: "#58636F", fontSize: 14 }}
                axisLine={false} tickLine={false} width={64}
                tickFormatter={(v: number) => v.toExponential(0)} />
              <Tooltip content={({ active, payload }: any) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload;
                return (
                  <div className="chart-tip">
                    <p style={{ color: "#58636F" }}>n = {d.n_qubits} ({d.n_params} params)</p>
                    <p style={{ color: "#1F2731" }}>Var = {d.variance.toExponential(3)}</p>
                  </div>
                );
              }} />
              <Line type="monotone" dataKey="variance" stroke="#2A4172" strokeWidth={2}
                dot={{ r: 4, fill: "#2A4172", stroke: "#2A4172" }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
          {slope !== null && (
            <p className="text-small text-mute mt-2 tabular-nums">
              Exponential fit: Var ∝ e<sup>{slope.toFixed(2)}·n</sup> · ideal 2-design slope = −ln 2 ≈ −0.69 ·
              gradient vanishes exponentially with system size (log scale).
            </p>
          )}
        </div>
      )}
    </div>
  );
}
