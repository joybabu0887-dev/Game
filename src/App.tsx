/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, 
  RotateCcw, 
  Volume2, 
  VolumeX, 
  Home, 
  Timer, 
  Target, 
  Trophy, 
  Zap, 
  Info, 
  Sparkles, 
  ArrowRight,
  ShieldCheck,
  Compass
} from 'lucide-react';
import { GameCanvas, GameCanvasHandle } from './components/GameCanvas';
import { GameMode, GameStats, COLOR_PRESETS } from './types';
import { audio } from './sound';

export default function App() {
  const [mode, setMode] = useState<GameMode>('puzzle');
  const [gameState, setGameState] = useState<'start' | 'playing' | 'gameover' | 'levelclear'>('start');
  const [level, setLevel] = useState<number>(1);
  const [tapsRemaining, setTapsRemaining] = useState<number>(1);
  
  // Stats
  const [stats, setStats] = useState<GameStats>({
    score: 0,
    highScore: parseInt(localStorage.getItem('easygame_highscore') || '0', 10),
    level: 1,
    maxChain: 0,
    currentChain: 0,
    totalPops: 0,
    clicks: 0,
  });

  // Track starts of levels for accurate percentage counts
  const [popsAtStart, setPopsAtStart] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  
  // Timer Mode State
  const [timeLeft, setTimeLeft] = useState<number>(45); // 45 seconds to start
  const [lastTimeAddedAt, setLastTimeAddedAt] = useState<number>(0);
  const [lastPopCount, setLastPopCount] = useState<number>(0);
  
  const canvasRef = useRef<GameCanvasHandle | null>(null);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Synchronous Web Audio setup
  useEffect(() => {
    setIsMuted(audio.getIsMuted());
  }, []);

  const toggleMute = () => {
    const nextMute = audio.toggleMute();
    setIsMuted(nextMute);
    if (!nextMute) {
      audio.playClick();
    }
  };

  // Helper spawn count
  const getBubbleCount = (lvl: number, m: GameMode) => {
    if (m === 'zen') return 35;
    return Math.min(25 + lvl * 3, 65);
  };

  const getTargetPercentage = (lvl: number) => {
    if (mode === 'zen') return 0;
    return Math.min(Math.floor(40 + (lvl - 1) * 3), 75);
  };

  const totalBubbles = getBubbleCount(level, mode);
  const currentLevelPops = Math.max(0, stats.totalPops - popsAtStart);
  const poppedPercent = totalBubbles > 0 ? Math.round((currentLevelPops / totalBubbles) * 100) : 0;
  const targetPct = getTargetPercentage(level);

  // Time-adding triggers in Timer Mode
  useEffect(() => {
    if (mode === 'timer' && gameState === 'playing') {
      const diff = stats.totalPops - lastPopCount;
      if (diff > 0) {
        // Award 0.5s per popped bubble
        setTimeLeft(prev => Math.min(90, prev + diff * 0.5));
        setLastTimeAddedAt(Date.now());
        setLastPopCount(stats.totalPops);
      }
    }
  }, [stats.totalPops, mode, gameState]);

  // Countdown timer in Timer Mode
  useEffect(() => {
    if (mode === 'timer' && gameState === 'playing') {
      timerIntervalRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timerIntervalRef.current!);
            handleGameOver();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
    }

    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
    };
  }, [gameState, mode]);

  // Handle Game Start
  const handleStartGame = () => {
    audio.playClick();
    setGameState('playing');
    setPopsAtStart(stats.totalPops);
    setLastPopCount(stats.totalPops);
    
    if (mode === 'puzzle') {
      setTapsRemaining(1);
    } else if (mode === 'timer') {
      setTimeLeft(45);
      setTapsRemaining(15);
    } else {
      setTapsRemaining(Infinity);
    }
  };

  // Level Clear evaluator
  const handleLevelComplete = (success: boolean) => {
    if (success) {
      setGameState('levelclear');
      audio.playLevelSuccess();
    } else {
      handleGameOver();
    }
  };

  // Game over state
  const handleGameOver = () => {
    setGameState('gameover');
    audio.playGameOver();

    // Check & persist highscore
    if (stats.score > stats.highScore) {
      setStats(prev => ({ ...prev, highScore: stats.score }));
      localStorage.setItem('easygame_highscore', stats.score.toString());
    }
  };

  // Proceed to next level
  const handleNextLevel = () => {
    audio.playClick();
    const nextLvl = level + 1;
    setLevel(nextLvl);
    setGameState('playing');
    
    // Reset counters specific to the upcoming level context
    setTimeout(() => {
      setPopsAtStart(stats.totalPops);
      setLastPopCount(stats.totalPops);
      if (canvasRef.current) {
        canvasRef.current.nextLevel();
      }
    }, 50);
  };

  // Restart current level
  const handleRestartLevel = () => {
    audio.playClick();
    setGameState('playing');
    
    // Reset counter specific to this level
    setTimeout(() => {
      setPopsAtStart(stats.totalPops);
      setLastPopCount(stats.totalPops);
      if (canvasRef.current) {
        canvasRef.current.restartLevel();
      }
    }, 50);
  };

  // Reset full game back to Level 1
  const handleResetFullGame = () => {
    audio.playClick();
    setLevel(1);
    setStats(prev => ({
      ...prev,
      score: 0,
      currentChain: 0,
      totalPops: 0,
      clicks: 0,
    }));
    setPopsAtStart(0);
    setLastPopCount(0);
    setGameState('start');
  };

  // Switching game modes clears level context
  const handleModeSwitch = (newMode: GameMode) => {
    audio.playClick();
    setMode(newMode);
    setLevel(1);
    setStats(prev => ({
      ...prev,
      score: 0,
      currentChain: 0,
      totalPops: 0,
      clicks: 0,
    }));
    setPopsAtStart(0);
    setLastPopCount(0);
    setGameState('start');
  };

  return (
    <div className="min-h-screen bg-[#020204] text-gray-200 font-sans flex flex-col justify-between antialiased transition-colors duration-300">
      {/* Dynamic Ambient Background Elements */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-purple-500/10 rounded-full blur-[120px] pointer-events-none" />

      {/* HEADER SECTION */}
      <header className="relative w-full z-10 px-4 py-4 md:py-6 border-b border-gray-900/60 bg-[#040407]/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
          
          {/* Logo & title */}
          <div className="flex items-center gap-3">
            <div className="relative p-2 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-xl shadow-lg border border-white/10 glow-heavy">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-display font-medium tracking-tight text-white flex items-center gap-2">
                Easy Game
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 font-mono">v1.2.0</span>
              </h1>
              <p className="text-xs text-gray-400">Casual Chain Reaction Puzzle</p>
            </div>
          </div>

          {/* Mode Switchers */}
          <div className="flex items-center p-1 bg-[#09090d] border border-gray-800/80 rounded-xl">
            {(['puzzle', 'zen', 'timer'] as GameMode[]).map((m) => (
              <button
                key={m}
                onClick={() => handleModeSwitch(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-display font-medium uppercase tracking-wider transition-all duration-200 ${
                  mode === m 
                    ? 'bg-gradient-to-r from-blue-600/80 to-purple-600/80 text-white shadow shadow-purple-500/20' 
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {m === 'puzzle' ? 'Chain Puzzle' : m === 'zen' ? 'Zen Tap' : 'Timer Rush'}
              </button>
            ))}
          </div>

          {/* Volume Synth Toggles */}
          <div className="flex items-center gap-3">
            {/* Score Indicators */}
            <div className="flex items-center gap-2 bg-[#08080c] border border-gray-900/80 px-3 py-1.5 rounded-xl font-mono text-xs">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span className="text-gray-400">Record:</span>
              <span className="text-white font-medium">{stats.highScore}</span>
            </div>

            <button
              id="volume-toggle-btn"
              onClick={toggleMute}
              className="p-2.5 rounded-xl border border-gray-800/80 bg-[#09090d] text-gray-400 hover:text-white hover:bg-white/5 transition-all"
              title={isMuted ? 'Unmute Sound Synth' : 'Mute Sound Synth'}
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-blue-400" />}
            </button>
          </div>

        </div>
      </header>

      {/* BODY CONTENT - GAME MODULE */}
      <main className="relative flex-grow flex items-center justify-center p-4 md:p-6">
        <div className="w-full max-w-7xl grid grid-cols-1 lg:grid-cols-4 gap-6 items-stretch">
          
          {/* STATS & INFO BAR (Left/Top side inside frame) */}
          <div className="lg:col-span-1 flex flex-col justify-between gap-6 bg-[#040407]/60 border border-gray-900/60 rounded-2xl p-5 backdrop-blur-md">
            <div>
              {/* Active Mode Banner */}
              <div className="mb-4">
                <span className="text-[10px] font-mono uppercase tracking-widest text-blue-400">active pipeline</span>
                <h3 className="text-lg font-display text-white font-bold capitalize mt-0.5">
                  {mode === 'puzzle' ? 'Chain Puzzle' : mode === 'zen' ? 'Zen Tap' : 'Timer Rush'}
                </h3>
              </div>

              {/* Dynamic Status Grid */}
              <div className="space-y-4">
                
                {/* Score */}
                <div className="bg-[#08080c] border border-gray-900 px-4 py-3 rounded-xl">
                  <div className="text-[10px] font-mono text-gray-500 uppercase">Current Score</div>
                  <div className="text-2xl font-mono text-white font-bold transition-all tabular-nums">
                    {stats.score}
                  </div>
                </div>

                {/* Level indicators */}
                {mode !== 'zen' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-[#08080c] border border-gray-900 px-3 py-2 rounded-xl text-center">
                      <div className="text-[10px] font-mono text-gray-500 uppercase">Level</div>
                      <div className="text-lg font-mono text-white font-bold">{level}</div>
                    </div>
                    <div className="bg-[#08080c] border border-gray-900 px-3 py-2 rounded-xl text-center">
                      <div className="text-[10px] font-mono text-gray-500 uppercase">Energy Taps</div>
                      <div className="text-lg font-mono text-white font-bold">
                        {mode === 'puzzle' ? tapsRemaining : mode === 'timer' ? tapsRemaining : '∞'}
                      </div>
                    </div>
                  </div>
                )}

                {/* Clear Objectives / Rate */}
                {mode === 'puzzle' && (
                  <div className="bg-[#08080c]/80 border border-gray-900 p-4 rounded-xl space-y-3">
                    <div className="flex justify-between text-[10px] font-mono text-gray-400 uppercase">
                      <span>Targets</span>
                      <span className="text-purple-400 font-bold">{targetPct}% Cleared</span>
                    </div>

                    {/* Progress Slider */}
                    <div className="w-full h-2 bg-gray-950 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-300 ${
                          poppedPercent >= targetPct ? 'bg-gradient-to-r from-emerald-500 to-teal-400' : 'bg-gradient-to-r from-blue-500 to-purple-500'
                        }`}
                        style={{ width: `${Math.min(100, poppedPercent)}%` }}
                      />
                    </div>

                    <div className="flex justify-between items-center text-xs">
                      <span className="text-gray-500">Current progress:</span>
                      <span className={`font-mono font-medium ${poppedPercent >= targetPct ? 'text-emerald-400' : 'text-blue-400'}`}>
                        {currentLevelPops}/{totalBubbles} ({poppedPercent}%)
                      </span>
                    </div>
                  </div>
                )}

                {/* Timer Display for Rush Mode */}
                {mode === 'timer' && (
                  <div className="bg-[#08080c] border border-gray-900 p-4 rounded-xl space-y-2">
                    <div className="flex justify-between items-center">
                      <div className="text-[10px] font-mono text-gray-500 uppercase flex items-center gap-1">
                        <Timer className="w-3 h-3 text-red-400" /> Time Remaining
                      </div>
                      
                      {/* Time Added Pop Flash */}
                      {Date.now() - lastTimeAddedAt < 800 && (
                        <motion.span 
                          initial={{ scale: 0.6, opacity: 0 }}
                          animate={{ scale: 1.0, opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="text-xs font-mono text-emerald-400 font-bold"
                        >
                          +0.5s!
                        </motion.span>
                      )}
                    </div>

                    <div className={`text-4xl text-center font-mono font-bold transition-colors ${
                      timeLeft <= 12 ? 'text-red-500 animate-pulse' : 'text-white'
                    }`}>
                      {timeLeft.toFixed(0)}<span className="text-lg">s</span>
                    </div>
                  </div>
                )}

                {/* Combos Chain counter */}
                <div className="bg-[#08080c] border border-gray-900 px-4 py-3 rounded-xl flex justify-between items-center">
                  <div>
                    <div className="text-[10px] font-mono text-gray-500 uppercase">Max Combo</div>
                    <div className="text-xl font-mono text-white font-bold">{stats.maxChain}x</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-mono text-gray-500 uppercase font-light">Total Pops</div>
                    <div className="text-xl font-mono text-blue-400 font-bold">{stats.totalPops}</div>
                  </div>
                </div>

              </div>
            </div>

            {/* Quick Context Instructions */}
            <div className="border-t border-gray-900/60 pt-4 space-y-2.5 text-xs text-gray-400">
              <div className="flex items-center gap-2">
                <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <p>
                  {mode === 'puzzle' && 'Tap exactly 1 node. Trigger a massive wave to pop enough matching cells!'}
                  {mode === 'zen' && 'No bounds, infinite energy. Enjoy popping and creating melodic cascades.'}
                  {mode === 'timer' && 'Pop fast! Every bubble popped feeds the critical timeline.'}
                </p>
              </div>

              {/* List Color Presets just for premium graphics detail */}
              <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                {COLOR_PRESETS.map((p, idx) => (
                  <span 
                    key={idx} 
                    className="w-2.5 h-2.5 rounded-full inline-block" 
                    style={{ backgroundColor: p.hex, filter: `box-shadow(0 0 10px ${p.glow})` }}
                  />
                ))}
              </div>
            </div>

          </div>

          {/* MAIN GAME INTERACTIVE AREA WITH CANVASES */}
          <div className="lg:col-span-3 relative min-h-[460px] md:min-h-[550px] flex flex-col">
            <div className="flex-grow w-full h-full relative">
              <GameCanvas
                ref={canvasRef}
                mode={mode}
                level={level}
                onStatsUpdate={setStats}
                onLevelComplete={handleLevelComplete}
                gameState={gameState}
                tapsRemaining={tapsRemaining}
                setTapsRemaining={setTapsRemaining}
              />

              {/* GRAPHICAL MODAL OVERLAYS */}
              <AnimatePresence mode="wait">
                
                {/* START WINDOWS OVERLAY */}
                {gameState === 'start' && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="absolute inset-0 z-20 flex items-center justify-center p-6 bg-black/85 backdrop-blur-md rounded-2xl"
                  >
                    <div className="max-w-md text-center space-y-6">
                      <div className="mx-auto w-16 h-16 bg-gradient-to-tr from-blue-500 to-purple-500 rounded-2xl flex items-center justify-center shadow-2xl border border-white/20 glow-heavy">
                        {mode === 'puzzle' ? <Target className="w-8 h-8 text-white" /> : mode === 'zen' ? <Compass className="w-8 h-8 text-white" /> : <Timer className="w-8 h-8 text-white" />}
                      </div>

                      <div className="space-y-2">
                        <h2 className="text-3xl font-display font-bold text-white tracking-tight">
                          {mode === 'puzzle' ? 'Chain Puzzle' : mode === 'zen' ? 'Zen Tap Mode' : 'Timer Rush Mode'}
                        </h2>
                        <p className="text-sm text-gray-400">
                          {mode === 'puzzle' && `Carefully select a bubble to trigger a chain explosion. Reach ${targetPct}% clear rate with just 1 tap!`}
                          {mode === 'zen' && 'Relax, tap anywhere, trigger endless satisfying notes, and construct custom musical patterns.'}
                          {mode === 'timer' && 'Pop bubbles rapidly, receive bonus seconds, and see how high or how far your score can soar!'}
                        </p>
                      </div>

                      <div className="bg-[#09090d] border border-gray-900 rounded-xl p-4 text-xs space-y-2 text-left text-gray-300 font-mono">
                        <div className="flex items-center gap-2 text-blue-400">
                          <CheckCircle className="w-4 h-4" /> Perfect Pentatonic audio scale
                        </div>
                        <div className="flex items-center gap-2 text-purple-400">
                          <CheckCircle className="w-4 h-4" /> Multi-color chain matching multipliers
                        </div>
                        <div className="flex items-center gap-2 text-emerald-400">
                          <CheckCircle className="w-4 h-4" /> Responsive high-DPI glows
                        </div>
                      </div>

                      <button
                        onClick={handleStartGame}
                        className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-display font-medium rounded-xl shadow-lg shadow-purple-500/20 active:scale-98 transition-all"
                      >
                        Start Easy Game <Play className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* LEVEL SUCCESS WINDOW */}
                {gameState === 'levelclear' && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="absolute inset-0 z-20 flex items-center justify-center p-6 bg-black/85 backdrop-blur-md rounded-2xl"
                  >
                    <div className="max-w-sm text-center space-y-6">
                      {/* Ring trophy */}
                      <div className="mx-auto w-16 h-16 bg-gradient-to-tr from-emerald-500 to-teal-400 rounded-full flex items-center justify-center shadow-lg border border-white/10">
                        <Sparkles className="w-8 h-8 text-white" />
                      </div>

                      <div className="space-y-1">
                        <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest">success</span>
                        <h2 className="text-3xl font-display font-bold text-white tracking-tight">Level Clear!</h2>
                        <p className="text-sm text-gray-400 mt-1">
                          You cleared <span className="text-emerald-400 font-bold">{poppedPercent}%</span> of the cells ({currentLevelPops}/{totalBubbles}).
                        </p>
                      </div>

                      {/* Score additions */}
                      <div className="bg-[#09090d] border border-gray-900 rounded-xl p-4 font-mono text-xs text-left divide-y divide-gray-900 space-y-2">
                        <div className="flex justify-between pb-2">
                          <span className="text-gray-400">Combined Score:</span>
                          <span className="text-white font-bold">{stats.score}</span>
                        </div>
                        <div className="flex justify-between pt-2">
                          <span className="text-gray-400">Best Level Chain:</span>
                          <span className="text-purple-400 font-bold">{stats.currentChain}x chain</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          onClick={handleRestartLevel}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 bg-gray-900 text-gray-300 hover:text-white rounded-xl border border-gray-800 transition-all text-sm font-medium"
                        >
                          <RotateCcw className="w-4 h-4" /> Replay
                        </button>
                        <button
                          onClick={handleNextLevel}
                          className="flex-2 inline-flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-medium rounded-xl shadow shadow-emerald-500/10 active:scale-98 transition-all text-sm"
                        >
                          Next Level <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* GAME OVER WINDOW */}
                {gameState === 'gameover' && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="absolute inset-0 z-20 flex items-center justify-center p-6 bg-black/85 backdrop-blur-md rounded-2xl"
                  >
                    <div className="max-w-sm text-center space-y-6">
                      <div className="mx-auto w-16 h-16 bg-gradient-to-tr from-red-500/20 to-orange-500/20 rounded-full flex items-center justify-center border border-red-500/30">
                        <RotateCcw className="w-8 h-8 text-red-400" />
                      </div>

                      <div className="space-y-1">
                        <span className="text-[10px] font-mono text-red-400 uppercase tracking-widest">timeline depleted</span>
                        <h2 className="text-3xl font-display font-bold text-white tracking-tight">
                          {mode === 'puzzle' ? 'Target Missed!' : 'Game Over'}
                        </h2>
                        <p className="text-sm text-gray-400 mt-1">
                          {mode === 'puzzle' 
                            ? `Reached ${poppedPercent}% of required ${targetPct}%. Close, but needs more chain!` 
                            : 'The clock successfully reached absolute zero.'}
                        </p>
                      </div>

                      {/* Stat summary board */}
                      <div className="bg-[#09090d] border border-gray-900 rounded-xl p-4 font-mono text-xs text-left divide-y divide-gray-900 space-y-2">
                        <div className="flex justify-between pb-2">
                          <span className="text-gray-400">Total Score:</span>
                          <span className="text-white font-bold">{stats.score}</span>
                        </div>
                        <div className="flex justify-between py-2">
                          <span className="text-gray-400">Top Combo:</span>
                          <span className="text-blue-400 font-bold">{stats.maxChain}x</span>
                        </div>
                        <div className="flex justify-between pt-2">
                          <span className="text-gray-400">Accuracy Clicks:</span>
                          <span className="text-white font-bold">{stats.clicks} times</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          onClick={handleResetFullGame}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 bg-[#0a0a0f] text-gray-400 hover:text-white rounded-xl border border-gray-900 transition-all text-xs"
                        >
                          <Home className="w-4 h-4" /> Reset Portal
                        </button>
                        <button
                          onClick={handleRestartLevel}
                          className="flex-2 inline-flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-medium rounded-xl shadow-lg active:scale-98 transition-all text-sm"
                        >
                          Try Again <RotateCcw className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}

              </AnimatePresence>
            </div>
          </div>

        </div>
      </main>

      {/* FOOTER SECTION */}
      <footer className="w-full py-4 text-center text-[10px] text-gray-500 font-mono border-t border-gray-900/60 bg-[#040407]/40">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>Obsidian Engine // Procedural Pentatonic Oscillators & Glowing Wave vectors</span>
          <span className="text-gray-400">Target frame limits: Solid 60FPS</span>
        </div>
      </footer>
    </div>
  );
}

// Inline tiny SVG checker component without extra imports
function CheckCircle(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-4 h-4 text-emerald-400 shrink-0"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
