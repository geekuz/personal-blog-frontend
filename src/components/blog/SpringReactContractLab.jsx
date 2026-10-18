import { useMemo, useState } from 'react'

const API_SCENARIOS = {
  success: {
    label: '200 · loaded',
    status: 200,
    tone: 'success',
    heading: 'Profile ready',
    body: 'The page replaces its loading state with the returned resource.',
    payload: '{ "id": 42, "displayName": "Ada", "version": 7 }',
    backend: 'Return a stable DTO with an immutable identifier. Do not expose a JPA entity graph.',
    frontend: 'Cache the server value, render the success state, and use id—not the list index—as identity.',
  },
  validation: {
    label: '400 · validation',
    status: 400,
    tone: 'warning',
    heading: 'Two fields need attention',
    body: 'The form stays open and attaches server-authoritative errors to the matching inputs.',
    payload: '{ "code": "VALIDATION_FAILED", "fieldErrors": { "email": "must be valid", "name": "must not be blank" } }',
    backend: 'Return machine-readable field names and stable error codes. Human text alone is not enough.',
    frontend: 'Keep the user’s draft, map field errors, focus the summary, and prevent a duplicate submission.',
  },
  unauthorized: {
    label: '401 · signed out',
    status: 401,
    tone: 'warning',
    heading: 'Your session expired',
    body: 'The app offers a sign-in path instead of pretending the resource is missing.',
    payload: '{ "code": "AUTHENTICATION_REQUIRED" }',
    backend: 'Use 401 for missing or expired authentication. Keep the response generic and clear the invalid session.',
    frontend: 'Update shared auth state once, preserve the intended destination, and avoid a retry loop.',
  },
  forbidden: {
    label: '403 · forbidden',
    status: 403,
    tone: 'danger',
    heading: 'You cannot edit this profile',
    body: 'The resource may exist, but this user lacks permission for this action.',
    payload: '{ "code": "PROFILE_EDIT_FORBIDDEN" }',
    backend: 'Enforce authorization on the server. Hiding a React button is usability, never security.',
    frontend: 'Remove impossible actions proactively, but still handle 403 because permissions can change.',
  },
  conflict: {
    label: '409 · conflict',
    status: 409,
    tone: 'warning',
    heading: 'This profile changed elsewhere',
    body: 'The UI can offer reload, compare, or retry because the server named the conflict.',
    payload: '{ "code": "VERSION_CONFLICT", "currentVersion": 8 }',
    backend: 'Detect stale writes with a version or precondition and return a conflict the client can distinguish.',
    frontend: 'Do not overwrite newer data silently. Reconcile the draft with the current server version.',
  },
  failure: {
    label: '500 · failure',
    status: 500,
    tone: 'danger',
    heading: 'We could not load the profile',
    body: 'The page keeps a recoverable error state and exposes a deliberate retry action.',
    payload: '{ "code": "INTERNAL_ERROR", "traceId": "01J…" }',
    backend: 'Return a safe generic error plus a correlation identifier; log the actual exception server-side.',
    frontend: 'Show a bounded retry path and never expose raw stack traces or retry non-idempotent work blindly.',
  },
}

const TIMELINE = [
  { phase: 'Event', detail: 'The user changes the search filter.' },
  { phase: 'State update', detail: 'setQuery("spring") queues a new render.' },
  { phase: 'Render', detail: 'React calls the component and derives the next JSX snapshot.' },
  { phase: 'Commit', detail: 'React applies only the necessary DOM changes.' },
  { phase: 'Effect', detail: 'The committed query starts GET /api/users?q=spring.' },
  { phase: 'Response', detail: 'The request resolves; server data enters explicit success state.' },
  { phase: 'Render again', detail: 'The component derives the list from the new server state.' },
]

