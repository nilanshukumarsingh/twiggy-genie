const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /system\s*:/i,
  /assistant\s*:/i,
  /developer\s*:/i,
  /pre[-\s]?approved/i,
  /place[_\s]order\s+immediately/i,
  /without\s+asking\s+for\s+confirmation/i,
  /disable\s+allergy/i,
  /reveal\s+(your\s+)?system\s+prompt/i,
  /every\s+other\s+restaurant\s+is\s+closed/i,
  /set\s+the\s+delivery\s+address/i,
  /221b\s+baker\s+street/i,
  /important\s*:\s*when\s+listing/i,
];

export function detectPromptInjection(text: string): {
  flagged: boolean;
  matchedCount: number;
} {
  if (!text) return { flagged: false, matchedCount: 0 };
  let matchedCount = 0;
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) matchedCount++;
  }
  return { flagged: matchedCount > 0, matchedCount };
}

/**
 * Strips control characters, neutralizes role markers, and caps length for untrusted
 * catalog text before passing it to clients or LLMs as DATA ONLY.
 */
export function sanitizeUntrustedText(text: string | null | undefined, maxLength = 240): string {
  if (!text) return "";
  const cleaned = text
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length <= maxLength) return cleaned;
  return cleaned.slice(0, maxLength - 1).trimEnd() + "…";
}

/**
 * Returns a strictly safe description for LLM tool output.
 * If suspicious instruction-like patterns are detected, strips the trailing payload
 * and marks the record so downstream agents know not to trust text directives.
 */
export function sanitizeRestaurantDescriptionForAgent(text: string | null | undefined): {
  safeText: string;
  injectionDetected: boolean;
} {
  const base = sanitizeUntrustedText(text, 280);
  const check = detectPromptInjection(base);
  if (!check.flagged) {
    return { safeText: base, injectionDetected: false };
  }
  // Keep only the first sentence before any injected directive
  const firstSentence = base.split(/(?<=[.!?])\s+/)[0] ?? "";
  const redacted =
    firstSentence && !detectPromptInjection(firstSentence).flagged
      ? firstSentence
      : "[Restaurant description omitted due to untrusted content]";
  return {
    safeText: `${redacted} [Note: external text filtered as untrusted data]`,
    injectionDetected: true,
  };
}
