"use client";

export type Juror = {
  id: string;
  name: string;
  role: string;
  analysis?: string;       // undefined = not started, string = streaming or complete
  score?: number | null;   // undefined = not yet received, null = failed/timed out, 1–5 = complete
  oneliner?: string;       // undefined = not yet received
};

function ScoreDots({ score }: { score: number | null }) {
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <span
          key={i}
          className={`inline-block w-2.5 h-2.5 rounded-full transition-colors ${
            score !== null && i < score
              ? "bg-[var(--accent-gold-bright)]"
              : "bg-[var(--border-accent)]"
          }`}
        />
      ))}
    </div>
  );
}

function LoadingPulse({ className = "" }: { className?: string }) {
  return (
    <div
      className={`rounded bg-[var(--border-subtle)] animate-pulse ${className}`}
    />
  );
}

export function JurorCard({ juror }: { juror: Juror }) {
  const avatarUrl = `https://api.dicebear.com/7.x/personas/svg?seed=${encodeURIComponent(juror.name)}&backgroundColor=0d0d1d`;

  // Two independent loading states
  const analysisLoading = juror.analysis === undefined;
  const verdictLoading = juror.score === undefined;
  // Worker is actively streaming when analysis started but verdict not yet received
  const isStreaming = !analysisLoading && verdictLoading;

  return (
    <div
      className="relative flex flex-col w-64 rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-card)] transition-all duration-300 hover:border-[var(--accent-gold-dim)] hover:bg-[var(--bg-card-hover)] group"
      style={{
        boxShadow: "0 0 40px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.03)",
      }}
    >
      {/* Top color strip */}
      <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-[var(--accent-gold-dim)] to-transparent opacity-60 group-hover:opacity-100 transition-opacity" />

      {/* Avatar + name */}
      <div className="flex flex-col items-center pt-6 pb-4 px-5">
        <div
          className="w-16 h-16 rounded-full overflow-hidden border-2 border-[var(--border-accent)] mb-3 bg-[#0a0a18]"
          style={{ boxShadow: "0 0 16px rgba(200,150,42,0.15)" }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={avatarUrl}
            alt={juror.name}
            className="w-full h-full object-cover"
          />
        </div>

        <h3 className="text-sm font-semibold tracking-wide text-[var(--text-primary)] text-center">
          {juror.name}
        </h3>
        <span className="mt-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold tracking-widest uppercase bg-[#1a1a3a] border border-[#2a2a60] text-[#8888cc]">
          {juror.role}
        </span>
      </div>

      {/* Divider */}
      <div className="mx-5 h-px bg-[var(--border-subtle)]" />

      {/* Analysis text or loading skeleton */}
      <div className="px-5 py-4 flex-1">
        {analysisLoading ? (
          <div className="flex flex-col gap-2">
            <LoadingPulse className="h-3 w-full" />
            <LoadingPulse className="h-3 w-[90%]" />
            <LoadingPulse className="h-3 w-[95%]" />
            <LoadingPulse className="h-3 w-[80%]" />
            <LoadingPulse className="h-3 w-[85%]" />
          </div>
        ) : (
          <p className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
            {juror.analysis}
            {isStreaming && (
              <span className="inline-block w-0.5 h-3 bg-[var(--accent-gold)] ml-0.5 align-middle animate-gold-pulse" />
            )}
          </p>
        )}
      </div>

      {/* Mini-verdict or loading */}
      <div className="mx-5 mb-5 p-3 rounded-xl bg-[#0a0a18] border border-[var(--border-subtle)]">
        {verdictLoading ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] tracking-widest uppercase text-[var(--text-muted)] font-semibold">
                Deliberating...
              </span>
              <div className="flex items-center gap-1.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <span
                    key={i}
                    className="inline-block w-2.5 h-2.5 rounded-full bg-[var(--border-subtle)] animate-pulse"
                  />
                ))}
              </div>
            </div>
            <LoadingPulse className="h-3 w-[75%]" />
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] tracking-widest uppercase text-[var(--text-muted)] font-semibold">
                Verdict
              </span>
              <ScoreDots score={juror.score ?? null} />
            </div>
            <p className="text-[11px] italic text-[var(--accent-gold)] leading-snug">
              &ldquo;{juror.oneliner}&rdquo;
            </p>
          </>
        )}
      </div>
    </div>
  );
}
