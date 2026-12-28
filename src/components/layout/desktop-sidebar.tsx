"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { ChevronLeft, ChevronRight, LogOut } from "lucide-react";
import { WaitingBadge } from "./waiting-badge";
import {
  adminNavItem,
  fullNavItems,
  groupNavItems,
  navItemsForFeatures,
  navItemsForHomeMode,
} from "./nav-items";
import { cn } from "@/lib/utils";
import { FeedbackMenuItem } from "@/components/feedback/feedback-menu-item";
import type { FeatureKey } from "@/lib/features/registry";
import type { HomeMode } from "@/lib/features/home-mode";

const STORAGE_KEY = "sidebar:collapsed";

export function DesktopSidebar({
  featureKeys,
  isSuperAdmin,
  pendingApprovals,
  homeMode,
}: {
  featureKeys: FeatureKey[];
  isSuperAdmin: boolean;
  pendingApprovals: number;
  homeMode: HomeMode;
}) {
  const pathname = usePathname();
  const featureSet = useMemo(() => new Set(featureKeys), [featureKeys]);
  const items = useMemo(
    () =>
      navItemsForHomeMode(
        navItemsForFeatures(fullNavItems, featureSet, { includeAdmin: isSuperAdmin }),
        homeMode
      ),
    [featureSet, isSuperAdmin, homeMode]
  );
  const groups = useMemo(() => groupNavItems(items), [items]);

  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      // localStorage unavailable — keep default
    }
  }, []);

  const toggle = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore persistence failure
      }
      return next;
    });
  };

  return (
    <aside
      className={cn(
        "sticky top-14 mb-4 ml-4 hidden h-[calc(100dvh-4.5rem)] shrink-0 self-start overflow-hidden rounded-3xl bg-nav text-nav-foreground transition-[width] duration-200 md:flex md:flex-col",
        collapsed ? "w-[4.25rem]" : "w-56"
      )}
    >
      <div className={cn("flex p-2", collapsed ? "justify-center" : "relative z-10 -mb-11 self-end")}>
        <button
          type="button"
          onClick={toggle}
          className="cursor-pointer rounded-lg p-2 text-nav-foreground hover:bg-white/10 hover:text-white"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="h-5 w-5" />
          ) : (
            <ChevronLeft className="h-5 w-5" />
          )}
        </button>
      </div>

      <nav aria-label="Primary" className="flex min-h-0 flex-1 flex-col overflow-y-auto p-2 pt-3">
        {groups.map((group) => (
          <div key={group.name} className="pb-1">
            {/* Headings would be noise at 64px wide, where only icons show. */}
            {!collapsed ? (
              <p className="px-3 pb-1 pt-1.5 text-xs font-semibold text-nav-foreground/80">
                {group.name}
              </p>
            ) : null}
            {group.items.map(({ href, label, icon: Icon }) => {
              const isActive = pathname === href || pathname.startsWith(href + "/");
              return (
                <Link
                  key={href}
                  href={href}
                  title={label}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                    collapsed && "justify-center px-2",
                    isActive
                      ? "bg-sun text-sun-foreground"
                      : "text-nav-foreground hover:bg-white/10 hover:text-white"
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className={cn(collapsed && "hidden")}>{label}</span>
                  {href === adminNavItem.href && !collapsed ? (
                    <WaitingBadge count={pendingApprovals} />
                  ) : null}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-white/10 p-2">
        <FeedbackMenuItem
          collapsed={collapsed}
          className="text-nav-foreground hover:bg-white/10 hover:text-white"
        />
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          title="Sign out"
          className={cn(
            "flex items-center gap-3 w-full cursor-pointer rounded-xl px-3 py-2.5 text-sm font-medium text-nav-foreground hover:bg-white/10 hover:text-white",
            collapsed && "justify-center px-2"
          )}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          <span className={cn(collapsed && "hidden")}>Sign out</span>
        </button>
      </div>
    </aside>
  );
}
