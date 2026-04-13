import Anthropic from "@anthropic-ai/sdk";

export const maxDuration = 60;

// ─── Types ────────────────────────────────────────────────────────────────────

type AgentDef = {
  id: string;
  name: string;
  role: string;
  focus: string;
};

type WorkerResult = {
  agentId: string;
  name: string;
  role: string;
  analysis: string;
  score: number | null;
};

// ─── Prompts ──────────────────────────────────────────────────────────────────

const ORCHESTRATOR_SYSTEM = `You are a council orchestrator. Given a decision, identify the 3–5 most relevant advisory perspectives.

First, stream your reasoning about which dimensions of this decision matter most (2–3 sentences). Write in first person, present tense — as if you are actively deliberating. Then output the sentinel line ---AGENTS--- followed immediately by a single JSON object on one line matching this schema exactly:

{"agents":[{"id":"<slug>","name":"<juror archetype name>","role":"<domain>","focus":"<one sentence brief>"}]}

Rules:
- Exactly 3–5 agents
- All four fields required for each agent (id, name, role, focus)
- id: lowercase slug, no spaces (e.g. "financial", "risk", "relationships")
- name: fun juror archetype (e.g. "The Accountant", "The Skeptic", "The Idealist", "The Pragmatist", "The Devil's Advocate")
- role: short domain label (e.g. "Financial Risk", "Career Strategy", "Personal Fit")
- No duplicate roles
- Name archetypes must feel distinct and appropriate for the decision context
- Output ONLY the JSON object after the sentinel — no explanation, no markdown formatting`;

const ORCHESTRATOR_USER = (decision: string) =>
  `The decision: "${decision}"`;

const WORKER_SYSTEM = `You are a focused advisory juror on The Council. You will be given a decision and your specific role and focus area.

Provide a concise, direct analysis of the decision from your specific perspective in 3–5 sentences. Be analytical and concrete — no hedging or vague generalities.

After your analysis, output the sentinel on its own line:
---VERDICT---
Followed immediately by a single JSON object on one line (no markdown, no code blocks):
{"score": <number 1-5>, "oneliner": "<verdict under 10 words>"}

Score: 1 = strongly against, 2 = leaning against, 3 = neutral/mixed, 4 = leaning for, 5 = strongly for.
Output ONLY the JSON after the sentinel — no explanation.`;

const WORKER_USER = (decision: string, agent: AgentDef) =>
  `The decision: "${decision}"

Your assigned role: ${agent.role}
Your focus: ${agent.focus}

Analyze this decision from your perspective as ${agent.name}.`;

const SYNTHESIS_SYSTEM = `You are The Council's synthesis arbiter. You have received the original decision and all juror analyses.

Synthesize their perspectives into a final ruling. First, write 2–3 sentences weighing the council's collective wisdom — be incisive, not vague. Then output the sentinel on its own line:
---RULING---
Followed immediately by a single JSON object on one line (no markdown, no code blocks):
{"confidence": <integer 0-100>, "recommendation": "<Yes|No|It depends>", "factors": ["<factor 1>", "<factor 2>", "<factor 3>"]}

Rules:
- confidence: how decisive the answer is (100 = unanimous, 0 = hopelessly split)
- recommendation: must be exactly "Yes", "No", or "It depends" — nothing else
- factors: exactly 3 strings, each under 15 words, capturing the decisive considerations
- Output ONLY the JSON after the sentinel — no explanation, no markdown`;

const SYNTHESIS_USER = (decision: string, results: WorkerResult[]) =>
  `The decision: "${decision}"

Council analyses:
${results
  .map(
    (r) =>
      `**${r.name} (${r.role})** — Score: ${r.score !== null ? `${r.score}/5` : "N/A"}\n${r.analysis || "(no analysis captured)"}`
  )
  .join("\n\n")}

Deliver your synthesis and ruling.`;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function sseEncode(event: object): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

