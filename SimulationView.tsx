import React, { useEffect, useRef, useState, useCallback } from 'react';
import { SimulationEngine } from '../game/engine';
import { Renderer } from '../game/renderer';
import { GamePhase, Direction, ControlMode } from '../game/types';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../game/constants';
import { Play, Pause, RotateCcw, FastForward, Activity, ArrowLeft } from 'lucide-react';

import { audioSynth } from '../game/audio';

interface SimulationViewProps {
  mode: ControlMode;
  onBack: () => void;
}

export default function SimulationView({ mode, onBack }: SimulationViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SimulationEngine>(new SimulationEngine(mode));
  const [phase, setPhase] = useState<GamePhase>(GamePhase.PLAYING);
  const [score, setScore] = useState(0);
  const [tick, setTick] = useState(0);
  const [lives, setLives] = useState(3);
  const [level, setLevel] = useState(1);
  const [speed, setSpeed] = useState(1);
  const requestRef = useRef<number>();
  const lastTimeRef = useRef<number>(0);

  const startPause = () => {
    audioSynth.init();
    if (phase === GamePhase.PLAYING) setPhase(GamePhase.SETUP);
    else if (phase === GamePhase.SETUP) setPhase(GamePhase.PLAYING);
    // don't unpause if GAME_OVER OR ANIMATING_KILL
  };

  const reset = () => {
    engineRef.current = new SimulationEngine(mode);
    setPhase(GamePhase.PLAYING);
    setScore(0);
    setTick(0);
    setLives(3);
    setLevel(1);
  };

  const gameLoop = useCallback((time: number) => {
    if (phase === GamePhase.SETUP || phase === GamePhase.GAME_OVER) {
       requestRef.current = requestAnimationFrame(gameLoop);
       return;
    }

    if (time - lastTimeRef.current > (1000 / 60) / speed) {
      engineRef.current.update();
      lastTimeRef.current = time;
      
      const engineState = engineRef.current.state;
      setScore(engineState.score);
      setTick(engineState.tick);
      setLives(engineState.lives);
      setLevel(engineState.level);

      if (engineState.phase !== phase) {
         setPhase(engineState.phase);
      }

      if (canvasRef.current) {
         const ctx = canvasRef.current.getContext('2d');
         if (ctx) {
            const renderer = new Renderer(ctx);
            renderer.render(engineState, engineState.tick);
         }
      }
    }
    requestRef.current = requestAnimationFrame(gameLoop);
  }, [phase, speed]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(requestRef.current!);
  }, [gameLoop]);

  // Keyboard controls
  useEffect(() => {
    if (mode !== ControlMode.PLAYER) return;
    
    const handleKeyDown = (e: KeyboardEvent) => {
       switch(e.key) {
           case 'ArrowUp': engineRef.current.setPacmanInput(Direction.UP); break;
           case 'ArrowDown': engineRef.current.setPacmanInput(Direction.DOWN); break;
           case 'ArrowLeft': engineRef.current.setPacmanInput(Direction.LEFT); break;
           case 'ArrowRight': engineRef.current.setPacmanInput(Direction.RIGHT); break;
       }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode]);

  return (
    <div className="flex flex-col xl:flex-row min-h-screen cyber-grid text-gray-100 p-6 md:p-10 font-sans gap-8 max-w-7xl mx-auto relative overflow-hidden">
      {/* Cyber elements background */}
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none opacity-20 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-cyan-900/20 via-slate-950 to-slate-950" />
      
      {/* Sidebar Dashboard */}
      <div className="flex flex-col gap-6 w-full xl:w-80 shrink-0 z-10">
        <div className="space-y-1">
          <button onClick={onBack} className="text-gray-500 hover:text-white flex items-center gap-1 mb-4 text-sm transition-colors cursor-pointer">
            <ArrowLeft className="w-4 h-4" /> Main Menu
          </button>
          
          <div className="flex items-center gap-2 text-cyan-400 mb-2">
            <Activity className="w-5 h-5 animate-pulse text-cyan-400" />
            <h1 className="text-sm font-semibold uppercase tracking-wider font-orbitron text-cyan-400">{mode === ControlMode.PLAYER ? "Play Session" : "AI Simulation Platform"}</h1>
          </div>
          <h2 className="text-3xl font-light tracking-tight text-white mb-2 font-orbitron">{mode === ControlMode.PLAYER ? "Player Run" : "Agent Run #409"}</h2>
          <p className="text-sm text-gray-400">{mode === ControlMode.PLAYER ? "Use Arrow Keys to navigate and eat data nodes." : "Phase 3: Rule-based pathfinding environment with ML experimentation pipeline hooked."}</p>
        </div>

        <div className="glass-panel rounded-xl p-5 shadow-xl border border-cyan-500/20 shadow-cyan-500/5">
           <h3 className="text-xs font-semibold text-cyan-400 font-orbitron uppercase tracking-widest mb-4">Run Metrics</h3>
           <div className="grid grid-cols-4 gap-4">
              <div className="space-y-1">
                 <p className="text-[10px] text-gray-500 font-orbitron uppercase tracking-wider">System Integrity</p>
                 <p className="text-xl font-mono text-gray-200">{'❤️'.repeat(lives) || '0'}</p>
              </div>
              <div className="space-y-1">
                 <p className="text-[10px] text-gray-500 font-orbitron uppercase tracking-wider">Level</p>
                 <p className="text-xl font-mono text-gray-200" title={`Level ${level}`}>
                    {['🍒', '🍓', '🍑', '🍎', '🍇'][Math.min(4, level - 1)]} {level > 5 ? '🍉' : ''}
                 </p>
              </div>
              <div className="space-y-1">
                 <p className="text-[10px] text-gray-500 font-orbitron uppercase tracking-wider">Ticks</p>
                 <p className="text-xl font-mono text-cyan-400 font-bold">{tick}</p>
              </div>
              <div className="space-y-1">
                 <p className="text-[10px] text-gray-500 font-orbitron uppercase tracking-wider">Mission Progress</p>
                 <p className="text-xl font-mono text-emerald-400 font-bold">{score}</p>
              </div>
           </div>
        </div>

        <div className="glass-panel rounded-xl p-5 shadow-xl border border-cyan-500/20 shadow-cyan-500/5 space-y-4">
            <h3 className="text-xs font-semibold text-cyan-400 font-orbitron uppercase tracking-widest">Engine Controls</h3>
            
            <div className="flex gap-2">
                <button 
                  onClick={startPause}
                  disabled={phase === GamePhase.ANIMATING_KILL || phase === GamePhase.GAME_OVER}
                  className="flex flex-1 items-center justify-center gap-2 bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-400 border border-cyan-500/40 disabled:opacity-50 disabled:cursor-not-allowed hover:border-cyan-300 py-2.5 px-4 rounded-lg font-orbitron font-medium tracking-wide transition-all hover:shadow-[0_0_15px_rgba(6,182,212,0.25)] cursor-pointer">
                    {phase === GamePhase.PLAYING ? <Pause className="w-4 h-4"/> : <Play className="w-4 h-4"/>}
                    {phase === GamePhase.PLAYING ? 'Pause' : 'Play'}
                </button>
                <button 
                  onClick={reset}
                  className="flex items-center justify-center bg-slate-900 hover:bg-slate-800 text-cyan-400 border border-cyan-500/20 hover:border-cyan-500/40 p-2.5 rounded-lg transition-colors cursor-pointer">
                    <RotateCcw className="w-5 h-5" />
                </button>
            </div>

            <div className="pt-3 border-t border-cyan-500/10">
               <label className="text-[10px] text-gray-500 font-orbitron uppercase tracking-wider mb-2 flex justify-between">
                  <span>Simulation Speed</span>
                  <span className="font-mono text-cyan-400">{speed}x</span>
               </label>
               <div className="flex gap-2">
                 {[1, 2, 5, 20].map(s => (
                    <button 
                       key={s} 
                       onClick={() => setSpeed(s)}
                       className={`flex-1 py-1 text-xs font-mono rounded border transition-colors cursor-pointer ${speed === s ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300 shadow-[0_0_10px_rgba(6,182,212,0.15)]' : 'bg-transparent border-slate-800 hover:bg-slate-900 text-gray-400'}`}>
                       {s}x
                    </button>
                 ))}
               </div>
            </div>
        </div>

        {mode === ControlMode.AI && (
          <div className="mt-auto z-10">
              <h3 className="text-xs text-cyan-400/80 font-orbitron uppercase tracking-wider">Model Stats</h3>
              <ul className="text-xs text-gray-500 font-mono mt-2 space-y-1 list-none p-0">
                  <li className="flex justify-between py-1 border-b border-cyan-500/5"><span className="text-gray-400">Policy:</span> <span className="text-cyan-400">Hybrid A* / Heuristics</span></li>
                  <li className="flex justify-between py-1 border-b border-cyan-500/5"><span className="text-gray-400">Epochs limit:</span> <span className="text-cyan-400">None</span></li>
                  <li className="flex justify-between py-1"><span className="text-gray-400">Loss Fn:</span> <span className="text-cyan-400">-</span></li>
              </ul>
          </div>
        )}
      </div>

      {/* Main Simulation View */}
      <div className="flex-1 flex flex-col items-center justify-center glass-panel border border-cyan-500/20 rounded-2xl shadow-2xl overflow-hidden relative min-h-[500px]">
        <div className="absolute top-4 left-4 flex gap-2 z-10">
            <span className={`px-2.5 py-1 text-xs font-bold rounded font-orbitron tracking-widest border ${phase === GamePhase.PLAYING ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : phase === GamePhase.ANIMATING_KILL ? 'bg-red-500/10 border-red-500/30 text-red-400 animate-pulse' : phase === GamePhase.GAME_OVER ? 'bg-red-950/80 border-red-500/40 text-red-500' : 'bg-slate-900 border-slate-700 text-gray-300'}`}>
                {phase === GamePhase.ANIMATING_KILL ? 'CRITICAL EVENT' : phase.toString().replace('_', ' ')}
            </span>
        </div>
        
        {phase === GamePhase.GAME_OVER && (
           <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-md flex flex-col items-center justify-center z-20 transition-all">
               <h2 className="text-5xl font-black text-red-500 mb-4 tracking-wider font-orbitron">{mode === ControlMode.PLAYER ? 'GAME OVER' : 'SIMULATION FAILED'}</h2>
               <p className="text-gray-300 mb-8 font-mono tracking-wide">{mode === ControlMode.PLAYER ? 'You were eliminated.' : 'Agent was eliminated.'}</p>
               <button onClick={reset} className="flex items-center gap-2 bg-cyan-950 hover:bg-cyan-900 text-cyan-400 border border-cyan-500/40 px-6 py-3 rounded-full font-bold font-orbitron tracking-wider hover:scale-105 active:scale-95 transition-all hover:shadow-[0_0_20px_rgba(6,182,212,0.3)] cursor-pointer">
                  <RotateCcw className="w-5 h-5"/> {mode === ControlMode.PLAYER ? 'Play Again' : 'Initialize Reboot'}
               </button>
           </div>
        )}

        {/* The Game Canvas */}
        <div className="p-4 bg-slate-950/50 rounded-xl max-w-full overflow-x-auto border border-cyan-500/10 shadow-inner">
            <canvas 
               ref={canvasRef} 
               width={CANVAS_WIDTH} 
               height={CANVAS_HEIGHT} 
               className="block mx-auto border border-cyan-500/20 shadow-[0_0_25px_rgba(6,182,212,0.15)] rounded-sm"
               style={{ imageRendering: 'pixelated' }}
            />
        </div>
        
        {mode === ControlMode.PLAYER && (
          <p className="mt-6 text-xs text-gray-500 max-w-sm text-center font-sans tracking-wide">
            Use the <span className="px-1 py-0.5 bg-slate-900 border border-slate-700 rounded text-cyan-400 font-mono text-[10px]">Arrow Keys</span> to control AI Agent.
          </p>
        )}
      </div>

    </div>
  );
}
