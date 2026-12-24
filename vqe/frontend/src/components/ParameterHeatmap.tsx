import React from "react";

interface Props {
  allParams: number[][];   // [iteration][param_index]
  currentIdx: number;
  paramNames: string[];
}

function paramColor(v: number): string {
  // Map -π..+π from pale to navy
  const t = Math.min(1, Math.max(0, (v + Math.PI) / (2 * Math.PI)));
  const mix = (from: number, to: number) => Math.round(from + t * (to - from));
  return `rgb(${mix(236, 42)},${mix(240, 65)},${mix(246, 114)})`;
}

export default function ParameterHeatmap({ allParams, currentIdx, paramNames }: Props) {
  if (!allParams.length) return null;
  const nParams = allParams[0].length;
  const nIter = allParams.length;

  // Sample columns: show at most ~120 columns
  const stride = Math.max(1, Math.floor(nIter / 120));
  const sampled = allParams.filter((_, i) => i % stride === 0);
  const sampledIdx = allParams.reduce<number[]>((acc, _, i) => {
    if (i % stride === 0) acc.push(i);
    return acc;
  }, []);

  const currentCol = sampledIdx.findIndex((i) => i >= currentIdx);
  const highlightCol = currentCol === -1 ? sampled.length - 1 : currentCol;

  return (
    <div className="overflow-x-auto">
      <div className="flex gap-1 mb-2 items-center">
        <span className="text-small text-mute tabular-nums">−π</span>
        <div className="h-2 flex-1" style={{
          background: "linear-gradient(to right, #ECF0F6, #2A4172)"
        }} />
        <span className="text-small text-mute tabular-nums">+π</span>
      </div>

      <div
        className="relative overflow-hidden"
        style={{ display: "grid", gridTemplateRows: `repeat(${nParams}, 22px)`, gap: "1px" }}
      >
        {Array.from({ length: nParams }, (_, paramIdx) => (
          <div key={paramIdx} className="flex items-center gap-0.5">
            <span className="text-small tabular-nums text-mute w-10 shrink-0 text-right pr-1">
              θ[{paramIdx}]
            </span>
            <div className="flex gap-px flex-1">
              {sampled.map((iterParams, colIdx) => (
                <div
                  key={colIdx}
                  className="flex-1 h-5 transition-opacity duration-150"
                  style={{
                    background: paramColor(iterParams[paramIdx]),
                    minWidth: "2px",
                    opacity: colIdx <= highlightCol ? 1 : 0.25,
                    outline: colIdx === highlightCol ? "2px solid #1F2731" : "none",
                  }}
                  title={`iter ${sampledIdx[colIdx]}: ${iterParams[paramIdx].toFixed(3)}`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      <p className="text-small text-mute mt-1 text-right tabular-nums">
        iteration {currentIdx} / {nIter - 1}
      </p>
    </div>
  );
}
