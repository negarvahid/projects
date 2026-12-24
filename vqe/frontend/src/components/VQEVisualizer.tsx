import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Play, Pause, SkipBack, SkipForward, ChevronLeft, ChevronRight,
  ChevronDown, ChevronUp, Shuffle, RefreshCw, Loader2, CheckCircle2, XCircle, Clock,
} from "lucide-react";
import { api } from "../api";
import type { HamiltonianMeta, IBMSubmitResponse, IBMResultResponse } from "../api";
import type { VQEResult, AnsatzInfo } from "../types";
import CircuitDiagram from "./CircuitDiagram";
import EnergyPlot from "./EnergyPlot";
import BlochSphere from "./BlochSphere";
import StateVector from "./StateVector";
import ParameterHeatmap from "./ParameterHeatmap";
import MeasurementHistogram from "./MeasurementHistogram";
import NoisePanel from "./NoisePanel";
import BarrenPanel from "./BarrenPanel";
import IBMResultsViz from "./IBMResultsViz";

const SPEED_OPTIONS = [0.5, 1, 2, 4];
const OPTIMIZERS = ["COBYLA", "Powell", "Nelder-Mead"];
const ENCODINGS = [
  { key: "",       label: "Default (2q reduced)" },
  { key: "jw",     label: "Jordan-Wigner (4q)" },
  { key: "bk",     label: "Bravyi-Kitaev (4q)" },
  { key: "parity", label: "Parity (4q)" },
];
const INIT_STRATEGIES = [
  { key: "random", label: "Random (−π … +π)" },
  { key: "near_zero", label: "Near-zero (±0.1)" },
  { key: "zeros", label: "All zeros" },
  { key: "pi_fractions", label: "π-fractions" },
];

type PanelKey = "circuit" | "bloch" | "energy" | "states" | "heatmap" | "measurement" | "noise" | "barren";
const ALL_PANELS: { key: PanelKey; label: string }[] = [
  { key: "circuit",     label: "Circuit" },
  { key: "bloch",       label: "Bloch Spheres" },
  { key: "energy",      label: "Energy Plot" },
  { key: "states",      label: "State Distribution" },
  { key: "heatmap",     label: "Param Heatmap" },
  { key: "measurement", label: "Measurement" },
  { key: "noise",       label: "Noise" },
  { key: "barren",      label: "Barren Plateaus" },
];

function parseCustomHamiltonian(text: string): [number, string][] | null {
  try {
    const lines = text.trim().split("\n").filter(Boolean);
    const result: [number, string][] = [];
    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      if (parts.length < 2) return null;
      const coeff = parseFloat(parts[0]);
      const pauli = parts[1].toUpperCase();
      if (isNaN(coeff) || !/^[XYZI]+$/.test(pauli)) return null;
      result.push([coeff, pauli]);
    }
    if (!result.length) return null;
    const n = result[0][1].length;
    if (result.some(([, p]) => p.length !== n)) return null;
    return result;
  } catch { return null; }
}

function IBMStatusBadge({ status }: { status: string | null }) {
  if (!status) return <span className="text-mute text-small">--</span>;
  const MAP: Record<string, { icon: React.ReactNode; label: string }> = {
    submitted:    { icon: <Clock size={16} />,  label: "submitted" },
    queued:       { icon: <Clock size={16} />,  label: "queued" },
    initializing: { icon: <Loader2 size={16} className="animate-spin" />, label: "initializing" },
    running:      { icon: <Loader2 size={16} className="animate-spin" />, label: "running" },
    done:         { icon: <CheckCircle2 size={16} />, label: "done" },
    error:        { icon: <XCircle size={16} />,    label: "error" },
  };
  const m = MAP[status] ?? { icon: null, label: status };
  return (
    <span className="flex items-center gap-1 text-small">
      {m.icon}{m.label}
    </span>
  );
}

