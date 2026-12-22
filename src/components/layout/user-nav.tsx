import Link from "next/link";
import { signOutAction } from "@/lib/auth/actions";
import { getCurrentUser } from "@/lib/auth/guards";

const dashboard = { ADMIN: { href: "/admin", label: "Admin" }, VENDOR: { href: "/vendor", label: "My shop" } } as const;

/** Reads the session, so it must render inside <Suspense>. Display only; guards live on the server. */
export async function UserNav() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/sign-in" className="rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:text-neon-cyan">
        Sign in
      </Link>
    );
  }

  const link = user.role !== "CUSTOMER" ? dashboard[user.role] : null;
  return (
    <div className="flex items-center gap-1 text-sm">
      {link && (
        <Link href={link.href} className="rounded-md px-2 py-1.5 text-neon-cyan hover:text-glow-cyan">
          {link.label}
        </Link>
      )}
      <Link href="/wishlist" className="hidden rounded-md px-2 py-1.5 text-muted-foreground hover:text-neon-cyan sm:inline">
        Wishlist
      </Link>
      <Link href="/orders" className="hidden rounded-md px-2 py-1.5 text-muted-foreground hover:text-neon-cyan sm:inline">
        Orders
      </Link>
      <Link href="/bookings" className="hidden rounded-md px-2 py-1.5 text-muted-foreground hover:text-neon-cyan sm:inline">
        Bookings
      </Link>
      <form action={signOutAction}>
        <button type="submit" className="rounded-md px-2 py-1.5 text-muted-foreground hover:text-neon-cyan">
          Sign out
        </button>
      </form>
    </div>
  );
}
