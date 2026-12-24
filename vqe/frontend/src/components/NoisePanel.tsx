import React, { useState } from "react";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceLine, ResponsiveContainer, Legend,
} from "recharts";
import { Loader2 } from "lucide-react";
import { api } from "../api";
import type { NoiseSweepResult } from "../types";

interface Config {
  hamiltonian: string;
  ansatz: string;
  reps: number;
  optimizer: string;
  init_strategy: string;
  max_iter: number;
  seed: number;
  shots: number;
  custom_pauli_list?: [number, string][];
}

export default function NoisePanel({ config }: { config: Config }) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<NoiseSweepResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setLoading(true); setError(null);
    try {
      setData(await api.noiseSweep(config));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally { setLoading(false); }
  }

  // Build grouped histogram data over the union of clean/noisy bitstrings.
  const histData = data
    ? Array.from(new Set([...Object.keys(data.clean_counts), ...Object.keys(data.noisy_counts)]))
        .sort((a, b) => parseInt(a, 2) - parseInt(b, 2))
        .map((b) => ({
          bits: `|${b}⟩`,
          noiseless: data.clean_counts[b] ?? 0,
          noisy: data.noisy_counts[b] ?? 0,
        }))
    : [];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <button className="btn-primary text-base" onClick={run} disabled={loading}>
          {loading
            ? <><Loader2 size={16} className="animate-spin" /> Sweeping…</>
            : "Run noise sweep"}
        </button>
        <span className="text-small text-mute">
          Optimizes noiselessly, then degrades the optimal state with depolarizing + readout noise.
        </span>
      </div>
      {error && <p className="text-ink text-base mb-2">{error}</p>}

      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-6">
          {/* Energy + fidelity vs noise */}
          <div>
            <p className="label mb-2">Energy & fidelity vs noise strength</p>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={data.points} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
                <CartesianGrid stroke="#E0E6F0" vertical={false} />
                <XAxis dataKey="noise" tick={{ fill: "#58636F", fontSize: 14 }} axisLine={{ stroke: "#E0E6F0" }}
                  tickLine={false} tickFormatter={(v: number) => v.toFixed(3)}
                  height={46} label={{ value: "noise p", position: "insideBottom", offset: 4, fill: "#58636F", fontSize: 14 }} />
                <YAxis yAxisId="E" tick={{ fill: "#2A4172", fontSize: 14 }} axisLine={false} tickLine={false}
                  width={48} tickFormatter={(v: number) => v.toFixed(2)} />
                <YAxis yAxisId="F" orientation="right" domain={[0, 1]} tick={{ fill: "#58636F", fontSize: 14 }}
                  axisLine={false} tickLine={false} width={36} />
                <Tooltip content={({ active, payload }: any) => {
                  if (!active || !payload?.length) return null;
                  const d = payload[0].payload;
                  return (
                    <div className="chart-tip">
                      <p style={{ color: "#58636F" }}>p = {d.noise}</p>
                      <p style={{ color: "#2A4172" }}>E = {d.energy.toFixed(4)}</p>
                      <p style={{ color: "#58636F" }}>F = {d.fidelity.toFixed(4)}</p>
                    </div>
                  );
                }} />
                <ReferenceLine yAxisId="E" y={data.exact_ground_energy} stroke="#58636F" strokeDasharray="5 3"
                  label={{ value: `exact ${data.exact_ground_energy.toFixed(2)}`, fill: "#58636F", fontSize: 14, position: "insideBottomRight" }} />
                <Line yAxisId="E" type="monotone" dataKey="energy" stroke="#2A4172" strokeWidth={2} dot={{ r: 2.5 }} isAnimationActive={false} name="Energy" />
                <Line yAxisId="F" type="monotone" dataKey="fidelity" stroke="#6A7BA3" strokeWidth={2} strokeDasharray="2 4" dot={{ r: 3, strokeDasharray: "none" }} isAnimationActive={false} name="Fidelity" />
                <Legend wrapperStyle={{ fontSize: 14 }} formatter={(name) => <span style={{ color: "#1F2731" }}>{name}</span>} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Clean vs noisy histogram */}
          <div>
            <p className="label mb-2">Histogram: noiseless vs noisy (p = {data.max_noise})</p>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={histData} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
                <CartesianGrid stroke="#E0E6F0" vertical={false} />
                <XAxis dataKey="bits" tick={{ fill: "#58636F", fontSize: data.n_qubits > 3 ? 13 : 14 }}
                  axisLine={{ stroke: "#E0E6F0" }} tickLine={false} interval={0}
                  angle={data.n_qubits > 3 ? -45 : 0} textAnchor={data.n_qubits > 3 ? "end" : "middle"}
                  height={data.n_qubits > 3 ? 48 : 24} />
                <YAxis tick={{ fill: "#58636F", fontSize: 14 }} axisLine={false} tickLine={false} width={44} />
                <Tooltip cursor={{ fill: "#ECF0F6" }} contentStyle={{ background: "#FCFDFE", border: "1px solid #1F2731", fontSize: 14 }} itemStyle={{ color: "#1F2731" }} />
                <Legend wrapperStyle={{ fontSize: 14 }} formatter={(name) => <span style={{ color: "#1F2731" }}>{name}</span>} />
                <Bar dataKey="noiseless" fill="#C0C9DD" isAnimationActive={false} />
                <Bar dataKey="noisy" fill="#2A4172" isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
