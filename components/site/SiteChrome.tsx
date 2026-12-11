"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import siteConfig, { type SiteConfig } from "@/lib/site-config";

type NavLink = { label: string; href: string };

type Session =
  | { status: "signed-out" }
  | { status: "signed-in"; email: string };

/* The header renders the signed-out state first and swaps to the visitor's
   account once /api/auth/me answers, so a returning visitor never sees the
   sign-in link while they are in fact signed in. A failed request leaves the
   sign-in link in place and usable. */
function useSession() {
  const [session, setSession] = useState<Session>({ status: "signed-out" });
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let live = true;
    const readSession = () => {
      fetch("/api/auth/me", {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: { accept: "application/json" },
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: unknown) => {
          if (!live) return;
          const user = (data as { user?: { email?: unknown } | null } | null)?.user;
          const email = typeof user?.email === "string" ? user.email : "";
          setSession(email ? { status: "signed-in", email } : { status: "signed-out" });
        })
        .catch(() => {
          /* A failed request leaves the signed-out state (and its working sign-in link). */
          if (live) setSession({ status: "signed-out" });
        });
    };
    readSession();
    /* A browser that restores the page from its back/forward cache (iOS Safari and Chrome do this
       on the way back from Google) must re-read the session too, or the header keeps the state it
       had before the visitor signed in. */
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) readSession();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      live = false;
      window.removeEventListener("pageshow", onPageShow);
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
  onActivate,
}: {
  session: Session;
  signingOut: boolean;
  signOut: () => void;
  variant: "desktop" | "menu";
  onActivate?: () => void;
}) {
  if (session.status === "signed-in") {
    return (
      <span
        className="chrome-session"
        data-shipsite-account={session.email}
      >
        <span className="chrome-account" title={session.email}>
          {session.email}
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
      href="/api/auth/google/start"
      data-shipsite-google-login
      onClick={onActivate}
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
