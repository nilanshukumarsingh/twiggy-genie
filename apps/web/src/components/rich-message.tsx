"use client";

import React from "react";

/**
 * Lightweight, XSS-safe inline Markdown renderer for Genie chat messages.
 * Supports **bold**, *italic*, _italic_, `code`, and bullet lines (• / -).
 */
function renderInline(text: string, isUser: boolean): React.ReactNode[] {
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|_[^_]+_)/g;
  const parts = text.split(pattern);

  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong
          key={i}
          className={isUser ? "font-bold text-white" : "font-semibold text-ink"}
        >
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={i}
          className={
            isUser
              ? "rounded-md bg-white/20 px-1.5 py-0.5 font-mono text-[12px] text-white"
              : "rounded-md bg-brand-muted px-1.5 py-0.5 font-mono text-[12px] text-brand"
          }
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (
      ((part.startsWith("*") && part.endsWith("*")) ||
        (part.startsWith("_") && part.endsWith("_"))) &&
      part.length > 2
    ) {
      return (
        <em key={i} className={isUser ? "italic text-white/95" : "italic text-ink-muted"}>
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

export function RichMessage({
  content,
  isUser = false,
}: {
  content: string;
  isUser?: boolean;
}) {
  const lines = content.split("\n");

  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;

        if (line.startsWith("• ") || line.startsWith("- ")) {
          const itemText = line.slice(2);
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span
                className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${
                  isUser ? "bg-white" : "bg-brand"
                }`}
              />
              <span className="flex-1">{renderInline(itemText, isUser)}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInline(rawLine, isUser)}</p>;
      })}
    </div>
  );
}
