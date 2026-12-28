import type { ReactNode } from "react";
import type { EventPicture, ListPicture } from "@/lib/illustrations/match";
import { cn } from "@/lib/utils";

/**
 * Small flat drawings. All decoration, so all hidden from screen readers.
 *
 * The colours are fixed on purpose: each reads on both the light and the dark
 * ground, and a drawing that changed hue with the theme would look like a fault.
 */
function Art({
  box,
  className,
  children,
}: {
  box: [number, number];
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${box[0]} ${box[1]}`}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
    >
      {children}
    </svg>
  );
}

type Props = { className?: string };

export function GroceryBag({ className }: Props) {
  return (
    <Art box={[56, 56]} className={className}>
      <path d="M17 24c-4-9 1-16 7-16s8 6 7 16z" fill="#5DB796" />
      <rect x="30" y="4" width="9" height="24" rx="4.5" fill="#E3A04B" transform="rotate(12 34 16)" />
      <circle cx="43" cy="21" r="6" fill="#E0684A" />
      <path d="M10 22h38l-4 29a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3z" fill="#EBC58E" />
      <path d="M10 22h38l-1 6H11z" fill="#D3A666" />
    </Art>
  );
}

export function Toolbox({ className }: Props) {
  return (
    <Art box={[50, 46]} className={className}>
      <path d="M17 14V9a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v5" stroke="#4C86C9" strokeWidth="4" />
      <rect x="4" y="13" width="42" height="29" rx="6" fill="#6FA3E0" />
      <rect x="4" y="24" width="42" height="5" fill="#4C86C9" />
      <rect x="20" y="21" width="10" height="11" rx="3" fill="#F2C34E" />
    </Art>
  );
}

export function Gift({ className }: Props) {
  return (
    <Art box={[48, 48]} className={className}>
      <path d="M24 14c-3-9-14-9-12-2 1 3 7 3 12 2zM24 14c3-9 14-9 12-2-1 3-7 3-12 2z" fill="#F2C34E" />
      <rect x="7" y="20" width="34" height="24" rx="4" fill="#3C9479" />
      <rect x="4" y="13" width="40" height="10" rx="4" fill="#5DB796" />
      <rect x="20" y="13" width="8" height="31" fill="#F2C34E" />
    </Art>
  );
}

export function Suitcase({ className }: Props) {
  return (
    <Art box={[48, 48]} className={className}>
      <path d="M17 14V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v6" stroke="#C9764F" strokeWidth="3.5" />
      <rect x="6" y="13" width="36" height="29" rx="7" fill="#EE9B7D" />
      <path d="M15 13v29M33 13v29" stroke="#D9744F" strokeWidth="4" strokeLinecap="butt" />
      <circle cx="24" cy="28" r="5" fill="#F2DE93" />
    </Art>
  );
}

function Checklist({ className }: Props) {
  return (
    <Art box={[48, 48]} className={className}>
      <rect x="8" y="6" width="32" height="38" rx="7" fill="#F2DE93" />
      <rect x="17" y="2" width="14" height="9" rx="3.5" fill="#C9A93A" />
      <path d="M14 20l2.500 2.500L21 18M14 32l2.500 2.500L21 30" stroke="#3C9479" strokeWidth="3" />
      <path d="M26 21h8M26 33h8" stroke="#B0912B" strokeWidth="3" />
    </Art>
  );
}

const LIST_ART: Record<ListPicture, (p: Props) => ReactNode> = {
  groceries: GroceryBag,
  gifts: Gift,
  tools: Toolbox,
  travel: Suitcase,
};

export function ListArt({ picture, className }: Props & { picture: ListPicture | null }) {
  const Drawing = picture ? LIST_ART[picture] : Checklist;
  return <Drawing className={className} />;
}

export function Coins({ className }: Props) {
  return (
    <Art box={[50, 44]} className={className}>
      <circle cx="18" cy="22" r="15" fill="#EE9B7D" />
      <circle cx="33" cy="22" r="15" fill="#6FA3E0" />
      <path d="M25.500 9.200a15 15 0 0 1 0 25.600 15 15 0 0 1 0-25.600z" fill="#F2C34E" />
    </Art>
  );
}

/** Sits on the hero card, so it is drawn for that green rather than for a white card. */
export function MoneyPlant({ className }: Props) {
  return (
    <Art box={[116, 116]} className={className}>
      <circle cx="62" cy="58" r="54" fill="#FFFFFF" fillOpacity="0.1" />
      <path d="M60 78V38" stroke="#A8DCC6" strokeWidth="5" />
      <path d="M60 62c-20 2-26-10-26-20 16-1 26 6 26 20zM60 52c2-18 12-24 26-24 1 16-8 25-26 24z" fill="#A8DCC6" />
      <circle cx="60" cy="30" r="12" fill="#F2DE93" />
      <circle cx="60" cy="30" r="7" stroke="#C9A93A" strokeWidth="2.500" />
      <path d="M40 76h40l-5 26a4 4 0 0 1-4 3H49a4 4 0 0 1-4-3z" fill="#EE9B7D" />
      <rect x="36" y="70" width="48" height="11" rx="4" fill="#F6C9B8" />
    </Art>
  );
}

export function Hills({ className }: Props) {
  return (
    <Art box={[92, 50]} className={className}>
      <circle cx="52" cy="24" r="15" fill="#F2C34E" />
      <path d="M0 50c10-20 30-22 46-6 12-14 34-14 46 6z" fill="#5DB796" />
      <path d="M34 50c8-12 22-14 32 0z" fill="#2F7F67" />
      <path d="M16 34v-9M13 28l3 3 3-3" stroke="#3C9479" strokeWidth="2.500" />
    </Art>
  );
}

const EVENT_ART: Record<EventPicture, ReactNode> = {
  braai: (
    <>
      <path d="M6 19h36a18 14 0 0 1-36 0z" fill="#8A6A1F" />
      <path d="M15 32l-5 12M33 32l5 12" stroke="#8A6A1F" strokeWidth="3.500" />
      <rect x="4" y="15" width="40" height="4.500" rx="2.200" fill="#C9A93A" />
      <path d="M17 11c-3-3 3-4 0-8M30 11c-3-3 3-4 0-8" stroke="#E0684A" strokeWidth="3" />
    </>
  ),
  cake: (
    <>
      <path d="M24 13V7" stroke="#6FA3E0" strokeWidth="3.500" />
      <circle cx="24" cy="4" r="2.500" fill="#F2C34E" />
      <rect x="6" y="13" width="36" height="29" rx="6" fill="#EE9B7D" />
      <path d="M6 19a6 6 0 0 1 6-6h24a6 6 0 0 1 6 6v5c-4 5-8 0-12 0s-8 5-12 0-8 5-12 0z" fill="#FBEDE6" />
    </>
  ),
  health: (
    <>
      <rect x="5" y="9" width="38" height="33" rx="8" fill="#FFFFFF" />
      <rect x="5" y="9" width="38" height="33" rx="8" stroke="#5DB796" strokeWidth="3" />
      <path d="M24 17v17M15.500 25.500h17" stroke="#E0684A" strokeWidth="5.500" />
    </>
  ),
  sport: (
    <>
      <rect x="4" y="15" width="8" height="18" rx="3.500" fill="#4C86C9" />
      <rect x="36" y="15" width="8" height="18" rx="3.500" fill="#4C86C9" />
      <rect x="11" y="11" width="7" height="26" rx="3" fill="#6FA3E0" />
      <rect x="30" y="11" width="7" height="26" rx="3" fill="#6FA3E0" />
      <path d="M18 24h12" stroke="#8FA89F" strokeWidth="4.500" />
    </>
  ),
  travel: (
    <>
      <path d="M17 14V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v6" stroke="#C9764F" strokeWidth="3.500" />
      <rect x="6" y="13" width="36" height="29" rx="7" fill="#EE9B7D" />
      <path d="M15 13v29M33 13v29" stroke="#D9744F" strokeWidth="4" strokeLinecap="butt" />
    </>
  ),
  car: (
    <>
      <path d="M9 24l5-11a4 4 0 0 1 3.600-2.300h12.800A4 4 0 0 1 34 13l5 11z" fill="#A9CDF3" />
      <rect x="4" y="22" width="40" height="14" rx="6" fill="#6FA3E0" />
      <circle cx="14" cy="36" r="5.500" fill="#2B4A6E" />
      <circle cx="34" cy="36" r="5.500" fill="#2B4A6E" />
      <circle cx="9" cy="28" r="2" fill="#F2DE93" />
    </>
  ),
};

export function EventArt({ picture, className }: Props & { picture: EventPicture }) {
  return (
    <Art box={[48, 48]} className={className}>
      {EVENT_ART[picture]}
    </Art>
  );
}

/** One per month, January first, for the seasons as they fall in South Africa. */
const MONTH_ART: ReactNode[] = [
  // January: pool and sun
  <>
    <circle cx="55" cy="14" r="10" fill="#F2C34E" />
    <circle cx="28" cy="28" r="17" fill="#EE9B7D" />
    <circle cx="28" cy="28" r="8" fill="#FBEDE6" />
    <path d="M16 16l6 6M40 40l-6-6M40 16l-6 6M16 40l6-6" stroke="#FBEDE6" strokeWidth="5" />
    <path d="M4 44c6-5 10-5 16 0s10 5 16 0 10-5 16 0 10 5 18 0v8H4z" fill="#6FA3E0" />
  </>,
  // February: vineyard grapes
  <>
    <path d="M37 14c0-6 4-9 9-10" stroke="#8A6A1F" strokeWidth="3.500" />
    <path d="M36 14c-14-11-22 0-14 5 6 3 12 0 14-5z" fill="#5DB796" />
    <path d="M28 23h.1M37 23h.1M46 23h.1M32 32h.1M42 32h.1M37 41h.1" stroke="#8D6BC8" strokeWidth="11" />
  </>,
  // March: first turning leaf
  <>
    <path d="M22 47C8 30 22 8 54 7c2 28-13 42-32 40z" fill="#E3A04B" />
    <path d="M16 51c8-14 18-24 30-34M31 32l-1-12M31 32l13 0" stroke="#B8752A" strokeWidth="3" />
  </>,
  // April: autumn tree
  <>
    <path d="M37 50V28" stroke="#8A6A1F" strokeWidth="5" />
    <circle cx="27" cy="23" r="12" fill="#E0684A" />
    <circle cx="47" cy="23" r="12" fill="#E3A04B" />
    <circle cx="37" cy="15" r="12" fill="#F2C34E" />
    <path d="M16 50h42" stroke="#C9A93A" strokeWidth="4" />
  </>,
  // May: rusks and tea
  <>
    <path d="M52 24h5a7 7 0 0 1 0 14h-6" stroke="#4C86C9" strokeWidth="4" />
    <path d="M18 18h36v17a13 13 0 0 1-13 13H31a13 13 0 0 1-13-13z" fill="#6FA3E0" />
    <path d="M29 12c-3-3 3-4 0-8M42 12c-3-3 3-4 0-8" stroke="#A3BAB2" strokeWidth="3" />
  </>,
  // June: beanie
  <>
    <circle cx="37" cy="8" r="6" fill="#F2DE93" />
    <path d="M17 38c0-32 40-32 40 0z" fill="#E0684A" />
    <path d="M27 38c0-12 3-20 10-24 7 4 10 12 10 24z" fill="#EE9B7D" />
    <rect x="13" y="36" width="48" height="12" rx="6" fill="#F2DE93" />
  </>,
  // July: fire
  <>
    <path d="M37 3c4 10 17 14 17 28a17 17 0 0 1-34 0c0-7 4-11 7-14 1 5 4 6 5 6 1-8 0-13 5-20z" fill="#E0684A" />
    <path d="M37 24c2 5 8 7 8 14a8 8 0 0 1-16 0c0-6 6-8 8-14z" fill="#F2C34E" />
    <path d="M18 50l38-5M18 45l38 5" stroke="#8A6A1F" strokeWidth="4.500" />
  </>,
  // August: kite in the wind
  <>
    <path d="M48 3L62 22 41 35 29 15z" fill="#6FA3E0" />
    <path d="M48 3l-7 32-12-20z" fill="#A9CDF3" />
    <path d="M41 35c-4 9-14 2-18 9s-9 5-13 4" stroke="#E0684A" strokeWidth="3" />
  </>,
  // September: spring daisy
  <>
    <path d="M37 52V32M37 45c-9 1-12-4-13-9M37 48c8 0 11-3 13-8" stroke="#5DB796" strokeWidth="4" />
    <path d="M37 9v0M27 14v0M47 14v0M25 24v0M49 24v0M31 32v0M43 32v0" stroke="#EE9B7D" strokeWidth="13" />
    <circle cx="37" cy="21" r="7.500" fill="#F2C34E" />
  </>,
  // October: jacaranda
  <>
    <path d="M37 50V30M37 38l-9-8M37 36l9-8" stroke="#8A6A1F" strokeWidth="4" />
    <circle cx="23" cy="22" r="11" fill="#9A7FD6" />
    <circle cx="51" cy="22" r="11" fill="#9A7FD6" />
    <circle cx="37" cy="15" r="13" fill="#B9A0EA" />
    <path d="M20 50v0M29 51v0M47 51v0M56 50v0" stroke="#B9A0EA" strokeWidth="5" />
  </>,
  // November: summer storm
  <>
    <circle cx="51" cy="14" r="9" fill="#F2C34E" />
    <path d="M22 34a10 10 0 0 1 1-20 14 14 0 0 1 26 3 9 9 0 0 1 1 17z" fill="#8DB3DC" />
    <path d="M24 41l-3 7M49 41l-3 7" stroke="#6FA3E0" strokeWidth="3.500" />
    <path d="M38 34l-6 9h8l-5 9" stroke="#F2C34E" strokeWidth="4" />
  </>,
  // December: beach umbrella
  <>
    <ellipse cx="37" cy="48" rx="35" ry="6" fill="#F0D79A" />
    <circle cx="62" cy="12" r="8" fill="#F2C34E" />
    <path d="M33 12l9 36" stroke="#B98A55" strokeWidth="3.500" />
    <path d="M6 27C8 8 30-2 47 6c10 5 14 12 13 14z" fill="#EE9B7D" />
    <path d="M22 23C22 12 27 6 32 4c7 2 13 8 14 15z" fill="#F9E3D8" />
    <path d="M8 47c0-5 5-8 10-8s9 3 9 8z" fill="#6FA3E0" />
  </>,
];

export function MonthArt({ month, className }: Props & { /** 0 is January. */ month: number }) {
  return (
    <Art box={[74, 54]} className={className}>
      {MONTH_ART[month]}
    </Art>
  );
}
