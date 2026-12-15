import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Article, Lang, Source } from '../data/models';
import { assetUrl, formatDate } from './format';

export function ArticleRow({ article, source, lang, extra }: { article: Article; source?: Source; lang: Lang; extra?: string }) {
  const { t } = useTranslation();
  return (
    <li className="row">
      {article.imageUrl && <img src={assetUrl(article.imageUrl)} alt="" loading="lazy" decoding="async" width="84" height="84" />}
      <div>
        <h3>
          <Link to={`/article/${article.id}`} aria-label={t('feed.openReading', { title: article.title })}>
            {article.title}
          </Link>
        </h3>
        <div className="meta">
          {source?.name ?? article.sourceId} · {formatDate(article.publishedAt, lang)}
          {extra ? ` · ${extra}` : ''}
        </div>
      </div>
    </li>
  );
}
