"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import type { RunSummary } from "@/lib/runs";
import { Brand } from "./brand";
import { CloseIcon, ListIcon, MenuIcon, PlusIcon, SlidersIcon } from "./icons";
import { StatusDot } from "./status-badge";
import { NAV_FORWARD, NAV_LATERAL } from "./transitions";

// Fixed on the left on wide screens. On phones it is a drawer that a menu
// button in the top bar opens.
export function SidebarFrame({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  // Escape closes the drawer.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Following a link inside the drawer closes it.
  function closeOnLink(event: MouseEvent) {
    if ((event.target as HTMLElement).closest("a")) setOpen(false);
  }

  // The view transition names keep the top bar and the sidebar still while
  // the page animates (see "sidebar" in app/globals.css).
  return (
    <>
      <header
        style={{ viewTransitionName: "mobile-header" }}
        className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-canvas/90 px-4 backdrop-blur md:hidden"
      >
        <Brand />
        <button
          type="button"
          aria-expanded={open}
          aria-controls="sidebar"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
          className="grid size-11 place-items-center rounded-lg text-muted transition-colors hover:bg-panel-2 hover:text-ink"
        >
          {open ? <CloseIcon /> : <MenuIcon />}
        </button>
      </header>

      {open && (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-x-0 top-14 bottom-0 z-30 bg-black/60 md:hidden"
        />
      )}

      {/* "invisible" also removes the closed drawer from the Tab order. */}
      <aside
        id="sidebar"
        onClick={closeOnLink}
        style={{ viewTransitionName: "sidebar" }}
        className={`fixed top-14 bottom-0 left-0 z-40 flex w-64 flex-col overscroll-contain border-r border-line bg-panel transition-[translate,visibility] duration-200 md:visible md:top-0 md:translate-x-0 ${
          open ? "visible translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        {children}
      </aside>
    </>
  );
}

const linkBase =
  "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-muted transition-colors hover:bg-panel-2 hover:text-ink aria-[current=page]:text-ink md:min-h-9";
// Main links: a sliding pill marks the current one, so it has no background.
const navLinkClass = `${linkBase} aria-[current=page]:hover:bg-transparent`;
// Recent runs have no pill, so the current one gets its own background.
const runLinkClass = `${linkBase} aria-[current=page]:bg-accent/12`;

const NAV = [
  { href: "/", label: "New run", Icon: PlusIcon },
  { href: "/runs", label: "Runs", Icon: ListIcon },
  { href: "/agents", label: "Agents", Icon: SlidersIcon },
];

function isCurrent(href: string, pathname: string | null) {
  if (!pathname) return false;
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

// The main links. `current` is null while the URL isn't known yet.
// The pill slides to the current link with CSS only (.nav-slider in
// app/globals.css; idea from "Animated Sidebar" by unlumen on 21st.dev).
// It is as tall as one link, so it can move by whole links.
export function NavList({ current }: { current: string | null }) {
  return (
    <div className="nav-slider relative">
      <span
        aria-hidden="true"
        className="nav-pill pointer-events-none absolute inset-x-0 top-0 h-11 rounded-lg bg-accent/12 opacity-0 transition-[translate,opacity] duration-300 ease-out before:absolute before:inset-y-2.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent-bright md:h-9 md:before:inset-y-2"
      />
      <ul className="relative space-y-0.5">
        {NAV.map(({ href, label, Icon }) => {
          const active = isCurrent(href, current);
          return (
            <li key={href}>
              <Link
                href={href}
                transitionTypes={NAV_LATERAL}
                aria-current={active ? "page" : undefined}
                className={navLinkClass}
              >
                <Icon
                  className={`size-[18px] ${active ? "text-accent-bright" : ""}`}
                />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// usePathname must sit inside <Suspense> on routes like /runs/[id]
// (see app/(app)/layout.tsx).
export function NavLinks() {
  return <NavList current={usePathname()} />;
}

export function RecentRunLinks({ runs }: { runs: RunSummary[] }) {
  const pathname = usePathname();
  // From another page, opening a run goes deeper. From one run to another
  // is a sideways move.
  const onRunPage = pathname?.startsWith("/runs/") ?? false;
  const types = onRunPage ? NAV_LATERAL : NAV_FORWARD;

  if (runs.length === 0) {
    return <p className="px-3 py-2 text-sm text-muted">No runs yet.</p>;
  }

  return (
    <ul className="space-y-0.5">
      {runs.map((run) => {
        const href = `/runs/${run.id}`;
        return (
          <li key={run.id}>
            <Link
              href={href}
              transitionTypes={types}
              aria-current={pathname === href ? "page" : undefined}
              className={runLinkClass}
            >
              <StatusDot status={run.status} />
              <span className="min-w-0 truncate">{run.prd_title}</span>
              <span className="sr-only">({run.status})</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