async function runWorker(
  client: Anthropic,
  decision: string,
  agent: AgentDef,
  enqueue: (event: object) => void
): Promise<WorkerResult> {
  const agentId = agent.id;
  enqueue({ type: "worker:start", agentId });

  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), 20_000);

  let sentinelFound = false;
  let proseBuf = "";
  let verdictBuf = "";
  let fullAnalysis = ""; // accumulate all streamed prose for synthesis

  try {
    const workerStream = client.messages.stream(
      {
        model: "claude-haiku-4-5-20251001",
        max_tokens: 512,
        system: WORKER_SYSTEM,
        messages: [{ role: "user", content: WORKER_USER(decision, agent) }],
      },
      { signal: abortController.signal }
    );

    for await (const chunk of workerStream) {
      if (
        chunk.type === "content_block_delta" &&
        chunk.delta.type === "text_delta"
      ) {
        const text = chunk.delta.text;

        if (!sentinelFound) {
          proseBuf += text;
          const sentinelIdx = proseBuf.indexOf("---VERDICT---");
          if (sentinelIdx !== -1) {
            sentinelFound = true;
            const proseBeforeSentinel = proseBuf.slice(0, sentinelIdx).trim();
            if (proseBeforeSentinel) {
              fullAnalysis += proseBeforeSentinel;
              enqueue({ type: "worker:chunk", agentId, text: proseBeforeSentinel });
            }
            verdictBuf = proseBuf.slice(sentinelIdx + "---VERDICT---".length).trim();
          } else {
            // Stream safe prose, keeping a margin in case sentinel straddles chunks
            const margin = "---VERDICT---".length;
            const safeLength = proseBuf.length - margin;
            if (safeLength > 0) {
              const safe = proseBuf.slice(0, safeLength);
              fullAnalysis += safe;
              enqueue({ type: "worker:chunk", agentId, text: safe });
              proseBuf = proseBuf.slice(safeLength);
            }
          }
        } else {
          verdictBuf += text;
        }
      }
    }

    // Flush remaining prose if sentinel never appeared
    if (!sentinelFound && proseBuf.trim()) {
      fullAnalysis += proseBuf.trim();
      enqueue({ type: "worker:chunk", agentId, text: proseBuf.trim() });
    }

    // Parse verdict JSON
    let score: number | null = null;
    let oneliner = "Analysis complete";

    if (verdictBuf.trim()) {
      try {
        const jsonMatch = verdictBuf.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (typeof parsed.score === "number") {
            score = Math.min(5, Math.max(1, Math.round(parsed.score)));
          }
          if (typeof parsed.oneliner === "string") {
            oneliner = parsed.oneliner;
          }
        }
      } catch {
        // leave defaults
      }
    }

    enqueue({ type: "worker:verdict", agentId, score, oneliner });
    return { agentId, name: agent.name, role: agent.role, analysis: fullAnalysis, score };
  } catch {
    const oneliner = abortController.signal.aborted ? "Timed out" : "Analysis failed";
    enqueue({ type: "worker:verdict", agentId, score: null, oneliner });
    return { agentId, name: agent.name, role: agent.role, analysis: fullAnalysis, score: null };
  } finally {
    clearTimeout(timeoutId);
    enqueue({ type: "worker:done", agentId });
  }
}

async function runSynthesis(
  client: Anthropic,
  decision: string,
  results: WorkerResult[],
  enqueue: (event: object) => void
): Promise<void> {
  enqueue({ type: "synthesis:start" });

  let sentinelFound = false;
  let proseBuf = "";
  let rulingBuf = "";

  try {
    const synthStream = client.messages.stream({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      system: SYNTHESIS_SYSTEM,
      messages: [{ role: "user", content: SYNTHESIS_USER(decision, results) }],
    });

    for await (const chunk of synthStream) {
      if (
        chunk.type === "content_block_delta" &&
        chunk.delta.type === "text_delta"
      ) {
        const text = chunk.delta.text;

        if (!sentinelFound) {
          proseBuf += text;
          const sentinelIdx = proseBuf.indexOf("---RULING---");
          if (sentinelIdx !== -1) {
            sentinelFound = true;
            const proseBeforeSentinel = proseBuf.slice(0, sentinelIdx).trim();
            if (proseBeforeSentinel) {
              enqueue({ type: "synthesis:chunk", text: proseBeforeSentinel });
            }
            rulingBuf = proseBuf.slice(sentinelIdx + "---RULING---".length).trim();
          } else {
            const margin = "---RULING---".length;
            const safeLength = proseBuf.length - margin;
            if (safeLength > 0) {
              enqueue({ type: "synthesis:chunk", text: proseBuf.slice(0, safeLength) });
              proseBuf = proseBuf.slice(safeLength);
            }
          }
        } else {
          rulingBuf += text;
        }
      }
    }

    // Flush remaining prose
    if (!sentinelFound && proseBuf.trim()) {
      enqueue({ type: "synthesis:chunk", text: proseBuf.trim() });
    }

    // Parse ruling JSON
    if (rulingBuf.trim()) {
      try {
        const jsonMatch = rulingBuf.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          const confidence =
            typeof parsed.confidence === "number"
              ? Math.min(100, Math.max(0, Math.round(parsed.confidence)))
              : 50;
          const recommendation =
            typeof parsed.recommendation === "string" ? parsed.recommendation : "It depends";
          const factors = Array.isArray(parsed.factors)
            ? parsed.factors.slice(0, 3).map(String)
            : [];
          enqueue({ type: "synthesis:verdict", confidence, recommendation, factors });
        } else {
          enqueue({ type: "synthesis:verdict", confidence: 50, recommendation: "It depends", factors: [] });
        }
      } catch {
        enqueue({ type: "synthesis:verdict", confidence: 50, recommendation: "It depends", factors: [] });
      }
    } else {
      enqueue({ type: "synthesis:verdict", confidence: 50, recommendation: "It depends", factors: [] });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Synthesis failed";
    enqueue({ type: "error", message: msg });
  }
}

