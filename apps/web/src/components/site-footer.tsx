import Link from "next/link";
import { ShieldCheck, Radio, Lock } from "lucide-react";
import { BrandLogo } from "./brand-logo";

export function SiteFooter() {
  return (
    <footer className="border-t bg-surface-elevated/60 backdrop-blur px-5 pt-14 pb-8">
      <div className="mx-auto max-w-6xl space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Brand column */}
          <div className="md:col-span-5 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <BrandLogo className="h-9 w-9" />
              <span className="text-lg font-bold tracking-tight">Twiggy Genie</span>
            </Link>
            <p className="text-sm text-ink-muted max-w-sm leading-relaxed">
              Order intelligently. Anywhere. A safety-first AI food ordering platform with deterministic diet/allergen enforcement and a remote Streamable HTTP MCP server.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 text-[11px] font-medium text-emerald-400">
                <Radio size={11} className="animate-pulse" /> MCP Live (/mcp)
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-muted border border-brand/25 px-3 py-1 text-[11px] font-medium text-brand">
                <ShieldCheck size={11} /> 40/40 Eval Pass
              </span>
            </div>
          </div>

          {/* Product */}
          <div className="md:col-span-2 space-y-3 text-xs">
            <div className="font-semibold uppercase tracking-wider text-ink-muted">Product</div>
            <ul className="space-y-2.5 text-ink-muted">
              <li><Link href="/genie" className="hover:text-brand transition-colors">Genie Workspace</Link></li>
              <li><Link href="/restaurants" className="hover:text-brand transition-colors">Restaurants</Link></li>
              <li><Link href="/orders" className="hover:text-brand transition-colors">Order Reports</Link></li>
              <li><Link href="/profile" className="hover:text-brand transition-colors">Safety Profile</Link></li>
            </ul>
          </div>

          {/* Developers */}
          <div className="md:col-span-2 space-y-3 text-xs">
            <div className="font-semibold uppercase tracking-wider text-ink-muted">Developers</div>
            <ul className="space-y-2.5 text-ink-muted">
              <li><Link href="/integrations" className="hover:text-brand transition-colors">MCP Integrations</Link></li>
              <li><Link href="/evals" className="hover:text-brand transition-colors">Eval Dashboard</Link></li>
              <li><a href="https://github.com/nilanshukumarsingh/twiggy-genie" target="_blank" rel="noreferrer" className="hover:text-brand transition-colors">GitHub Repo</a></li>
            </ul>
          </div>

          {/* Guarantees */}
          <div className="md:col-span-3 space-y-3 text-xs">
            <div className="font-semibold uppercase tracking-wider text-ink-muted">Safety Guarantees</div>
            <ul className="space-y-2 text-ink-muted">
              <li className="flex items-center gap-2"><Lock size={12} className="text-brand shrink-0" /> Atomic confirmationId lock</li>
              <li className="flex items-center gap-2"><ShieldCheck size={12} className="text-emerald-400 shrink-0" /> Code-enforced allergen checks</li>
              <li className="flex items-center gap-2"><ShieldCheck size={12} className="text-sky-400 shrink-0" /> Prompt-injection sanitization</li>
            </ul>
          </div>
        </div>

        <div className="border-t pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-ink-muted">
          <div>© {new Date().getFullYear()} Twiggy Genie. Orders are simulated for demonstration.</div>
          <div className="font-mono">Streamable HTTP • PostgreSQL • Next.js 15</div>
        </div>
      </div>
    </footer>
  );
}
