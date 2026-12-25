export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <rect width="32" height="32" rx="8" className="fill-brand" />
        <path
          d="M14 6v13.5a5 5 0 0 0 5 5h1.5M8.5 12.5H17"
          fill="none"
          stroke="white"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="23" cy="12.5" r="2.4" fill="white" />
      </svg>
      <span className="text-xl font-bold tracking-tight">Tchiva</span>
    </span>
  );
}
