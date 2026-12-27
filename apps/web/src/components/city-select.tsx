"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, ChevronDown, Check } from "lucide-react";

export function CitySelect({
  value,
  options,
  onChange,
}: {
  value: string;
  options: readonly string[];
  onChange: (city: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div ref={ref} className="relative z-30">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full sm:w-44 items-center justify-between gap-2 rounded-full bg-surface-elevated glass-border px-4 py-3 text-sm font-medium text-ink shadow-sm hover:border-brand/50 transition-colors"
      >
        <span className="flex items-center gap-2 truncate">
          <MapPin size={15} className="text-brand shrink-0" />
          {value}
        </span>
        <ChevronDown
          size={15}
          className={`text-ink-muted shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="absolute right-0 mt-2 w-full sm:w-48 overflow-hidden rounded-2xl bg-surface-elevated glass-border p-1.5 shadow-card"
          >
            {options.map((city) => {
              const active = city === value;
              return (
                <button
                  key={city}
                  type="button"
                  onClick={() => {
                    onChange(city);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2 text-left text-sm transition-colors ${
                    active
                      ? "bg-brand text-white font-semibold"
                      : "text-ink hover:bg-surface-panel"
                  }`}
                >
                  <span>{city}</span>
                  {active && <Check size={14} />}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
