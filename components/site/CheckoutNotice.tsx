"use client";

import { useEffect, useState } from "react";
import { planCta } from "@/lib/plans";

type Notice = {
  message: string;
  tone: "ok" | "warn";
  retry?: { label: string; href: string };
};

const NOTICES: Record<string, Notice> = {
  unavailable: {
    tone: "warn",
    message:
      "Signing in with Google isn't connected on this site yet, so checkout can't start. Please try again later or use the contact page to reach us.",
  },
  checkoutUnavailable: {
    tone: "warn",
    message: "Secure checkout could not open. Please try again or contact us if the problem continues.",
  },
  checkoutBusy: {
    tone: "warn",
    message: "Too many checkout attempts. Please wait a few minutes and try again.",
  },
  trialUsed: {
    tone: "warn",
    message: "This account has already started a Teacher trial. The free trial is only for new customers.",
  },
  canceled: {
    tone: "warn",
    message:
      "Checkout was canceled: you have not been charged. You can start the same plan again right here:",
  },
  error: {
    tone: "warn",
    message:
      "Signing in with Google did not finish, so you are not signed in yet, and nothing was charged. Tap “Sign in with Google” again; if it keeps failing, reach us on the contact page.",
  },
};

/* The page a visitor lands on after Google sign-in (or after checkout) says what just happened.
   A phone visitor who came back from Google and saw the page look exactly as before tapped
   "Sign in" a second time instead of buying, so the state is read back from the Worker and named:
   signed in with the account, or plainly not signed in yet — never silence. */
export default function CheckoutNotice({ signInOnly = false }: { signInOnly?: boolean }) {
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search);
    const state = param.get("signin") ?? (!signInOnly
      ? param.get("checkout") ?? (param.has("canceled") ? "canceled" : null)
      : null);
    if (state && NOTICES[state]) {
      /* A canceled checkout lands back here with the plan the buyer chose, so the line
         carries one working button for the same plan and price — not a dead end. */
      let retry: Notice["retry"];
      if (state === "canceled") {
        const plan = param.get("plan");
        if (plan) {
          try {
            const cta = planCta(plan);
            retry = { label: cta.label, href: cta.href };
          } catch { /* unknown plan id: keep the plain line */ }
        }
      }
      setNotice(retry ? { ...NOTICES[state], retry } : NOTICES[state]);
      return;
    }
    /* Whether this is the return from Google (?signed_in=1) or a plain visit to the page, show the
       session the Worker really has: the header keeps a compact "Signed in", and this line names
       the account beside the plans so a buyer knows checkout will open straight away. */
    const returning = Boolean(param.get("signed_in"));
    let live = true;
    const readSession = async () => {
      let email = "";
      try {
        const res = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          headers: { accept: "application/json" },
        });
        const data = res.ok ? ((await res.json()) as { user?: { email?: unknown } | null }) : null;
        const value = data?.user?.email;
        if (typeof value === "string") email = value;
      } catch {
        /* Read as "no session": the page keeps its working sign-in link. */
      }
      if (!live) return;
      if (email) {
        setNotice({
          tone: "ok",
          message: returning
            ? `You're signed in as ${email}. Nothing else to do before you buy. Pick a plan below and its button opens the payment page straight away.`
            : `You're signed in as ${email}. Pick a plan below and its button opens the payment page straight away.`,
        });
      } else if (returning) {
        setNotice({
          tone: "warn",
          message:
            "The Google sign-in came back but this browser isn't holding the session, so you aren't signed in yet. Tap “Sign in with Google” once more, and allow cookies for this site.",
        });
      }
    };
    void readSession();
    /* iOS Safari restores the page from its back/forward cache on the way back from Google and on
       a return to the tab: re-read the session on every show so the line never goes stale. */
    const onPageShow = () => {
      void readSession();
    };
    window.addEventListener("pageshow", onPageShow);
    if (returning) {
      /* Drop the marker so a reload, a back-tap or a restored page does not replay a stale
         confirmation after the visitor has signed out. */
      const clean = new URL(window.location.href);
      clean.searchParams.delete("signed_in");
      window.history.replaceState(window.history.state, "", `${clean.pathname}${clean.search}${clean.hash}`);
    }
    return () => {
      live = false;
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [signInOnly]);

  if (!notice) return null;
  return (
    <p
      role="status"
      className={`checkout-notice checkout-notice--${notice.tone}`}
      data-shipsite-signin-state={notice.tone}
    >
      {notice.message}
      {notice.retry && (
        <>
          {" "}
          <a href={notice.retry.href} data-shipsite-checkout="true">
            {notice.retry.label}
          </a>
        </>
      )}
    </p>
  );
}
