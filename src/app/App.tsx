import { lazy, Suspense, useEffect, useState } from 'react';
import { HashRouter, NavLink, Outlet, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { bootstrap, startDailyMaintenance } from '../data/repo';
import { Icon, type IconName } from '../ui/Icon';
import { Providers } from './providers';
import Feed from '../features/feed/Feed';
import Reader from '../features/reader/Reader';
import Sections from '../features/sections/Sections';
import Saved from '../features/saved/Saved';

const MapView = lazy(() => import('../features/map/MapView'));
const Bulletins = lazy(() => import('../features/bulletins/Bulletins'));
const SettingsPage = lazy(() => import('../features/settings/SettingsPage'));

const TABS: { to: string; icon: IconName; key: string }[] = [
  { to: '/', icon: 'feed', key: 'nav.feed' },
  { to: '/sections', icon: 'sections', key: 'nav.sections' },
  { to: '/map', icon: 'map', key: 'nav.map' },
  { to: '/saved', icon: 'saved', key: 'nav.saved' },
  { to: '/bulletins', icon: 'bulletins', key: 'nav.bulletins' },
  { to: '/settings', icon: 'settings', key: 'nav.settings' },
];

function Layout() {
  const { t } = useTranslation();
  return (
    <div className="app">
      <a className="skip" href="#main">Skip</a>
      <main id="main" className="main" tabIndex={-1}>
        <Suspense fallback={<p className="empty">{t('app.loading')}</p>}>
          <Outlet />
        </Suspense>
      </main>
      <nav className="tabbar" aria-label={t('nav.main')}>
        {TABS.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end className="tab">
            <Icon name={tab.icon} />
            <span>{t(tab.key)}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let stop = () => {};
    bootstrap()
      .catch((e) => console.error('bootstrap', e))
      .finally(() => {
        setReady(true);
        stop = startDailyMaintenance();
      });
    return () => stop();
  }, []);
  if (!ready) return null;
  return (
    <Providers>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Feed />} />
            <Route path="sections" element={<Sections />} />
            <Route path="map" element={<MapView />} />
            <Route path="saved" element={<Saved />} />
            <Route path="bulletins" element={<Bulletins />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="article/:id" element={<Reader />} />
        </Routes>
      </HashRouter>
    </Providers>
  );
}
