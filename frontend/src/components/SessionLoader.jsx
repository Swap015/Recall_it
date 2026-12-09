import { Brain } from "lucide-react";

function SessionLoader() {
  return (
    <div
      className="flex min-h-dvh w-full items-center justify-center bg-slate-50"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center">

        {/* Animated logo */}
        <div className="relative flex h-24 w-24 items-center justify-center">

          {/* Outer ring */}
          <div className="absolute inset-0 rounded-full border-2 border-indigo-100" />

          {/* Spinning ring */}
          <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-indigo-500 motion-safe:animate-spin" />

          {/* RecallIt icon */}
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-900 shadow-lg shadow-indigo-100">
            <Brain
              size={32}
              strokeWidth={1.7}
              className="text-indigo-300"
              aria-hidden="true"
            />
          </div>

        </div>

        {/* Branding */}
        <h1 className="mt-6 text-3xl font-bold tracking-tight text-slate-900">
          recall_it<span className="text-indigo-500">.</span>
        </h1>

        {/* Loading message */}
        <p className="mt-2 text-sm font-medium text-slate-500">
          Getting your workspace ready
        </p>

        {/* Animated dots */}
        <div className="mt-6 flex items-center gap-1.5" aria-hidden="true">
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="h-1.5 w-1.5 rounded-full bg-indigo-500 motion-safe:animate-bounce"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </div>

      </div>
    </div>
  );
}

export default SessionLoader;