# Blind review of pixel-art animations

You judge pairs of animations from pictures alone. Look only at the PNG files next to this brief. Don't
open other files, the repository or its history: they would spoil your judgement. Change nothing.

Each pair has two versions of the same looping animation, X and Y. You are not told how they were made;
don't guess which is the original. Frame counts may differ, a pair may be nearly identical, and "same" is
a valid answer.

`…-X-from0.png` holds frames 0 to 3 and then frame 4 again; `…-X-from4.png` goes on from 4, and so on. The
last picture of the last file is frame 0 again: check the loop's seam there. The `-legs-` or `-face-` files
show that part of the same frames. Zombies play at 6 frames per second, the chef at 8.

For both versions of every pair, look at every picture in order. Then:

1. Describe the action. In a walk: when each foot lands, stands, pushes off and swings through; the figure
   stays in place, so a planted foot slides back. In eating: when the hands rest, rise, stay at the mouth
   and go down, and in which frames the mouth opens and shuts (from behind it can't be seen). Is every part
   there? Does anything vanish, jump or skip between neighbouring frames, also at the seam?
2. Note stiffness (parts frozen that should move; a face that should chew), flicker (parts that change shape
   or colour for no reason), gaps, stray pixels, black blobs, broken outlines. Give frame numbers.
3. Say which version is WORSE as an animation, or "same". A complete, fluid action matters most, then a
   steady drawing. Be strict and concrete, not polite.

Under a version's "problems", list only faults the other version doesn't have or has clearly less. Faults
of both go under "shared". Write `result.json` next to this brief, exactly in this shape:

```json
{
  "<pair>": {
    "X": { "steps": "…", "problems": ["…"] },
    "Y": { "steps": "…", "problems": ["…"] },
    "shared": ["…"],
    "worse": "X, Y or same",
    "why": "…"
  }
}
```

Then answer with a short summary per pair: which is worse, why (frame numbers) and how sure you are.
