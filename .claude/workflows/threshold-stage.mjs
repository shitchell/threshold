export const meta = {
  name: 'threshold-stage',
  description:
    'Build ONE threshold V1 stage. Planner fit-checks the workflow against the stage verification array (kill+escalate on misfit) → per chunk: test-first → implement → adversarial review (retry ≤3 → escalate) → retro (consolidate friction for the next stage). Agents load their full role from docs/agents/IDENTITIES.md. Fire one per stage: args={stage:"S1a"}. Smoke it with args.dryRun=true.',
  phases: [
    { title: 'Plan', detail: 'planner fit-check + chunk plan; propose-diff/kill/escalate on misfit' },
    { title: 'Build', detail: 'per chunk: test-first → implement → review, retry ≤3 then escalate' },
    { title: 'Retro', detail: 'consolidate friction → tweaks for the next stage (guidance via the gate)' },
  ],
}

// args = { stage: "S0"|"S1a"|"S1b"|"S2"|"S3a"|"S3b"|"S4"|"S5", dryRun?: bool, forceMisfit?: bool }
const A = typeof args === 'string' ? JSON.parse(args) : (args || {})
const STAGE = A.stage
const DRY = !!A.dryRun
if (!STAGE || typeof STAGE !== 'string') {
  throw new Error('threshold-stage: args.stage is REQUIRED (e.g. "S1a") — refusing to run without a stage.')
}

const REPO = '/home/guy/code/git/github.com/shitchell/threshold'
const UI_STAGES = ['S3a', 'S3b', 'S4', 'S5'] // visual gate activates once UI exists (S3a onward)
const READS =
  `Read + OBEY first (the .gvp/ library is canonical, project:R8): ${REPO}/docs/agents/AGENTS.md, ` +
  `${REPO}/docs/agents/TESTING.md, ${REPO}/docs/agents/IDENTITIES.md (your full identity), ` +
  `${REPO}/docs/plans/2026-07-21-v1-stages.md (stage ${STAGE}: its verification array + divergence + acceptance), ` +
  `${REPO}/docs/plans/2026-07-19-threshold-design.md, ${REPO}/GLOSSARY.md, and \`cd ${REPO} && cairn export --format markdown\`.`

// dryRun short-circuit: in a smoke run, agents do NO real work and echo a schema-valid stub — this
// exercises the whole control flow (gate, test-first pipeline, retry, retro) cheaply, without a build.
const P = (real, stub) =>
  DRY ? `SMOKE/DRY-RUN — do NO real work, touch no files. Return EXACTLY this structure: ${JSON.stringify(stub)}` : real

// ---- schemas (structured returns) ----
const PLAN = {
  type: 'object', additionalProperties: false,
  required: ['fits', 'chunks', 'blockedOn'],
  properties: {
    fits: { type: 'boolean' },
    proposedWorkflowDiff: { type: 'string' },
    blockedOn: { type: 'array', items: { type: 'string' } },
    chunks: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        required: ['id', 'decisions', 'acceptance', 'verifyBy'],
        properties: {
          id: { type: 'string' },
          decisions: { type: 'array', items: { type: 'string' } },
          acceptance: { type: 'string' },
          verifyBy: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
}
const TEST = {
  type: 'object', additionalProperties: false,
  required: ['testsFirst', 'results', 'harnessesUsed'],
  properties: {
    testsFirst: { type: 'boolean' },
    results: { type: 'string' },
    breakItConfirmed: { type: 'array', items: { type: 'string' } },
    harnessesUsed: { type: 'array', items: { type: 'string' } },
    handoffToHuman: { type: 'boolean' },
    friction: { type: 'array', items: { type: 'string' } },
  },
}
const IMPL = {
  type: 'object', additionalProperties: false,
  required: ['built', 'verifiedVsAssumed'],
  properties: {
    built: { type: 'array', items: { type: 'string' } },
    verifiedVsAssumed: { type: 'string' },
    commitSha: { type: 'string' },
    friction: { type: 'array', items: { type: 'string' } },
  },
}
const REVIEW = {
  type: 'object', additionalProperties: false,
  required: ['approved', 'issues', 'reVerified'],
  properties: {
    approved: { type: 'boolean' },
    reVerified: { type: 'boolean' },
    issues: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        required: ['severity', 'location', 'description'],
        properties: {
          severity: { type: 'string', enum: ['blocker', 'major', 'minor', 'nit'] },
          location: { type: 'string' },
          principleViolated: { type: 'string' },
          description: { type: 'string' },
        },
      },
    },
    friction: { type: 'array', items: { type: 'string' } },
  },
}
const RETRO = {
  type: 'object', additionalProperties: false,
  required: ['lessons', 'proposedTweaks'],
  properties: {
    lessons: { type: 'array', items: { type: 'string' } },
    proposedTweaks: { type: 'array', items: { type: 'string' } },
    forNextPlanner: { type: 'string' },
  },
}

