import Link from "next/link";
import { cache } from "react";
import { signOutAction } from "@/lib/auth/actions";
import { getCurrentUser } from "@/lib/auth/guards";
import { accountNav, menuItemClass } from "./nav-links";

const dashboard = { ADMIN: { href: "/admin", label: "Admin" }, VENDOR: { href: "/vendor", label: "My shop" } } as const;

/** One session read for the header bar and the mobile menu. */
const headerUser = cache(getCurrentUser);

/**
 * Account links in the header bar. Below `lg` a signed-in visitor finds them in the mobile menu (`UserMenu`), so the
 * bar always fits. Reads the session, so it must render inside <Suspense>. Display only; guards live on the server.
 */
export async function UserNav() {
  const user = await headerUser();
  if (!user) {
    return (
      // The narrowest phones (under 360px) have no room for it beside the logo; it is in the menu too.
      <Link href="/sign-in" className="rounded-md px-2 py-1.5 text-sm max-[359px]:hidden whitespace-nowrap text-muted-foreground hover:text-neon-cyan">
        Sign in
      </Link>
    );
  }

  const link = user.role !== "CUSTOMER" ? dashboard[user.role] : null;
  const item = "rounded-md px-2 py-1.5 whitespace-nowrap text-muted-foreground hover:text-neon-cyan";
  return (
    <div className="hidden items-center gap-1 text-sm lg:flex">
      {link && (
        <Link href={link.href} className="rounded-md px-2 py-1.5 whitespace-nowrap text-neon-cyan hover:text-glow-cyan">
          {link.label}
        </Link>
      )}
      {accountNav.map(({ href, label }) => (
        <Link key={href} href={href} className={item}>
          {label}
        </Link>
      ))}
      <form action={signOutAction}>
        <button type="submit" className={item}>
          Sign out
        </button>
      </form>
    </div>
  );
}

/** The same account links as rows of the mobile menu. Also reads the session: render inside <Suspense>. */
export async function UserMenu() {
  const user = await headerUser();
  if (!user) {
    return (
      <Link href="/sign-in" className={menuItemClass}>
        Sign in
      </Link>
    );
  }
  const link = user.role !== "CUSTOMER" ? dashboard[user.role] : null;
  return (
    <>
      <ul>
        {link && (
          <li>
            <Link href={link.href} className={`${menuItemClass} text-neon-cyan`}>
              {link.label}
            </Link>
          </li>
        )}
        {accountNav.map(({ href, label }) => (
          <li key={href}>
            <Link href={href} className={menuItemClass}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
      <form action={signOutAction}>
        <button type="submit" className={`${menuItemClass} w-full text-left`}>
          Sign out
        </button>
      </form>
    </>
  );
}
