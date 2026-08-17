import Link from "next/link";

const MODES = [
  {
    href: "/practice",
    title: "Practice",
    description: "Endless adaptive questions. Focuses on what you're weak on.",
    accent: "bg-amber-500",
  },
  {
    href: "/challenge",
    title: "Challenge",
    description: "A quick 10-question scored round.",
    accent: "bg-emerald-500",
  },
  {
    href: "/learn",
    title: "Learn",
    description: "A guided tour of neighborhoods, at your own pace.",
    accent: "bg-sky-500",
  },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-16">
      <main className="flex w-full max-w-md flex-col items-center gap-10">
        <div className="flex flex-col items-center gap-2 text-center">
          <h1 className="text-3xl font-bold tracking-tight">NYC Neighborhoods</h1>
          <p className="text-balance text-zinc-400">
            Build a real mental map of New York City, one question at a time.
          </p>
        </div>

        <nav className="flex w-full flex-col gap-3" aria-label="Game modes">
          {MODES.map((mode) => (
            <Link
              key={mode.href}
              href={mode.href}
              className="group flex items-center gap-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-5 transition-colors hover:border-zinc-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500"
            >
              <span className={`h-3 w-3 shrink-0 rounded-full ${mode.accent}`} aria-hidden="true" />
              <span className="flex flex-col">
                <span className="text-lg font-semibold">{mode.title}</span>
                <span className="text-sm text-zinc-400">{mode.description}</span>
              </span>
            </Link>
          ))}
        </nav>

        <Link
          href="/progress"
          className="text-sm text-zinc-400 underline decoration-zinc-700 underline-offset-4 transition-colors hover:text-zinc-200"
        >
          Your progress
        </Link>

        <footer className="text-center text-xs text-zinc-500">
          Neighborhood boundaries from the NYC Dept. of City Planning (2020 NTAs),
          via NYC Open Data.
        </footer>
      </main>
    </div>
  );
}
