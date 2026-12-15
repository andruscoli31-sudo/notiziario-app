import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { db } from '../../data/db';
import { runCleanup } from '../../data/cleanup';
import { MAX_BULLETIN_TIMES, type Animations, type Lang, type Theme } from '../../data/models';
import {
  addCustomSource, addCustomTopic, ensureBulletins, removeSource, removeTopic, resetSampleData,
  setCountryEnabled, setSourceEnabled, setTopicEnabled, updateSettings,
} from '../../data/repo';
import { useLive } from '../../data/useLive';
import { useSettings } from '../../app/providers';
import { validateFeedUrl } from '../../sources/validate';
import { PageTransition } from '../../ui/motion';
import { useToast } from '../../ui/Toast';
import { Toggle } from '../../ui/Toggle';
import { countryName, topicLabel } from '../../ui/format';
import { COUNTRIES } from './countries';
import { api } from '../../sources/api';
import { serverConfigured } from '../../sources/server';
import { syncAll } from '../../data/sync';
import { currentSubscription, disablePush, enablePush, pushSupport, updatePushPrefs } from './push';

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="field">
      <span className="label" id={`l-${label}`}>{label}</span>
      <div className="seg" role="group" aria-labelledby={`l-${label}`}>
        {options.map(([v, text]) => (
          <button key={v} aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>
        ))}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { t } = useTranslation();
  const s = useSettings();
  const toast = useToast();
  const sources = useLive(() => db.sources.toArray(), []);
  const topics = useLive(() => db.topics.orderBy('order').toArray(), []);
  const watch = useLive(() => db.countries.toArray(), []);
  const watchSet = useMemo(() => new Set((watch ?? []).filter((c) => c.enabled).map((c) => c.iso2)), [watch]);
  const [feedUrl, setFeedUrl] = useState('');
  const [feedName, setFeedName] = useState('');
  const [feedErr, setFeedErr] = useState('');
  const [topicName, setTopicName] = useState('');
  const [days, setDays] = useState<string | null>(null);

  const [subscribed, setSubscribed] = useState(false);
  const [pushMsg, setPushMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const support = pushSupport();
  useEffect(() => {
    if (serverConfigured) void currentSubscription().then((x) => setSubscribed(!!x));
  }, []);

  const setTimes = async (times: string[]) => {
    await updateSettings({ bulletinTimes: times });
    await ensureBulletins();
    if (serverConfigured && times.length) void updatePushPrefs(api, times, s.language).catch(() => {});
  };

  const togglePush = async () => {
    setBusy(true);
    setPushMsg('');
    try {
      if (subscribed) {
        await disablePush(api);
        setSubscribed(false);
        return;
      }
      const r = await enablePush(api, s.bulletinTimes, s.language);
      setSubscribed(r === 'ok');
      if (r !== 'ok') setPushMsg(t(`settings.push.${r}`));
    } finally {
      setBusy(false);
    }
  };

  const onAddSource = async (e: FormEvent) => {
    e.preventDefault();
    const res = validateFeedUrl(feedUrl, (sources ?? []).map((x) => x.feedUrl));
    if (!res.ok) return setFeedErr(t(`settings.validation.${res.error}`));
    await addCustomSource(feedName.trim() || res.name, res.url, s.language);
    setFeedUrl(''); setFeedName(''); setFeedErr('');
    toast(t('settings.sourceAdded'));
  };

  const commitDays = async () => {
    if (days === null) return;
    const n = parseInt(days, 10);
    if (n >= 1) await updateSettings({ retentionDays: n });
    setDays(null);
  };

  return (
    <PageTransition className="page">
      <h1>{t('settings.title')}</h1>

      <section className="section" aria-labelledby="h-look">
        <h2 id="h-look">{t('settings.appearance')}</h2>
        <Segmented<Theme> label={t('settings.theme')} value={s.theme} onChange={(theme) => void updateSettings({ theme })}
          options={[['auto', t('settings.themeAuto')], ['light', t('settings.themeLight')], ['dark', t('settings.themeDark')]]} />
        <Segmented<Animations> label={t('settings.animations')} value={s.animations} onChange={(animations) => void updateSettings({ animations })}
          options={[['calm', t('settings.animCalm')], ['lively', t('settings.animLively')]]} />
        <Segmented<Lang> label={t('settings.language')} value={s.language} onChange={(language) => void updateSettings({ language })}
          options={[['it', 'Italiano'], ['en', 'English']]} />
      </section>

      <section className="section" aria-labelledby="h-bul">
        <h2 id="h-bul">{t('settings.bulletinTimes')}</h2>
        <p className="muted">{t('settings.bulletinTimesHint')}</p>
        <ul className="list">
          {s.bulletinTimes.map((time, i) => (
            <li key={time}>
              <label className="grow" htmlFor={`bt-${i}`}>{t('settings.timeLabel', { n: i + 1 })}</label>
              <input id={`bt-${i}`} type="time" value={time}
                onChange={(e) => e.target.value && void setTimes(s.bulletinTimes.map((x, j) => (j === i ? e.target.value : x)))} />
              <button className="btn small" aria-label={t('settings.removeTime', { time })} onClick={() => void setTimes(s.bulletinTimes.filter((_, j) => j !== i))}>✕</button>
            </li>
          ))}
        </ul>
        {s.bulletinTimes.length < MAX_BULLETIN_TIMES && (
          <button className="btn" style={{ marginTop: 8 }} onClick={() => {
            const free = ['07:00', '13:00', '19:00', '09:00', '16:00', '21:00'].find((x) => !s.bulletinTimes.includes(x))!;
            void setTimes([...s.bulletinTimes, free]);
          }}>{t('settings.addTime')}</button>
        )}
      </section>

      {serverConfigured && (
        <section className="section" aria-labelledby="h-push">
          <h2 id="h-push">{t('settings.push.title')}</h2>
          <p className="muted">{t('settings.push.explain')}</p>
          {support === 'needs-install' && <p role="note">{t('settings.push.needsInstall')}</p>}
          {support === 'unsupported' && <p role="note">{t('settings.push.unsupported')}</p>}
          {support === 'ok' && (
            <button className="btn" aria-pressed={subscribed} disabled={busy} onClick={() => void togglePush()}>
              {subscribed ? t('settings.push.disable') : t('settings.push.enable')}
            </button>
          )}
          <div className="err" role="alert">{pushMsg}</div>
          <div className="chips" style={{ marginTop: 8 }}>
            <button className="btn small" onClick={async () => { const r = await syncAll(db, api); toast(r.ok ? t('settings.push.synced', { articles: r.articles, bulletins: r.bulletins }) : t('settings.push.syncFailed')); }}>
              {t('settings.push.syncNow')}
            </button>
            {s.lastSyncAt && <span className="muted">{t('settings.push.lastSync', { when: new Intl.DateTimeFormat(s.language, { dateStyle: 'short', timeStyle: 'short' }).format(s.lastSyncAt) })}</span>}
          </div>
        </section>
      )}

      <section className="section" aria-labelledby="h-ret">
        <h2 id="h-ret">{t('settings.retention')}</h2>
        <div className="field">
          <label htmlFor="ret">{t('settings.retentionDays')}</label>
          <input id="ret" type="number" inputMode="numeric" min={1} max={365} value={days ?? s.retentionDays} style={{ width: 120 }}
            onChange={(e) => setDays(e.target.value)} onBlur={() => void commitDays()} onKeyDown={(e) => e.key === 'Enter' && void commitDays()} />
          <span className="muted">{t('settings.retentionHint')}</span>
        </div>
        <div className="chips">
          <button className="btn" onClick={async () => {
            await commitDays();
            const r = await runCleanup(db, (await db.settings.get('main'))!.retentionDays);
            toast(t('settings.cleaned', { articles: r.articles, bulletins: r.bulletins }));
          }}>{t('settings.cleanNow')}</button>
          {!serverConfigured && <button className="btn" onClick={async () => { await resetSampleData(); await ensureBulletins(); toast(t('settings.resetDone')); }}>{t('settings.resetSample')}</button>}
        </div>
        <p className="muted">{t(serverConfigured ? 'settings.dataLocalServer' : 'settings.dataLocal')}</p>
      </section>

      <section className="section" aria-labelledby="h-src">
        <h2 id="h-src">{t('settings.sources')}</h2>
        <p className="muted">{t('settings.sourcesHint')}</p>
        <ul className="list">
          {sources?.map((src) => (
            <li key={src.id}>
              <Toggle checked={src.enabled} onChange={(v) => void setSourceEnabled(src.id, v)}>
                {src.name}
                <small>{src.excludedReason ? t(`settings.excluded_${src.excludedReason}`) : src.feedUrl}</small>
              </Toggle>
              {!src.builtin && <button className="btn small" aria-label={`${t('common.remove')} ${src.name}`} onClick={() => void removeSource(src.id)}>✕</button>}
            </li>
          ))}
        </ul>
        <form onSubmit={onAddSource} className="stack" style={{ marginTop: 12 }} noValidate>
          <h3 style={{ margin: 0 }}>{t('settings.customSource')}</h3>
          <input type="text" value={feedName} onChange={(e) => setFeedName(e.target.value)} placeholder={t('settings.customSourceName')} aria-label={t('settings.customSourceName')} style={{ width: '100%' }} />
          <input type="url" value={feedUrl} onChange={(e) => { setFeedUrl(e.target.value); setFeedErr(''); }} placeholder={t('settings.customSourceUrl')}
            aria-label={t('settings.customSource')} aria-invalid={!!feedErr} aria-describedby="feed-err" style={{ width: '100%' }} />
          <div id="feed-err" className="err" role="alert">{feedErr}</div>
          <button className="btn" type="submit">{t('common.add')}</button>
          <div className="muted" style={{ fontSize: '0.85rem' }}>{t(serverConfigured ? 'settings.customSourceNoteServer' : 'settings.customSourceNote')}</div>
        </form>
      </section>

      <section className="section" aria-labelledby="h-top">
        <h2 id="h-top">{t('settings.topics')}</h2>
        <ul className="list">
          {topics?.map((tp) => (
            <li key={tp.id}>
              <Toggle checked={tp.enabled} onChange={(v) => void setTopicEnabled(tp.id, v)}>{topicLabel(tp, t)}</Toggle>
              {!tp.builtin && <button className="btn small" aria-label={`${t('common.remove')} ${tp.name}`} onClick={() => void removeTopic(tp.id)}>✕</button>}
            </li>
          ))}
        </ul>
        <form className="chips" style={{ marginTop: 12 }} onSubmit={async (e) => { e.preventDefault(); if (await addCustomTopic(topicName)) setTopicName(''); }}>
          <input type="text" value={topicName} onChange={(e) => setTopicName(e.target.value)} placeholder={t('settings.addTopic')} aria-label={t('settings.addTopic')} style={{ flex: 1, minWidth: 160 }} />
          <button className="btn" type="submit">{t('common.add')}</button>
        </form>
      </section>

      <section className="section" aria-labelledby="h-cty">
        <h2 id="h-cty">{t('settings.countries')}</h2>
        <p className="muted">{t('settings.countriesHint')}</p>
        <div className="chips">
          {COUNTRIES.map((c) => (
            <button key={c} className="chip" aria-pressed={watchSet.has(c)} onClick={() => void setCountryEnabled(c, !watchSet.has(c))}>
              {countryName(c, s.language)}
            </button>
          ))}
        </div>
      </section>
    </PageTransition>
  );
}
