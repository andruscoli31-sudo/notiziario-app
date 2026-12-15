import { useEffect, useState, type ReactNode } from 'react';

/** Casella con aggiornamento ottimistico: lo stato salvato nel database arriva in modo asincrono. */
export function Toggle({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  const [local, setLocal] = useState(checked);
  useEffect(() => setLocal(checked), [checked]);
  return (
    <label className="switch grow">
      <input type="checkbox" checked={local} onChange={(e) => { setLocal(e.target.checked); onChange(e.target.checked); }} />
      <span>{children}</span>
    </label>
  );
}
