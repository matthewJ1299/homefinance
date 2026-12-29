"use client";

import { useSyncExternalStore } from "react";
import { Toaster } from "sonner";

const PHONE = "(max-width: 767px)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** On a phone, messages sit just above the menu bar so they don't cover the page title. */
export function AppToaster() {
  const isPhone = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PHONE).matches,
    () => false
  );
  return (
    <Toaster
      richColors
      position={isPhone ? "bottom-center" : "top-center"}
      mobileOffset={{ bottom: "calc(6rem + env(safe-area-inset-bottom))" }}
    />
  );
}
