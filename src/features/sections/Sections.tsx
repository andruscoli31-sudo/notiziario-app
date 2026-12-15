import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { db } from '../../data/db';
import { queryTopics, queryVisible } from '../../data/queries';
import { useLive } from '../../data/useLive';
import { useSettings } from '../../app/providers';
import { PageTransition } from '../../ui/motion';
import { ArticleRow } from '../../ui/ArticleRow';
import { topicLabel } from '../../ui/format';

export default function Sections() {
  const { t } = useTranslation();
  const { language } = useSettings();
  const [params, setParams] = useSearchParams();
  const topics = useLive(() => queryTopics(), []);
  const articles = useLive(() => queryVisible(), []);
  const sources = useLive(() => db.sources.toArray(), []);
  const smap = useMemo(() => new Map((sources ?? []).map((s) => [s.id, s])), [sources]);

  const current = topics?.find((x) => x.id === params.get('t')) ?? topics?.[0];
  const list = useMemo(() => (articles ?? []).filter((a) => current && a.topics.includes(current.id)), [articles, current]);

  return (
    <PageTransition className="page">
      <h1>{t('sections.title')}</h1>
      <div className="tabs" role="tablist" aria-label={t('sections.title')}>
        {topics?.map((tp) => (
          <button key={tp.id} role="tab" className="chip" aria-selected={tp.id === current?.id}
            onClick={() => setParams({ t: tp.id }, { replace: true })}>
            {topicLabel(tp, t)}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={current ? topicLabel(current, t) : ''}>
        {current && <p className="muted">{t('sections.count', { count: list.length })}</p>}
        {current && list.length === 0 && <p className="empty">{t('sections.empty')}</p>}
        <ul className="rows">
          {list.map((a) => <ArticleRow key={a.id} article={a} source={smap.get(a.sourceId)} lang={language} />)}
        </ul>
      </div>
    </PageTransition>
  );
}
