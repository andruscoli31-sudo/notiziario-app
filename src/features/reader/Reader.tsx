import { useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { db } from '../../data/db';
import { markRead, updateSettings } from '../../data/repo';
import { useLive } from '../../data/useLive';
import { useSettings } from '../../app/providers';
import { useArticleActions } from '../../ui/useArticleActions';
import { Icon } from '../../ui/Icon';
import { assetUrl, formatDate, topicLabel } from '../../ui/format';
import { m } from '../../ui/motion';

const MIN = 80, MAX = 180, STEP = 10;

export default function Reader() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const nav = useNavigate();
  const loc = useLocation();
  const settings = useSettings();
  const { toggleSave, share } = useArticleActions();
  const article = useLive(() => db.articles.get(id), [id]);
  const source = useLive(async () => (article ? db.sources.get(article.sourceId) : undefined), [article?.sourceId]);
  const topics = useLive(() => db.topics.toArray(), []);

  useEffect(() => {
    if (id) void markRead(id);
  }, [id]);

  const close = () => (loc.key !== 'default' ? nav(-1) : nav('/', { replace: true }));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const size = settings.readerFontSize;
  const setSize = (v: number) => void updateSettings({ readerFontSize: Math.max(MIN, Math.min(MAX, v)) });

  return (
    <m.div className="reader" role="dialog" aria-modal="true" aria-label={article?.title ?? t('app.loading')}
      initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} style={{ ['--reader-scale' as string]: size / 100 }}>
      <div className="reader-bar">
        <button className="btn" onClick={close} aria-label={t('common.back')}><Icon name="back" /></button>
        <span className="grow" />
        <button className="btn" onClick={() => setSize(size - STEP)} disabled={size <= MIN} aria-label={t('reader.fontSmaller')}>A−</button>
        <span className="sr-only" aria-live="polite">{t('reader.fontSize')}: {size}%</span>
        <button className="btn" onClick={() => setSize(size + STEP)} disabled={size >= MAX} aria-label={t('reader.fontLarger')}>A+</button>
        {article && (
          <>
            <button className="btn" aria-pressed={!!article.savedAt} aria-label={article.savedAt ? t('feed.unsave') : t('feed.save')} onClick={() => toggleSave(article)}><Icon name="saved" /></button>
            <button className="btn" aria-label={t('feed.share')} onClick={() => void share(article)}><Icon name="share" /></button>
          </>
        )}
      </div>
      {article === undefined ? null : !article ? (
        <p className="empty">{t('reader.notFound')}</p>
      ) : (
        <article>
          <div className="byline">
            {article.topics.map((tid) => topics?.find((x) => x.id === tid)).filter(Boolean).map((tp) => topicLabel(tp!, t)).join(' · ')}
          </div>
          <h1>{article.title}</h1>
          <div className="byline">
            {t('reader.source')}: {source?.name ?? article.sourceId} · <time dateTime={new Date(article.publishedAt).toISOString()}>{formatDate(article.publishedAt, settings.language)}</time>
            {article.geo ? ` · ${article.geo.label}` : ''}
          </div>
          {article.imageUrl && (
            <figure>
              <img src={assetUrl(article.imageUrl)} alt="" loading="lazy" decoding="async" />
              {article.imageCredit && <figcaption>{t('reader.imageCredit')}: {article.imageCredit}</figcaption>}
            </figure>
          )}
          {article.body.split('\n\n').map((p, i) => <p key={i}>{p}</p>)}
          <p className="original">
            <a href={article.url} target="_blank" rel="noopener noreferrer">{t('reader.original')} <Icon name="external" size={16} /></a>
          </p>
        </article>
      )}
    </m.div>
  );
}
