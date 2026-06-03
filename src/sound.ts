/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PENTATONIC_FREQS } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private volume: number = 0.5; // Starts at 50%
  private isMuted: boolean = false;

  constructor() {
    // Lazy init context upon first gesture
  }

  private init() {
    if (this.ctx) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.ctx = new AudioContextClass();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime);
        this.masterGain.connect(this.ctx.destination);
      }
    } catch (e) {
      console.warn('Web Audio API not supported in this environment:', e);
    }
  }

  public resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime);
    }
    return this.isMuted;
  }

  public getIsMuted(): boolean {
    return this.isMuted;
  }

  /**
   * Play a beautifully sculpted chime synth note.
   * Frequencies are mapped so that cascading chains sound like climbing a crystal ladder.
   */
  public playPop(colorIndex: number, chain: number = 0) {
    this.resume();
    if (!this.ctx || !this.masterGain || this.isMuted) return;

    const time = this.ctx.currentTime;
    
    // Choose beautiful pentatonic note based on color match and current combo chain size
    const noteIndex = Math.min((colorIndex * 3 + chain) % PENTATONIC_FREQS.length, PENTATONIC_FREQS.length - 1);
    const freq = PENTATONIC_FREQS[noteIndex];

    // Create dual oscillators for a richer chime tone (triangle + sine)
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gainNode1 = this.ctx.createGain();
    const gainNode2 = this.ctx.createGain();

    // Sound 1: Crystal Chime (Sine)
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    // Slight vibrato or slide gives a juicy popping feel
    osc1.frequency.exponentialRampToValueAtTime(freq * 1.05, time + 0.08);

    // Sound 2: Harmonic Body (Triangle)
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, time); // One octave up
    osc2.frequency.exponentialRampToValueAtTime(freq * 2.02, time + 0.12);

    // Sculpting Volume Envelopes
    // Core snap (high initial attack)
    gainNode1.gain.setValueAtTime(0.001, time);
    gainNode1.gain.linearRampToValueAtTime(0.4, time + 0.005);
    gainNode1.gain.exponentialRampToValueAtTime(0.001, time + 0.45);

    // Secondary body snap (warm triangle decay)
    gainNode2.gain.setValueAtTime(0.001, time);
    gainNode2.gain.linearRampToValueAtTime(0.18, time + 0.01);
    gainNode2.gain.exponentialRampToValueAtTime(0.001, time + 0.25);

    // Connect nodes
    osc1.connect(gainNode1);
    osc2.connect(gainNode2);
    
    gainNode1.connect(this.masterGain);
    gainNode2.connect(this.masterGain);

    // Trigger start & stop
    osc1.start(time);
    osc2.start(time);

    osc1.stop(time + 0.5);
    osc2.stop(time + 0.3);
  }

  /**
   * Sound effect for level completion / win state.
   */
  public playLevelSuccess() {
    this.resume();
    if (!this.ctx || !this.masterGain || this.isMuted) return;

    const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50]; // Arpeggio of C Major scale
    const now = this.ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gainNode = this.ctx!.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);

      gainNode.gain.setValueAtTime(0.001, now + idx * 0.08);
      gainNode.gain.linearRampToValueAtTime(0.25, now + idx * 0.08 + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.4);

      osc.connect(gainNode);
      gainNode.connect(this.masterGain!);

      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.45);
    });
  }

  /**
   * Sound effect played on clicking elements or standard buttons to make UI snappy.
   */
  public playClick() {
    this.resume();
    if (!this.ctx || !this.masterGain || this.isMuted) return;

    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, time);
    osc.frequency.exponentialRampToValueAtTime(300, time + 0.05);

    gainNode.gain.setValueAtTime(0.001, time);
    gainNode.gain.linearRampToValueAtTime(0.12, time + 0.004);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.06);

    osc.connect(gainNode);
    gainNode.connect(this.masterGain);

    osc.start(time);
    osc.stop(time + 0.07);
  }

  /**
   * Sound effect for game-over.
   */
  public playGameOver() {
    this.resume();
    if (!this.ctx || !this.masterGain || this.isMuted) return;

    const now = this.ctx.currentTime;
    const freqs = [330, 294, 261, 247, 196]; // Descending mellow notes

    freqs.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gainNode = this.ctx!.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);

      gainNode.gain.setValueAtTime(0.001, now + idx * 0.12);
      gainNode.gain.linearRampToValueAtTime(0.2, now + idx * 0.12 + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.6);

      osc.connect(gainNode);
      gainNode.connect(this.masterGain!);

      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.61);
    });
  }
}

export const audio = new SoundEngine();
