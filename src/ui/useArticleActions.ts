import { useTranslation } from 'react-i18next';
import { toggleSaved } from '../data/repo';
import type { Article } from '../data/models';
import { useToast } from './Toast';

export function useArticleActions() {
  const { t } = useTranslation();
  const toast = useToast();
  return {
    toggleSave: (a: Article) => void toggleSaved(a.id),
    share: async (a: Article) => {
      const data = { title: a.title, text: a.summary, url: a.url };
      try {
        if (navigator.share) {
          await navigator.share(data);
          return;
        }
        await navigator.clipboard.writeText(a.url);
        toast(t('feed.copied'));
      } catch (e) {
        if ((e as Error).name !== 'AbortError') toast(t('feed.copied'));
      }
    },
  };
}
