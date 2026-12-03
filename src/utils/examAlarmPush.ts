import type { ExamItem } from '../types';
import { apiFetch, resolveApiUrl } from './apiFetch';
import { getExamStartTimestamp } from './examScheduleTime';

interface PushConfig {
  enabled: boolean;
  publicKey: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function getResponseError(response: Response): Promise<string> {
  const body: unknown = await response.json();
  return isRecord(body) && typeof body.error === 'string'
    ? body.error
    : `Permintaan alarm gagal (HTTP ${response.status}).`;
}

async function getPushConfig(): Promise<PushConfig> {
  const response = await fetch(resolveApiUrl('/api/push/config'));
  if (!response.ok) throw new Error(await getResponseError(response));

  const body: unknown = await response.json();
  if (!isRecord(body) || typeof body.enabled !== 'boolean') {
    throw new Error('Konfigurasi alarm dari server tidak valid.');
  }

  return {
    enabled: body.enabled,
    publicKey: typeof body.publicKey === 'string' ? body.publicKey : null,
  };
}

function decodeVapidPublicKey(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  const binary = window.atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export async function enableExamAlarmPush(): Promise<void> {
  if (!window.isSecureContext) {
    throw new Error('Notifikasi alarm memerlukan koneksi HTTPS yang aman.');
  }
  if (
    typeof Notification === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    throw new Error('Browser ini belum mendukung notifikasi push untuk alarm.');
  }

  const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isInstalled = window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  if (isAppleMobile && !isInstalled) {
    throw new Error('Di iPhone/iPad, tambahkan Light ke Layar Utama lalu buka dari ikonnya.');
  }

  const permissionRequest =
    Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (permissionRequest !== 'granted') {
    throw new Error('Izin notifikasi belum diberikan. Alarm tidak diaktifkan.');
  }

  const config = await getPushConfig();
  if (!config.enabled || !config.publicKey) {
    throw new Error('Layanan alarm push belum dikonfigurasi di server.');
  }

  const registration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, {
    scope: import.meta.env.BASE_URL,
  });
  await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: decodeVapidPublicKey(config.publicKey),
    });
  }

  const response = await apiFetch('/api/push/subscriptions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(subscription.toJSON()),
  });
  if (!response.ok) throw new Error(await getResponseError(response));
}

export async function syncExamAlarmSchedule(exams: ExamItem[]): Promise<void> {
  const config = await getPushConfig();
  if (!config.enabled) return;

  const statusResponse = await apiFetch('/api/push/status');
  if (!statusResponse.ok) throw new Error(await getResponseError(statusResponse));
  const status: unknown = await statusResponse.json();
  if (!isRecord(status) || status.subscribed !== true) return;

  const now = Date.now();
  const alarms = exams.flatMap((exam) => {
    if (!exam.alarmEnabled) return [];
    const startsAt = getExamStartTimestamp(exam);
    if (startsAt === null || startsAt <= now) return [];
    return [{
      examId: exam.id,
      title: exam.title,
      room: exam.room,
      startsAt: new Date(startsAt).toISOString(),
    }];
  });

  const response = await apiFetch('/api/exam-alarms/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ alarms }),
  });
  if (!response.ok) throw new Error(await getResponseError(response));
}
