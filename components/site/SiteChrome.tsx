"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import siteConfig, { type SiteConfig } from "@/lib/site-config";

import { AccountArea } from '@/components/AccountArea';
type NavLink = { label: string; href: string };
export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const pathname = usePathname() ?? currentPath ?? "/";
  const [open, setOpen] = useState(false);

  const isCurrent = (item: NavLink) => {
    const base = item.href.split("#")[0] || "/";
    return base !== "/" && pathname.startsWith(base);
  };
  return (
    <header className="chrome">
      <div className="chrome-inner">
        <Link href="/" className="brand" aria-label={`${config.brandName} home`}>
          <img className="brand-logo" src={config.brandLogo} alt="" width={28} height={28} />
          <span className="brand-name">{config.brandName}</span>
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
        <div className="desktop-login"><AccountArea /></div>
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
            <AccountArea layout="list" />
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
