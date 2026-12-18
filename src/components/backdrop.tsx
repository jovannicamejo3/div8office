/**
 * "Matte minimal" portal background: solid #0A0A0A (the dark sections of
 * div8windowsanddoors.com), a soft orange glow at the top right, a fainter
 * one at the bottom left, and a very fine film grain. One fixed layer behind
 * all content: pure CSS (`.backdrop` in globals.css), no canvas, no animation,
 * and being fixed it never adds scroll height.
 */
export function Backdrop() {
  return <div aria-hidden="true" className="backdrop" />;
}
