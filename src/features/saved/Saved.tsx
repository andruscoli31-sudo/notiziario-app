import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { db } from '../../data/db';
import { useLive } from '../../data/useLive';
import { useSettings } from '../../app/providers';
import { PageTransition } from '../../ui/motion';
import { ArticleRow } from '../../ui/ArticleRow';

type Sort = 'saved' | 'published' | 'title';

export default function Saved() {
  const { t } = useTranslation();
  const { language } = useSettings();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('saved');
  const saved = useLive(() => db.articles.filter((a) => a.savedAt !== undefined).toArray(), []);
  const sources = useLive(() => db.sources.toArray(), []);
  const smap = useMemo(() => new Map((sources ?? []).map((s) => [s.id, s])), [sources]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const filtered = (saved ?? []).filter(
      (a) => !needle || `${a.title} ${a.summary} ${smap.get(a.sourceId)?.name ?? ''}`.toLowerCase().includes(needle),
    );
    return filtered.sort((a, b) =>
      sort === 'title' ? a.title.localeCompare(b.title, language)
        : sort === 'published' ? b.publishedAt - a.publishedAt
          : (b.savedAt ?? 0) - (a.savedAt ?? 0),
    );
  }, [saved, q, sort, smap, language]);

  return (
    <PageTransition className="page">
      <h1>{t('saved.title')}</h1>
      <div className="chips" style={{ marginBottom: 12 }}>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('saved.search')} aria-label={t('saved.search')} style={{ flex: 1, minWidth: 180 }} />
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label={t('saved.sort')}>
          <option value="saved">{t('saved.sortSaved')}</option>
          <option value="published">{t('saved.sortPublished')}</option>
          <option value="title">{t('saved.sortTitle')}</option>
        </select>
      </div>
      {saved && saved.length === 0 && <p className="empty">{t('saved.empty')}</p>}
      {saved && saved.length > 0 && list.length === 0 && <p className="empty">{t('saved.noResults')}</p>}
      <ul className="rows" aria-label={t('saved.title')}>
        {list.map((a) => <ArticleRow key={a.id} article={a} source={smap.get(a.sourceId)} lang={language} />)}
      </ul>
    </PageTransition>
  );
}
