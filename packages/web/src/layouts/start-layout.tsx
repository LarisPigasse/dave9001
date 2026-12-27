import type { ReactNode } from "react";

/** Full screen, everything in the center: used before entering the application. */
export function StartLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-12 bg-bg-primary px-4 text-center text-text-primary">
      {children}
    </main>
  );
}
