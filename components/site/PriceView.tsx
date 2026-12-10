"use client";

import { useEffect } from "react";
import { track } from "@/lib/site-events";

/**
 * Reports price_view where the site shows its prices (the pricing page, an offer card),
 * so the paid funnel reads from the first look at a price to the first paid use.
 * Rendered once per page that shows prices.
 */
export default function PriceView({ where }: { where: string }) {
  useEffect(() => {
    track("price_view", { where });
  }, [where]);
  return null;
}
