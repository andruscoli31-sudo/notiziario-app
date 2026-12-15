import { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { db } from '../../data/db';
import { useLive } from '../../data/useLive';
import { useSettings } from '../../app/providers';
import { PageTransition } from '../../ui/motion';
import { formatDate } from '../../ui/format';
import type { Bulletin } from '../../data/models';
import { api } from '../../sources/api';
import { serverConfigured } from '../../sources/server';
import { syncAll } from '../../data/sync';

export default function Bulletins() {
  const { t } = useTranslation();
  const { language } = useSettings();
  const bulletins = useLive(() => db.bulletins.orderBy('createdAt').reverse().toArray(), []);
  const existing = useLive(async () => new Set(await db.articles.toCollection().primaryKeys()), []);
  const [params] = useSearchParams();
  const openId = params.get('open');
  // Aperta da una notifica: aggiorna dal server (se configurato) e mette in evidenza quel bollettino.
  useEffect(() => {
    if (openId && serverConfigured) void syncAll(db, api);
  }, [openId]);
  const all = bulletins ?? [];
  const highlighted = openId ? all.find((b) => b.id === openId) : undefined;
  const latest = highlighted ?? all[0];
  const archive = all.filter((b) => b !== latest);

  const byDay = useMemo(() => {
    const groups = new Map<string, Bulletin[]>();
    for (const b of archive) {
      const k = new Intl.DateTimeFormat(language, { weekday: 'long', day: 'numeric', month: 'long' }).format(b.createdAt);
      groups.set(k, [...(groups.get(k) ?? []), b]);
    }
    return [...groups.entries()];
  }, [archive, language]);

  const body = (b: Bulletin) => (
    <ol aria-label={t('bulletins.items')}>
      {b.headlines.map((h) =>
        existing?.has(h.id) ? (
          <li key={h.id}><Link to={`/article/${h.id}`}>{h.title}</Link></li>
        ) : (
          <li key={h.id} className="muted">{h.title} ({t('bulletins.gone')})</li>
        ),
      )}
    </ol>
  );

  return (
    <PageTransition className="page">
      <h1>{t('bulletins.title')}</h1>
      {bulletins && bulletins.length === 0 && <p className="empty">{t('bulletins.empty')}</p>}
      {latest && (
        <section aria-labelledby="latest-h">
          <h2 id="latest-h" className="muted" style={{ fontSize: '0.9rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{highlighted ? t('bulletins.opened') : t('bulletins.latest')}</h2>
          <div className="bulletin" data-testid="latest-bulletin">
            <h3>{formatDate(latest.createdAt, language)} · {t('bulletins.at', { slot: latest.slot })}</h3>
            {body(latest)}
            <p className="muted" style={{ fontSize: '0.8rem', marginBottom: 0 }}>{t('bulletins.criteria')}</p>
          </div>
        </section>
      )}
      {archive.length > 0 && (
        <section aria-labelledby="archive-h">
          <h2 id="archive-h" className="muted" style={{ fontSize: '0.9rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{t('bulletins.archive')}</h2>
          {byDay.map(([day, list]) => (
            <div key={day}>
              <h3 style={{ margin: '16px 0 0', textTransform: 'capitalize' }}>{day}</h3>
              {list.map((b) => (
                <details className="bulletin" key={b.id}>
                  <summary>{t('bulletins.at', { slot: b.slot })}</summary>
                  {body(b)}
                </details>
              ))}
            </div>
          ))}
        </section>
      )}
    </PageTransition>
  );
}
