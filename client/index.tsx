import { SignInWithGoogle, signOut, useAuth, useMutation, useQuery } from "lakebed/client";
import { useEffect, useMemo, useState } from "preact/hooks";
import type { GameState, RouteStopState, SubmissionResult } from "../shared/game";

function AuthAvatar({ label, picture }: { label?: string; picture?: string }) {
  const safeLabel = (label ?? "Guest voyager").trim();
  const initial = safeLabel.slice(0, 1).toUpperCase() || "?";

  if (picture) {
    return (
      <img
        alt=""
        className="h-7 w-7 shrink-0 rounded-full border border-neutral-800 bg-neutral-900 object-cover"
        referrerPolicy="no-referrer"
        src={picture}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-neutral-800 bg-neutral-900 text-xs font-medium text-neutral-300"
    >
      {initial}
    </span>
  );
}

function RouteChip({ stop }: { stop: RouteStopState }) {
  const palette = {
    passed: "border-emerald-500/60 bg-emerald-500/10 text-emerald-200",
    current: "border-cyan-400/70 bg-cyan-400/10 text-cyan-100",
    ahead: "border-slate-700 bg-slate-900/70 text-slate-400",
    landfall: "border-amber-400/70 bg-amber-400/10 text-amber-100"
  }[stop.status];

  return (
    <div className={"rounded-2xl border px-3 py-3 " + palette}>
      <p className="text-xs uppercase tracking-[0.25em]">{stop.status}</p>
      <p className="mt-2 font-semibold">{stop.name}</p>
      <p className="mt-1 text-sm leading-6 text-slate-300">{stop.description}</p>
    </div>
  );
}

function FeedbackBanner({ result }: { result: SubmissionResult }) {
  const tones = result.ok
    ? "border-emerald-400/60 bg-emerald-500/10 text-emerald-100"
    : "border-rose-400/50 bg-rose-500/10 text-rose-100";

  return (
    <section className={"rounded-3xl border p-5 " + tones}>
      <p className="text-xs uppercase tracking-[0.3em]">{result.ok ? "good wind" : "rough water"}</p>
      <h3 className="mt-2 text-lg font-semibold">{result.message}</h3>
      {result.detail ? <p className="mt-2 text-sm leading-6 text-slate-200">{result.detail}</p> : null}
      {result.failedExpression ? (
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl bg-slate-950/40 p-3">
            <p className="text-xs uppercase tracking-[0.25em] text-slate-400">test</p>
            <pre className="mt-2 overflow-x-auto text-sm text-slate-100">{result.failedExpression}</pre>
          </div>
          <div className="rounded-2xl bg-slate-950/40 p-3">
            <p className="text-xs uppercase tracking-[0.25em] text-slate-400">expected</p>
            <pre className="mt-2 overflow-x-auto text-sm text-slate-100">{result.expected}</pre>
          </div>
          <div className="rounded-2xl bg-slate-950/40 p-3">
            <p className="text-xs uppercase tracking-[0.25em] text-slate-400">actual</p>
            <pre className="mt-2 overflow-x-auto text-sm text-slate-100">{result.actual}</pre>
          </div>
        </div>
      ) : null}
    </section>
  );
}

export function App() {
  const auth = useAuth();
  const gameState = useQuery<GameState>("gameState");
  const submitSolution = useMutation<[source: string], SubmissionResult>("submitSolution");
  const [draft, setDraft] = useState("");
  const [feedback, setFeedback] = useState<SubmissionResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const authLabel = auth.displayName?.trim() ? auth.displayName : auth.isGuest ? "Guest voyager" : "Captain";
  const authStatus = auth.isLoading && auth.isGuest ? "checking tide tables" : "signed in as " + authLabel;
  const title = gameState?.title ?? "Lost in a Sea of Parentheses";
  const subtitle = gameState?.subtitle ?? "Sail east from the middle of open water by solving nautical R5RS Scheme puzzles.";
  const currentStopName = gameState?.currentStopName ?? "Open Water";
  const distanceToLand = gameState?.distanceToLand ?? "Charting the next safe route.";
  const route = gameState?.route ?? [];
  const shipLog = gameState?.shipLog ?? [];
  const interpreterNotes = gameState?.interpreterNotes ?? [];
  const completedTitles = gameState?.completedTitles ?? [];
  const currentPuzzle = gameState?.currentPuzzle ?? null;
  const puzzleExamples = currentPuzzle?.examples ?? [];
  const solvedCount = gameState?.solvedCount ?? 0;
  const totalPuzzles = gameState?.totalPuzzles ?? 0;
  const reachedLand = gameState?.reachedLand ?? false;

  useEffect(() => {
    setDraft(gameState?.currentPuzzle?.starterCode ?? "");
    setFeedback(null);
  }, [gameState?.currentPuzzle?.id, gameState?.reachedLand]);

  const shipPercent = useMemo(() => {
    if (!gameState) {
      return 50;
    }

    if (reachedLand) {
      return 96;
    }

    return 50 + (solvedCount / Math.max(totalPuzzles, 1)) * 42;
  }, [gameState, reachedLand, solvedCount, totalPuzzles]);

  async function onSubmit(event: Event) {
    event.preventDefault();
    if (!currentPuzzle || !draft.trim()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await submitSolution(draft);
      setFeedback(result);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!gameState) {
    return (
      <main className="min-h-screen bg-slate-950 px-6 py-10 text-slate-100">
        <section className="mx-auto max-w-5xl rounded-[2rem] border border-slate-800 bg-slate-900/70 p-10">
          <p className="text-sm uppercase tracking-[0.35em] text-cyan-300">Charting the water</p>
          <h1 className="mt-4 text-4xl font-semibold">Lost in a Sea of Parentheses</h1>
          <p className="mt-4 max-w-2xl text-slate-300">The skiff is finding your save file and the next puzzle swell.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-slate-100">
      <section className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-800 bg-slate-900/80 px-5 py-4">
          <div className="flex min-w-0 items-center gap-2">
            {!auth.isLoading ? <AuthAvatar label={authLabel} picture={auth.picture} /> : null}
            <p className="min-w-0 truncate font-mono text-sm text-slate-400">{authStatus}</p>
          </div>
          {!auth.isLoading && auth.isGuest ? (
            <SignInWithGoogle className="shrink-0 rounded-full border border-cyan-500/50 px-4 py-2 text-sm font-medium text-cyan-100 hover:border-cyan-300 hover:text-white" />
          ) : !auth.isLoading ? (
            <button className="shrink-0 text-sm text-slate-400 hover:text-white" type="button" onClick={() => signOut()}>
              Sign out
            </button>
          ) : null}
        </div>

        <section className="rounded-[2rem] border border-cyan-950/70 bg-gradient-to-b from-sky-950 via-slate-950 to-slate-950 p-8 shadow-2xl shadow-cyan-950/20">
          <p className="text-sm uppercase tracking-[0.35em] text-cyan-300">R5RS voyage</p>
          <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
              <p className="mt-4 max-w-3xl text-lg leading-8 text-slate-300">{subtitle}</p>
            </div>
            <div className="rounded-3xl border border-slate-700/80 bg-slate-900/60 px-5 py-4">
              <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Current position</p>
              <p className="mt-2 text-xl font-semibold">{currentStopName}</p>
              <p className="mt-1 text-sm text-slate-300">{distanceToLand}</p>
            </div>
          </div>

          <div className="relative mt-8 overflow-hidden rounded-[2rem] border border-cyan-900/50 bg-gradient-to-b from-sky-900/40 via-cyan-950/40 to-slate-950 p-6">
            <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-cyan-950/60 to-transparent" />
            <div className="absolute bottom-6 right-6 h-16 w-24 rounded-t-[2rem] border border-amber-200/30 bg-amber-200/15" />
            <div className="absolute bottom-6 right-4 h-6 w-32 rounded-full bg-amber-100/10 blur-md" />
            <div className="absolute inset-x-6 top-1/2 h-1 -translate-y-1/2 rounded-full bg-cyan-200/10" />
            <div className="absolute inset-x-6 top-1/2 h-1 -translate-y-1/2 rounded-full bg-gradient-to-r from-cyan-400/0 via-cyan-300/50 to-amber-200/50" />
            <div className="absolute top-1/2 h-10 w-20 -translate-x-1/2 -translate-y-8 rounded-full border border-cyan-200/40 bg-slate-950/85 px-3 py-2 text-center" style={{ left: shipPercent + "%" }}>
              <p className="text-[10px] uppercase tracking-[0.25em] text-cyan-200">Skiff</p>
              <p className="text-sm font-semibold text-white">{solvedCount}/{totalPuzzles}</p>
            </div>
            <div className="relative z-10 flex h-48 items-start justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-cyan-300">Start</p>
                <p className="mt-2 text-lg font-semibold">Middle of the ocean</p>
                <p className="mt-1 max-w-sm text-sm leading-6 text-slate-300">The voyage begins far from any shore. Each solved puzzle lets the current carry you east.</p>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase tracking-[0.35em] text-amber-200">Land</p>
                <p className="mt-2 text-lg font-semibold">Sandbar Harbor</p>
                <p className="mt-1 max-w-sm text-sm leading-6 text-slate-300">A lighthouse waits at the far edge of the map, just beyond the last balanced expression.</p>
              </div>
            </div>
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(20rem,0.95fr)]">
          <section className="space-y-6">
            {feedback ? <FeedbackBanner result={feedback} /> : null}

            {currentPuzzle ? (
              <section className="rounded-[2rem] border border-slate-800 bg-slate-900/80 p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-sm uppercase tracking-[0.3em] text-cyan-300">{currentPuzzle.chapter}</p>
                    <h2 className="mt-3 text-3xl font-semibold">{currentPuzzle.title}</h2>
                    <p className="mt-4 max-w-3xl text-slate-300">{currentPuzzle.narrative}</p>
                  </div>
                  <div className="rounded-2xl border border-slate-700 bg-slate-950/60 px-4 py-3">
                    <p className="text-xs uppercase tracking-[0.25em] text-slate-400">Define</p>
                    <code className="mt-2 block text-sm text-cyan-100">{currentPuzzle.functionName}</code>
                  </div>
                </div>

                <div className="mt-6 rounded-3xl border border-cyan-950/60 bg-slate-950/70 p-5">
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Objective</p>
                  <p className="mt-3 text-lg leading-8 text-slate-100">{currentPuzzle.objective}</p>
                </div>

                <div className="mt-6 grid gap-4 lg:grid-cols-2">
                  {puzzleExamples.map((example) => (
                    <div className="rounded-3xl border border-slate-800 bg-slate-950/60 p-4" key={example.label}>
                      <p className="text-xs uppercase tracking-[0.25em] text-slate-400">{example.label}</p>
                      <pre className="mt-3 overflow-x-auto text-sm text-cyan-100">{example.expression}</pre>
                      <p className="mt-3 text-xs uppercase tracking-[0.25em] text-slate-500">expected</p>
                      <pre className="mt-2 overflow-x-auto text-sm text-slate-100">{example.expected}</pre>
                    </div>
                  ))}
                </div>

                <form className="mt-6 space-y-4" onSubmit={(event) => void onSubmit(event)}>
                  <label className="block">
                    <span className="mb-3 block text-xs uppercase tracking-[0.3em] text-slate-400">Shipboard editor</span>
                    <textarea
                      className="min-h-[22rem] w-full rounded-[1.75rem] border border-slate-700 bg-slate-950/90 px-5 py-4 font-mono text-sm leading-7 text-slate-100 outline-none transition focus:border-cyan-300"
                      spellCheck={false}
                      value={draft}
                      onInput={(event) => setDraft((event.currentTarget as HTMLTextAreaElement).value)}
                    />
                  </label>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-800 bg-slate-950/60 px-4 py-4">
                    <p className="max-w-2xl text-sm leading-6 text-slate-300">Use core R5RS forms and recursion to keep the skiff on course. Hidden tests will check more than the visible examples.</p>
                    <button
                      className="rounded-full border border-cyan-400/60 bg-cyan-400/10 px-5 py-3 text-sm font-semibold text-cyan-100 transition hover:border-cyan-200 hover:text-white disabled:cursor-not-allowed disabled:border-slate-700 disabled:text-slate-500"
                      disabled={isSubmitting || !draft.trim()}
                      type="submit"
                    >
                      {isSubmitting ? "Testing the tide..." : "Test this Scheme"}
                    </button>
                  </div>
                </form>
              </section>
            ) : (
              <section className="rounded-[2rem] border border-amber-300/40 bg-gradient-to-b from-amber-300/10 via-slate-900/80 to-slate-950 p-8">
                <p className="text-sm uppercase tracking-[0.35em] text-amber-200">Landfall</p>
                <h2 className="mt-4 text-4xl font-semibold">Sandbar Harbor at last</h2>
                <p className="mt-4 max-w-3xl text-lg leading-8 text-slate-200">The final lock clicked open when your Scheme stayed balanced all the way through. The skiff slides onto sand, and the lighthouse keeps time over every solved puzzle.</p>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {completedTitles.map((title) => (
                    <div className="rounded-2xl border border-amber-200/30 bg-slate-950/60 px-4 py-4" key={title}>
                      <p className="text-sm font-medium text-amber-100">{title}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </section>

          <aside className="space-y-6">
            <section className="rounded-[2rem] border border-slate-800 bg-slate-900/80 p-6">
              <p className="text-sm uppercase tracking-[0.35em] text-cyan-300">Route</p>
              <div className="mt-5 space-y-3">
                {route.map((stop) => (
                  <RouteChip key={stop.id} stop={stop} />
                ))}
              </div>
            </section>

            <section className="rounded-[2rem] border border-slate-800 bg-slate-900/80 p-6">
              <p className="text-sm uppercase tracking-[0.35em] text-cyan-300">Ship's log</p>
              <div className="mt-5 space-y-4">
                {shipLog.map((entry) => (
                  <p className="rounded-3xl border border-slate-800 bg-slate-950/70 px-4 py-4 text-sm leading-7 text-slate-200" key={entry}>
                    {entry}
                  </p>
                ))}
              </div>
            </section>

            <section className="rounded-[2rem] border border-slate-800 bg-slate-900/80 p-6">
              <p className="text-sm uppercase tracking-[0.35em] text-cyan-300">Interpreter notes</p>
              <ul className="mt-5 space-y-3">
                {interpreterNotes.map((note) => (
                  <li className="rounded-3xl border border-slate-800 bg-slate-950/70 px-4 py-4 text-sm leading-7 text-slate-200" key={note}>
                    {note}
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>
      </section>
    </main>
  );
}
