import { runWithRequestContext } from "@/lib/db/request-context";
import { getUserRepository } from "@/lib/repositories";
import {
  NotificationService,
  isNotificationConfigured,
  type NotificationPayload,
} from "@/lib/services/notification.service";

export type PushSender = Pick<NotificationService, "sendToUser">;

export const defaultPushSender = (): PushSender | null =>
  isNotificationConfigured() ? new NotificationService() : null;

/**
 * Pushes to every active super-admin. Never throws: whatever it reports is
 * already on record in the admin area, so a missed push loses nothing.
 */
export async function notifySuperAdmins(
  payload: Omit<NotificationPayload, "kind">,
  users: Pick<ReturnType<typeof getUserRepository>, "findActiveSuperAdmins"> = getUserRepository(),
  pushSender: () => PushSender | null = defaultPushSender
): Promise<void> {
  try {
    const sender = pushSender();
    if (!sender) return;
    const admins = await users.findActiveSuperAdmins();
    await Promise.allSettled(
      admins.map(({ id, householdId }) =>
        // Subscriptions are tenant-scoped, and each admin has their own household.
        runWithRequestContext({ householdId }, () =>
          sender.sendToUser(id, { ...payload, kind: "admin" })
        )
      )
    );
  } catch (err) {
    console.error("[push] could not notify super-admins:", err);
  }
}
