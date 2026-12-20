import { getScheduledActionGroupsForDate } from '../engine/attendance';
import type { AttendlyData, ScheduledActionGroup } from '../types/attendly';
import { formatTime12h, getTodayISO } from './dates';

const NOTIFIED_KEY = 'attendly_class_notified_v1';

export interface ActiveClassPrompt {
  group: ScheduledActionGroup;
  date: string;
  startedAt: string;
  delayMinutes: number;
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function loadNotifiedSet(): Record<string, true> {
  try {
    const raw = window.localStorage.getItem(NOTIFIED_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, true>;
  } catch {
    return {};
  }
}

function markSlotNotified(key: string): void {
  try {
    const map = loadNotifiedSet();
    map[key] = true;
    // Keep only recent 60 entries
    const keys = Object.keys(map);
    if (keys.length > 60) {
      for (const old of keys.slice(0, keys.length - 60)) {
        delete map[old];
      }
    }
    window.localStorage.setItem(NOTIFIED_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export async function sendBrowserNotification(
  title: string,
  body: string
): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return false;
  }
  if (Notification.permission !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          tag: `attendly-${Date.now()}`,
        });
        return true;
      }
    }
    new Notification(title, {
      body,
      icon: '/icon-192.png',
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks if any scheduled class on an active college day (e.g. Mon–Fri)
 * started >= `delayMinutes` ago (within a 90-minute window) and is still unmarked.
 */
export function findDueClassPrompt(data: AttendlyData): ActiveClassPrompt | null {
  const enabled = data.settings.reminders.classStartReminder ?? true;
  if (!enabled) return null;

  const now = new Date();
  const dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat

  // Respect college working days (default Mon–Fri, skipping Sat/Sun)
  if (!data.profile.regularDays.includes(dayOfWeek as 0 | 1 | 2 | 3 | 4 | 5 | 6)) {
    return null;
  }

  const delayMinutes = data.settings.reminders.classStartDelayMinutes ?? 5;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const todayIso = getTodayISO();

  const groups = getScheduledActionGroupsForDate(
    todayIso,
    data.subjects,
    data.timetable,
    data.events
  );

  for (const group of groups) {
    if (group.existingEvent) continue; // Already marked!
    const firstSlot = group.slots[0];
    if (!firstSlot) continue;

    const startMin = parseMinutes(firstSlot.startTime);
    const triggerMin = startMin + delayMinutes;
    const endMin = Math.max(parseMinutes(firstSlot.endTime) + 15, triggerMin + 60);

    if (nowMinutes >= triggerMin && nowMinutes <= endMin) {
      return {
        group,
        date: todayIso,
        startedAt: firstSlot.startTime,
        delayMinutes,
      };
    }
  }

  return null;
}

/**
 * Fires a one-time OS/browser notification for any due unmarked class.
 */
export async function checkAndFireClassNotification(
  data: AttendlyData
): Promise<ActiveClassPrompt | null> {
  const due = findDueClassPrompt(data);
  if (!due) return null;

  const slotKey = `${due.date}:${due.group.groupKey}`;
  const notified = loadNotifiedSet();

  if (!notified[slotKey]) {
    markSlotNotified(slotKey);
    const timeStr = formatTime12h(due.startedAt);
    await sendBrowserNotification(
      `Mark Attendance · ${due.group.subject.name}`,
      `Class started at ${timeStr}. Tap to mark Present or Absent.`
    );
  }

  return due;
}

/**
 * Optional Android Capacitor LocalNotifications sync:
 * If @capacitor/local-notifications is installed in the Android APK build,
 * schedules exact weekly repeating Mon–Fri reminders at (startTime + delayMinutes)
 * so notifications arrive even when the app is completely closed.
 */
interface CapLocalNotifPlugin {
  requestPermissions?: () => Promise<{ display?: string }>;
  getPending?: () => Promise<{ notifications: { id: number }[] }>;
  cancel?: (opts: { notifications: { id: number }[] }) => Promise<void>;
  schedule?: (opts: {
    notifications: Array<{
      id: number;
      title: string;
      body: string;
      schedule: {
        on: { weekday: number; hour: number; minute: number };
        repeats: boolean;
        allowWhileIdle?: boolean;
      };
    }>;
  }) => Promise<void>;
}

export async function syncNativeClassReminders(data: AttendlyData): Promise<void> {
  if (typeof window === 'undefined') return;
  const cap = (window as unknown as {
    Capacitor?: { Plugins?: { LocalNotifications?: CapLocalNotifPlugin } };
  }).Capacitor;
  const plugin = cap?.Plugins?.LocalNotifications;
  if (!plugin || typeof plugin.schedule !== 'function') return;

  try {
    const enabled = data.settings.reminders.classStartReminder ?? true;
    const pending = plugin.getPending ? await plugin.getPending() : { notifications: [] };
    if (pending.notifications.length > 0 && plugin.cancel) {
      await plugin.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    }
    if (!enabled) return;

    const perm = plugin.requestPermissions
      ? await plugin.requestPermissions()
      : { display: 'granted' };
    if (perm?.display !== 'granted') return;

    const delay = data.settings.reminders.classStartDelayMinutes ?? 5;
    const subjectMap = new Map(data.subjects.map((s) => [s.id, s]));

    const notifications = data.timetable
      .filter((slot) => data.profile.regularDays.includes(slot.dayOfWeek))
      .map((slot, idx) => {
        const subject = subjectMap.get(slot.subjectId);
        if (!subject) return null;
        const totalMin = parseMinutes(slot.startTime) + delay;
        const hour = Math.floor(totalMin / 60) % 24;
        const minute = totalMin % 60;
        // Capacitor weekday: 1 = Sun, 2 = Mon ... 7 = Sat
        const capWeekday = slot.dayOfWeek + 1;
        return {
          id: 1000 + idx,
          title: `Mark Attendance · ${subject.name}`,
          body: `Class started ${delay} min ago. Tap to log Present or Absent.`,
          schedule: {
            on: { weekday: capWeekday, hour, minute },
            repeats: true,
            allowWhileIdle: true,
          },
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (notifications.length > 0) {
      await plugin.schedule({ notifications });
    }
  } catch {
    // Fail gracefully if native plugin is unavailable
  }
}
