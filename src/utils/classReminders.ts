import { getScheduledActionGroupsForDate } from '../engine/attendance';
import type { AttendlyData, ScheduledActionGroup } from '../types/attendly';
import { formatTime12h, getTodayISO } from './dates';

const NOTIFIED_KEY = 'attendly_class_notified_v1';
const ANDROID_CHANNEL_ID = 'attendly_class_reminders';

export interface ActiveClassPrompt {
  group: ScheduledActionGroup;
  date: string;
  startedAt: string;
  delayMinutes: number;
}

interface CapLocalNotifPlugin {
  createChannel?: (channel: {
    id: string;
    name: string;
    description?: string;
    importance?: number;
    visibility?: number;
    vibration?: boolean;
  }) => Promise<void>;
  checkPermissions?: () => Promise<{ display?: string }>;
  requestPermissions?: () => Promise<{ display?: string }>;
  getPending?: () => Promise<{ notifications: { id: number }[] }>;
  cancel?: (opts: { notifications: { id: number }[] }) => Promise<void>;
  schedule?: (opts: {
    notifications: Array<{
      id: number;
      title: string;
      body: string;
      channelId?: string;
      schedule?: {
        at?: Date;
        on?: { weekday: number; hour: number; minute: number };
        repeats?: boolean;
        allowWhileIdle?: boolean;
      };
    }>;
  }) => Promise<void>;
}

function getNativeNotifPlugin(): CapLocalNotifPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: { LocalNotifications?: CapLocalNotifPlugin };
    };
  }).Capacitor;
  const plugin = cap?.Plugins?.LocalNotifications;
  if (!plugin || typeof plugin.schedule !== 'function') return null;
  return plugin;
}

async function ensureAndroidChannel(plugin: CapLocalNotifPlugin): Promise<void> {
  if (typeof plugin.createChannel !== 'function') return;
  try {
    await plugin.createChannel({
      id: ANDROID_CHANNEL_ID,
      name: 'Class Attendance Reminders',
      description: 'Reminders to mark attendance after each class starts',
      importance: 4,
      visibility: 1,
      vibration: true,
    });
  } catch {
    // Ignore channel errors on older Android versions
  }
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

/**
 * Requests notification permission natively on Android (Capacitor LocalNotifications)
 * or via the Web Notification API in browsers.
 */
export async function requestNotificationAccess(): Promise<{
  granted: boolean;
  isNative: boolean;
  reason?: string;
}> {
  const nativePlugin = getNativeNotifPlugin();
  if (nativePlugin) {
    try {
      await ensureAndroidChannel(nativePlugin);
      const perm = nativePlugin.requestPermissions
        ? await nativePlugin.requestPermissions()
        : { display: 'granted' };
      const granted = perm?.display === 'granted';
      return {
        granted,
        isNative: true,
        reason: granted
          ? undefined
          : 'Allow notifications in Phone Settings → Apps → Attendly',
      };
    } catch {
      return {
        granted: false,
        isNative: true,
        reason: 'Could not request Android notification permission',
      };
    }
  }

  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return {
      granted: false,
      isNative: false,
      reason: 'Notifications are not supported in this browser',
    };
  }

  if (Notification.permission === 'denied') {
    return {
      granted: false,
      isNative: false,
      reason: 'Blocked in browser site settings — allow Notifications for this site',
    };
  }

  try {
    const perm = await Notification.requestPermission();
    return {
      granted: perm === 'granted',
      isNative: false,
      reason:
        perm === 'granted'
          ? undefined
          : 'Allow notifications in browser site settings to receive alerts',
    };
  } catch {
    return {
      granted: false,
      isNative: false,
      reason: 'Allow notifications in browser site settings',
    };
  }
}

export async function sendBrowserNotification(
  title: string,
  body: string
): Promise<boolean> {
  // Prefer native Android LocalNotifications inside the APK
  const nativePlugin = getNativeNotifPlugin();
  if (nativePlugin && typeof nativePlugin.schedule === 'function') {
    try {
      await ensureAndroidChannel(nativePlugin);
      const perm = nativePlugin.checkPermissions
        ? await nativePlugin.checkPermissions()
        : { display: 'granted' };
      if (perm?.display !== 'granted') {
        const req = nativePlugin.requestPermissions
          ? await nativePlugin.requestPermissions()
          : { display: 'granted' };
        if (req?.display !== 'granted') return false;
      }
      await nativePlugin.schedule({
        notifications: [
          {
            id: Math.floor(Date.now() % 100000) + 5000,
            title,
            body,
            channelId: ANDROID_CHANNEL_ID,
            schedule: {
              at: new Date(Date.now() + 1200),
              allowWhileIdle: true,
            },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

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
    if (group.existingEvent) continue;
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
 * Schedules exact weekly repeating reminders on Android (Capacitor LocalNotifications)
 * at (startTime + delayMinutes) for all active college days so alerts arrive even when closed.
 */
export async function syncNativeClassReminders(data: AttendlyData): Promise<void> {
  const plugin = getNativeNotifPlugin();
  if (!plugin || typeof plugin.schedule !== 'function') return;

  try {
    await ensureAndroidChannel(plugin);
    const enabled = data.settings.reminders.classStartReminder ?? true;
    const pending = plugin.getPending ? await plugin.getPending() : { notifications: [] };
    if (pending.notifications.length > 0 && plugin.cancel) {
      await plugin.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    }
    if (!enabled) return;

    const perm = plugin.checkPermissions
      ? await plugin.checkPermissions()
      : { display: 'granted' };
    if (perm?.display !== 'granted') {
      const req = plugin.requestPermissions
        ? await plugin.requestPermissions()
        : { display: 'granted' };
      if (req?.display !== 'granted') return;
    }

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
        const capWeekday = slot.dayOfWeek + 1; // Capacitor: 1=Sun, 2=Mon..7=Sat
        return {
          id: 1000 + idx,
          title: `Mark Attendance · ${subject.name}`,
          body: `Class started ${delay} min ago. Tap to log Present or Absent.`,
          channelId: ANDROID_CHANNEL_ID,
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
