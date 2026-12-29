"use client";

// The kit's sound: one plain tone, made by the browser, for as long as a buzzer
// or a speaker on the board is sounding and the Sound button is on. A buzzer
// has its own note. A speaker's is as fast as its circuit goes on and off.

import { useEffect, useRef } from "react";

/** A buzzer's note, in hertz. */
export const BUZZ_HERTZ = 660;
/** How loud the tone is: 1 is as loud as the device goes. */
const LOUD = 0.06;
/** How long it takes to come in, in seconds, so it does not click. */
const COMES_IN = 0.02;
/** The highest note it plays, in hertz. */
const HIGHEST = 4000;

/** Plays a tone this many times a second. Null is quiet. */
export function useKitSound(hertz: number | null) {
  const toneRef = useRef<OscillatorNode | null>(null);
  const on = hertz !== null;
  useEffect(() => {
    if (!on || typeof AudioContext === "undefined") return;
    const context = new AudioContext();
    const tone = context.createOscillator();
    const loud = context.createGain();
    tone.type = "square";
    loud.gain.value = 0;
    loud.gain.linearRampToValueAtTime(LOUD, context.currentTime + COMES_IN);
    tone.connect(loud).connect(context.destination);
    tone.start();
    toneRef.current = tone;
    return () => {
      toneRef.current = null;
      tone.stop();
      void context.close();
    };
  }, [on]);
  // The note follows the circuit while the tone goes on.
  useEffect(() => {
    if (hertz !== null && toneRef.current)
      toneRef.current.frequency.value = Math.min(HIGHEST, hertz);
  }, [hertz]);
}

/** How long a rocket's whoosh lasts, in seconds. */
const WHOOSH_SECONDS = 0.9;

/**
 * A rocket's whoosh, once: hiss made by the browser, rising and fading as
 * the rocket goes up.
 */
export function playWhoosh() {
  if (typeof AudioContext === "undefined") return;
  const context = new AudioContext();
  const length = Math.floor(context.sampleRate * WHOOSH_SECONDS);
  const hiss = context.createBuffer(1, length, context.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let index = 0; index < length; index += 1)
    samples[index] = Math.random() * 2 - 1;
  const source = context.createBufferSource();
  source.buffer = hiss;
  const tone = context.createBiquadFilter();
  tone.type = "bandpass";
  tone.frequency.value = 500;
  tone.frequency.linearRampToValueAtTime(
    HIGHEST,
    context.currentTime + WHOOSH_SECONDS,
  );
  const loud = context.createGain();
  loud.gain.value = 0;
  loud.gain.linearRampToValueAtTime(LOUD * 3, context.currentTime + 0.08);
  loud.gain.linearRampToValueAtTime(0, context.currentTime + WHOOSH_SECONDS);
  source.connect(tone).connect(loud).connect(context.destination);
  source.onended = () => void context.close();
  source.start();
}
