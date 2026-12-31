import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react';

export function useDeviceState<T>(key: string, initial: () => T, read: (raw: string) => T) {
  const [value, setValue] = useState(initial);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const alive = useRef(true);
  const changed = useRef(false);
  const writes = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  const lastSaved = useRef<T | undefined>(undefined);

  useEffect(() => {
    alive.current = true;
    AsyncStorage.getItem(key).then(raw => {
      if (alive.current && raw !== null && !changed.current) setValue(read(raw));
    }).catch(() => {
      if (alive.current) setError('Saved data could not be loaded. Changes will replace it only when you edit or save.');
    }).finally(() => { if (alive.current) setReady(true); });
    return () => { alive.current = false; };
  }, [key, read]);

  const save = useCallback((next: T) => {
    pending.current++;
    setSaving(true);
    const operation = writes.current.then(() => AsyncStorage.setItem(key, JSON.stringify(next)));
    writes.current = operation.catch(() => {});
    return operation.then(() => {
      lastSaved.current = next;
      if (alive.current) setError('');
    }, () => {
      if (alive.current) setError('Could not save on this device. Keep the app open and try again.');
      throw new Error('Device storage is unavailable.');
    }).finally(() => {
      pending.current--;
      if (alive.current) setSaving(pending.current > 0);
    });
  }, [key]);

  useEffect(() => {
    if (ready && changed.current && lastSaved.current !== value) void save(value).catch(() => { /* The storage error is displayed by the caller. */ });
  }, [value, ready, save]);

  function update(next: SetStateAction<T>) {
    changed.current = true;
    setValue(next);
  }

  async function restore(next: T) {
    await save(next);
    changed.current = true;
    setValue(next);
  }

  return { value, update, ready, error, saving, save, restore };
}
