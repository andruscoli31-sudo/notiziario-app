import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { db } from '../../data/db';
import { inArea, queryVisible } from '../../data/queries';
import { useLive } from '../../data/useLive';
import { useAreaFilter, useSettings } from '../../app/providers';
import { useArticleActions } from '../../ui/useArticleActions';
import { Icon } from '../../ui/Icon';
import { serverConfigured } from '../../sources/server';
import { assetUrl, formatDate, topicLabel } from '../../ui/format';
import { m } from '../../ui/motion';
import type { Article, Source, Topic } from '../../data/models';

export default function Feed() {
  const { t } = useTranslation();
  const settings = useSettings();
  const { area, setArea, myCountries, setMyCountries } = useAreaFilter();
  const articles = useLive(() => queryVisible(), []);
  const sources = useLive(() => db.sources.toArray(), []);
  const topics = useLive(() => db.topics.toArray(), []);
  const watch = useLive(() => db.countries.toArray(), []);

  const sourceMap = useMemo(() => new Map((sources ?? []).map((s) => [s.id, s])), [sources]);
  const topicMap = useMemo(() => new Map((topics ?? []).map((x) => [x.id, x])), [topics]);
  const watchSet = useMemo(() => new Set((watch ?? []).filter((c) => c.enabled).map((c) => c.iso2)), [watch]);

  const list = useMemo(
    () =>
      (articles ?? []).filter((a) => inArea(a, area) && (!myCountries || a.countries.some((c) => watchSet.has(c)))),
    [articles, area, myCountries, watchSet],
  );

  const areaLabel = area ? (area.labelKey ? t(area.labelKey) : (area.label ?? t('map.customArea'))) : '';

  return (
    <div className="feed" role="feed" aria-label={t('feed.scroll')} tabIndex={0}>
      <div className="feed-top">
        {area && (
          <button className="chip" onClick={() => setArea(null)} aria-label={`${t('feed.clearArea')}: ${areaLabel}`}>
            {t('feed.area')}: {areaLabel} ✕
          </button>
        )}
        {watchSet.size > 0 && (
          <button className="chip" aria-pressed={myCountries} onClick={() => setMyCountries(!myCountries)} title={t('feed.myCountriesHint')}>
            {t('feed.myCountries')}
          </button>
        )}
        {!serverConfigured && <span className="chip" style={{ marginLeft: 'auto', pointerEvents: 'none' }}>{t('app.sample')}</span>}
      </div>
      {articles && list.length === 0 && <p className="empty">{t('feed.empty')}</p>}
      {list.map((a, i) => (
        <Card key={a.id} article={a} source={sourceMap.get(a.sourceId)} topics={a.topics.map((id) => topicMap.get(id)).filter(Boolean) as Topic[]} lang={settings.language} eager={i < 2} />
      ))}
    </div>
  );
}

function Card({ article: a, source, topics, lang, eager }: { article: Article; source?: Source; topics: Topic[]; lang: 'it' | 'en'; eager: boolean }) {
  const { t } = useTranslation();
  const { toggleSave, share } = useArticleActions();
  return (
    <m.article className="card" aria-labelledby={`t-${a.id}`} initial={{ opacity: 0.6 }} whileInView={{ opacity: 1 }} viewport={{ amount: 0.6 }}>
      {a.imageUrl && <img src={assetUrl(a.imageUrl)} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" />}
      <div className="card-body">
        <div>
          {topics.map((tp) => (
            <span className="tag" key={tp.id}>{topicLabel(tp, t)}</span>
          ))}
        </div>
        <h2 id={`t-${a.id}`}>
          <Link to={`/article/${a.id}`} aria-label={t('feed.openReading', { title: a.title })}>{a.title}</Link>
        </h2>
        <p>{a.summary}</p>
        <div className="meta">
          {source?.name ?? a.sourceId} · <time dateTime={new Date(a.publishedAt).toISOString()}>{formatDate(a.publishedAt, lang)}</time>
          {a.geo ? ` · ${a.geo.label}` : ''}{a.readAt ? ` · ${t('feed.readFlag')}` : ''}
        </div>
        <div className="actions">
          <Link className="btn primary" to={`/article/${a.id}`}>{t('feed.read')}</Link>
          <m.button className="btn" aria-pressed={!!a.savedAt} aria-label={a.savedAt ? t('feed.unsave') : t('feed.save')}
            whileTap={{ scale: 0.88 }} onClick={() => toggleSave(a)} data-testid="save">
            <Icon name="saved" />
          </m.button>
          <button className="btn" aria-label={t('feed.share')} onClick={() => void share(a)}>
            <Icon name="share" />
          </button>
        </div>
        {a.imageCredit && <div className="credit">{t('reader.imageCredit')}: {a.imageCredit}</div>}
      </div>
    </m.article>
  );
}