// ---- Phase 1: PLANNER (fit-check + chunk plan) ----
phase('Plan')
const plan = await agent(
  P(
    `You are the PLANNER for threshold stage ${STAGE} — adopt your identity from IDENTITIES.md. ${READS}\n` +
      `JOB 1 — FIT-CHECK: read stage ${STAGE}'s \`verification: [...]\` array + divergence note. For EACH required ` +
      `capability, does THIS workflow provide the harness (test-first pipeline; tester loads the harness per the ` +
      `verification→harness table in IDENTITIES.md; adversarial reviewer; retro)? If every requirement is covered → ` +
      `fits:true. If a required harness is MISSING (e.g. a render-canvas stage but no browser/canvas rig) → fits:false, ` +
      `write a concrete proposedWorkflowDiff, and we KILL the run so the supervisor can review it against the model.\n` +
      `JOB 2 — if fits, plan the chunks (smallest real slices); each chunk cites the decision IDs it implements, its ` +
      `acceptance, and verifyBy (the verification kinds it needs). Also list blockedOn (e.g. S2 depends on DL13).\n` +
      `Return {fits, proposedWorkflowDiff, chunks:[{id,decisions,acceptance,verifyBy}], blockedOn}.`,
    { fits: !A.forceMisfit, proposedWorkflowDiff: A.forceMisfit ? 'SMOKE: add render-canvas harness (playwright+playlite) to the tester' : '', chunks: [{ id: `${STAGE}.demo`, decisions: ['v0:D4'], acceptance: 'smoke chunk', verifyBy: ['unit-pure'] }], blockedOn: [] }
  ),
  { schema: PLAN, phase: 'Plan', label: `plan:${STAGE}` }
)
log(`Plan[${STAGE}]: fits=${plan?.fits} · chunks=${plan?.chunks?.length ?? 0} · blockedOn=${(plan?.blockedOn || []).join(',') || 'none'}`)

if (!plan?.fits) {
  log(`⚠ PLANNER KILLED the run — workflow misfit for ${STAGE}. Escalating the proposed diff to the supervisor.`)
  return { stage: STAGE, killed: true, reason: 'workflow-misfit', proposedWorkflowDiff: plan?.proposedWorkflowDiff || '', escalate: true }
}
if ((plan?.blockedOn || []).length) {
  log(`⚠ stage ${STAGE} is blocked on: ${plan.blockedOn.join(', ')} — resolve before building.`)
  return { stage: STAGE, killed: true, reason: 'blocked', blockedOn: plan.blockedOn, escalate: true }
}

