import type { StaffReminder } from "@/redux/api/deliveriesApi";

export const DEFAULT_STAFF_REMINDER: Required<Omit<StaffReminder, "channels">> & {
  channels: { email: boolean; sms: boolean };
} = {
  enabled: true,
  daysBeforeStart: 3,
  dailyUntilDelivery: true,
  reminderDayOffsets: [3, 2, 1],
  channels: { email: true, sms: true },
};

/** One-line summary, e.g. "Daily from 3 days before delivery · Email + SMS". */
export function describeStaffReminder(reminder?: StaffReminder | null): string {
  const r = { ...DEFAULT_STAFF_REMINDER, ...(reminder || {}) };
  if (!r.enabled) return "Automatic reminders off";

  const channels = [r.channels?.email !== false && "Email", r.channels?.sms !== false && "SMS"]
    .filter(Boolean)
    .join(" + ");

  const days = r.reminderDayOffsets?.length ? r.reminderDayOffsets : DEFAULT_STAFF_REMINDER.reminderDayOffsets;
  const schedule = r.dailyUntilDelivery
    ? `Daily from ${r.daysBeforeStart} day${r.daysBeforeStart === 1 ? "" : "s"} before delivery`
    : `${days.join(", ")} day${days.length === 1 && days[0] === 1 ? "" : "s"} before delivery`;

  return channels ? `${schedule} · ${channels}` : schedule;
}
