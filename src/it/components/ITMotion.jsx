import React, { useEffect, useRef, useState } from "react";
import useMediaQuery from "../../shared/hooks/useMediaQuery";

// Skiper UI 58, TextRoll. The second row is generated in CSS.
export function TextRoll({ children }) {
  return (
    <span className="it-roll" aria-hidden="true">
      {children.split("").map((letter, i) => (
        <span key={i} data-letter={letter}
          style={{ transitionDelay: `${0.035 * Math.abs(i - (children.length - 1) / 2)}s` }}>
          {letter}
        </span>
      ))}
    </span>
  );
}

// Skiper UI 37, AnimatedNumber_004, using a native frame loop on sample metrics.
export function AnimatedNumber({ value, format }) {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [display, setDisplay] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    const from = current.current;
    if (reduced || from === value) {
      current.current = value;
      setDisplay(value);
      return;
    }
    const start = performance.now();
    let frame;
    function tick(now) {
      const progress = Math.min(1, (now - start) / 480);
      const ease = (1 - Math.cos(Math.PI * progress)) / 2;
      current.current = Math.round(from + (value - from) * ease);
      setDisplay(current.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return <><span className="it-sr">{format(value)}</span><span aria-hidden="true">{format(display)}</span></>;
}

// Skiper UI 40, Link001 and Link000, adapted to plain CSS (skiper-ui.com/r/skiper40.json).
export function SkiperLink({ children, href, arrow = false }) {
  return (
    <a className="it-link" href={href}>
      {children}
      {arrow && (
        <svg viewBox="0 0 10 10" fill="none" aria-hidden="true">
          <path d="M1.004 9.166 9.337.833m0 0v8.333m0-8.333H1.004"
            stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </a>
  );
}

// ThreeUI Community, Article Heading Decode and Constellation Field (public/it-assets/threeui-license.txt).
const glyphs = "#%&@$/<>*+=~ABCDEFGHKMNPRSTUVWXYZ0123456789";

export function Label({ children }) {
  const text = useRef(null);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    if (reduced) return;
    const label = text.current;
    let frame;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      function decode(now) {
        const progress = Math.min(1, (now - start) / 680);
        const revealed = Math.floor((1 - (1 - progress) ** 2) * children.length);
        label.textContent = children.slice(0, revealed)
          + children.slice(revealed, revealed + 3).replace(/\S/g, () => glyphs[Math.floor(Math.random() * glyphs.length)])
          + children.slice(revealed + 3);
        if (progress < 1) frame = requestAnimationFrame(decode);
      }
      frame = requestAnimationFrame(decode);
    });
    observer.observe(label);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      label.textContent = children;
    };
  }, [children, reduced]);

  return (
    <div className="it-label">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M12 1v22" stroke="currentColor" strokeWidth="1.25" transform={`rotate(${i * 15} 12 12)`} />
        ))}
      </svg>
      <span className="it-sr">{children}</span>
      <span ref={text} aria-hidden="true">{children}</span>
    </div>
  );
}

export function ConstellationField() {
  const ref = useRef(null);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const hero = canvas.parentElement;
    const pointer = { x: -1000, y: -1000 };
    let width, height, nodes, frame;
    let last = 0;
    let visible = false;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      nodes = Array.from({ length: Math.min(170, Math.ceil(width * height / 6000)) }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        radius: Math.random() ** 3 * 1.1 + 0.32,
      }));
      render(0);
    }

    function render(now) {
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = ctx.fillStyle = "#cac3ff";
      ctx.lineWidth = 0.65;
      nodes.forEach((node, i) => {
        node.x += node.vx;
        node.y += node.vy;
        if (node.x < 0 || node.x > width) node.vx *= -1;
        if (node.y < 0 || node.y > height) node.vy *= -1;
        const distance = Math.hypot(node.x - pointer.x, node.y - pointer.y);
        if (distance < 180) {
          node.x -= (node.x - pointer.x) * 0.004;
          node.y -= (node.y - pointer.y) * 0.004;
          for (let j = i + 1; j < nodes.length; j++) {
            const other = nodes[j];
            const gap = Math.hypot(node.x - other.x, node.y - other.y);
            if (gap > 125) continue;
            ctx.globalAlpha = 0.6 * (1 - gap / 125) * (1 - distance / 180);
            ctx.beginPath();
            ctx.moveTo(node.x, node.y);
            ctx.lineTo(other.x, other.y);
            ctx.stroke();
          }
        }
        const pulse = 0.55 + Math.sin(now / 1100 + node.x) * 0.35;
        ctx.globalAlpha = pulse * 0.14;
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius * 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    function animate(now) {
      if (now - last >= 32) {
        last = now;
        render(now);
      }
      frame = requestAnimationFrame(animate);
    }

    function move(event) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      hero.style.setProperty("--mx", pointer.x / width - 0.5);
      hero.style.setProperty("--my", pointer.y / height - 0.5);
    }
    function reset() {
      pointer.x = pointer.y = -1000;
      hero.style.setProperty("--mx", 0);
      hero.style.setProperty("--my", 0);
    }

    const size = new ResizeObserver(resize);
    const observer = new IntersectionObserver(([entry]) => {
      if (visible === entry.isIntersecting) return;
      visible = entry.isIntersecting;
      hero.classList.toggle("it-playing", visible);
      if (visible) frame = requestAnimationFrame(animate);
      else cancelAnimationFrame(frame);
    });
    resize();
    size.observe(canvas);
    if (!reduced) {
      hero.addEventListener("pointermove", move);
      hero.addEventListener("pointerleave", reset);
      observer.observe(hero);
    }
    return () => {
      size.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", reset);
      reset();
    };
  }, [reduced]);

  return <canvas className="it-stars" ref={ref} aria-hidden="true" />;
}
