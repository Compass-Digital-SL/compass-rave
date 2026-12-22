"use client";

import { useSyncExternalStore } from "react";
import { SRI_LANKA_DISTRICTS } from "@/lib/checkout/schemas";

/** The district the customer wants delivery to, remembered in this browser (cart → checkout). */
const KEY = "acr-district";
const listeners = new Set<() => void>();
let memory: string | null = null; // used when storage is unavailable

function read(): string | null {
  let value = memory;
  try {
    value = window.localStorage.getItem(KEY) ?? memory;
  } catch {}
  return SRI_LANKA_DISTRICTS.find((d) => d === value) ?? null;
}

export function setDeliveryDistrict(district: string) {
  memory = district;
  try {
    window.localStorage.setItem(KEY, district);
  } catch {}
  listeners.forEach((l) => l());
}

export function useDeliveryDistrict(): string | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => null,
  );
}