function TimelineLab() {
  const [step, setStep] = useState(0)
  const current = TIMELINE[step]

  return (
    <div className="mt-6 grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="min-w-0 rounded-lg border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow text-muted">Current phase</p>
            <h4 className="mt-1 text-xl font-semibold text-heading">{step + 1}. {current.phase}</h4>
          </div>
          <span className="rounded-full border border-border bg-surface-raised px-3 py-1 font-mono text-xs text-muted">{step + 1}/{TIMELINE.length}</span>
        </div>
        <p className="mt-4 min-h-14 text-sm leading-relaxed text-muted" aria-live="polite">{current.detail}</p>
        <ol className="mt-5 grid gap-2 sm:grid-cols-2" aria-label="React request timeline">
          {TIMELINE.map((item, index) => (
            <li key={item.phase} className={`rounded-md border px-3 py-2 text-sm ${index === step ? 'border-accent bg-accent-soft text-heading' : index < step ? 'border-border bg-surface-raised text-muted' : 'border-border/70 text-muted opacity-60'}`}>
              <span className="font-mono text-xs">{index + 1}</span> · {item.phase}
            </li>
          ))}
        </ol>
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => setStep((value) => Math.min(value + 1, TIMELINE.length - 1))} disabled={step === TIMELINE.length - 1} className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45">Next phase</button>
          <button type="button" onClick={() => setStep((value) => Math.max(value - 1, 0))} disabled={step === 0} className="rounded-md border border-border-strong px-4 py-2 text-sm font-semibold text-heading disabled:cursor-not-allowed disabled:opacity-45">Previous</button>
          <button type="button" onClick={() => setStep(0)} className="rounded-md px-4 py-2 text-sm font-medium text-muted hover:text-heading">Reset</button>
        </div>
      </div>
      <aside className="rounded-lg border border-border bg-surface p-4">
        <h4 className="text-sm font-semibold text-heading">Spring translation</h4>
        <p className="mt-3 text-sm leading-relaxed text-muted">One controller request has entered and exited by phase 6. React’s component has already rendered once before the request and renders again after the response.</p>
        <p className="mt-4 border-t border-border pt-4 text-sm leading-relaxed text-muted"><strong className="text-heading">Key implication:</strong> a render is not a request, and an effect is not a lifecycle annotation. UI can render while data is loading, absent, stale, rejected, or being replaced.</p>
      </aside>
    </div>
  )
}

function ContractLab() {
  const [selected, setSelected] = useState('success')
  const scenario = API_SCENARIOS[selected]

  return (
    <div className="mt-6 min-w-0 rounded-lg border border-border bg-surface p-4 sm:p-5">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" role="group" aria-label="API response scenario">
        {Object.entries(API_SCENARIOS).map(([key, item]) => (
          <button key={key} type="button" aria-pressed={selected === key} onClick={() => setSelected(key)} className={`rounded-md border px-3 py-2 text-left text-sm font-semibold transition-colors ${selected === key ? 'border-accent bg-accent-soft text-heading' : 'border-border bg-surface-raised text-muted hover:border-border-strong hover:text-heading'}`}>{item.label}</button>
        ))}
      </div>
      <div className="mt-5 grid min-w-0 gap-4 lg:grid-cols-2">
        <section className="min-w-0 rounded-lg border border-border bg-surface-raised p-4" aria-live="polite">
          <div className="flex items-center justify-between gap-3">
            <p className="eyebrow text-muted">React UI state</p>
            <span className={`font-mono text-xs ${scenario.tone === 'danger' ? 'text-red-600 dark:text-red-400' : scenario.tone === 'warning' ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'}`}>HTTP {scenario.status}</span>
          </div>
          <h4 className="mt-3 text-lg font-semibold text-heading">{scenario.heading}</h4>
          <p className="mt-2 text-sm leading-relaxed text-muted">{scenario.body}</p>
          <pre className="mt-4 max-w-full overflow-x-auto rounded-md border border-border bg-code p-3 text-xs leading-relaxed text-code"><code>{scenario.payload}</code></pre>
        </section>
        <section className="min-w-0 rounded-lg border border-border bg-surface-raised p-4">
          <h4 className="text-sm font-semibold text-heading">The shared contract</h4>
          <dl className="mt-4 space-y-4 text-sm">
            <div><dt className="font-semibold text-heading">Spring owns</dt><dd className="mt-1 leading-relaxed text-muted">{scenario.backend}</dd></div>
            <div><dt className="font-semibold text-heading">React owns</dt><dd className="mt-1 leading-relaxed text-muted">{scenario.frontend}</dd></div>
          </dl>
        </section>
      </div>
    </div>
  )
}

