import type { AccessStatus } from "@/lib/access/account-access";

export type BlockedStatus = Exclude<AccessStatus, "active">;

interface StatusCopy {
  title: string;
  body: string[];
}

const COME_BACK =
  "We don't send a message when it's done, so come back and check. You can close this page and sign in again whenever you like.";
const ASK_ADMIN =
  "If that looks like a mistake, get in touch with the person who runs HomeFinance. Nothing you entered has been deleted.";

const HOUSE: Record<BlockedStatus, StatusCopy> = {
  pending: {
    title: "Your house is waiting for approval",
    body: [
      "Your house is set up. An administrator looks at each new one before it opens, and that's a person rather than an automatic step.",
      COME_BACK,
    ],
  },
  rejected: {
    title: "Your house wasn't approved",
    body: ["An administrator turned down this house.", ASK_ADMIN],
  },
  suspended: {
    title: "Your house is on hold",
    body: ["An administrator has paused this house, so nobody in it can use HomeFinance for now.", ASK_ADMIN],
  },
};

const PERSON: Record<BlockedStatus, StatusCopy> = {
  pending: {
    title: "You're waiting to be let in",
    body: [
      "Your account is made. An administrator approves each person before they can join the house, and that's a person rather than an automatic step.",
      COME_BACK,
    ],
  },
  rejected: {
    title: "Your account wasn't approved",
    body: ["An administrator turned down your request to join.", ASK_ADMIN],
  },
  suspended: {
    title: "Your account is on hold",
    body: ["An administrator has paused your account.", ASK_ADMIN],
  },
};

export function statusCopy(status: BlockedStatus, blockedByAccount: boolean): StatusCopy {
  return (blockedByAccount ? PERSON : HOUSE)[status];
}
