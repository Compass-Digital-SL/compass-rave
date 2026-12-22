"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Menu } from "lucide-react";

/**
 * Phone and tablet menu. A plain <details>, so it opens without JavaScript; the script only closes it after a
 * choice, on Escape and on a tap outside (the header stays mounted when the page changes).
 */
export function MobileMenu({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const menu = ref.current;
    if (!menu) return;
    const close = () => {
      menu.open = false;
    };
    const onPointer = (e: PointerEvent) => {
      if (menu.open && !menu.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !menu.open) return;
      if (menu.contains(document.activeElement)) menu.querySelector("summary")?.focus();
      close();
    };
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest("a")) close();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    menu.addEventListener("click", onClick);
    menu.addEventListener("submit", close); // sign out
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      menu.removeEventListener("click", onClick);
      menu.removeEventListener("submit", close);
    };
  }, []);

  return (
    <details ref={ref} className="relative lg:hidden">
      <summary
        aria-label="Menu"
        className="flex size-11 cursor-pointer list-none items-center justify-center rounded-md text-muted-foreground hover:text-neon-cyan [&::-webkit-details-marker]:hidden"
      >
        <Menu className="size-5" aria-hidden />
      </summary>
      <nav
        aria-label="Mobile"
        className="absolute right-0 mt-2 max-h-[calc(100dvh-5rem)] w-56 overflow-y-auto rounded-lg border border-border bg-popover p-2 text-sm shadow-glow-pink"
      >
        {children}
      </nav>
    </details>
  );
}
