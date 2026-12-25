// The EduTrack mark: an "E" ledger with a tick on a marigold tile. Used in the sidebar and on the login page.
// The tile keeps the same two colours on light and dark backgrounds, so the mark is always recognisable.
import { cn } from "@/lib/utils";

type LogoProps = { className?: string; showName?: boolean };

export function Logo({ className, showName = true }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="6" className="fill-highlight" />
        <path
          d="M8 21V11h9M8 16h7M8 21h9M19.5 17.5l2.5 2.5 4.5-6"
          className="stroke-highlight-foreground"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
      {showName && (
        <span className="text-[15px] font-semibold tracking-tight">
          EduTrack <span className="font-medium opacity-60">AI</span>
        </span>
      )}
    </span>
  );
}
