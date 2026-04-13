"use client";

export type Verdict = {
  confidence: number; // 0–100
  recommendation: string; // "Yes" | "No" | "It depends" | free text
  factors: string[];
};

function ConfidenceMeter({ value }: { value: number }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <span
        className="text-6xl font-bold tracking-tight"
        style={{
          background: "linear-gradient(135deg, #c8962a, #f0c060, #c8962a)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          backgroundClip: "text",
        }}
      >
        {value}%
      </span>
      <span className="text-[10px] tracking-widest uppercase text-[var(--text-muted)] font-semibold">
        Confidence
      </span>
      {/* Bar */}
      <div className="w-48 h-1.5 rounded-full bg-[var(--border-accent)] overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#7a5a18] to-[#e8b84b] transition-all duration-700"
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

export function VerdictPanel({ verdict }: { verdict: Verdict }) {
  return (
    <div
      className="relative w-full max-w-2xl mx-auto rounded-2xl overflow-hidden border border-[var(--accent-gold-dim)] bg-[var(--bg-card)] animate-verdict-reveal"
      style={{
        boxShadow:
          "0 0 80px rgba(200,150,42,0.12), 0 0 0 1px rgba(200,150,42,0.08), inset 0 1px 0 rgba(255,255,255,0.04)",
      }}
    >
      {/* Gold top strip — stronger than juror cards */}
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[var(--accent-gold)] to-transparent animate-gold-pulse" />

      <div className="p-8">
        {/* Header */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[var(--accent-gold-dim)]" />
          <div className="flex items-center gap-2">
            <span className="text-[var(--accent-gold)] text-lg">⚖</span>
            <h2
              className="text-xs font-bold tracking-[0.3em] uppercase"
              style={{ color: "var(--accent-gold)" }}
            >
              The Ruling
            </h2>
            <span className="text-[var(--accent-gold)] text-lg">⚖</span>
          </div>
          <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[var(--accent-gold-dim)]" />
        </div>

        {/* Confidence + Recommendation */}
        <div className="flex flex-col md:flex-row items-center justify-center gap-10 mb-8">
          <ConfidenceMeter value={verdict.confidence} />

          <div className="hidden md:block w-px h-20 bg-[var(--border-subtle)]" />

          <div className="flex flex-col items-center gap-1.5">
            <span className="text-[10px] tracking-widest uppercase text-[var(--text-muted)] font-semibold">
              Recommendation
            </span>
            <span className="text-3xl font-bold text-[var(--text-primary)] text-center leading-tight">
              {verdict.recommendation}
            </span>
          </div>
        </div>

        {/* Divider */}
        <div className="h-px bg-[var(--border-subtle)] mb-7" />

        {/* Key factors */}
        <div>
          <p className="text-[10px] tracking-widest uppercase text-[var(--text-muted)] font-semibold text-center mb-4">
            Key Factors
          </p>
          <ul className="flex flex-col gap-3">
            {verdict.factors.map((factor, i) => (
              <li key={i} className="flex items-start gap-3">
                <span
                  className="mt-0.5 flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border border-[var(--accent-gold-dim)] text-[var(--accent-gold)]"
                >
                  {i + 1}
                </span>
                <span className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {factor}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Bottom strip */}
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[var(--accent-gold-dim)] to-transparent opacity-60" />
    </div>
  );
}
