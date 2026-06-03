/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect, useState, useImperativeHandle, forwardRef } from 'react';
import { Bubble, Shockwave, Particle, FloatingText, GameMode, COLOR_PRESETS, GameStats } from '../types';
import { audio } from '../sound';

interface GameCanvasProps {
  mode: GameMode;
  level: number;
  onStatsUpdate: (stats: GameStats) => void;
  onLevelComplete: (success: boolean) => void;
  gameState: 'start' | 'playing' | 'gameover' | 'levelclear';
  tapsRemaining: number;
  setTapsRemaining: React.Dispatch<React.SetStateAction<number>>;
}

export interface GameCanvasHandle {
  restartLevel: () => void;
  nextLevel: () => void;
}

export const GameCanvas = forwardRef<GameCanvasHandle, GameCanvasProps>(
  ({ mode, level, onStatsUpdate, onLevelComplete, gameState, tapsRemaining, setTapsRemaining }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);

    // Track active game session internally using mutable refs for high fps rendering
    const bubblesRef = useRef<Bubble[]>([]);
    const shockwavesRef = useRef<Shockwave[]>([]);
    const particlesRef = useRef<Particle[]>([]);
    const floatTextsRef = useRef<FloatingText[]>([]);
    
    // Internal counters for stats to batch state updates to the parent React system
    const statsRef = useRef<GameStats>({
      score: 0,
      highScore: parseInt(localStorage.getItem('easygame_highscore') || '0', 10),
      level: 1,
      maxChain: 0,
      currentChain: 0,
      totalPops: 0,
      clicks: 0,
    });

    const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
    const requestRef = useRef<number | null>(null);
    const isFirstLoad = useRef(true);

    // Bubble spawn configurations
    const getBubbleCountForLevel = (lvl: number) => {
      if (mode === 'zen') return 35;
      return Math.min(25 + lvl * 3, 65); // Cap to preserve visuals
    };

    const getPoppedTargetForLevel = (lvl: number) => {
      if (mode === 'zen') return 0;
      // Target goes from 40% at level 1 to up to 75% at higher levels
      return Math.min(Math.floor(40 + (lvl - 1) * 3), 75);
    };

    // Initialize/Spawn bubbles
    const spawnBubbles = (width: number, height: number, count: number) => {
      const list: Bubble[] = [];
      const baseSpeed = mode === 'timer' ? 1.0 + level * 0.08 : 0.8;
      
      for (let i = 0; i < count; i++) {
        // Prevent spawning too close to margins
        const radius = 12 + Math.random() * 8; // Varied sizes
        const x = radius + Math.random() * (width - radius * 2);
        const y = radius + Math.random() * (height - radius * 2);
        
        // Random velocity direction
        const angle = Math.random() * Math.PI * 2;
        const speed = baseSpeed * (0.6 + Math.random() * 0.8);
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;

        list.push({
          id: `bubble_${Math.random().toString(36).substr(2, 9)}`,
          x,
          y,
          vx,
          vy,
          radius,
          targetRadius: radius,
          colorIndex: Math.floor(Math.random() * COLOR_PRESETS.length),
          status: 'alive',
          pulsePhase: Math.random() * Math.PI * 2,
          pulseSpeed: 0.02 + Math.random() * 0.03,
        });
      }
      bubblesRef.current = list;
      shockwavesRef.current = [];
      particlesRef.current = [];
      floatTextsRef.current = [];
      statsRef.current.currentChain = 0;
    };

    // Implement methods for parent controller
    useImperativeHandle(ref, () => ({
      restartLevel: () => {
        const bubbleCount = getBubbleCountForLevel(level);
        spawnBubbles(dimensions.width, dimensions.height, bubbleCount);
        statsRef.current.currentChain = 0;
        
        if (mode === 'puzzle') {
          // Exactly 1 tap to clear the board
          setTapsRemaining(1);
        } else if (mode === 'timer') {
          setTapsRemaining(15); // Plenty of starter taps
        } else {
          setTapsRemaining(Infinity);
        }
        onStatsUpdate({ ...statsRef.current });
      },
      nextLevel: () => {
        statsRef.current.level = level + 1;
        const bubbleCount = getBubbleCountForLevel(level + 1);
        spawnBubbles(dimensions.width, dimensions.height, bubbleCount);
        statsRef.current.currentChain = 0;

        if (mode === 'puzzle') {
          setTapsRemaining(1);
        } else if (mode === 'timer') {
          setTapsRemaining(tapsRemaining + 5); // Reward taps
        } else {
          setTapsRemaining(Infinity);
        }
        onStatsUpdate({ ...statsRef.current });
      }
    }));

    // Handle container resize dynamically
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const handleResize = () => {
        const rect = container.getBoundingClientRect();
        const width = Math.max(320, Math.floor(rect.width));
        const height = Math.max(240, Math.floor(rect.height));
        setDimensions({ width, height });
        
        // Respawn bubbles on initial dimensions load
        if (isFirstLoad.current) {
          spawnBubbles(width, height, getBubbleCountForLevel(level));
          isFirstLoad.current = false;
        }
      };

      const resizeObserver = new ResizeObserver(() => {
        handleResize();
      });

      resizeObserver.observe(container);
      handleResize(); // Initial measurement

      return () => {
        resizeObserver.disconnect();
      };
    }, []);

    // Monitor mode & level changes to respawn
    useEffect(() => {
      if (!isFirstLoad.current) {
        spawnBubbles(dimensions.width, dimensions.height, getBubbleCountForLevel(level));
      }
    }, [mode, level]);

    // Particle generator on bubble popping
    const spawnExplosionParticles = (x: number, y: number, colorIdx: number, size: number) => {
      const count = 12 + Math.floor(size * 0.5);
      const list: Particle[] = [];
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.5 + Math.random() * 3.5;
        list.push({
          id: `p_${Math.random().toString(36).substr(2, 9)}`,
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 2 + Math.random() * 3,
          colorIndex: colorIdx,
          alpha: 1.0,
          decay: 0.02 + Math.random() * 0.02,
        });
      }
      particlesRef.current = [...particlesRef.current, ...list];
    };

    // Canvas click handler
    const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (gameState !== 'playing') return;
      if (tapsRemaining <= 0 && mode !== 'zen') return;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      // Calculate coordinates respecting css bounds
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      audio.resume();

      // Check if we hit an alive bubble directly
      let hitBubbleId = '';
      let hitColorIdx = Math.floor(Math.random() * COLOR_PRESETS.length);
      
      const hitIndex = bubblesRef.current.findIndex(b => {
        if (b.status !== 'alive') return false;
        const dist = Math.hypot(b.x - x, b.y - y);
        return dist <= b.radius + 15; // Extra padding for friendly clicks!
      });

      if (hitIndex !== -1) {
        const b = bubblesRef.current[hitIndex];
        hitBubbleId = b.id;
        hitColorIdx = b.colorIndex;
        // Pop bubble immediately
        b.status = 'popping';
        spawnExplosionParticles(b.x, b.y, b.colorIndex, b.radius);
        
        // Spawn original starter shockwave
        const shock: Shockwave = {
          id: `shock_${Math.random().toString(36).substr(2, 9)}`,
          x: b.x,
          y: b.y,
          radius: 0,
          maxRadius: 85, // Direct click triggers a wide blast!
          colorIndex: b.colorIndex,
          ownerId: b.id,
        };
        shockwavesRef.current.push(shock);
        
        // Music synthesis
        statsRef.current.currentChain = 1;
        audio.playPop(b.colorIndex, statsRef.current.currentChain);
        
        // Points
        const pts = 100;
        statsRef.current.score += pts;
        statsRef.current.totalPops += 1;

        // Custom Floating text
        floatTextsRef.current.push({
          id: `txt_${Math.random().toString(36).substr(2, 9)}`,
          x: b.x,
          y: b.y - 15,
          vy: -1.2,
          text: `+${pts}`,
          alpha: 1.0,
          size: 16,
          color: COLOR_PRESETS[b.colorIndex].lightHex,
        });
      } else {
        // Clicked on empty space: allowed to deploy a starter generic white/azure shockwave if we have energy!
        if (mode !== 'zen' && tapsRemaining <= 0) return;

        // Create customizable empty space starter bubble pulse
        const customColorIdx = Math.floor(Math.random() * COLOR_PRESETS.length);
        const shock: Shockwave = {
          id: `shock_user_${Math.random().toString(36).substr(2, 9)}`,
          x,
          y,
          radius: 0,
          maxRadius: 100, // Large initiator ring
          colorIndex: customColorIdx,
          ownerId: 'user_gesture',
        };
        shockwavesRef.current.push(shock);
        audio.playClick();
        
        floatTextsRef.current.push({
          id: `txt_${Math.random().toString(36).substr(2, 9)}`,
          x,
          y: y - 15,
          vy: -1.0,
          text: `TAP!`,
          alpha: 0.8,
          size: 14,
          color: '#ffffff',
        });
      }

      statsRef.current.clicks += 1;
      
      if (mode !== 'zen') {
        setTapsRemaining(prev => Math.max(0, prev - 1));
      }

      // Check max chain record updates
      if (statsRef.current.currentChain > statsRef.current.maxChain) {
        statsRef.current.maxChain = statsRef.current.currentChain;
      }
      onStatsUpdate({ ...statsRef.current });
    };

    // Deep Core Animation & Logic Update Loop
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const loop = () => {
        // Clear canvas with deep space translucent layer for a beautiful tracer effect
        ctx.fillStyle = 'rgba(10, 10, 12, 0.28)';
        ctx.fillRect(0, 0, dimensions.width, dimensions.height);

        // 1. UPDATE & DRAW BUBBLES
        const activeBubbles = bubblesRef.current.filter(b => b.status === 'alive');
        
        bubblesRef.current.forEach(bubble => {
          if (bubble.status === 'alive') {
            // Breathe pulse
            bubble.pulsePhase += bubble.pulseSpeed;
            const sizeMod = Math.sin(bubble.pulsePhase) * 1.5;
            const currentRadius = Math.max(4, bubble.radius + sizeMod);

            // Move bubble
            bubble.x += bubble.vx;
            bubble.y += bubble.vy;

            // Collision with boundaries
            if (bubble.x - bubble.radius < 0) {
              bubble.x = bubble.radius;
              bubble.vx = -bubble.vx;
            } else if (bubble.x + bubble.radius > dimensions.width) {
              bubble.x = dimensions.width - bubble.radius;
              bubble.vx = -bubble.vx;
            }

            if (bubble.y - bubble.radius < 0) {
              bubble.y = bubble.radius;
              bubble.vy = -bubble.vy;
            } else if (bubble.y + bubble.radius > dimensions.height) {
              bubble.y = dimensions.height - bubble.radius;
              bubble.vy = -bubble.vy;
            }

            // Draw bubble with glowing gradient
            const colorPreset = COLOR_PRESETS[bubble.colorIndex];
            const gradient = ctx.createRadialGradient(
              bubble.x - currentRadius * 0.2, 
              bubble.y - currentRadius * 0.2, 
              currentRadius * 0.05, 
              bubble.x, 
              bubble.y, 
              currentRadius
            );
            gradient.addColorStop(0, '#ffffff');
            gradient.addColorStop(0.35, colorPreset.lightHex);
            gradient.addColorStop(1, colorPreset.hex);

            ctx.shadowBlur = 18;
            ctx.shadowColor = colorPreset.hex;

            ctx.beginPath();
            ctx.arc(bubble.x, bubble.y, currentRadius, 0, Math.PI * 2);
            ctx.fillStyle = gradient;
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.stroke();
            
            ctx.shadowBlur = 0; // Turn off shadows immediately for speed
          }
        });

        // 2. UPDATE & DRAW SHOCKWAVES
        shockwavesRef.current.forEach(shock => {
          shock.radius += 2.2; // Expand velocity

          // Paint Ring
          const preset = COLOR_PRESETS[shock.colorIndex];
          ctx.beginPath();
          ctx.arc(shock.x, shock.y, shock.radius, 0, Math.PI * 2);
          
          const alphaRange = Math.max(0, 1.0 - (shock.radius / shock.maxRadius));
          ctx.strokeStyle = preset.hex;
          ctx.lineWidth = 3.5 * alphaRange;
          
          ctx.shadowBlur = 25 * alphaRange;
          ctx.shadowColor = preset.hex;

          ctx.stroke();
          ctx.shadowBlur = 0;

          // Perform Collision with alive bubbles!
          bubblesRef.current.forEach(b => {
            if (b.status !== 'alive') return;

            const dist = Math.hypot(b.x - shock.x, b.y - shock.y);
            // Verify hitting bounding ring
            if (dist <= shock.radius + b.radius && dist >= shock.radius - b.radius - 8) {
              // Pop bubble!
              b.status = 'popping';
              spawnExplosionParticles(b.x, b.y, b.colorIndex, b.radius);

              // Increment combo chains
              statsRef.current.currentChain += 1;
              if (statsRef.current.currentChain > statsRef.current.maxChain) {
                statsRef.current.maxChain = statsRef.current.currentChain;
              }

              // Sound Synthesis trigger (scale frequency upward for giant feedback)
              audio.playPop(b.colorIndex, statsRef.current.currentChain);

              // Calculations
              const chainMultiplier = statsRef.current.currentChain;
              const matchesColor = b.colorIndex === shock.colorIndex;
              const pts = (matchesColor ? 150 : 100) * chainMultiplier;
              
              statsRef.current.score += pts;
              statsRef.current.totalPops += 1;

              // Float notification board
              floatTextsRef.current.push({
                id: `txt_${Math.random().toString(36).substr(2, 9)}`,
                x: b.x,
                y: b.y - 12,
                vy: -1.3,
                text: `+${pts} ${chainMultiplier > 1 ? `x${chainMultiplier}` : ''}${matchesColor ? ' MATCH!' : ''}`,
                alpha: 1.0,
                size: 11 + Math.min(chainMultiplier, 10),
                color: matchesColor ? '#ffffff' : COLOR_PRESETS[b.colorIndex].lightHex,
              });

              // Propagate secondary color-coded shockwave!
              // Secondary shockwave is slightly tighter to prevent infinite exponential overflows but still remains fun
              const nextShock: Shockwave = {
                id: `shock_${Math.random().toString(36).substr(2, 9)}`,
                x: b.x,
                y: b.y,
                radius: 0,
                maxRadius: 75,
                colorIndex: b.colorIndex,
                ownerId: b.id,
              };
              // Queue for insertion dynamically
              setTimeout(() => {
                if (gameState === 'playing') {
                  shockwavesRef.current.push(nextShock);
                }
              }, 60);
              
              onStatsUpdate({ ...statsRef.current });
            }
          });
        });

        // Filter out completed shockwaves
        shockwavesRef.current = shockwavesRef.current.filter(s => s.radius < s.maxRadius);

        // 3. PARTICLES DRAW & UPDATE
        particlesRef.current.forEach(p => {
          // Drag friction
          p.vx *= 0.98;
          p.vy *= 0.98;
          p.x += p.vx;
          p.y += p.vy;
          p.alpha -= p.decay;

          if (p.alpha > 0) {
            ctx.fillStyle = COLOR_PRESETS[p.colorIndex].hex;
            ctx.globalAlpha = p.alpha;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fill();
          }
        });
        ctx.globalAlpha = 1.0; // Reset alpha
        particlesRef.current = particlesRef.current.filter(p => p.alpha > 0);

        // 4. FLOATING COMBOS TEXTS UTILITY
        floatTextsRef.current.forEach(t => {
          t.y += t.vy;
          t.alpha -= 0.015;

          if (t.alpha > 0) {
            ctx.fillStyle = t.color;
            ctx.globalAlpha = t.alpha;
            ctx.font = `bold ${t.size}px "Space Grotesk", sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(t.text, t.x, t.y);
          }
        });
        ctx.globalAlpha = 1.0; // Clear alpha
        floatTextsRef.current = floatTextsRef.current.filter(t => t.alpha > 0);

        // 5. AUTOMATED END-OF-LEVEL VICTORY OR DEFEAT CHECKERS
        // If we are actively playing and there are NO shockwaves left, evaluate parameters
        if (gameState === 'playing' && shockwavesRef.current.length === 0) {
          const totalOriginal = getBubbleCountForLevel(level);
          const aliveNow = bubblesRef.current.filter(b => b.status === 'alive').length;
          const poppedAmt = totalOriginal - aliveNow;
          const poppedPercent = Math.round((poppedAmt / totalOriginal) * 100);

          // Standard logic: if bubble chain completely subsided, see if targets are satisfied
          if (mode === 'puzzle') {
            const targetPct = getPoppedTargetForLevel(level);
            if (poppedPercent >= targetPct) {
              onLevelComplete(true);
            } else if (tapsRemaining <= 0) {
              onLevelComplete(false);
            }
          } else if (mode === 'timer') {
            // Rush mode: level transitions when all bubbles cleared, spawns a fresh pack
            if (aliveNow === 0) {
              onLevelComplete(true);
            }
          }
        }

        requestRef.current = requestAnimationFrame(loop);
      };

      if (gameState === 'playing' || gameState === 'levelclear') {
        requestRef.current = requestAnimationFrame(loop);
      }

      return () => {
        if (requestRef.current) {
          cancelAnimationFrame(requestRef.current);
        }
      };
    }, [dimensions, gameState, mode, level, tapsRemaining]);

    return (
      <div 
        ref={containerRef} 
        className="w-full h-full relative bg-[#060608] overflow-hidden rounded-2xl border border-gray-800/50 shadow-2xl"
      >
        {/* Draw Actual canvas */}
        <canvas
          ref={canvasRef}
          width={dimensions.width}
          height={dimensions.height}
          onClick={handleCanvasClick}
          className="block w-full h-full cursor-crosshair select-none"
        />

        {/* Ambient background dust flow simulation overlay */}
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-blue-500/5 via-transparent to-purple-500/5 opacity-80" />
      </div>
    );
  }
);

GameCanvas.displayName = 'GameCanvas';
