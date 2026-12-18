"use client";

import { useRef, useState, type PointerEvent } from "react";
import type { Point, Stroke } from "@/lib/signoffs/model";
import { PAPER_WIDTH, strokesToPath } from "./sheet-paper";

/**
 * Red pen over the whole sheet. Points are stored in paper coordinates
 * (PAPER_WIDTH wide), so they line up on screen at any zoom and in the PDF.
 * When `active` is false it only draws the saved strokes.
 */
export function PenLayer({ strokes, active, onStroke }: { strokes: Stroke[]; active: boolean; onStroke: (s: Stroke) => void }) {
  const [live, setLive] = useState<Stroke | null>(null);
  const drawing = useRef<Stroke | null>(null);

  function point(e: PointerEvent<HTMLDivElement>): Point {
    const r = e.currentTarget.getBoundingClientRect();
    const scale = PAPER_WIDTH / r.width;
    return [Math.round((e.clientX - r.left) * scale * 10) / 10, Math.round((e.clientY - r.top) * scale * 10) / 10];
  }

  return (
    <div
      className="sp-marks"
      style={{ pointerEvents: active ? "auto" : "none", cursor: active ? "crosshair" : undefined, touchAction: active ? "none" : undefined }}
      onPointerDown={(e) => {
        if (!active) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        drawing.current = [point(e)];
        setLive(drawing.current);
      }}
      onPointerMove={(e) => {
        if (!drawing.current) return;
        drawing.current = [...drawing.current, point(e)];
        setLive(drawing.current);
      }}
      onPointerUp={() => {
        if (drawing.current) onStroke(drawing.current);
        drawing.current = null;
        setLive(null);
      }}
      onPointerCancel={() => {
        drawing.current = null;
        setLive(null);
      }}
    >
      <svg width="100%" height="100%" style={{ overflow: "visible", position: "absolute", inset: 0 }} aria-label={`${strokes.length} marks on the sheet`}>
        <path d={strokesToPath(live ? [...strokes, live] : strokes)} />
      </svg>
    </div>
  );
}
