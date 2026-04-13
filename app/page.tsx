"use client";

import { useState, useRef, useCallback } from "react";
import { JurorCard, type Juror } from "./components/JurorCard";
import { VerdictPanel, type Verdict } from "./components/VerdictPanel";

// ─── Types ────────────────────────────────────────────────────────────────────

type AppState = "idle" | "streaming" | "assembled" | "workers-done" | "done" | "error";

// ─── Sub-components ───────────────────────────────────────────────────────────

function ErrorPanel({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-red-900/50 bg-red-950/20 px-6 py-4 flex items-start gap-3 animate-fade-in-up">
      <span className="text-red-400 text-base mt-0.5 flex-shrink-0">⚠</span>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-red-400">Council session failed</p>
        <p className="text-xs text-red-400/70 leading-relaxed">{message}</p>
        <p className="text-[11px] text-[var(--text-muted)] tracking-wide mt-1">
          Click &ldquo;Convene The Council&rdquo; to try again.
        </p>
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 mb-6">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[var(--border-accent)]" />
      <span className="text-[10px] tracking-[0.3em] uppercase font-semibold text-[var(--text-muted)]">
        {children}
      </span>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[var(--border-accent)]" />
    </div>
  );
}

function OrchestratorPanel({
  text,
  streaming,
}: {
  text: string;
  streaming: boolean;
}) {
  return (
    <div
      className="relative rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] overflow-hidden"
      style={{
        boxShadow:
          "0 0 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.03)",
      }}
    >
      {/* Left accent bar */}
      <div className="absolute left-0 top-4 bottom-4 w-0.5 rounded-full bg-gradient-to-b from-transparent via-[var(--accent-gold-dim)] to-transparent" />

      <div className="px-8 py-6">
        <div className="flex items-center gap-2 mb-4">
          <div
            className={`w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)] ${
              streaming ? "animate-gold-pulse" : ""
            }`}
          />
          <span className="text-[10px] tracking-[0.25em] uppercase font-semibold text-[var(--accent-gold)]">
            The Deliberation
          </span>
          {streaming && (
            <span className="text-[9px] text-[var(--text-muted)] tracking-wider ml-1">
              — reasoning...
            </span>
          )}
        </div>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)] italic">
          {text ? (
            <>
              &ldquo;{text}
              {streaming && (
                <span className="inline-block w-0.5 h-4 bg-[var(--accent-gold)] ml-0.5 align-middle animate-gold-pulse" />
              )}
              {!streaming && "\u201D"}
            </>
          ) : (
            <span className="text-[var(--text-muted)]">
              Deliberating
              <span className="animate-gold-pulse">...</span>
            </span>
          )}
        </p>
      </div>
    </div>
  );
}

