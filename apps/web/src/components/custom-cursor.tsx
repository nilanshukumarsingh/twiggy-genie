"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring, AnimatePresence } from "framer-motion";

type CursorTone = "brand" | "emerald" | "violet" | "amber";

const PALETTES: Record<CursorTone, { primary: string; secondary: string; glow: string }> = {
  brand: { primary: "#FF5A36", secondary: "#FFB347", glow: "rgba(255, 90, 54, 0.55)" },
  emerald: { primary: "#10B981", secondary: "#22D3EE", glow: "rgba(16, 185, 129, 0.55)" },
  violet: { primary: "#8B5CF6", secondary: "#F472B6", glow: "rgba(139, 92, 246, 0.55)" },
  amber: { primary: "#F59E0B", secondary: "#FDE047", glow: "rgba(245, 158, 11, 0.55)" },
};

/**
 * Unique Twiggy Genie custom cursor:
 * - Rotating 4-point AI Genie Spark SVG core (replaces generic circle dots)
 * - Magnetic corner reticle brackets that expand when hovering interactive controls
 * - Multi-tone color shifts by context + silky comet tail + click burst
 */
export function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [label, setLabel] = useState<string | null>(null);
  const [tone, setTone] = useState<CursorTone>("brand");
  const [burst, setBurst] = useState<{ id: number; x: number; y: number } | null>(null);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  const reticleX = useSpring(mouseX, { stiffness: 290, damping: 24, mass: 0.4 });
  const reticleY = useSpring(mouseY, { stiffness: 290, damping: 24, mass: 0.4 });

  const tailX = useSpring(mouseX, { stiffness: 150, damping: 20, mass: 0.65 });
  const tailY = useSpring(mouseY, { stiffness: 150, damping: 20, mass: 0.65 });

  useEffect(() => {
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reduced) return;

    setEnabled(true);
    document.body.classList.add("custom-cursor-active");

    const onMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
      setVisible(true);

      const target = e.target as HTMLElement | null;
      const labeled = target?.closest("[data-cursor-label]") as HTMLElement | null;
      const toned = target?.closest("[data-cursor-color]") as HTMLElement | null;
      const interactive = target?.closest(
        'a, button, input, select, textarea, [role="button"], [data-cursor="hover"]'
      ) as HTMLElement | null;

      setHovered(Boolean(interactive || labeled));
      setLabel(labeled?.getAttribute("data-cursor-label") ?? null);

      const explicit = toned?.getAttribute("data-cursor-color") as CursorTone | null;
      if (explicit && PALETTES[explicit]) {
        setTone(explicit);
      } else if (interactive?.getAttribute("href")?.match(/\/(integrations|evals|orders)/)) {
        setTone("emerald");
      } else if (interactive?.getAttribute("href")?.includes("/genie")) {
        setTone("violet");
      } else if (interactive?.getAttribute("href")?.includes("/restaurants")) {
        setTone("amber");
      } else {
        setTone("brand");
      }
    };

    const onLeave = () => setVisible(false);
    const onDown = (e: MouseEvent) => {
      setPressed(true);
      const id = Date.now();
      setBurst({ id, x: e.clientX, y: e.clientY });
      setTimeout(() => setBurst((prev) => (prev?.id === id ? null : prev)), 400);
    };
    const onUp = () => setPressed(false);

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);

    return () => {
      document.body.classList.remove("custom-cursor-active");
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
    };
  }, [mouseX, mouseY]);

  if (!enabled) return null;
  const p = PALETTES[tone];

  return (
    <div className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden" aria-hidden="true">
      {/* Click star-shockwave */}
      <AnimatePresence>
        {burst && (
          <motion.div
            key={burst.id}
            initial={{ scale: 0.3, opacity: 0.9, rotate: 0 }}
            animate={{ scale: 2.1, opacity: 0, rotate: 45 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.38, ease: "easeOut" }}
            style={{
              left: burst.x,
              top: burst.y,
              translateX: "-50%",
              translateY: "-50%",
              borderColor: p.primary,
            }}
            className="fixed h-9 w-9 rotate-45 border-2 rounded-md"
          />
        )}
      </AnimatePresence>

      {/* Soft trailing aurora halo */}
      <motion.div
        style={{
          x: tailX,
          y: tailY,
          translateX: "-50%",
          translateY: "-50%",
          background: `radial-gradient(circle, ${p.glow} 0%, transparent 70%)`,
        }}
        animate={{ opacity: visible ? 0.6 : 0, scale: hovered ? 1.7 : 1 }}
        transition={{ duration: 0.2 }}
        className="fixed left-0 top-0 h-14 w-14 rounded-full blur-[6px]"
      />

      {/* Magnetic 4-corner targeting reticle (or pill label) */}
      <motion.div
        style={{
          x: reticleX,
          y: reticleY,
          translateX: "-50%",
          translateY: "-50%",
        }}
        animate={{
          width: label ? 76 : hovered ? 42 : 26,
          height: label ? 28 : hovered ? 42 : 26,
          rotate: label ? 0 : hovered ? 45 : 0,
          scale: pressed ? 0.8 : 1,
          opacity: visible ? 1 : 0,
        }}
        transition={{ duration: 0.18, ease: "easeOut" }}
        className="fixed left-0 top-0 flex items-center justify-center"
      >
        {label ? (
          <div
            style={{
              background: `linear-gradient(135deg, ${p.primary}, ${p.secondary})`,
              boxShadow: `0 0 22px ${p.glow}`,
            }}
            className="flex h-full w-full items-center justify-center rounded-full px-3 text-[10px] font-bold tracking-wider uppercase text-white"
          >
            {label}
          </div>
        ) : (
          <>
            <span style={{ borderColor: p.primary }} className="absolute left-0 top-0 h-2.5 w-2.5 border-l-2 border-t-2 rounded-tl-[3px]" />
            <span style={{ borderColor: p.secondary }} className="absolute right-0 top-0 h-2.5 w-2.5 border-r-2 border-t-2 rounded-tr-[3px]" />
            <span style={{ borderColor: p.secondary }} className="absolute left-0 bottom-0 h-2.5 w-2.5 border-l-2 border-b-2 rounded-bl-[3px]" />
            <span style={{ borderColor: p.primary }} className="absolute right-0 bottom-0 h-2.5 w-2.5 border-r-2 border-b-2 rounded-br-[3px]" />
          </>
        )}
      </motion.div>

      {/* Core 4-point AI Genie Spark */}
      <motion.div
        style={{ x: mouseX, y: mouseY, translateX: "-50%", translateY: "-50%" }}
        animate={{
          opacity: visible && !label ? 1 : 0,
          scale: pressed ? 0.65 : hovered ? 1.25 : 1,
          rotate: hovered ? 90 : 0,
        }}
        transition={{ duration: 0.2 }}
        className="fixed left-0 top-0"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <defs>
            <linearGradient id="tg-spark-grad" x1="0" y1="0" x2="24" y2="24">
              <stop offset="0%" stopColor={p.secondary} />
              <stop offset="100%" stopColor={p.primary} />
            </linearGradient>
          </defs>
          <path
            d="M12 1L14.8 9.2L23 12L14.8 14.8L12 23L9.2 14.8L1 12L9.2 9.2L12 1Z"
            fill="url(#tg-spark-grad)"
          />
        </svg>
      </motion.div>
    </div>
  );
}
