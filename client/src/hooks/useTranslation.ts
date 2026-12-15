import { getTranslation, type TranslationKey } from '@/utils/i18n';

export function useTranslation() {
  const t = (key: TranslationKey) => getTranslation(key);

  return {
    t,
  };
}
