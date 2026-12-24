import React from "react";

interface Props {
  probabilities: number[];
  nQubits: number;
}

function basisLabel(index: number, n: number): string {
  return "|" + index.toString(2).padStart(n, "0") + "⟩";
}

export default function StateVector({ probabilities, nQubits }: Props) {
  const maxProb = Math.max(...probabilities, 0.001);

  return (
    <div className="space-y-1.5">
      {probabilities.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="tabular-nums text-small text-mute w-14 shrink-0 text-right">
            {basisLabel(i, nQubits)}
          </span>
          <div className="flex-1 h-4 bg-pale overflow-hidden relative">
            <div
              className="h-full bg-deep transition-all duration-300"
              style={{
                width: `${(p / maxProb) * 100}%`,
              }}
            />
          </div>
          <span className="tabular-nums text-small w-14 shrink-0" style={{ color: p > 0.05 ? "#1F2731" : "#58636F" }}>
            {(p * 100).toFixed(1)}%
          </span>
        </div>
      ))}
    </div>
  );
}