export default function VQEVisualizer() {
  const [hamiltonians, setHamiltonians] = useState<Record<string, HamiltonianMeta>>({});
  const [ansatze, setAnsatze] = useState<Record<string, AnsatzInfo>>({});

  // Config
  const [selectedHam, setSelectedHam]     = useState("h2");
  const [selectedAnsatz, setSelectedAnsatz] = useState("real_amplitudes");
  const [reps, setReps]                   = useState(2);
  const [maxIter, setMaxIter]             = useState(80);
  const [optimizer, setOptimizer]         = useState("COBYLA");
  const [initStrategy, setInitStrategy]   = useState("random");
  const [seed, setSeed]                   = useState(42);
  const [shots, setShots]                 = useState(1024);
  const [showAdvanced, setShowAdvanced]   = useState(false);
  const [encoding, setEncoding]           = useState("");

  // Custom Hamiltonian
  const [customHamText, setCustomHamText] = useState(
    "-1.0523 II\n0.3979 ZI\n-0.3979 IZ\n-0.0112 ZZ\n0.1809 XX\n0.1809 YY"
  );
  const [customHamError, setCustomHamError] = useState<string | null>(null);

  // Panels visibility
  const [visiblePanels, setVisiblePanels] = useState<Record<PanelKey, boolean>>({
    circuit: true, bloch: true, energy: true, states: true, heatmap: true,
    measurement: true, noise: false, barren: false,
  });

  // Run state
  const [loading, setLoading]   = useState(false);
  const [result, setResult]     = useState<VQEResult | null>(null);
  const [error, setError]       = useState<string | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [playing, setPlaying]   = useState(false);
  const [speed, setSpeed]       = useState(1);
  const intervalRef             = useRef<ReturnType<typeof setInterval> | null>(null);

  // IBM Quantum state
  const [showIBM, setShowIBM]           = useState(false);
  const [ibmToken, setIbmToken]         = useState("");
  const [ibmLoading, setIbmLoading]     = useState(false);
  const [ibmJobId, setIbmJobId]         = useState<string | null>(null);
  const [ibmStatus, setIbmStatus]       = useState<string | null>(null);
  const [ibmBackend, setIbmBackend]     = useState<string | null>(null);
  const [ibmHwEnergy, setIbmHwEnergy]   = useState<number | null>(null);
  const [ibmHwStd, setIbmHwStd]         = useState<number | null>(null);
  const [ibmSimEnergy, setIbmSimEnergy] = useState<number | null>(null);
  const [ibmUnits, setIbmUnits]         = useState("");
  const [ibmError, setIbmError]         = useState<string | null>(null);
  const [ibmSubmitInfo, setIbmSubmitInfo] = useState<IBMSubmitResponse | null>(null);
  const [ibmMetrics, setIbmMetrics]     = useState<Record<string, number | string> | undefined>(undefined);
  const ibmPollRef                      = useRef<ReturnType<typeof setInterval> | null>(null);

  // Token is held only in React state, never persisted
  function clearIBMPoll() {
    if (ibmPollRef.current) { clearInterval(ibmPollRef.current); ibmPollRef.current = null; }
  }
  useEffect(() => () => clearIBMPoll(), []);

  useEffect(() => {
    api.hamiltonians().then(setHamiltonians).catch(() => {});
    api.ansatze().then(setAnsatze).catch(() => {});
  }, []);

  const stopPlayback = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    setPlaying(false);
  }, []);

  const startPlayback = useCallback(() => {
    if (!result) return;
    setPlaying(true);
    intervalRef.current = setInterval(() => {
      setCurrentIdx((idx) => {
        if (idx >= result.iterations.length - 1) { stopPlayback(); return idx; }
        return idx + 1;
      });
    }, 550 / speed);
  }, [result, speed, stopPlayback]);

  useEffect(() => { if (playing) { stopPlayback(); startPlayback(); } }, [speed]);
  useEffect(() => () => stopPlayback(), [stopPlayback]);

  async function handleRun() {
    if (selectedHam === "custom") {
      const parsed = parseCustomHamiltonian(customHamText);
      if (!parsed) { setCustomHamError("Invalid format. Each line: <coeff> <PAULI>  e.g.  -1.05 ZZ"); return; }
      setCustomHamError(null);
    }
    setLoading(true); setError(null); setResult(null); stopPlayback();
    try {
      const customPauliList = selectedHam === "custom"
        ? parseCustomHamiltonian(customHamText) ?? undefined
        : undefined;

      const r = await api.runVQE({
        hamiltonian: selectedHam,
        ansatz: selectedAnsatz,
        reps,
        max_iter: maxIter,
        optimizer,
        init_strategy: initStrategy,
        seed,
        shots,
        custom_pauli_list: customPauliList,
        encoding: encoding || undefined,
      });
      setResult(r); setCurrentIdx(0);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally { setLoading(false); }
  }

  async function handleIBMSubmit() {
    if (!ibmToken.trim()) { setIbmError("Enter your IBM Quantum API token."); return; }
    setIbmLoading(true); setIbmError(null); setIbmJobId(null);
    setIbmStatus(null); setIbmHwEnergy(null); setIbmSimEnergy(null);
    setIbmHwStd(null); setIbmSubmitInfo(null); setIbmMetrics(undefined);
    clearIBMPoll();

    const customPauliList = selectedHam === "custom"
      ? parseCustomHamiltonian(customHamText) ?? undefined
      : undefined;

    try {
      const r = await api.submitIBMJob({
        ibm_token: ibmToken,
        hamiltonian: selectedHam,
        ansatz: selectedAnsatz,
        reps,
        max_iter: maxIter,
        optimizer,
        init_strategy: initStrategy,
        seed,
        encoding: encoding || undefined,
        custom_pauli_list: customPauliList,
      });
      setIbmJobId(r.job_id);
      setIbmBackend(r.backend_name);
      setIbmStatus("submitted");
      setIbmSimEnergy(r.simulator_energy);
      setIbmUnits(r.units);
      setIbmSubmitInfo(r);

      // Poll every 12 s until done or error
      const tokenSnapshot = ibmToken; // capture for closure
      ibmPollRef.current = setInterval(async () => {
        try {
          const status: IBMResultResponse = await api.fetchIBMResult(tokenSnapshot, r.job_id);
          setIbmStatus(status.status);
          if (status.hardware_energy !== null && status.hardware_energy !== undefined) {
            setIbmHwEnergy(status.hardware_energy);
          }
          if (status.hardware_std !== null && status.hardware_std !== undefined) {
            setIbmHwStd(status.hardware_std);
          }
          if (status.metrics) setIbmMetrics(status.metrics);
          if (status.error) {
            setIbmError(status.error);
            clearIBMPoll();
          }
          if (status.status === "done" || status.status === "error") {
            clearIBMPoll();
          }
        } catch (e: unknown) {
          setIbmError(e instanceof Error ? e.message : "Polling failed");
          clearIBMPoll();
        }
      }, 12000);
    } catch (e: unknown) {
      setIbmError(e instanceof Error ? e.message : "Submission failed");
    } finally {
      setIbmLoading(false);
    }
  }

  function handleExport() {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vqe_${result.hamiltonian_name}_${result.ansatz_name}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function togglePanel(key: PanelKey) {
    setVisiblePanels((p) => ({ ...p, [key]: !p[key] }));
  }

  const iter = result?.iterations[currentIdx];
  const total = result?.iterations.length ?? 0;
  const allParams = result?.iterations.map((it) => it.params) ?? [];
  const prevEnergy = currentIdx > 0 ? result?.iterations[currentIdx - 1].energy : null;
  const deltaE = iter && prevEnergy !== null ? iter.energy - prevEnergy! : null;

  // Group hamiltonians by category (exclude "custom", rendered separately)
  const hamByCategory = Object.entries(hamiltonians).reduce<Record<string, [string, HamiltonianMeta][]>>(
    (acc, [k, v]) => {
      if (k === "custom") return acc;
      (acc[v.category] ??= []).push([k, v]);
      return acc;
    }, {}
  );

  return (
    <div className="space-y-9">
      {/* ── Config Card ── */}
      <div className="card">
        <h2 className="panel-title">
          Configuration
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
          {/* Hamiltonian, grouped by category */}
          <div>
            <label className="label">Hamiltonian</label>
            <select className="select-field" value={selectedHam} onChange={(e) => { setSelectedHam(e.target.value); setEncoding(""); }}>
              {Object.entries(hamByCategory).map(([cat, entries]) => (
                <optgroup key={cat} label={cat}>
                  {entries.map(([k, v]) => (
                    <option key={k} value={k}>{v.name} ({v.n_qubits}q)</option>
                  ))}
                </optgroup>
              ))}
              <optgroup label="Custom">
                <option value="custom">Custom Hamiltonian…</option>
              </optgroup>
            </select>
          </div>

          {/* Encoding: only for molecular Hamiltonians */}
          {hamiltonians[selectedHam]?.supports_encoding && (
            <div>
              <label className="label">Encoding</label>
              <select className="select-field" value={encoding} onChange={(e) => setEncoding(e.target.value)}>
                {ENCODINGS.map(({ key, label }) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="label">Ansatz</label>
            <select className="select-field" value={selectedAnsatz} onChange={(e) => setSelectedAnsatz(e.target.value)}>
              {Object.entries(ansatze).map(([k, v]) => (
                <option key={k} value={k}>{v.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Reps (depth)</label>
            <select className="select-field" value={reps} onChange={(e) => setReps(Number(e.target.value))}>
              {[1, 2, 3, 4].map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>

          <div>
            <label className="label">Max iterations</label>
            <select className="select-field" value={maxIter} onChange={(e) => setMaxIter(Number(e.target.value))}>
              {[30, 50, 80, 120, 150].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>

        {/* Custom Hamiltonian input */}
        {selectedHam === "custom" && (
          <div className="mt-4">
            <label className="label">Pauli Operators, one per line: &lt;coeff&gt; &lt;PAULI&gt;</label>
            <textarea
              className="select-field h-32 resize-y tabular-nums text-small"
              value={customHamText}
              onChange={(e) => { setCustomHamText(e.target.value); setCustomHamError(null); }}
              placeholder="-1.05 ZZ&#10;0.50 XI&#10;0.50 IX"
              spellCheck={false}
            />
            {customHamError && <p className="text-ink text-small mt-1">{customHamError}</p>}
            <p className="text-mute text-small mt-1">
              All Pauli strings must be the same length. Valid chars: I X Y Z.
            </p>
          </div>
        )}

        {/* Advanced toggle */}
        <button
          className="mt-4 flex items-center gap-1.5 min-h-[2.75rem] text-base text-mute hover:text-ink"
          onClick={() => setShowAdvanced((v) => !v)}
        >
          Advanced options
          {showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {showAdvanced && (
          <div className="mt-3 grid grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-mid">
            <div>
              <label className="label">Optimizer</label>
              <select className="select-field" value={optimizer} onChange={(e) => setOptimizer(e.target.value)}>
                {OPTIMIZERS.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Initial parameters</label>
              <select className="select-field" value={initStrategy} onChange={(e) => setInitStrategy(e.target.value)}>
                {INIT_STRATEGIES.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Random seed</label>
              <div className="flex gap-2">
                <input
                  type="number" min={0} max={9999}
                  className="select-field tabular-nums"
                  value={seed}
                  onChange={(e) => setSeed(Number(e.target.value))}
                />
                <button
                  className="btn-secondary px-2.5 shrink-0"
                  onClick={() => setSeed(Math.floor(Math.random() * 10000))}
                  title="Random seed" aria-label="Pick a random seed"
                >
                  <Shuffle size={16} />
                </button>
              </div>
            </div>
            <div>
              <label className="label">Measurement shots</label>
              <select className="select-field" value={shots} onChange={(e) => setShots(Number(e.target.value))}>
                {[256, 1024, 4096, 8192].map((s) => <option key={s} value={s}>{s.toLocaleString()}</option>)}
              </select>
            </div>
          </div>
        )}

        {/* Run button row */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className="btn-primary" onClick={handleRun} disabled={loading}>
            {loading
              ? <><Loader2 size={16} className="animate-spin" /> Running…</>
              : "Run VQE"}
          </button>
          {result && (
            <>
              <span className="text-small text-mute tabular-nums">
                {total} iters · {result.n_params} params · {result.n_qubits}q · {result.n_gates} gates · {result.optimizer}
              </span>
              <button className="btn-secondary ml-auto text-small px-3 py-1.5" onClick={handleExport}>
                Export JSON
              </button>
            </>
          )}
        </div>
        {error && <p className="mt-2 text-ink text-base">{error}</p>}
      </div>

      {/* ── IBM Quantum Panel ── */}
      <div className="card">
        <button aria-expanded={showIBM}
          className="w-full flex items-center justify-between gap-2 text-left"
          onClick={() => setShowIBM((v) => !v)}
        >
          <span className="text-title">
            Run on IBM Quantum Hardware
          </span>
          {showIBM ? <ChevronUp size={16} className="text-mute" /> : <ChevronDown size={16} className="text-mute" />}
        </button>

        {showIBM && (
          <div className="mt-4 space-y-4">
            <p className="text-small text-mute leading-relaxed">
              Enter your <a href="https://quantum.ibm.com/" target="_blank" rel="noopener noreferrer" className="text-link underline">IBM Quantum</a> API token to run the optimized circuit on real quantum hardware.
              Your token is held only in browser memory and is never stored, logged, or sent anywhere except directly to IBM.
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="password"
                className="select-field flex-1 tabular-nums text-small"
                placeholder="IBM Quantum API token"
                value={ibmToken}
                onChange={(e) => { setIbmToken(e.target.value); setIbmError(null); }}
                autoComplete="off"
                spellCheck={false}
              />
              <button
                className="btn-primary shrink-0 text-base"
                onClick={handleIBMSubmit}
                disabled={ibmLoading || !ibmToken.trim()}
              >
                {ibmLoading
                  ? <><Loader2 size={16} className="animate-spin" /> Submitting…</>
                  : "Submit to IBM"}
              </button>
            </div>

            {ibmError && (
              <div className="flex items-start gap-2 text-small text-ink border border-ink px-3 py-2">
                <XCircle size={16} className="shrink-0 mt-0.5" />
                <span>{ibmError}</span>
              </div>
            )}

            {ibmJobId && (
              <div className="space-y-3">
                {/* Job info row */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-3 text-small">
                  <div className="card py-2">
                    <p className="label">Job ID</p>
                    <p className="tabular-nums text-ink break-all text-small">{ibmJobId}</p>
                  </div>
                  <div className="card py-2">
                    <p className="label">Backend</p>
                    <p className="tabular-nums text-ink text-small">{ibmBackend ?? "..."}</p>
                  </div>
                  <div className="card py-2 col-span-2 sm:col-span-1">
                    <p className="label">Status</p>
                    <IBMStatusBadge status={ibmStatus} />
                  </div>
                </div>

                {/* Energy comparison */}
                {(ibmSimEnergy !== null || ibmHwEnergy !== null) && (
                  <div className="grid grid-cols-2 gap-x-8 gap-y-3">
                    <div className="card py-3">
                      <p className="label">Simulator Energy</p>
                      <p className="tabular-nums font-semibold text-ink text-base">
                        {ibmSimEnergy !== null ? ibmSimEnergy.toFixed(5) : "..."}{" "}
                        <span className="font-normal text-small text-mute">{ibmUnits}</span>
                      </p>
                      <p className="text-small text-mute mt-0.5">classical VQE (noiseless)</p>
                    </div>
                    <div className="card py-3">
                      <p className="label">Hardware Energy</p>
                      {ibmHwEnergy !== null ? (
                        <>
                          <p className="tabular-nums font-semibold text-ink text-base">
                            {ibmHwEnergy.toFixed(5)}{" "}
                            <span className="font-normal text-small text-mute">{ibmUnits}</span>
                          </p>
                          <p className="text-small text-mute mt-0.5">
                            error: {ibmSimEnergy !== null ? (ibmHwEnergy - ibmSimEnergy >= 0 ? "+" : "") + (ibmHwEnergy - ibmSimEnergy).toFixed(5) : "N/A"}
                          </p>
                        </>
                      ) : (
                        <p className="tabular-nums text-mute text-base flex items-center gap-1.5 mt-1">
                          <Loader2 size={16} className="animate-spin" /> waiting…
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Rich visualization once we have hardware data or transpilation stats */}
                {(ibmHwEnergy !== null || ibmSubmitInfo?.isa_stats) && (
                  <IBMResultsViz
                    simulatorEnergy={ibmSimEnergy}
                    hardwareEnergy={ibmHwEnergy}
                    hardwareStd={ibmHwStd}
                    groundTruth={result?.ground_truth ?? null}
                    units={ibmUnits}
                    logicalStats={ibmSubmitInfo?.logical_stats}
                    isaStats={ibmSubmitInfo?.isa_stats}
                    physicalQubits={ibmSubmitInfo?.physical_qubits ?? null}
                    backendInfo={ibmSubmitInfo?.backend_info}
                    backendNumQubitsFallback={ibmSubmitInfo?.backend_info?.num_qubits}
                    nHamiltonianTerms={ibmSubmitInfo?.n_hamiltonian_terms}
                    metrics={ibmMetrics}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Results ── */}
      {result && iter && (
        <div className="space-y-9">

          {/* Panel visibility toggles */}
          <div className="flex flex-wrap gap-x-5 gap-y-1 items-center">
            <span className="text-ink">Panels:</span>
            {ALL_PANELS.map(({ key, label }) => (
              <label key={key} className="toggle">
                <input type="checkbox" checked={visiblePanels[key]} onChange={() => togglePanel(key)} />
                {label}
              </label>
            ))}
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-x-6 gap-y-5">
            {[
              {
                label: "Energy", value: iter.energy.toFixed(5), unit: result.units,
                sub: deltaE !== null ? `Δ ${deltaE >= 0 ? "+" : ""}${deltaE.toFixed(5)}` : null,
              },
              { label: "Best Found", value: result.final_energy.toFixed(5), unit: result.units, sub: null },
              {
                label: "Fidelity",
                value: result.fidelity != null ? result.fidelity.toFixed(4) : "N/A",
                unit: "",
                sub: result.fidelity != null
                  ? (result.fidelity > 0.99 ? "excellent" : result.fidelity > 0.9 ? "good" : "low overlap")
                  : null,
              },
              {
                label: "Energy Error",
                value: result.energy_error != null ? result.energy_error.toExponential(2) : "N/A",
                unit: result.units,
                sub: result.exact_ground_energy != null ? `exact ${result.exact_ground_energy.toFixed(4)}` : null,
              },
              {
                label: "Ground Truth",
                value: result.ground_truth != null ? result.ground_truth.toFixed(4) : "N/A",
                unit: result.ground_truth != null ? result.units : "", sub: null,
              },
              {
                label: "Iteration", value: `${currentIdx + 1}`, unit: `/ ${total}`,
                sub: result.converged ? "converged ✓" : "max iter reached",
              },
            ].map(({ label, value, unit, sub }) => (
              <div key={label}>
                <p className="label">{label}</p>
                <p className="tabular-nums font-semibold text-base">
                  {value} <span className="font-normal text-small text-mute">{unit}</span>
                </p>
                {sub && <p className="text-small tabular-nums mt-0.5 text-mute">{sub}</p>}
              </div>
            ))}
          </div>

          {/* Circuit + Bloch */}
          {(visiblePanels.circuit || visiblePanels.bloch) && (
            <div className="grid grid-cols-1 xl:grid-cols-5 gap-x-10 gap-y-9">
              {visiblePanels.circuit && (
                <div className={`card ${visiblePanels.bloch ? "xl:col-span-3" : "xl:col-span-5"}`}>
                  <h2 className="panel-title">Quantum Circuit, iteration {currentIdx}</h2>
                  <CircuitDiagram gates={iter.gates} nQubits={result.n_qubits} nCols={iter.n_cols} />
                </div>
              )}
              {visiblePanels.bloch && (
                <div className={`card ${visiblePanels.circuit ? "xl:col-span-2" : "xl:col-span-5"}`}>
                  <h2 className="panel-title">Qubit States (Bloch Spheres)</h2>
                  <div className={`flex flex-wrap justify-around gap-3 ${result.n_qubits > 4 ? "gap-y-6" : ""}`}>
                    {iter.bloch_vectors.map((bv, qi) => (
                      <BlochSphere key={qi} bloch={bv} qubitIndex={qi} label={`q${qi}`} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Energy + States */}
          {(visiblePanels.energy || visiblePanels.states) && (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-x-10 gap-y-9">
              {visiblePanels.energy && (
                <div className={`card ${visiblePanels.states ? "xl:col-span-2" : "xl:col-span-3"}`}>
                  <h2 className="panel-title">Energy Convergence</h2>
                  <EnergyPlot
                    iterations={result.iterations}
                    currentIdx={currentIdx}
                    groundTruth={result.ground_truth ?? undefined}
                    units={result.units}
                  />
                </div>
              )}
              {visiblePanels.states && (
                <div className={`card ${visiblePanels.energy ? "" : "xl:col-span-3"}`}>
                  <h2 className="panel-title">State Distribution</h2>
                  <StateVector probabilities={iter.probabilities} nQubits={result.n_qubits} />
                </div>
              )}
            </div>
          )}

          {/* Heatmap */}
          {visiblePanels.heatmap && (
            <div className="card">
              <h2 className="panel-title">Parameter Evolution Heatmap</h2>
              <ParameterHeatmap allParams={allParams} currentIdx={currentIdx} paramNames={result.param_names} />
            </div>
          )}

          {/* Measurement histogram (shot-based) */}
          {visiblePanels.measurement && result.measurement_counts && (
            <div className="card">
              <h2 className="panel-title">Measurement Histogram — optimal state, {(result.shots ?? 1024).toLocaleString()} shots</h2>
              <MeasurementHistogram
                counts={result.measurement_counts}
                shots={result.shots ?? 1024}
                nQubits={result.n_qubits}
              />
            </div>
          )}

          {/* Noise degradation */}
          {visiblePanels.noise && (
            <div className="card">
              <h2 className="panel-title">Noise Degradation — energy & fidelity vs hardware noise</h2>
              <NoisePanel
                config={{
                  hamiltonian: selectedHam,
                  ansatz: selectedAnsatz,
                  reps,
                  optimizer,
                  init_strategy: initStrategy,
                  max_iter: maxIter,
                  seed,
                  shots,
                  custom_pauli_list: selectedHam === "custom"
                    ? parseCustomHamiltonian(customHamText) ?? undefined
                    : undefined,
                }}
              />
            </div>
          )}

          {/* Barren plateaus */}
          {visiblePanels.barren && (
            <div className="card">
              <h2 className="panel-title">Barren Plateaus — gradient variance vs system size</h2>
              <BarrenPanel />
            </div>
          )}

          {/* Playback */}
          <div className="card py-3">
            <input
              type="range" min={0} max={total - 1} value={currentIdx}
              onChange={(e) => { stopPlayback(); setCurrentIdx(Number(e.target.value)); }}
              className="w-full accent-link cursor-pointer mb-3" aria-label="Iteration"
            />
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-1.5">
                <button className="btn-secondary px-2 py-1.5" title="Reset" aria-label="Reset" onClick={() => { stopPlayback(); setCurrentIdx(0); }}>
                  <SkipBack size={16} />
                </button>
                <button className="btn-secondary px-2 py-1.5" aria-label="Previous iteration" onClick={() => { stopPlayback(); setCurrentIdx((i) => Math.max(0, i - 1)); }}>
                  <ChevronLeft size={16} />
                </button>
                <button className="btn-primary px-4 py-1.5 text-base" onClick={() => playing ? stopPlayback() : startPlayback()}>
                  {playing ? <><Pause size={16} /> Pause</> : <><Play size={16} /> Play</>}
                </button>
                <button className="btn-secondary px-2 py-1.5" aria-label="Next iteration" onClick={() => { stopPlayback(); setCurrentIdx((i) => Math.min(total - 1, i + 1)); }}>
                  <ChevronRight size={16} />
                </button>
                <button className="btn-secondary px-2 py-1.5" title="End" aria-label="End" onClick={() => { stopPlayback(); setCurrentIdx(total - 1); }}>
                  <SkipForward size={16} />
                </button>
                <button className="btn-secondary px-2 py-1.5" title="Rerun same config" aria-label="Rerun same config" onClick={handleRun} disabled={loading}>
                  <RefreshCw size={16} />
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-small text-mute mr-1">Speed</span>
                {SPEED_OPTIONS.map((s) => (
                  <button key={s} onClick={() => setSpeed(s)}
                    className={`text-small px-2 py-1 tabular-nums transition-colors ${
                      speed === s ? "bg-link text-bg" : "text-mute hover:text-ink"
                    }`}
                  >{s}×</button>
                ))}
                <span className="text-small text-mute tabular-nums ml-2">{currentIdx + 1} / {total}</span>
              </div>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
