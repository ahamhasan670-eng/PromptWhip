import { useEffect, useRef } from "react";

// Isometric dot grid rendered on a fixed full-screen canvas, sitting behind
// everything else. It drifts slowly downward forever (seamless, since the
// scroll offset wraps every SPACING px) and dots near the cursor get pushed
// outward, bending the grid around the mouse.

const SPACING = 46;
const DOT_RADIUS = 1.6;
const BEND_RADIUS = 150;
const BEND_STRENGTH = 30;
const DRIFT_SPEED = 10; // px / second, downward

export function DotField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.ceil(width * dpr);
      canvas!.height = Math.ceil(height * dpr);
      canvas!.style.width = width + "px";
      canvas!.style.height = height + "px";
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);

    const mouse = { x: -9999, y: -9999, active: false };
    function onMove(e: MouseEvent) {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    }
    function onLeave() {
      mouse.active = false;
    }
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mouseleave", onLeave);
    window.addEventListener("touchmove", (e) => {
      const t = e.touches[0];
      if (t) {
        mouse.x = t.clientX;
        mouse.y = t.clientY;
        mouse.active = true;
      }
    }, { passive: true });

    const dotColor =
      getComputedStyle(document.documentElement).getPropertyValue("--dot").trim() || "#8d897c";

    let raf = 0;
    let lastTime = performance.now();
    let scrollOffset = 0;

    function frame(now: number) {
      const dt = Math.min(now - lastTime, 50);
      lastTime = now;
      if (!prefersReduced) {
        scrollOffset = (scrollOffset + (DRIFT_SPEED * dt) / 1000) % SPACING;
      }

      ctx!.clearRect(0, 0, width, height);
      ctx!.fillStyle = dotColor;

      const cols = Math.ceil(width / SPACING) + 2;
      const rows = Math.ceil(height / SPACING) + 2;

      for (let row = -1; row < rows; row++) {
        const baseY = row * SPACING + scrollOffset;
        const xOffset = ((row % 2) + 2) % 2 === 0 ? 0 : SPACING / 2;
        for (let col = -1; col < cols; col++) {
          let x = col * SPACING + xOffset;
          let y = baseY;

          if (mouse.active) {
            const dx = x - mouse.x;
            const dy = y - mouse.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < BEND_RADIUS && dist > 0.001) {
              const falloff = 1 - dist / BEND_RADIUS;
              const push = falloff * falloff * BEND_STRENGTH;
              x += (dx / dist) * push;
              y += (dy / dist) * push;
            }
          }

          ctx!.beginPath();
          ctx!.arc(x, y, DOT_RADIUS, 0, Math.PI * 2);
          ctx!.fill();
        }
      }

      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: -1,
        pointerEvents: "none",
        display: "block",
      }}
    />
  );
}
