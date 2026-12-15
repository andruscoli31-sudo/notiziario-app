import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';

/** Osserva una query IndexedDB e si aggiorna a ogni modifica. */
export function useLive<T>(query: () => Promise<T>, deps: unknown[] = [], initial?: T): T | undefined {
  const [value, setValue] = useState<T | undefined>(initial);
  useEffect(() => {
    const sub = liveQuery(query).subscribe({ next: setValue, error: (e) => console.warn('liveQuery', e) });
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}
