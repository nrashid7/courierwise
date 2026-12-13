import { Info } from "lucide-react";

export function Disclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="note"
      className={`flex items-start gap-3 rounded-xl border border-primary/20 bg-accent/45 text-accent-foreground ${
        compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm"
      }`}
    >
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-background/80 text-primary">
        <Info className="h-4 w-4" aria-hidden="true" />
      </div>
      <p className={compact ? "leading-5" : "leading-6"}>
        Live prices come from courier calculators when available. Other amounts
        are dated references and may differ from your merchant rate.
      </p>
    </div>
  );
}
