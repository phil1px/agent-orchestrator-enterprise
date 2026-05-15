"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FilePlus2,
  ListChecks,
  ScrollText,
  Building2,
  Bot,
  ShieldCheck,
  Settings,
  LogOut,
} from "lucide-react";
import { api } from "../../lib/api";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV: NavItem[] = [
  { href: "/dashboard",   label: "Dashboard",   icon: LayoutDashboard },
  { href: "/new-invoice", label: "New Invoice", icon: FilePlus2 },
  { href: "/queue",       label: "Queue",       icon: ListChecks },
  { href: "/audit",       label: "Audit Log",   icon: ScrollText },
  { href: "/vendors",     label: "Vendors",     icon: Building2 },
  { href: "/agents",      label: "Agents",      icon: Bot },
  { href: "/policies",    label: "Policies",    icon: ShieldCheck },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [awaitingCount, setAwaitingCount] = useState<number>(0);
  const [healthy, setHealthy] = useState<boolean | null>(null);
  // Mount-gate: SSR emits an empty shell so browser extensions (Dark Reader,
  // Grammarly, etc.) can't poison the SVG icons before React hydrates.
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const tasks = await api.listTasks();
        if (!alive) return;
        setAwaitingCount(tasks.filter((t) => t.status === "awaiting_approval").length);
        setHealthy(true);
      } catch {
        if (alive) setHealthy(false);
      }
    };
    tick();
    const id = setInterval(tick, 2000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  if (!mounted) {
    // Reserve the same width so the layout doesn't shift when the real
    // sidebar mounts a tick later.
    return (
      <aside
        className="flex h-screen w-60 shrink-0 flex-col border-r border-zinc-800 bg-zinc-950"
        aria-hidden
      />
    );
  }

  return (
    <aside className="flex h-screen w-60 shrink-0 flex-col border-r border-zinc-800 bg-zinc-950">
      {/* Brand */}
      <div className="flex items-center gap-2.5 border-b border-zinc-800 px-4 py-3">
        {/* Source image is wide; object-cover + object-right crops tightly to
            the robot's head so it reads at this small size. */}
        <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-md ring-1 ring-zinc-700/60">
          <Image
            src="/agent.png"
            alt="AgentOrch logo"
            fill
            sizes="36px"
            className="object-cover object-right"
            priority
          />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-zinc-100 leading-none">AgentOrch</div>
          <div className="mt-1 truncate text-[10px] text-zinc-500">Meridian Structural</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        <ul className="space-y-0.5">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            const showBadge = item.href === "/queue" && awaitingCount > 0;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`flex items-center gap-2.5 rounded px-3 py-2 text-sm transition ${
                    active
                      ? "bg-blue-600/20 text-blue-100 ring-1 ring-blue-500/40"
                      : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1">{item.label}</span>
                  {showBadge && (
                    <span className="rounded-full bg-amber-500/30 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200 ring-1 ring-amber-500/40">
                      {awaitingCount}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 border-t border-zinc-900 pt-3">
          <ul className="space-y-0.5">
            <li>
              <Link
                href="/settings"
                className={`flex items-center gap-2.5 rounded px-3 py-2 text-sm transition ${
                  isActive("/settings")
                    ? "bg-blue-600/20 text-blue-100 ring-1 ring-blue-500/40"
                    : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                }`}
              >
                <Settings className="h-4 w-4 shrink-0" />
                <span className="flex-1">Settings</span>
              </Link>
            </li>
          </ul>
        </div>
      </nav>

      {/* Footer: connection + user */}
      <div className="border-t border-zinc-800 px-3 py-3">
        <div className="mb-2 flex items-center justify-between text-[11px]">
          <span className="flex items-center gap-1.5 text-zinc-500">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                healthy === false ? "bg-rose-400" : healthy ? "bg-emerald-400 animate-pulse" : "bg-zinc-500"
              }`}
            />
            {healthy === false ? "API offline" : healthy ? "API online" : "Connecting…"}
          </span>
        </div>
        <div className="flex items-center gap-2 rounded bg-zinc-900/60 px-2 py-1.5">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600/40 text-[10px] font-semibold text-blue-100 ring-1 ring-blue-500/40">
            DM
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[11.5px] text-zinc-100">demo@meridian.com</div>
            <div className="truncate text-[10px] text-zinc-500">Approver</div>
          </div>
          <button
            type="button"
            title="Sign out"
            onClick={async () => {
              try {
                await api.logout();
              } catch {
                /* ignore - we still want to clear the local session */
              }
              // Expire the cookie immediately and bounce to /login
              document.cookie = "session=; path=/; max-age=0; samesite=lax";
              window.location.href = "/login";
            }}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
