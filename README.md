# LOOPHOLE

**Live Demo: [TBD]**

LOOPHOLE is a compiler and bounded formal unit-test engine for plain-English transaction policies (promotions, loyalty programs, voucher refunds, and game economies).

Instead of asking an LLM to guess whether a policy has an arbitrage loophole, LOOPHOLE separates **translation** from **verification**:
1. **Compile (`POST /api/compile-policy`)**: Lightweight `gemini-3.5-flash-lite` (`temperature: 0`, strict JSON + Zod validation + self-correction retry) compiles countable English rules into a typed **State Machine DSL**, mapping every transition back to its exact source clause (`clauseRef`) and generating normal customer regression tests (`legitimateFlows`).
2. **Verify (`src/engine/solver.ts`)**: A deterministic pure-TypeScript **BFS + Karp-Miller Dominance + Replay Check** engine searches the state space in milliseconds to prove repeatable value-generation cycles (`A → B → B'`) with a step-by-step witness trace.
3. **Closed-Loop Patch (`POST /api/patch-policy`)**: When an exploit is proven, LOOPHOLE synthesizes a minimal one-sentence amendment and re-runs the deterministic solver on the server—verifying both **(a)** `0` remaining exploits within the search bound and **(b)** `100% PASS` across all original `LEGITIMATE FLOWS` (preventing trivial patches that break honest users).

---

## Architecture

```text
Plain-English Policy
        │
        ▼
[Gemini 3.5 Flash Lite · temp=0 · Zod Schema + Consistency Check]
        │
        ├──► Subjective / Temporal Clauses Detected? ──► OUT OF FORMAL SCOPE (Refusal)
        │
        ▼
Typed State Machine DSL (variables, actions + clauseRef, legitimateFlows)
        │
        ▼
[Deterministic TypeScript Solver · BFS (Depth ≤ 12, States ≤ 10,000)]
        │
        ├──► Dominance Witness (∀v B[v] ≥ A[v] ∧ ∃v∈Assets B[v] > A[v]) + Replay (B → B')
        │         │
        │         ▼
        │    Closed-Loop Patcher (up to 3 server-verified attempts + Legitimate Flow Guard)
        │
        └──► 0 Exploits Found + All Flows PASS ──► Honest Bounded Verification Seal
```

### How Karp-Miller Dominance + Replay Works
- A state is a finite integer vector $S \in \mathbb{Z}^n$ bounded by per-variable `[min, max]` domains.
- During Breadth-First Search from initial state $S_0$, each newly reached state $B$ is compared against every ancestor $A$ on its execution path $S_0 \to \dots \to A \to \dots \to B$:
  - **Component-wise non-decrease**: $\forall v,\ B[v] \ge A[v]$ (no resource, counter, or cash balance decreased).
  - **Strict value-asset gain**: $\exists v \in \text{ValueAssets},\ B[v] > A[v]$ (net positive gain in cash, vouchers, coupons, or credits).
  - **Concrete Replay Check ($B \to B'$)**: Because `set` effects or upper caps could prevent monotonicity, the solver concretely replays the loop sequence from $B$ to $B'$ and confirms $B'$ again dominates $B$.

---

## Honest Scope & Failure Modes

LOOPHOLE never prints **"PROVEN SAFE"**. Its guarantees and refusal boundaries are explicit:

1. **Bounded Search (`Depth ≤ 12` / `States ≤ 10,000`)**:
   - Clean policies receive the exact bounded seal:
     `0 EXPLOITS WITHIN DEPTH 12 / 10,000 STATES (BOUNDED CHECK OF COMPILED MODEL)`
   - An arbitrage cycle requiring more than 12 sequential transitions or lying beyond the 10,000-state frontier will not be reached within default bounds.
2. **Verification of the Compiled Model**:
   - Formal search runs over the compiled State Machine DSL. If natural-language prose is ambiguous, users should inspect the **Compiled State Machine DSL** panel and `clauseRef` mappings alongside the prose.
3. **`OUT OF FORMAL SCOPE` (Explicit Refusal)**:
   - Clauses containing subjective judgment or calendar/real-time windows—such as *"reasonable cause"*, *"good faith"*, *"at manager discretion"*, or *"within 14 business days"*—cannot be faithfully encoded as finite counter transitions. LOOPHOLE refuses to fabricate numbers and returns `CANNOT MODEL: SUBJECTIVE / TEMPORAL CLAUSES DETECTED`.

---

## Local Setup

### Prerequisites
- Node.js 20+
- A Google Gemini API key (only required for live custom prose compilation and live patching; all **4 built-in preset scenarios** and **Try Instant Demo** run 100% locally in-browser without an API key).

### Installation

```bash
npm install
cp .env.example .env.local
```

Edit `.env.local` and set your server-side key (never prefix with `NEXT_PUBLIC_`):

```env
GEMINI_API_KEY=your_actual_gemini_api_key
```

Start the development server:

```bash
npm run dev
```

Open `http://localhost:3000`.

---

## Security & Engineering Constraints
- **Server-Only Secrets**: `GEMINI_API_KEY` is accessed exclusively in server Route Handlers (`src/app/api/*`); `.env*` files are gitignored (except `.env.example`).
- **Input Validation & Rate Limiting**: All API inputs and LLM outputs are validated with **Zod** (`<= 5000` characters, non-empty check returning `400`, IP-based sliding-window limit of `15 req/min` returning `429`).
- **Modular Codebase**: Every source file is strictly kept under 250 lines.
