import { getSupabaseClient } from '../lib/supabase';

export const APP_STATE_KEYS = [
  'focus-study-exams-v1',
  'focus-study-tasks-v1',
  'focus-study-weekly-schedule-v1',
  'focus-study-subjects-v1',
  'focus-study-extra-subjects-v1',
  'focus-study-semester-grades-v1',
  'focus-study-sas-estimate-v1',
  'focus-study-active-deck-v1',
  'focus-study-generated-decks-v1',
  'focus-study-quiz-history-v1',
  'focus-study-last-quiz-v1',
  'focus-study-track-v1',
  'focus-study-volume-v1',
  'focus-study-shuffle-v1',
  'focus-study-repeat-v1',
  'focus-study-liked-v1',
  'focus-study-profile-v1',
  'focus-study-show-gpa-v1',
  'focus-study-review-bookmarks-v1',
  'focus-study-bookmarked-quotes-v1',
  'light-study-materials-v1',
] as const;

const appStateKeySet = new Set<string>(APP_STATE_KEYS);
const MIGRATION_STATE_KEY = '__initialized__';
const LEGACY_IMPORT_MARKER = 'focus-study-legacy-import-owner-v1';
const userStorageKey = (userId: string, key: string) => `${key}::${userId}`;

interface RemoteStateRow {
  state_key: string;
  state_value: unknown;
}

export async function initializeUserAppState(userId: string, accountName: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('user_app_state')
    .select('state_key,state_value')
    .eq('user_id', userId);
  if (error) throw error;

  let rows = (data ?? []) as RemoteStateRow[];
  const initialized = rows.some((row) => row.state_key === MIGRATION_STATE_KEY);
  if (!initialized) {
    const records: Array<{ user_id: string; state_key: string; state_value: unknown }> = [];
    const hasImportedLegacyData = window.localStorage.getItem(LEGACY_IMPORT_MARKER) !== null;

    if (rows.length === 0 && !hasImportedLegacyData) {
      for (const key of APP_STATE_KEYS) {
        const rawValue = window.localStorage.getItem(key);
        if (rawValue === null) continue;
        try {
          const value: unknown = JSON.parse(rawValue);
          const stateValue =
            key === 'focus-study-profile-v1' && typeof value === 'object' && value !== null && !Array.isArray(value)
              ? { ...value, name: accountName }
              : value;
          records.push({ user_id: userId, state_key: key, state_value: stateValue });
        } catch (error: unknown) {
          console.error(`Data lokal "${key}" tidak dapat dibaca untuk dipindahkan.`, error);
          throw new Error('Data lokal lama tidak valid. Data tidak diubah; periksa penyimpanan browser.');
        }
      }
    }

    records.push({ user_id: userId, state_key: MIGRATION_STATE_KEY, state_value: true });
    const { error: saveError } = await supabase
      .from('user_app_state')
      .upsert(records, { onConflict: 'user_id,state_key' });
    if (saveError) throw saveError;

    window.localStorage.setItem(LEGACY_IMPORT_MARKER, userId);
    rows = [...rows, ...records.map(({ state_key, state_value }) => ({ state_key, state_value }))];
  }

  for (const key of APP_STATE_KEYS) {
    window.localStorage.removeItem(userStorageKey(userId, key));
  }
  for (const row of rows) {
    if (appStateKeySet.has(row.state_key)) {
      window.localStorage.setItem(userStorageKey(userId, row.state_key), JSON.stringify(row.state_value));
    }
  }
}

const pendingWrites = new Map<string, Promise<void>>();
const scheduledWrites = new Map<
  string,
  { userId: string; key: string; value: unknown; timer: number }
>();

export function scheduleUserAppState(userId: string, key: string, value: unknown): void {
  const writeKey = `${userId}:${key}`;
  const previous = scheduledWrites.get(writeKey);
  if (previous) window.clearTimeout(previous.timer);
  const timer = window.setTimeout(() => {
    scheduledWrites.delete(writeKey);
    void saveUserAppState(userId, key, value).catch(() => undefined);
  }, 250);
  scheduledWrites.set(writeKey, { userId, key, value, timer });
}

export async function saveUserAppState(userId: string, key: string, value: unknown): Promise<void> {
  const writeKey = `${userId}:${key}`;
  const previous = pendingWrites.get(writeKey) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(async () => {
    const { error } = await getSupabaseClient()
      .from('user_app_state')
      .upsert(
        { user_id: userId, state_key: key, state_value: value },
        { onConflict: 'user_id,state_key' },
      );
    if (error) throw error;
  });
  pendingWrites.set(writeKey, next);

  try {
    await next;
  } catch (error: unknown) {
    console.error(`Data "${key}" gagal disinkronkan ke akun.`, error);
    window.dispatchEvent(new CustomEvent('focus-study-sync-error'));
    throw error;
  } finally {
    if (pendingWrites.get(writeKey) === next) pendingWrites.delete(writeKey);
  }
}

export async function flushUserAppState(userId: string): Promise<void> {
  const writes: Promise<void>[] = [];
  for (const [writeKey, scheduled] of scheduledWrites) {
    if (scheduled.userId !== userId) continue;
    window.clearTimeout(scheduled.timer);
    scheduledWrites.delete(writeKey);
    writes.push(saveUserAppState(userId, scheduled.key, scheduled.value));
  }
  for (const [writeKey, write] of pendingWrites) {
    if (writeKey.startsWith(`${userId}:`)) writes.push(write);
  }
  await Promise.all(writes);
}

export function getUserStorageKey(userId: string, key: string): string {
  return userStorageKey(userId, key);
}
