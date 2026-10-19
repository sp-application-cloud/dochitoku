import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Db, values } from '../data/db';
import { addDays, parseDate, todayString } from '../domain/logic/dates';
import { isOpenErrand, NotificationType } from '../domain/types';
import { isNotificationEnabled } from '../domain/usecases/settings';

/**
 * 端末内の通知（詳細仕様書 15）。
 * - 期限間近・期限超過・おつかい期限：該当日の9時にまとめて通知するよう予約する
 * - おつかい依頼：登録した時点で通知する
 * Web版では通知は使えない（設定画面にその旨を表示）。
 */
export const notificationsSupported = Platform.OS !== 'web';
const NOTIFY_HOUR = 9;
const CHANNEL = 'reminders';

let initialized = false;
async function init() {
  if (!notificationsSupported || initialized) return;
  initialized = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: '購入予定・おつかいのお知らせ',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!notificationsSupported) return false;
  try {
    await init();
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const r = await Notifications.requestPermissionsAsync();
    return r.granted;
  } catch {
    return false;
  }
}

async function hasPermission() {
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

function at9(date: string): Date {
  const d = parseDate(date);
  d.setHours(NOTIFY_HOUR, 0, 0, 0);
  return d;
}

interface Planned {
  date: Date;
  title: string;
  body: string;
}

/** 通知の予定を計算する（同じ日の通知は1件にまとめる） */
export function planReminders(db: Db, now: number): Planned[] {
  const timing = (t: NotificationType) => Math.max(1, Math.ceil((db.notificationSettings.find((s) => s.type === t)?.timing ?? 24) / 24));
  const byDay = new Map<string, string[]>();
  const add = (day: string, line: string) => {
    if (at9(day).getTime() <= now) return;
    byDay.set(day, [...(byDay.get(day) ?? []), line]);
  };
  const today = todayString(now);
  const planned = values(db.products).filter((p) => p.status === 'PLANNED' && p.dueDate);
  if (isNotificationEnabled(db, 'DUE_SOON')) {
    const days = timing('DUE_SOON');
    planned.forEach((p) => add(addDays(p.dueDate!, -days) < today ? today : addDays(p.dueDate!, -days), `「${p.name}」の購入期限が近づいています`));
  }
  if (isNotificationEnabled(db, 'OVERDUE')) {
    planned.forEach((p) => add(addDays(p.dueDate!, 1), `「${p.name}」の購入期限を過ぎています`));
  }
  if (isNotificationEnabled(db, 'ERRAND_DUE')) {
    const days = timing('ERRAND_DUE');
    values(db.errands)
      .filter((e) => isOpenErrand(e.status) && e.dueDate)
      .forEach((e) => {
        const name = e.productId != null ? db.products[e.productId]?.name ?? 'おつかい' : 'おつかい';
        add(addDays(e.dueDate!, -days), `おつかい「${name}」の期限が近づいています`);
      });
  }
  return Array.from(byDay.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 30)
    .map(([day, lines]) => ({
      date: at9(day),
      title: lines.length === 1 ? 'お買い物のお知らせ' : `お買い物のお知らせ（${lines.length}件）`,
      body: lines.slice(0, 5).join('\n') + (lines.length > 5 ? '\nほか' : ''),
    }));
}

let rescheduleTimer: ReturnType<typeof setTimeout> | null = null;

/** データや設定が変わったら予約し直す */
export function rescheduleReminders(db: Db) {
  if (!notificationsSupported) return;
  if (rescheduleTimer) clearTimeout(rescheduleTimer);
  rescheduleTimer = setTimeout(async () => {
    try {
      await init();
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!(await hasPermission())) return;
      for (const p of planReminders(db, Date.now())) {
        await Notifications.scheduleNotificationAsync({
          content: { title: p.title, body: p.body },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.date, channelId: CHANNEL },
        });
      }
    } catch {
      // 通知の予約に失敗してもアプリの動作には影響させない
    }
  }, 1500);
}

/** おつかい依頼の通知（端末内） */
export async function notifyNewErrand(db: Db, productName: string, assigneeName: string | null) {
  if (!notificationsSupported || !isNotificationEnabled(db, 'ERRAND_NEW')) return;
  try {
    await init();
    if (!(await hasPermission())) return;
    await Notifications.scheduleNotificationAsync({
      content: { title: `新しいおつかい：${productName}`, body: assigneeName ? `担当：${assigneeName}` : '担当者は未定です' },
      trigger: null,
    });
  } catch {
    // 無視
  }
}