// ---- Phase 2: BUILD (per chunk: test-first → implement → review, retry ≤3) ----
phase('Build')
const built = []
for (const chunk of plan.chunks) {
  let attempt = 0
  let review = null
  const friction = []
  while (attempt < 3 && !review?.approved) {
    attempt++
    const test = await agent(
      P(
        `You are the TESTER for stage ${STAGE}, chunk ${chunk.id} — adopt your IDENTITIES.md identity. ${READS}\n` +
          `TEST-FIRST: write (and commit) failing tests that encode the STAGE INTENT for this chunk (${chunk.acceptance}), ` +
          `NOT the current code. Load the harnesses for verifyBy=${JSON.stringify(chunk.verifyBy)} per the ` +
          `verification→harness table (unit / WS-integration / persistence-restart / multi-client / render-canvas via ` +
          `Playwright+canvas-introspection+playlite / dom-state / layout-mobile). Confirm break-it-see-red on each ` +
          `critical test. Assert OBSERVABLE outcomes, never logs; a screenshot is an artifact, not a signal. If a ` +
          `verifyBy is human-playtest, set handoffToHuman=true (you cannot sign off). Return the real test output.`,
        { testsFirst: true, results: 'SMOKE: no tests run', breakItConfirmed: [], harnessesUsed: chunk.verifyBy, handoffToHuman: false, friction: [] }
      ),
      { schema: TEST, phase: 'Build', label: `test:${chunk.id}:a${attempt}` }
    )
    const impl = await agent(
      P(
        `You are the IMPLEMENTER for stage ${STAGE}, chunk ${chunk.id} — adopt your IDENTITIES.md identity. ${READS}\n` +
          `Build ONLY this chunk (minimal change, no scope creep), through core types + the engine facade; keep Three ` +
          `out of game logic and items behind the opaque ItemHandle. Make the tester's failing tests pass. Add-only, ` +
          `plentiful, filterable logging — never remove a log line. No stubs-as-done. Say what you VERIFIED vs assumed.`,
        { built: ['SMOKE'], verifiedVsAssumed: 'SMOKE: nothing built', friction: [] }
      ),
      { schema: IMPL, phase: 'Build', label: `impl:${chunk.id}:a${attempt}` }
    )
    review = await agent(
      P(
        `You are the REVIEWER for stage ${STAGE}, chunk ${chunk.id} — adopt your IDENTITIES.md identity. ${READS}\n` +
          `Try to BREAK the claim. INDEPENDENTLY re-run the verification; MUTATE the code — do the tests fail? (a test ` +
          `that can't fail isn't a test). Apply your stage-specific sharpest lens (e.g. S3a: reject any "it renders" not ` +
          `backed by a pixel/draw-call assertion; S2: interpreter purity + tolerant-reader; S4: hard-invariant coverage). ` +
          `Surface EVERY finding (project:R7); each is fixed now or logged in DEFERRALS.md with a trigger (project:R6). ` +
          `approved=true ONLY if no blocker/major. Return {approved, issues, reVerified, friction}.`,
        { approved: true, issues: [], reVerified: true, friction: [] }
      ),
      { schema: REVIEW, phase: 'Build', label: `review:${chunk.id}:a${attempt}` }
    )
    friction.push(...(test?.friction || []), ...(impl?.friction || []), ...(review?.friction || []))
    if (test?.handoffToHuman) friction.push(`chunk ${chunk.id}: needs human-playtest (tester cannot sign off)`)
    log(`Build[${chunk.id}] attempt ${attempt}: approved=${review?.approved} · issues=${review?.issues?.length ?? 0}`)
  }
  built.push({ id: chunk.id, approved: !!review?.approved, attempts: attempt, friction })
}

const escalate = built.some((b) => !b.approved)
if (escalate) log(`⚠ chunk(s) still failing after 3 attempts — escalate to the supervisor (nip-the-pattern, not the symptom).`)

// ---- Phase 3: RETRO (consolidate friction for the next stage) ----
phase('Retro')
const allFriction = built.flatMap((b) => b.friction)
const retro = await agent(
  P(
    `You are the RETRO consolidator for stage ${STAGE}. ${READS}\n` +
      `Consolidate these friction reports into (a) lessons and (b) concrete proposedTweaks (to the workflow, an ` +
      `identity, TESTING.md, or the model) for the NEXT stage — a guidance tweak must note "→ guiding-element gate" ` +
      `(the human reviews the patch, not a decision). Nip the PATTERN, not the symptom (project:P4). Also write ` +
      `forNextPlanner: a one-line heads-up the next stage's planner should weigh in its fit-check.\n` +
      `Friction: ${JSON.stringify(allFriction)}`,
    { lessons: ['SMOKE: none'], proposedTweaks: [], forNextPlanner: 'SMOKE' }
  ),
  { schema: RETRO, phase: 'Retro', label: `retro:${STAGE}` }
)

return {
  stage: STAGE,
  killed: false,
  escalate,
  chunks: built.map((b) => ({ id: b.id, approved: b.approved, attempts: b.attempts })),
  retro,
  humanGate: UI_STAGES.includes(STAGE)
    ? 'VISUAL GATE: supervisor routes the human to LOOK at the running app before go/no-go (UI exists).'
    : 'no visual gate (headless stage — nothing to look at yet)',
  note: DRY ? 'DRY-RUN: control flow proven; no real work done.' : undefined,
}
