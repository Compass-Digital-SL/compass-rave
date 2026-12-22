export type NavLink = { href: string; label: string };

/** Main navigation. */
export const mainNav: NavLink[] = [
  { href: "/shop", label: "Shop" },
  { href: "/rentals", label: "Rentals" },
  { href: "/events", label: "Events" },
  { href: "/become-a-vendor", label: "Sell with us" },
];

/** Links for a signed-in visitor, in the header bar and the mobile menu. */
export const accountNav = [
  { label: "Wishlist", href: "/wishlist" },
  { label: "Orders", href: "/orders" },
  { label: "Bookings", href: "/bookings" },
];

/** A row in the mobile menu, tall enough to tap. */
export const menuItemClass = "flex min-h-11 items-center rounded-md px-3 hover:bg-muted hover:text-neon-cyan";