function JuryTable({
  jurors,
  show,
}: {
  jurors: Juror[];
  show: boolean;
}) {
  if (!show) {
    return (
      <div className="flex flex-col items-center gap-8 py-8">
        <SectionLabel>Awaiting Council Assembly</SectionLabel>
        <div className="flex items-end justify-center gap-6 w-full">
          {Array.from({ length: 4 }).map((_, i) => {
            const yOffsets = [32, 8, 8, 32];
            return (
              <div
                key={i}
                className="w-64 h-80 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)] opacity-30 flex items-center justify-center"
                style={{ transform: `translateY(${yOffsets[i]}px)` }}
              >
                <span className="text-2xl opacity-40">○</span>
              </div>
            );
          })}
        </div>
        <div className="text-center text-[var(--text-muted)] text-xs tracking-wider mt-8">
          Present your decision to convene the council
        </div>
      </div>
    );
  }

  // Arc: center cards sit lower, edge cards sit higher (parabola, 0→32→0)
  const getYOffset = (index: number, total: number): number => {
    if (total <= 1) return 0;
    const normalized = (index / (total - 1)) * 2 - 1; // -1 to 1
    const t = 1 - normalized * normalized;
    return Math.round(t * 32);
  };

  return (
    <div className="flex flex-col gap-6">
      <SectionLabel>The Council</SectionLabel>

      <div className="relative">
        {/* Subtle table arc suggestion */}
        <div
          className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[95%] h-16 rounded-t-full border-t border-[var(--border-subtle)] opacity-20"
          style={{
            background:
              "radial-gradient(ellipse at center bottom, rgba(30,30,58,0.6) 0%, transparent 70%)",
          }}
        />

        {/* Cards row */}
        <div className="flex items-end justify-center gap-5 w-full pb-4 relative z-10 flex-wrap">
          {jurors.map((juror, idx) => (
            <div
              key={juror.id}
              className="animate-fade-in-up"
              style={{
                transform: `translateY(${getYOffset(idx, jurors.length)}px)`,
                animationDelay: `${idx * 0.12}s`,
                animationFillMode: "both",
              }}
            >
              <JurorCard juror={juror} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SynthesisStreamingPanel({ text }: { text: string }) {
  return (
    <div
      className="relative w-full max-w-2xl mx-auto rounded-2xl overflow-hidden border border-[var(--accent-gold-dim)] bg-[var(--bg-card)]"
      style={{
        boxShadow:
          "0 0 80px rgba(200,150,42,0.08), inset 0 1px 0 rgba(255,255,255,0.04)",
      }}
    >
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[var(--accent-gold)] to-transparent animate-gold-pulse" />
      <div className="p-8">
        {/* Header */}
        <div className="flex items-center justify-center gap-3 mb-6">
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
        <div className="flex items-center gap-2 mb-4 justify-center">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)] animate-gold-pulse inline-block" />
          <span className="text-[10px] tracking-widest uppercase font-semibold text-[var(--text-muted)]">
            Arbiter deliberating
          </span>
        </div>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)] italic text-center">
          &ldquo;{text}
          <span className="inline-block w-0.5 h-4 bg-[var(--accent-gold)] ml-0.5 align-middle animate-gold-pulse" />
        </p>
      </div>
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[var(--accent-gold-dim)] to-transparent opacity-40" />
    </div>
  );
}

function RulingLoadingPanel() {
  return (
    <div
      className="relative w-full max-w-2xl mx-auto rounded-2xl overflow-hidden border border-[var(--accent-gold-dim)] bg-[var(--bg-card)]"
      style={{
        boxShadow:
          "0 0 80px rgba(200,150,42,0.08), inset 0 1px 0 rgba(255,255,255,0.04)",
      }}
    >
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[var(--accent-gold-dim)] to-transparent animate-gold-pulse" />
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

        {/* Loading body */}
        <div className="flex flex-col items-center gap-6">
          <div className="flex items-center gap-3">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)] animate-gold-pulse inline-block" />
            <span className="text-[11px] tracking-widest uppercase font-semibold text-[var(--text-muted)]">
              Synthesizing council verdicts
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-gold)] animate-gold-pulse inline-block" />
          </div>
          <div className="flex flex-col gap-2 w-full max-w-xs">
            <div className="h-3 rounded bg-[var(--border-subtle)] animate-pulse w-full" />
            <div className="h-3 rounded bg-[var(--border-subtle)] animate-pulse w-[80%] mx-auto" />
            <div className="h-3 rounded bg-[var(--border-subtle)] animate-pulse w-[55%] mx-auto" />
          </div>
        </div>
      </div>
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[var(--accent-gold-dim)] to-transparent opacity-40" />
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function Home() {
  const [appState, setAppState] = useState<AppState>("idle");
  const [inputValue, setInputValue] = useState("");
  const [orchestratorText, setOrchestratorText] = useState("");
  const [jurors, setJurors] = useState<Juror[]>([]);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [synthesisText, setSynthesisText] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const workersTotalRef = useRef<number>(0);
  const workersDoneRef = useRef<Set<string>>(new Set());

  const isStreaming = appState === "streaming";
  const showOrchestrator =
    appState === "streaming" ||
    appState === "assembled" ||
    appState === "workers-done" ||
    appState === "done";
  const showJury =
    appState === "assembled" ||
    appState === "workers-done" ||
    appState === "done";
  // Show loading skeleton until synthesis prose starts arriving
  const showRulingLoading = appState === "workers-done" && synthesisText.length === 0;
  // Show streaming synthesis reasoning while it arrives
  const showSynthesisStreaming = appState === "workers-done" && synthesisText.length > 0;
  const showVerdict = appState === "done" && verdict !== null;

  const handleReset = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    workersTotalRef.current = 0;
    workersDoneRef.current = new Set();
    setAppState("idle");
    setOrchestratorText("");
    setJurors([]);
    setVerdict(null);
    setSynthesisText("");
    setErrorMsg(null);
  }, []);

  const handleConvene = useCallback(async () => {
    if (appState !== "idle" && appState !== "error") {
      handleReset();
      return;
    }

    const decision = inputValue.trim();
    if (!decision) return;

    handleReset();
    setAppState("streaming");
    setErrorMsg(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/decide", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: "Request failed" }));
        throw new Error(err.error ?? `HTTP ${response.status}`);
      }

      if (!response.body) throw new Error("No response body");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Process complete SSE messages (each ends with \n\n)
        const messages = buffer.split("\n\n");
        buffer = messages.pop() ?? "";

        for (const msg of messages) {
          const line = msg.trim();
          if (!line.startsWith("data: ")) continue;

          let event: Record<string, unknown>;
          try {
            event = JSON.parse(line.slice("data: ".length));
          } catch {
            continue;
          }

          const { type } = event;

          if (type === "orchestrator:chunk") {
            setOrchestratorText((prev) => prev + (event.text as string));

          } else if (type === "orchestrator:agents") {
            const agents = event.agents as Array<{
              id: string;
              name: string;
              role: string;
              focus: string;
            }>;
            const capped = agents.slice(0, 5);
            // Set worker tracking counts
            workersTotalRef.current = capped.length;
            workersDoneRef.current = new Set();
            // Create loading-state jurors keyed by id
            const loadingJurors: Juror[] = capped.map((a) => ({
              id: a.id,
              name: a.name,
              role: a.role,
              // analysis, score, oneliner absent → loading state
            }));
            setJurors(loadingJurors);
            setAppState("assembled");

          } else if (type === "worker:chunk") {
            const agentId = event.agentId as string;
            const text = event.text as string;
            // Functional update keyed by agentId — avoids stale closure
            setJurors((prev) =>
              prev.map((j) =>
                j.id === agentId
                  ? { ...j, analysis: (j.analysis ?? "") + text }
                  : j
              )
            );

          } else if (type === "worker:verdict") {
            const agentId = event.agentId as string;
            const score = event.score as number | null;
            const oneliner = event.oneliner as string;
            setJurors((prev) =>
              prev.map((j) =>
                j.id === agentId ? { ...j, score, oneliner } : j
              )
            );

          } else if (type === "worker:done") {
            const agentId = event.agentId as string;
            workersDoneRef.current.add(agentId);
            if (workersDoneRef.current.size >= workersTotalRef.current) {
              setAppState("workers-done");
            }

          } else if (type === "synthesis:start") {
            // no-op — workers-done state already shows the ruling area

          } else if (type === "synthesis:chunk") {
            setSynthesisText((prev) => prev + (event.text as string));

          } else if (type === "synthesis:verdict") {
            const v: Verdict = {
              confidence: event.confidence as number,
              recommendation: event.recommendation as string,
              factors: event.factors as string[],
            };
            setVerdict(v);
            setAppState("done");

          } else if (type === "done") {
            // Fallback: if synthesis:verdict already fired this is a no-op;
            // if it didn't (edge case), transition out of workers-done
            setAppState((prev) =>
              prev === "workers-done" || prev === "assembled" ? "done" : prev
            );

          } else if (type === "error") {
            throw new Error(event.message as string);
          }
        }
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      const msg =
        err instanceof Error ? err.message : "Something went wrong";
      setErrorMsg(msg);
      setAppState("error");
    }
  }, [appState, inputValue, handleReset]);

  const buttonLabel = () => {
    if (appState === "idle" || appState === "error") return "Convene The Council";
    if (appState === "streaming") return "↺ Abort";
    return "↺ Reset";
  };

  const statusLabel = () => {
    if (appState === "idle") return "Describe your decision to begin";
    if (appState === "streaming") return "Orchestrator is deliberating...";
    if (appState === "assembled") return "Council assembled — jurors deliberating...";
    if (appState === "workers-done") return "All jurors have spoken — awaiting synthesis";
    if (appState === "done") return "Full ruling delivered";
    if (appState === "error") return errorMsg ?? "An error occurred";
    return "";
  };

  return (
    <div className="relative min-h-screen z-10">
      {/* Radial background glow */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(200,150,42,0.06) 0%, transparent 60%)",
        }}
      />

      <main className="relative max-w-5xl mx-auto px-6 py-12 flex flex-col gap-14">
        {/* ── Header ────────────────────────────────────────────── */}
        <header className="text-center flex flex-col items-center gap-3">
          <div className="text-3xl mb-1 select-none" aria-hidden>
            ⚖
          </div>
          <h1
            className="text-4xl md:text-5xl font-bold tracking-[0.15em] uppercase"
            style={{
              background:
                "linear-gradient(135deg, #a07020, #e8b84b, #c8962a, #f0d080)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            The Council
          </h1>
          <p className="text-[var(--text-muted)] text-sm tracking-wider">
            Assemble your advisors. Deliberate. Decide.
          </p>
        </header>

        {/* ── Decision Input ──────────────────────────────────────── */}
        <section className="flex flex-col gap-4">
          <SectionLabel>Present Your Decision</SectionLabel>
          <div className="flex flex-col gap-3">
            <textarea
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm leading-relaxed p-4 resize-none outline-none transition-all focus:border-[var(--accent-gold-dim)] placeholder:text-[var(--text-muted)]"
              rows={3}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Describe the decision you're facing..."
              disabled={isStreaming}
            />
            <div className="flex items-center gap-4">
              <button
                onClick={handleConvene}
                disabled={appState === "idle" && !inputValue.trim()}
                className="relative overflow-hidden px-8 py-3 rounded-xl text-sm font-semibold tracking-[0.15em] uppercase transition-all duration-300 group disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  background: "linear-gradient(135deg, #7a5010, #c8962a)",
                  color: "#f5e8c0",
                  boxShadow:
                    "0 0 20px rgba(200,150,42,0.25), inset 0 1px 0 rgba(255,255,255,0.1)",
                }}
              >
                <span className="relative z-10">{buttonLabel()}</span>
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-700" />
              </button>
              {appState !== "error" && (
                <span className="text-[11px] tracking-wide text-[var(--text-muted)]">
                  {statusLabel()}
                </span>
              )}
            </div>
            {appState === "error" && errorMsg && (
              <ErrorPanel message={errorMsg} />
            )}
          </div>
        </section>

        {/* ── Orchestrator Panel ──────────────────────────────────── */}
        {showOrchestrator && (
          <section className="animate-fade-in-up">
            <OrchestratorPanel
              text={orchestratorText}
              streaming={isStreaming}
            />
          </section>
        )}

        {/* ── Jury Table ──────────────────────────────────────────── */}
        <section>
          <JuryTable jurors={jurors} show={showJury} />
        </section>

        {/* ── Ruling Panel (loading → synthesis streaming → complete) ── */}
        {showRulingLoading && (
          <section className="animate-fade-in-up">
            <RulingLoadingPanel />
          </section>
        )}

        {showSynthesisStreaming && (
          <section className="animate-fade-in-up">
            <SynthesisStreamingPanel text={synthesisText} />
          </section>
        )}

        {showVerdict && verdict && (
          <section>
            <SectionLabel>The Ruling</SectionLabel>
            <VerdictPanel verdict={verdict} />
          </section>
        )}

        {/* ── Footer ──────────────────────────────────────────────── */}
        <footer className="text-center text-[11px] text-[var(--text-muted)] tracking-wider pb-4">
          The Council · AI advisory system
        </footer>
      </main>
    </div>
  );
}
