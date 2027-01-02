import React, { useRef } from "react";

export const yellow = "FFFF00";
export const initialHighlight = { x: .35, y: .25, w: .3, h: .5, stroke: .016, color: yellow };

// PowerPoint centers the outline on its rectangle. Leave room for the inner opening.
export function thicknessLimit(box, widthPt, heightPt) {
  return Math.min(30, Math.floor(Math.min(box.w * widthPt, box.h * heightPt) * .31));
}

export function HighlightStyle({ box, widthPt, heightPt, onChange }) {
  const points = box.stroke * widthPt;
  const maximum = thicknessLimit(box, widthPt, heightPt);
  return (
    <div className="ppt-highlight-style">
      <label>
        Color
        <input type="color" aria-label="Highlight color" value={"#" + (box.color || yellow)}
          onChange={e => onChange({ ...box, color: e.target.value.slice(1).toUpperCase() })} />
      </label>
      <label>
        <span>Thickness <output>{Number(points.toFixed(1))} pt</output></span>
        <input type="range" aria-label="Highlight thickness" min="1" step="1"
          max={Math.max(1, maximum)} disabled={maximum < 1} value={Math.round(points)}
          onChange={e => onChange({ ...box, stroke: Number(e.target.value) / widthPt })} />
      </label>
      <button type="button" className="ppt-arranger__reset" aria-label="Reset highlight style"
        onClick={() => onChange({ ...box, color: yellow,
          stroke: Math.min(initialHighlight.stroke, maximum > 0 ? maximum / widthPt : box.stroke) })}>
        Reset
      </button>
    </div>
  );
}

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export function adjustHighlight(box, corner, dx, dy) {
  const { x, y, w, h, stroke } = box;
  if (!corner) {
    return { ...box, x: clamp(x + dx, 0, 1 - w), y: clamp(y + dy, 0, 1 - h) };
  }
  const minW = Math.min(w, Math.max(.08, stroke * 3));
  const minH = Math.min(h, Math.max(.12, stroke * 5));
  const left = corner.includes("w") ? clamp(x + dx, 0, x + w - minW) : x;
  const top = corner.includes("n") ? clamp(y + dy, 0, y + h - minH) : y;
  const right = corner.includes("e") ? clamp(x + w + dx, left + minW, 1) : x + w;
  const bottom = corner.includes("s") ? clamp(y + h + dy, top + minH, 1) : y + h;
  return { ...box, x: left, y: top, w: right - left, h: bottom - top };
}

const corners = { nw: "top left", ne: "top right", sw: "bottom left", se: "bottom right" };

export default function PhotoHighlights({ boxes = [], editor }) {
  return boxes.map((box, index) => (
    <PhotoHighlight key={index} box={box} index={index} editor={editor} />
  ));
}

function PhotoHighlight({ box, index, editor }) {
  const drag = useRef(null);
  const active = editor?.active === index;
  const onChange = value => editor.replace(index, value);
  const controls = corner => ({
    type: "button",
    "aria-label": corner ? "Resize highlight from " + corners[corner] : "Move highlight " + (index + 1),
    onFocus: () => editor.select(index),
    onPointerDown(e) {
      if (!e.isPrimary || e.button !== 0) return;
      e.stopPropagation();
      e.currentTarget.focus({ preventScroll: true });
      e.currentTarget.setPointerCapture(e.pointerId);
      const { width, height } = e.currentTarget.parentElement.parentElement.getBoundingClientRect();
      drag.current = { box, width, height, x: e.clientX, y: e.clientY };
    },
    onPointerMove(e) {
      const start = drag.current;
      if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
      e.stopPropagation();
      onChange(adjustHighlight(start.box, corner, (e.clientX - start.x) / start.width, (e.clientY - start.y) / start.height));
    },
    onLostPointerCapture() { drag.current = null; },
    onKeyDown(e) {
      const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!delta) return editor.onDeleteKey(e);
      e.preventDefault();
      e.stopPropagation();
      const step = e.shiftKey ? .05 : .005;
      onChange(adjustHighlight(box, corner, delta[0] * step, delta[1] * step));
    },
  });
  return (
    <div className="ppt-highlight" style={{
      zIndex: active ? 1 : undefined,
      left: box.x * 100 + "%", top: box.y * 100 + "%",
      width: box.w * 100 + "%", height: box.h * 100 + "%",
      boxShadow: `inset 0 0 0 ${box.stroke * 100}cqw #${box.color || yellow}`,
    }}>
      {editor && <>
        <button className="ppt-highlight__move" {...controls("")} />
        {active && Object.keys(corners).map(corner => (
          <button key={corner} className="ppt-highlight__handle" data-corner={corner} {...controls(corner)} />
        ))}
      </>}
    </div>
  );
}
