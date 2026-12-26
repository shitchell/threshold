// Punchline — personalized: only what differs from plain.ts.
// IMAGINED API: everything imported from "threshold" is invented for this sketch. None of it exists.
import { cue } from "threshold";
import plain from "./plain";

// Stand-in blocklist. The hook is the point, not the list.
const rude = ["poop", "butt", "fart"];
const clean = (text: string) => !rude.some((word) => text.toLowerCase().includes(word));

// Custom reveal animation: keyframes applied to the card each answer is drawn on.
const slam = cue({
  sound: "drumroll-hit",
  seconds: 1.2,
  frames: [
    { at: 0, scale: 0, spin: -20 },
    { at: 0.7, scale: 1.3, spin: 5 },
    { at: 1, scale: 1, spin: 0, shake: 8 },
  ],
});

export default plain.with({
  steps: {
    answer: {
      seconds: 45,
      // Runs on the server before an answer is sealed. true = accept; a string = reject with
      // that message on the author's phone only. They may try again until the timer ends.
      accept: (text: string) => clean(text) || "Keep it friendly. Try another answer.",
    },
    vote: { weights: { audience: 0.5 } },
  },
  cues: { "reveal.choice": slam },
});
