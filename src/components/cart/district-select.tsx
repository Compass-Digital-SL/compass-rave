"use client";

import { SRI_LANKA_DISTRICTS } from "@/lib/checkout/schemas";
import { selectClass } from "@/components/ui/select-class";

export function DistrictSelect({
  id,
  name,
  value,
  onChange,
  required,
}: {
  id: string;
  name?: string;
  value: string;
  onChange: (district: string) => void;
  required?: boolean;
}) {
  return (
    <select id={id} name={name} value={value} required={required} onChange={(e) => onChange(e.target.value)} className={selectClass}>
      <option value="" disabled>
        Choose…
      </option>
      {SRI_LANKA_DISTRICTS.map((d) => (
        <option key={d} value={d}>
          {d}
        </option>
      ))}
    </select>
  );
}
