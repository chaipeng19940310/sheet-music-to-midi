"use client";
import { useEffect } from "react";
import { trackPageView } from "@/lib/events";

// Records the site's page_view event on entrance, not on every reload.
export default function PageViewTracker() {
  useEffect(() => {
    trackPageView();
  }, []);
  return null;
}