// ─── Route Handler ────────────────────────────────────────────────────────────

export async function POST(request: Request) {
  let decision: string;
  try {
    const body = await request.json();
    decision = (body.decision ?? "").trim();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid request body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!decision) {
    return new Response(JSON.stringify({ error: "Decision is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "Server configuration error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  // Initiate the Anthropic call — only return SSE headers after it starts successfully
  const client = new Anthropic({ apiKey });

  let anthropicStream: Awaited<ReturnType<typeof client.messages.stream>>;
  try {
    anthropicStream = client.messages.stream({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      system: ORCHESTRATOR_SYSTEM,
      messages: [{ role: "user", content: ORCHESTRATOR_USER(decision) }],
    });
    // Verify the call starts — wait for the first event before committing to SSE
    await new Promise<void>((resolve, reject) => {
      anthropicStream.once("text", () => resolve());
      anthropicStream.once("error", reject);
      anthropicStream.once("finalMessage", () => resolve());
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Upstream API error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Upstream call started — now safe to commit SSE headers
  const encoder = new TextEncoder();
  let sentinelFound = false;
  let proseBuf = "";
  let agentsBuf = "";

  const stream = new ReadableStream({
    async start(controller) {
      const enqueue = (event: object) => {
        controller.enqueue(encoder.encode(sseEncode(event)));
      };

      try {
        // Stage 1: Orchestrator streaming
        for await (const chunk of anthropicStream) {
          if (
            chunk.type === "content_block_delta" &&
            chunk.delta.type === "text_delta"
          ) {
            const text = chunk.delta.text;

            if (!sentinelFound) {
              proseBuf += text;

              const sentinelIdx = proseBuf.indexOf("---AGENTS---");
              if (sentinelIdx !== -1) {
                sentinelFound = true;
                const proseBeforeSentinel = proseBuf.slice(0, sentinelIdx).trim();
                if (proseBeforeSentinel) {
                  enqueue({ type: "orchestrator:chunk", text: proseBeforeSentinel });
                }
                agentsBuf = proseBuf.slice(sentinelIdx + "---AGENTS---".length).trim();
              } else {
                const margin = "---AGENTS---".length;
                const safeLength = proseBuf.length - margin;
                if (safeLength > 0) {
                  const safe = proseBuf.slice(0, safeLength);
                  enqueue({ type: "orchestrator:chunk", text: safe });
                  proseBuf = proseBuf.slice(safeLength);
                }
              }
            } else {
              agentsBuf += text;
            }
          }
        }

        if (!sentinelFound && proseBuf.trim()) {
          enqueue({ type: "orchestrator:chunk", text: proseBuf.trim() });
        }

        // Parse agents
        let agents: AgentDef[] = [];
        if (agentsBuf.trim()) {
          try {
            const jsonMatch = agentsBuf.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              const parsed = JSON.parse(jsonMatch[0]);
              agents = Array.isArray(parsed.agents) ? parsed.agents.slice(0, 5) : [];
            }
          } catch {
            enqueue({ type: "error", message: "Failed to parse agent definitions" });
          }
        }

        if (agents.length === 0) {
          enqueue({ type: "error", message: "Orchestrator did not define agents" });
          enqueue({ type: "done" });
          return;
        }

        enqueue({ type: "orchestrator:agents", agents });

        // Stage 2: Workers run in parallel — collect full analysis for synthesis
        const workerResults = await Promise.all(
          agents.map((agent) => runWorker(client, decision, agent, enqueue))
        );

        // Stage 3: Synthesis fires after all workers complete
        await runSynthesis(client, decision, workerResults, enqueue);

        enqueue({ type: "done" });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Stream error";
        enqueue({ type: "error", message: msg });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
