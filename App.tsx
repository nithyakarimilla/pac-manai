import React, { useState } from 'react';
import SimulationView from './components/SimulationView';
import { ControlMode } from './game/types';

export default function App() {
  const [mode, setMode] = useState<ControlMode | null>(null);

  if (!mode) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen cyber-grid text-white p-6 font-sans relative overflow-hidden">
        {/* Animated Background Tech Elements */}
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none opacity-20 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-cyan-900/20 via-slate-950 to-slate-950" />
        
        {/* Main Console Box */}
        <div className="glass-panel max-w-lg w-full p-8 md:p-10 rounded-2xl border border-cyan-500/20 shadow-2xl relative z-10 flex flex-col items-center">
          {/* Top border decoration */}
          <div className="absolute -top-[1px] left-1/2 -translate-x-1/2 w-48 h-[2px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />
          
          <div className="text-center mb-8">
            <div className="text-xs font-mono tracking-widest text-cyan-400/70 uppercase mb-2">Simulation Engine [v2.4.1]</div>
            <h1 className="text-6xl font-black tracking-widest text-cyan-400 font-orbitron glow-text-cyan">PAC-SIM</h1>
            <div className="h-[1px] w-24 bg-cyan-500/20 mx-auto my-4" />
            <p className="text-gray-400 text-sm tracking-wide">Deterministic Agent Pathfinding Simulation Platform</p>
          </div>

          <div className="flex flex-col sm:flex-row gap-5 w-full justify-center my-6">
            <button 
              onClick={() => setMode(ControlMode.PLAYER)}
              className="px-6 py-4 rounded-xl font-bold font-orbitron tracking-wider text-lg transition-all duration-300 hover:scale-105 active:scale-95 bg-cyan-950/40 text-cyan-400 border border-cyan-500/30 hover:border-cyan-400 hover:bg-cyan-900/30 hover:shadow-[0_0_20px_rgba(6,182,212,0.35)] cursor-pointer flex-1">
              PLAY SIMULATION
            </button>
            <button 
              onClick={() => setMode(ControlMode.AI)}
              className="px-6 py-4 rounded-xl font-bold font-orbitron tracking-wider text-lg transition-all duration-300 hover:scale-105 active:scale-95 bg-blue-950/40 text-blue-400 border border-blue-500/30 hover:border-blue-400 hover:bg-blue-900/30 hover:shadow-[0_0_20px_rgba(59,130,246,0.35)] cursor-pointer flex-1">
              AI RUN DEMO
            </button>
          </div>

          <div className="mt-6 border-t border-cyan-500/10 pt-6 w-full">
            <h3 className="text-xs font-semibold text-cyan-400/80 font-orbitron uppercase tracking-widest mb-3 text-center">System Instructions</h3>
            <ul className="text-xs text-gray-400 space-y-2 font-sans leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="text-cyan-400 font-mono mt-[2px]">•</span>
                <span>In <strong className="text-cyan-300">Play Simulation</strong> mode, use the <span className="px-1.5 py-0.5 bg-slate-900 border border-slate-700 rounded text-cyan-400 font-mono">Arrow Keys</span> to control the AI Agent in real-time.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-cyan-400 font-mono mt-[2px]">•</span>
                <span>In <strong className="text-blue-300">AI Run Demo</strong>, observe a deterministic heuristics-based agent clear data nodes.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <SimulationView mode={mode} onBack={() => setMode(null)} />
  );
}
