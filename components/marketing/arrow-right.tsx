/*
 * Inline on purpose. The public pages must not import `lucide-react` or `next/link`:
 * those client modules are shared with the signed-in app, and Next then downloads
 * the app's chunks here too (it cost about 250 kB of JavaScript on the landing page).
 */
export function ArrowRight({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}