function OptimisticLab() {
  const original = useMemo(() => ({ liked: false, likes: 12 }), [])
  const [state, setState] = useState(original)
  const [phase, setPhase] = useState('idle')

  function start() {
    setState({ liked: true, likes: 13 })
    setPhase('pending')
  }

  function accept() {
    setState({ liked: true, likes: 13 })
    setPhase('accepted')
  }

  function reject() {
    setState(original)
    setPhase('rejected')
  }

  function reset() {
    setState(original)
    setPhase('idle')
  }

  const message = phase === 'pending' ? 'The UI changed immediately. The POST is still pending.'
    : phase === 'accepted' ? 'The server accepted the mutation; the optimistic state is now confirmed.'
      : phase === 'rejected' ? 'The server rejected the mutation; React rolled back to the saved snapshot.'
        : 'Nothing has changed yet. The server remains authoritative.'

  return (
    <div className="mt-6 grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="min-w-0 rounded-lg border border-border bg-surface p-4 sm:p-5">
        <article className="rounded-lg border border-border bg-surface-raised p-4">
          <p className="eyebrow text-muted">Article #42</p>
          <h4 className="mt-2 text-lg font-semibold text-heading">A safer API contract</h4>
          <button type="button" onClick={start} disabled={phase === 'pending' || state.liked} className={`mt-4 rounded-md border px-4 py-2 text-sm font-semibold ${state.liked ? 'border-accent bg-accent-soft text-heading' : 'border-border-strong text-heading'} disabled:cursor-not-allowed`} aria-label={state.liked ? `Liked, ${state.likes} likes` : `Like article, ${state.likes} likes`}>{state.liked ? '♥' : '♡'} {state.likes}</button>
        </article>
        <p className="mt-4 min-h-12 text-sm leading-relaxed text-muted" aria-live="polite">{message}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {phase === 'pending' && <>
            <button type="button" onClick={accept} className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white">Server accepts</button>
            <button type="button" onClick={reject} className="rounded-md border border-red-400 px-4 py-2 text-sm font-semibold text-red-700 dark:text-red-300">Server rejects</button>
          </>}
          <button type="button" onClick={reset} className="rounded-md border border-border-strong px-4 py-2 text-sm font-semibold text-heading">Reset</button>
        </div>
      </div>
      <aside className="rounded-lg border border-border bg-surface p-4">
        <h4 className="text-sm font-semibold text-heading">What the backend must guarantee</h4>
        <ul className="mt-3 space-y-3 text-sm leading-relaxed text-muted">
          <li>• A stable mutation result or error shape.</li>
          <li>• Idempotency where retries are possible.</li>
          <li>• Conflict detection for stale writes.</li>
          <li>• Authorization regardless of hidden UI.</li>
        </ul>
        <p className="mt-4 border-t border-border pt-4 text-xs leading-relaxed text-muted">Optimism is a frontend latency technique, not permission to treat the client as truth.</p>
      </aside>
    </div>
  )
}

const MODES = [
  { key: 'timeline', label: 'Render + request timeline', description: 'See why one API call can surround several renders.' },
  { key: 'contract', label: 'Response contract explorer', description: 'Turn HTTP outcomes into distinct user-visible states.' },
  { key: 'optimistic', label: 'Optimistic mutation', description: 'Apply immediately, then confirm or roll back safely.' },
]

export default function SpringReactContractLab() {
  const [mode, setMode] = useState('timeline')

  return (
    <section aria-labelledby="spring-react-lab-title" className="mt-8 min-w-0 max-w-full overflow-hidden rounded-xl border border-border bg-surface-raised p-4 shadow-sm sm:p-6">
      <div className="max-w-2xl">
        <p className="eyebrow text-accent">Interactive contract lab</p>
        <h3 id="spring-react-lab-title" className="mt-2 text-2xl font-semibold tracking-tight text-heading">Translate Spring events into React states</h3>
        <p className="mt-3 leading-relaxed text-muted">This browser model shows the hand-off between a Spring API and a React interface. It does not execute Spring or React internals; it makes their shared contract visible.</p>
      </div>
      <div className="mt-6 grid gap-2 lg:grid-cols-3" role="group" aria-label="Contract lab mode">
        {MODES.map((item) => (
          <button key={item.key} type="button" aria-pressed={mode === item.key} onClick={() => setMode(item.key)} className={`rounded-lg border p-4 text-left transition-colors ${mode === item.key ? 'border-accent bg-accent-soft text-heading' : 'border-border bg-surface text-muted hover:border-border-strong hover:text-heading'}`}>
            <span className="block font-semibold">{item.label}</span>
            <span className="mt-1 block text-sm leading-relaxed">{item.description}</span>
          </button>
        ))}
      </div>
      {mode === 'timeline' && <TimelineLab />}
      {mode === 'contract' && <ContractLab />}
      {mode === 'optimistic' && <OptimisticLab />}
    </section>
  )
}
