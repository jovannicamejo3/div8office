"use client";

import { useEffect, useRef } from "react";
import SignaturePad from "signature_pad";
import type { Stroke } from "@/lib/signoffs/model";
import type { SignatureStrokes } from "@/lib/signoffs/view";

const W = 600;
const H = 200;

/**
 * Signature box (signature_pad). Reports the signature as vector strokes in a
 * fixed 600 × 200 box, which the sheet and PDF draw as an SVG path.
 */
export function SignatureField({ onChange, label = "Signature (draw with a finger, stylus or mouse)" }: { onChange: (sig: SignatureStrokes) => void; label?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pad = useRef<SignaturePad | null>(null);
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  });

  useEffect(() => {
    const el = canvas.current!;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    el.width = W * ratio;
    el.height = H * ratio;
    el.getContext("2d")!.scale(ratio, ratio);
    const p = new SignaturePad(el, { penColor: "#111", minWidth: 0.8, maxWidth: 2.6 });
    pad.current = p;
    const emit = () => {
      const rect = el.getBoundingClientRect();
      const sx = W / rect.width;
      const sy = H / rect.height;
      // signature_pad records points in CSS pixels of the canvas element
      const strokes: Stroke[] = p.toData().map((g) => g.points.map((pt) => [Math.round(pt.x * sx * 10) / 10, Math.round(pt.y * sy * 10) / 10]));
      cb.current({ w: W, h: H, strokes });
    };
    p.addEventListener("endStroke", emit);
    return () => {
      p.removeEventListener("endStroke", emit);
      p.off();
    };
  }, []);

  function undo() {
    const p = pad.current!;
    const data = p.toData();
    data.pop();
    p.fromData(data);
    p.dispatchEvent(new CustomEvent("endStroke"));
  }
  function clear() {
    pad.current!.clear();
    cb.current({ w: W, h: H, strokes: [] });
  }

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink">{label}</p>
      <div className="relative overflow-hidden rounded-2xl border border-field-line bg-white">
        <canvas ref={canvas} className="block h-[160px] w-full touch-none sm:h-[200px]" aria-label="Signature pad" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-8 left-5 right-5 border-b border-dashed border-neutral-300" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-5 text-xs text-neutral-400">Sign here</span>
      </div>
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={undo} className="btn btn-secondary btn-sm">
          Undo
        </button>
        <button type="button" onClick={clear} className="btn btn-secondary btn-sm">
          Clear
        </button>
      </div>
    </div>
  );
}
