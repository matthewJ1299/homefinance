"use client";

import Link from "next/link";
import { BottomNavAddButton } from "./bottom-nav-add-button";
import { usePathname } from "next/navigation";
import { bottomNavItemsFor, type NavItem } from "./nav-items";
import type { HomeMode } from "@/lib/features/home-mode";
import { cn } from "@/lib/utils";

function NavLinks({
  items,
  pathname,
  className,
}: {
  items: NavItem[];
  pathname: string;
  className?: string;
}) {
  return (
    <>
      {items.map(({ href, label, icon: Icon }) => {
        const isActive = pathname === href || pathname.startsWith(href + "/");
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex h-full flex-col items-center justify-center gap-1 text-xs font-medium transition-colors cursor-pointer touch-manipulation",
              isActive ? "text-sun" : "text-nav-foreground hover:text-white",
              className
            )}
            aria-current={isActive ? "page" : undefined}
            title={label}
          >
            <Icon className="h-5 w-5 shrink-0" />
            <span className="leading-none">{label}</span>
          </Link>
        );
      })}
    </>
  );
}

export function BottomNav({
  hasAddSheet = false,
  homeMode,
}: {
  hasAddSheet?: boolean;
  homeMode: HomeMode;
}) {
  const pathname = usePathname();
  const addActive = pathname === "/add" || pathname.startsWith("/add/");

  // Setup has its own Continue button in the same place.
  if (pathname === "/welcome") return null;

  const items = bottomNavItemsFor(homeMode);
  const mobileLeftItems = items.slice(0, 2);
  const mobileRightItems = items.slice(2, 4);

  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden"
    >
      <div className="pointer-events-auto mx-auto grid h-[4.25rem] max-w-md grid-cols-5 items-center rounded-[1.625rem] bg-nav px-2 shadow-lg shadow-black/15">
        <NavLinks items={mobileLeftItems} pathname={pathname} />
        <BottomNavAddButton active={addActive} hasAddSheet={hasAddSheet} />
        <NavLinks items={mobileRightItems} pathname={pathname} />
      </div>
    </nav>
  );
}
