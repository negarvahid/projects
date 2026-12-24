import React from "react";
import SiteHeader from "./components/SiteHeader";
import VQEVisualizer from "./components/VQEVisualizer";

export default function App() {
  return (
    <div className="page">
      <SiteHeader />
      <main>
        <h1 className="mt-6 text-[1.875rem] leading-snug tracking-[-0.012em]">VQE Explorer</h1>
        <p className="mt-1 mb-8 text-lg text-mute">Variational Quantum Eigensolver | Interactive Visualizer</p>
        <VQEVisualizer />
      </main>
    </div>
  );
}
