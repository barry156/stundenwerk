export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold text-zinc-900 ${className}`}>
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <rect width="32" height="32" rx="8" className="fill-brand-600" />
        <circle cx="16" cy="17" r="8.5" fill="none" stroke="white" strokeWidth="2.5" />
        <path d="M16 12.5V17l3 2" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M13 5.5h6" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      Stundenwerk
    </span>
  );
}
