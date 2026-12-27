"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring, AnimatePresence } from "framer-motion";

type CursorTone = "brand" | "emerald" | "violet" | "amber";

const TONE_STYLES: Record<
  CursorTone,
  {
    ringBorder: string;
    ringGlow: string;
    ringBg: string;
    dotGradient: string;
    pillBg: string;
    trailColor: string;
  }
> = {
  brand: {
    ringBorder: "rgba(255, 90, 54, 0.85)",
    ringGlow: "0 0 28px rgba(255, 90, 54, 0.42)",
    ringBg: "rgba(255, 90, 54, 0.14)",
    dotGradient: "linear-gradient(135deg, #FF9E47, #FF5A36, #E11D48)",
    pillBg: "linear-gradient(135deg, #FF7A36, #E11D48)",
    trailColor: "rgba(255, 110, 65, 0.45)",
  },
  emerald: {
    ringBorder: "rgba(16, 185, 129, 0.88)",
    ringGlow: "0 0 28px rgba(16, 185, 129, 0.45)",
    ringBg: "rgba(16, 185, 129, 0.14)",
    dotGradient: "linear-gradient(135deg, #34D399, #10B981, #06B6D4)",
    pillBg: "linear-gradient(135deg, #10B981, #0891B2)",
    trailColor: "rgba(16, 185, 129, 0.45)",
  },
  violet: {
    ringBorder: "rgba(139, 92, 246, 0.88)",
    ringGlow: "0 0 30px rgba(139, 92, 246, 0.45)",
    ringBg: "rgba(139, 92, 246, 0.14)",
    dotGradient: "linear-gradient(135deg, #C084FC, #8B5CF6, #EC4899)",
    pillBg: "linear-gradient(135deg, #8B5CF6, #EC4899)",
    trailColor: "rgba(168, 85, 247, 0.45)",
  },
  amber: {
    ringBorder: "rgba(245, 158, 11, 0.9)",
    ringGlow: "0 0 28px rgba(245, 158, 11, 0.42)",
    ringBg: "rgba(245, 158, 11, 0.14)",
    dotGradient: "linear-gradient(135deg, #FDE047, #F59E0B, #FF5A36)",
    pillBg: "linear-gradient(135deg, #F59E0B, #FF5A36)",
    trailColor: "rgba(245, 158, 11, 0.45)",
  },
};

export function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [label, setLabel] = useState<string | null>(null);
  const [tone, setTone] = useState<CursorTone>("brand");
  const [ripple, setRipple] = useState<{ id: number; x: number; y: number } | null>(null);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  // Staggered spring physics for silky comet trail
  const ringX = useSpring(mouseX, { stiffness: 320, damping: 28, mass: 0.42 });
  const ringY = useSpring(mouseY, { stiffness: 320, damping: 28, mass: 0.42 });

  const trail1X = useSpring(mouseX, { stiffness: 210, damping: 24, mass: 0.55 });
  const trail1Y = useSpring(mouseY, { stiffness: 210, damping: 24, mass: 0.55 });

  const trail2X = useSpring(mouseX, { stiffness: 140, damping: 20, mass: 0.7 });
  const trail2Y = useSpring(mouseY, { stiffness: 140, damping: 20, mass: 0.7 });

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

      const explicitTone = toned?.getAttribute("data-cursor-color") as CursorTone | null;
      if (explicitTone && TONE_STYLES[explicitTone]) {
        setTone(explicitTone);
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
      setRipple({ id, x: e.clientX, y: e.clientY });
      setTimeout(() => {
        setRipple((prev) => (prev?.id === id ? null : prev));
      }, 420);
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

  const palette = TONE_STYLES[tone];

  return (
    <div className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden" aria-hidden="true">
      {/* Click ripple burst */}
      <AnimatePresence>
        {ripple && (
          <motion.div
            key={ripple.id}
            initial={{ scale: 0.4, opacity: 0.7 }}
            animate={{ scale: 2.3, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            style={{
              left: ripple.x,
              top: ripple.y,
              translateX: "-50%",
              translateY: "-50%",
              borderColor: palette.ringBorder,
            }}
            className="fixed h-10 w-10 rounded-full border-2"
          />
        )}
      </AnimatePresence>

      {/* Trailing comet aura 2 */}
      <motion.div
        style={{
          x: trail2X,
          y: trail2Y,
          translateX: "-50%",
          translateY: "-50%",
          background: palette.trailColor,
        }}
        animate={{ opacity: visible && !label ? 0.35 : 0, scale: hovered ? 1.4 : 0.85 }}
        transition={{ duration: 0.2 }}
        className="fixed left-0 top-0 h-5 w-5 rounded-full blur-[6px]"
      />

      {/* Trailing comet dot 1 */}
      <motion.div
        style={{
          x: trail1X,
          y: trail1Y,
          translateX: "-50%",
          translateY: "-50%",
          background: palette.dotGradient,
        }}
        animate={{ opacity: visible && !label ? 0.55 : 0, scale: hovered ? 1.15 : 0.7 }}
        transition={{ duration: 0.16 }}
        className="fixed left-0 top-0 h-2.5 w-2.5 rounded-full blur-[1px]"
      />

      {/* Main dynamic-color ring / pill label */}
      <motion.div
        style={{
          x: ringX,
          y: ringY,
          translateX: "-50%",
          translateY: "-50%",
          borderColor: palette.ringBorder,
          boxShadow: palette.ringGlow,
          background: label ? palette.pillBg : hovered ? palette.ringBg : "transparent",
        }}
        animate={{
          width: label ? 74 : hovered ? 54 : 36,
          height: label ? 30 : hovered ? 54 : 36,
          scale: pressed ? 0.82 : 1,
          opacity: visible ? 1 : 0,
        }}
        transition={{ duration: 0.16, ease: "easeOut" }}
        className="fixed left-0 top-0 flex items-center justify-center rounded-full border-[1.5px] backdrop-blur-[2px]"
      >
        {label && (
          <span className="text-[10px] font-bold tracking-wider uppercase text-white">
            {label}
          </span>
        )}
      </motion.div>

      {/* Crisp gradient core dot */}
      <motion.div
        style={{
          x: mouseX,
          y: mouseY,
          translateX: "-50%",
          translateY: "-50%",
          background: palette.dotGradient,
          boxShadow: palette.ringGlow,
        }}
        animate={{
          scale: pressed ? 0.55 : label ? 0 : hovered ? 0.7 : 1,
          opacity: visible && !label ? 1 : 0,
        }}
        transition={{ duration: 0.1 }}
        className="fixed left-0 top-0 h-2.5 w-2.5 rounded-full"
      />
    </div>
  );
}
