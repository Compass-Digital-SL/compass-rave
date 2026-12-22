import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/guards", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/auth/actions", () => ({ signOutAction: vi.fn() }));
// The header renders these async server components itself; here they are tested on their own below.
vi.mock("./user-nav", async (original) => ({ ...(await original<object>()), UserNav: () => null, UserMenu: () => null }));

const { getCurrentUser } = await import("@/lib/auth/guards");
const { UserMenu } = await vi.importActual<typeof import("./user-nav")>("./user-nav");
const { MobileMenu } = await import("./mobile-menu");
const { SiteHeader } = await import("./site-header");

describe("SiteHeader", () => {
  it("renders the brand link and main navigation, also in the mobile menu", () => {
    render(<SiteHeader />);
    expect(screen.getByRole("link", { name: /acyncravers\.lk/i })).toHaveAttribute("href", "/");
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Rentals", hidden: true })).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Cart" })).toHaveAttribute("href", "/cart");
  });
});

describe("UserMenu", () => {
  const hrefs = () => screen.getAllByRole("link").map((a) => a.getAttribute("href"));
  const signedIn = (role: "CUSTOMER" | "VENDOR" | "ADMIN") => vi.mocked(getCurrentUser).mockResolvedValue({ id: "u", name: null, email: null, role });
  beforeEach(() => vi.clearAllMocks());

  it("offers sign-in when signed out", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    render(await UserMenu());
    expect(hrefs()).toEqual(["/sign-in"]);
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });

  it.each([
    ["CUSTOMER", []],
    ["VENDOR", ["/vendor"]],
    ["ADMIN", ["/admin"]],
  ] as const)("shows a %s every account link and sign out", async (role, first) => {
    signedIn(role);
    render(await UserMenu());
    expect(hrefs()).toEqual([...first, "/wishlist", "/orders", "/bookings"]);
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });
});

describe("MobileMenu", () => {
  it("closes after a choice, on Escape and on a tap outside, but not on a tap inside", () => {
    render(
      <MobileMenu>
        <a href="#x">Go</a>
        <p>Text</p>
        <form onSubmit={(e) => e.preventDefault()}>
          <button type="submit">Out</button>
        </form>
      </MobileMenu>,
    );
    const menu = document.querySelector("details")!;
    const inside = within(menu);
    const closesOn = (act: () => void) => {
      menu.open = true;
      act();
      return !menu.open;
    };
    expect(closesOn(() => fireEvent.click(inside.getByText("Go")))).toBe(true);
    expect(closesOn(() => fireEvent.click(inside.getByText("Out")))).toBe(true);
    expect(closesOn(() => fireEvent.keyDown(document, { key: "Escape" }))).toBe(true);
    expect(closesOn(() => fireEvent.pointerDown(document.body))).toBe(true);
    expect(closesOn(() => fireEvent.pointerDown(inside.getByText("Text")))).toBe(false);
  });
});
