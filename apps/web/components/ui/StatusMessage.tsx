export function LoadingState({ label = "Loading the map…" }: { label?: string }) {
  return (
    <div className="flex flex-1 items-center justify-center p-8" role="status" aria-live="polite">
      <p className="text-zinc-400">{label}</p>
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex flex-1 items-center justify-center p-8" role="alert">
      <p className="max-w-sm text-center text-red-400">{message}</p>
    </div>
  );
}
