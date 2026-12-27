"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

export function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [label, setLabel] = useState<string | null>(null);

  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);

  const ringX = useSpring(mouseX, { stiffness: 300, damping: 26, mass: 0.45 });
  const ringY = useSpring(mouseY, { stiffness: 300, damping: 26, mass: 0.45 });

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
      const interactive = target?.closest(
        'a, button, input, select, textarea, [role="button"], [data-cursor="hover"]'
      );
      setHovered(Boolean(interactive || labeled));
      setLabel(labeled?.getAttribute("data-cursor-label") ?? null);
    };

    const onLeave = () => setVisible(false);
    const onDown = () => setPressed(true);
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

  return (
    <div className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden" aria-hidden="true">
      {/* Outer spring ring with subtle glow & optional micro-label */}
      <motion.div
        style={{ x: ringX, y: ringY, translateX: "-50%", translateY: "-50%" }}
        animate={{
          width: label ? 64 : hovered ? 52 : 36,
          height: label ? 30 : hovered ? 52 : 36,
          scale: pressed ? 0.85 : 1,
          opacity: visible ? 1 : 0,
          borderColor: hovered || label ? "rgba(255, 90, 54, 0.9)" : "rgba(255, 90, 54, 0.48)",
          backgroundColor: label
            ? "rgba(255, 90, 54, 0.95)"
            : hovered
              ? "rgba(255, 90, 54, 0.14)"
              : "rgba(255, 90, 54, 0)",
        }}
        transition={{ duration: 0.16, ease: "easeOut" }}
        className="fixed left-0 top-0 flex items-center justify-center rounded-full border-[1.5px] shadow-[0_0_24px_rgba(255,90,54,0.28)] backdrop-blur-[2px]"
      >
        {label && (
          <span className="text-[9px] font-bold tracking-wider uppercase text-white">
            {label}
          </span>
        )}
      </motion.div>

      {/* Crisp inner coral spark dot */}
      <motion.div
        style={{ x: mouseX, y: mouseY, translateX: "-50%", translateY: "-50%" }}
        animate={{
          scale: pressed ? 0.5 : label ? 0 : hovered ? 0.65 : 1,
          opacity: visible && !label ? 1 : 0,
        }}
        transition={{ duration: 0.1 }}
        className="fixed left-0 top-0 h-2 w-2 rounded-full bg-brand shadow-[0_0_14px_rgba(255,90,54,0.95)]"
      />
    </div>
  );
}
