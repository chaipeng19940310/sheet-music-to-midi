"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import siteConfig, { type SiteConfig } from "@/lib/site-config";

type NavLink = { label: string; href: string };

type Session =
  | { status: "checking" | "signed-out" }
  | { status: "signed-in"; email: string };

function useSession() {
  const [session, setSession] = useState<Session>({ status: "checking" });
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let live = true;
    let revision = 0;
    const readSession = () => {
      const current = ++revision;
      fetch("/api/auth/me", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: { accept: "application/json" },
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: unknown) => {
          if (!live || current !== revision) return;
          const user = (data as { user?: { email?: unknown } | null } | null)?.user;
          const email = typeof user?.email === "string" ? user.email : "";
          setSession(email ? { status: "signed-in", email } : { status: "signed-out" });
        })
        .catch(() => {
          /* A failed request leaves the signed-out state (and its working sign-in link). */
          if (live && current === revision) setSession({ status: "signed-out" });
        });
    };
    readSession();
    /* A browser that restores the page from its back/forward cache (iOS Safari and Chrome do this
       on the way back from Google) must re-read the session too, or the header keeps the state it
       had before the visitor signed in. Every show re-reads — a restored document and a fresh one
       both get the truth from the Worker, and a phone that kept the page in memory while the
       visitor was on Google's screen updates as soon as it comes back to the foreground. */
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setSession({ status: "checking" });
      readSession();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") readSession();
    };
    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      live = false;
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("visibilitychange", onVisibility);
      controller.abort();
    };
  }, []);

  const signOut = useCallback(async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
        headers: { accept: "application/json" },
      });
    } catch {
      /* Reloading anyway re-reads the real session below. */
    }
    window.location.reload();
  }, []);

  return { session, signingOut, signOut };
}

function AccountControl({
  session,
  signingOut,
  signOut,
  variant,
  next,
  onActivate,
}: {
  session: Session;
  signingOut: boolean;
  signOut: () => void;
  variant: "desktop" | "menu";
  next: string;
  onActivate?: () => void;
}) {
  if (session.status === "signed-in") {
    return (
      <span
        className="chrome-session"
        data-shipsite-account={session.email}
      >
        <span className="chrome-account" title={session.email}>
          Signed in <span className="chrome-email">· {session.email}</span>
        </span>
        <button
          type="button"
          className="ghost-btn chrome-signout"
          onClick={signOut}
          disabled={signingOut}
        >
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </span>
    );
  }
  return (
    <a
      className={variant === "menu" ? "ghost-btn" : "ghost-btn chrome-login"}
      href={`/api/auth/google/start?next=${encodeURIComponent(next)}`}
      data-shipsite-google-login
      onClick={() => onActivate?.()}
    >
      Sign in with Google
    </a>
  );
}

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const pathname = usePathname() ?? currentPath ?? "/";
  const [open, setOpen] = useState(false);
  const { session, signingOut, signOut } = useSession();
  const isCurrent = (item: NavLink) => {
    const base = item.href.split("#")[0] || "/";
    return base !== "/" && pathname.startsWith(base);
  };
  return (
    <header className="chrome">
      <div className="chrome-inner">
        <Link href="/" className="brand" aria-label={`${config.name} home`}>
          <img className="brand-logo" src={config.brandLogo} alt="" width={28} height={28} />
          <span className="brand-name">{config.name}</span>
        </Link>
        <nav className="chrome-nav" aria-label="Main">
          {config.nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isCurrent(item) ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <AccountControl
          session={session}
          signingOut={signingOut}
          signOut={signOut}
          variant="desktop"
          next={pathname}
        />
        <button
          type="button"
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Close" : "Menu"}
        </button>
        {open && (
          <div id="site-menu" className="site-menu">
            {config.nav.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>
                {item.label}
              </Link>
            ))}
            <AccountControl
              session={session}
              signingOut={signingOut}
              signOut={signOut}
              variant="menu"
              next={pathname}
              onActivate={() => setOpen(false)}
            />
          </div>
        )}
      </div>
    </header>
  );
}

export function SiteFooter({ config = siteConfig }: { config?: SiteConfig }) {
  const groups = config.footerGroups;
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-groups">
          {groups.map((group) => (
            <div key={group.title} className="footer-group">
              <p className="footer-title">{group.title}</p>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href + link.label}>
                    <a
                      href={link.href}
                      data-shipsite-billing-portal={
                        link.href === "/api/pay/portal" ? "" : undefined
                      }
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="footer-smallprint">{config.footerNote}</p>
      </div>
    </footer>
  );
}
