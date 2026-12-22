import Link from "next/link";
import { Suspense } from "react";
import { CartLink } from "@/components/cart/cart-link";
import { MobileMenu } from "./mobile-menu";
import { mainNav, menuItemClass } from "./nav-links";
import { UserMenu, UserNav } from "./user-nav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4">
        <Link
          href="/"
          className="font-heading whitespace-nowrap text-lg font-bold tracking-tight text-neon-pink text-glow-pink"
        >
          acyncravers<span className="text-neon-cyan">.lk</span>
        </Link>

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-6 text-sm whitespace-nowrap text-muted-foreground">
            {mainNav.map((item) => (
              <li key={item.label}>
                <Link href={item.href} className="transition-colors hover:text-neon-cyan">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Suspense fallback={<span className="w-14" aria-hidden />}>
            <UserNav />
          </Suspense>
          <CartLink />

          <MobileMenu>
            {/* From md these are in the bar. */}
            <ul className="mb-2 border-b border-border pb-2 md:hidden">
              {mainNav.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className={menuItemClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <Suspense fallback={<p className="px-3 py-2 text-muted-foreground">Loading…</p>}>
              <UserMenu />
            </Suspense>
          </MobileMenu>
        </div>
      </div>
    </header>
  );
}
