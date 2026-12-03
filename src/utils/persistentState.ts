import { useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { getUserStorageKey, scheduleUserAppState } from './userAppState';

export function usePersistentState<T>(
  key: string,
  initialValue: T,
  userId?: string,
): [T, Dispatch<SetStateAction<T>>] {
  const storageKey = userId ? getUserStorageKey(userId, key) : key;
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      return saved === null ? initialValue : (JSON.parse(saved) as T);
    } catch (error) {
      console.warn(`Tidak dapat memuat data "${storageKey}" dari penyimpanan lokal.`, error);
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(value));
    } catch (error) {
      console.error(`Tidak dapat menyimpan data "${storageKey}" ke penyimpanan lokal.`, error);
    }
    if (userId) {
      scheduleUserAppState(userId, key, value);
    }
  }, [key, storageKey, userId, value]);

  return [value, setValue];
}
