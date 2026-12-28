import { z } from "zod";

/** As below, but null means "no account" rather than "leave it as it was". */
export const nullableCoercedAccountId = z.preprocess(
  (val) => (val === "" ? null : typeof val === "string" ? Number(val) : val),
  z.number().int().positive().nullable().optional()
);

/** Optional account id: accepts number or numeric string (e.g. JSON from BIGINT). */
export const optionalCoercedAccountId = z.preprocess((val) => {
  if (val === undefined || val === null || val === "") return undefined;
  const n = Number(val);
  return Number.isFinite(n) ? n : val;
}, z.number().int().positive().optional());
