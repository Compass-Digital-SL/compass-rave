import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

/** Small label for products and shops of a platform demo shop. */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-neon-pink/60 bg-background/80 px-2 py-0.5 text-xs font-medium text-neon-pink",
        className,
      )}
    >
      Demo
    </span>
  );
}

/** Explains that a demo shop's items are showcase listings that can't be bought. */
export function DemoNotice({ kind }: { kind: "product" | "shop" }) {
  return (
    <div role="note" className="flex items-start gap-3 rounded-lg border border-neon-pink/50 bg-card p-4 text-sm">
      <Info className="mt-0.5 size-4 shrink-0 text-neon-pink" aria-hidden />
      <p>
        <span className="font-medium text-foreground">
          {kind === "product" ? "Showcase item — not for sale." : "Demo shop — showcase only."}
        </span>{" "}
        <span className="text-muted-foreground">
          {kind === "product"
            ? "This product is from a demo shop that shows how Async Ravers works. It can't be added to the cart or ordered."
            : "This shop was created by the Async Ravers team to demonstrate the marketplace. It is not a real seller, and its products can't be bought."}
        </span>
      </p>
    </div>
  );
}
