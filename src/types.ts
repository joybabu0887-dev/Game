/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type GameMode = 'zen' | 'timer' | 'puzzle';

export interface ColorPreset {
  name: string;
  hex: string;
  lightHex: string;
  glow: string;
  waveGlow: string;
}

export interface Bubble {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  targetRadius: number;
  colorIndex: number;
  status: 'alive' | 'popping' | 'dead';
  pulsePhase: number;
  pulseSpeed: number;
}

export interface Shockwave {
  id: string;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  colorIndex: number;
  ownerId: string;
}

export interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  colorIndex: number;
  alpha: number;
  decay: number;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  vy: number;
  text: string;
  alpha: number;
  size: number;
  color: string;
}

export interface GameStats {
  score: number;
  highScore: number;
  level: number;
  maxChain: number;
  currentChain: number;
  totalPops: number;
  clicks: number;
}

export const COLOR_PRESETS: ColorPreset[] = [
  {
    name: 'Cyber Pink',
    hex: '#ff007f',
    lightHex: '#ff66b2',
    glow: 'rgba(255, 0, 127, 0.4)',
    waveGlow: 'rgba(255, 0, 127, 0.25)',
  },
  {
    name: 'Neon Azure',
    hex: '#00f0ff',
    lightHex: '#80f7ff',
    glow: 'rgba(0, 240, 255, 0.4)',
    waveGlow: 'rgba(0, 240, 255, 0.25)',
  },
  {
    name: 'Techno Purple',
    hex: '#9d00ff',
    lightHex: '#ce80ff',
    glow: 'rgba(157, 0, 255, 0.4)',
    waveGlow: 'rgba(157, 0, 255, 0.25)',
  },
  {
    name: 'Voltage Yellow',
    hex: '#ffea00',
    lightHex: '#fff580',
    glow: 'rgba(255, 234, 0, 0.4)',
    waveGlow: 'rgba(255, 234, 0, 0.25)',
  },
  {
    name: 'Glow Lime',
    hex: '#39ff14',
    lightHex: '#9cff8a',
    glow: 'rgba(57, 255, 20, 0.4)',
    waveGlow: 'rgba(57, 255, 20, 0.25)',
  },
];

// Pentatonic scale frequencies for perfectly harmonious polyphonic chords!
// A Minor Pentatonic or C Major Pentatonic (C4, D4, E4, G4, A4, C5, D5, E5, G5, A5, C6...)
export const PENTATONIC_FREQS = [
  130.81, // C3
  146.83, // D3
  164.81, // E3
  196.00, // G3
  220.00, // A3
  261.63, // C4
  293.66, // D4
  329.63, // E4
  392.00, // G4
  440.00, // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.00, // A5
  1046.50, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
  1760.00, // A6
];
