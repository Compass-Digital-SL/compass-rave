import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Period } from "@/lib/finance/period";

export function PeriodForm({ period }: { period: Period }) {
  return (
    <form className="flex flex-wrap items-end gap-3">
      <div className="space-y-1.5">
        <Label htmlFor="from">From</Label>
        <Input id="from" name="from" type="date" defaultValue={period.fromDay} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="to">To</Label>
        <Input id="to" name="to" type="date" defaultValue={period.toDay} />
      </div>
      <Button type="submit" variant="outline">
        Show
      </Button>
    </form>
  );
}
