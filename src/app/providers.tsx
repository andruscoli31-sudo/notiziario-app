import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getSettings } from '../data/repo';
import { useLive } from '../data/useLive';
import { DEFAULT_SETTINGS, type Settings } from '../data/models';
import type { Area } from '../data/queries';
import { setLanguage } from '../i18n';
import { MotionProvider } from '../ui/motion';
import { ToastProvider } from '../ui/Toast';

const SettingsCtx = createContext<Settings>(DEFAULT_SETTINGS);
export const useSettings = () => useContext(SettingsCtx);

interface AreaState {
  area: Area | null;
  setArea: (a: Area | null) => void;
  myCountries: boolean;
  setMyCountries: (v: boolean) => void;
}
const AreaCtx = createContext<AreaState>({ area: null, setArea: () => {}, myCountries: false, setMyCountries: () => {} });
export const useAreaFilter = () => useContext(AreaCtx);

export function Providers({ children }: { children: ReactNode }) {
  const settings = useLive(() => getSettings(), [], DEFAULT_SETTINGS) ?? DEFAULT_SETTINGS;
  const [area, setArea] = useState<Area | null>(null);
  const [myCountries, setMyCountries] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    setLanguage(settings.language);
  }, [settings.theme, settings.language]);

  return (
    <SettingsCtx.Provider value={settings}>
      <AreaCtx.Provider value={{ area, setArea, myCountries, setMyCountries }}>
        <MotionProvider mode={settings.animations}>
          <ToastProvider>{children}</ToastProvider>
        </MotionProvider>
      </AreaCtx.Provider>
    </SettingsCtx.Provider>
  );
}
