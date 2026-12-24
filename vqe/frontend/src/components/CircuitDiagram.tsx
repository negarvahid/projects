import React from "react";
import type { Gate } from "../types";

const CELL_W = 76;
const ROW_H = 64;
const GATE_W = 56;
const GATE_H = 42;
const LABEL_W = 48;
const PAD = 20;

const GATE_COLORS: Record<string, { fill: string; stroke: string; text: string }> = {
  RY: { fill: "#E0E6F0", stroke: "#6A7BA3", text: "#1F2731" },
  RX: { fill: "#C0C9DD", stroke: "#6A7BA3", text: "#1F2731" },
  RZ: { fill: "#FCFDFE", stroke: "#6A7BA3", text: "#1F2731" },
  H:  { fill: "#2A4172", stroke: "#2A4172", text: "#FCFDFE" },
  DEFAULT: { fill: "#ECF0F6", stroke: "#6A7BA3", text: "#1F2731" },
};

function gateColor(name: string) {
  return GATE_COLORS[name] ?? GATE_COLORS.DEFAULT;
}

function formatParam(v: number): string {
  const pi = Math.PI;
  const ratios: [number, string][] = [
    [pi, "π"], [pi / 2, "π/2"], [pi / 4, "π/4"],
    [-pi, "-π"], [-pi / 2, "-π/2"],
  ];
  for (const [val, label] of ratios) {
    if (Math.abs(v - val) < 0.05) return label;
  }
  return v.toFixed(2);
}

interface Props {
  gates: Gate[];
  nQubits: number;
  nCols: number;
}

export default function CircuitDiagram({ gates, nQubits, nCols }: Props) {
  const W = LABEL_W + (nCols + 1) * CELL_W + PAD * 2;
  const H = nQubits * ROW_H + PAD * 2;

  const qubitY = (q: number) => PAD + q * ROW_H + ROW_H / 2;
  const gateX = (col: number) => LABEL_W + col * CELL_W + CELL_W / 2;

  // Group CNOT gates
  const cnotGates = gates.filter((g) => g.name === "CX" || g.name === "CNOT");
  const singleGates = gates.filter((g) => g.name !== "CX" && g.name !== "CNOT");

  return (
    <div className="overflow-x-auto bg-panel">
      <svg
        width={Math.max(W, 400)}
        height={H}
        style={{ fontFamily: "inherit", display: "block" }}
      >
        {/* Qubit lines */}
        {Array.from({ length: nQubits }, (_, i) => (
          <g key={i}>
            <line
              x1={LABEL_W - 8}
              y1={qubitY(i)}
              x2={W - PAD}
              y2={qubitY(i)}
              stroke="#94A2C2"
              strokeWidth={1.5}
            />
            <text
              x={LABEL_W - 12}
              y={qubitY(i) + 1}
              textAnchor="end"
              dominantBaseline="middle"
              fill="#58636F"
              fontSize={15}
              fontWeight={400}
            >
              q{i}
            </text>
          </g>
        ))}

        {/* CNOT connectors (drawn below gates) */}
        {cnotGates.map((g, idx) => {
          const [ctrl, tgt] = g.qubits;
          const cx = gateX(g.col);
          const cy = qubitY(ctrl);
          const ty = qubitY(tgt);
          return (
            <g key={`cnot-${idx}`}>
              <line x1={cx} y1={cy} x2={cx} y2={ty} stroke="#2A4172" strokeWidth={1.5} />
              <circle cx={cx} cy={cy} r={5} fill="#2A4172" />
              <circle cx={cx} cy={ty} r={10} fill="none" stroke="#2A4172" strokeWidth={1.5} />
              <line x1={cx - 7} y1={ty} x2={cx + 7} y2={ty} stroke="#2A4172" strokeWidth={1.5} />
              <line x1={cx} y1={ty - 7} x2={cx} y2={ty + 7} stroke="#2A4172" strokeWidth={1.5} />
            </g>
          );
        })}

        {/* Single-qubit gates */}
        {singleGates.map((g, idx) => {
          const q = g.qubits[0];
          const x = gateX(g.col) - GATE_W / 2;
          const y = qubitY(q) - GATE_H / 2;
          const { fill, stroke, text } = gateColor(g.name);
          const hasParam = g.params && g.params.length > 0;

          return (
            <g key={`gate-${idx}`}>
              <rect
                x={x}
                y={y}
                width={GATE_W}
                height={GATE_H}
                fill={fill}
                stroke={stroke}
                strokeWidth={1.5}
              />
              <text
                x={gateX(g.col)}
                y={qubitY(q) + (hasParam ? -8 : 1)}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={text}
                fontSize={14}
                fontWeight={600}
              >
                {g.name}
              </text>
              {hasParam && (
                <text
                  x={gateX(g.col)}
                  y={qubitY(q) + 10}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={text}
                  fontSize={13}
                >
                  {formatParam(g.params![0])}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
