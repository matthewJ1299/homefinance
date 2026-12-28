import * as React from "react";
import { cn } from "@/lib/utils";

/** The large tick on list items. A real checkbox, so it needs a label around it or an aria-label. */
export const TickBox = React.forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    type="checkbox"
    className={cn(
      "h-[1.625rem] w-[1.625rem] shrink-0 cursor-pointer appearance-none rounded-[0.5625rem] border-2 border-muted-foreground/70",
      "checked:border-primary checked:bg-primary checked:bg-[image:var(--tick)] checked:bg-center checked:bg-no-repeat",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    {...props}
  />
));
TickBox.displayName = "TickBox";
