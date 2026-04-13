# The Council

**Live demo:** https://the-council.vercel.app

A multi-agent AI decision tool. Type any decision — The Council assembles a jury of specialist advisors tailored to your specific situation, each streaming their analysis in parallel, before a synthesis arbiter delivers a structured final ruling.

---

## What it does

1. **Orchestrator** (Claude Sonnet) reasons about which advisory perspectives your decision actually needs, then dynamically assembles 3–5 specialist jurors
2. **Workers** (Claude Haiku) stream their analyses in parallel — each juror sees only their domain, so the perspectives stay independent
3. **Synthesis** (Claude Sonnet) weighs the council's collective wisdom and delivers a structured verdict: confidence percentage, recommendation (Yes / No / It depends), and 3 key factors

Every decision gets a different council. The jurors are generated, not predefined.

---

## Stack

- **Next.js 16** (App Router)
- **Anthropic SDK** — three-stage pipeline: orchestrator → parallel workers → synthesis
- **Server-Sent Events** — single multiplexed SSE connection, all three stages over one stream
- **Tailwind CSS 4** — dark jury-room aesthetic
- **DiceBear** — deterministic juror avatars seeded by agent name
- **Vercel** — deployed with `maxDuration = 60` to accommodate parallel worker wait time

---

## Architecture

```
POST /api/decide
│
├─ Stage 1: Orchestrator (Sonnet)
│   Streams reasoning → parses ---AGENTS--- sentinel → emits agent definitions
│
├─ Stage 2: Workers (Haiku × N, Promise.all)
│   Each worker streams analysis → parses ---VERDICT--- sentinel → emits score + one-liner
│   All streams multiplexed through one SSE connection, tagged by agentId
│
└─ Stage 3: Synthesis (Sonnet)
    Receives all worker outputs → streams reasoning → parses ---RULING--- sentinel
    Emits: confidence (0–100), recommendation, 3 key factors
```

SSE headers are set only after the orchestrator call succeeds — no SSE commitment before the upstream API responds.

---

## Running locally

```bash
npm install
echo "ANTHROPIC_API_KEY=sk-ant-..." > .env.local
npm run dev
```

Open http://localhost:3000
