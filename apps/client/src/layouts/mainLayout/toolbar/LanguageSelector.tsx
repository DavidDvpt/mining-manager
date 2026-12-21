import { useTranslations } from '@/i18n/useTranslations';
import { setDocumentLocale, type Locale } from '@/i18n/locale';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@em-app/ui';
import englishFlag from '@/assets/flags/gb.svg';
import frenchFlag from '@/assets/flags/fr.svg';
import styles from './toolbar.module.scss';

/** Render the language selector and reload the application after a locale change. */
export function LanguageSelector(): import('react').JSX.Element {
  const { locale, t } = useTranslations();

  const handleChange = (value: string): void => {
    setDocumentLocale(value as Locale);
    window.location.reload();
  };

  return (
    <div className={styles.languageSelector}>
      <span className={styles.visuallyHidden}>{t('APP.LANGUAGE')}</span>
      <Select value={locale} onValueChange={handleChange}>
        <SelectTrigger
          className={styles.languageTrigger}
          aria-label={t('APP.LANGUAGE')}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="fr_FR">
            <img
              src={frenchFlag}
              alt={t('APP.FRENCH_FLAG')}
              className={styles.flag}
            />
            &nbsp; FR
          </SelectItem>
          <SelectItem value="en_EN">
            <img
              src={englishFlag}
              alt={t('APP.ENGLISH_FLAG')}
              className={styles.flag}
            />
            &nbsp; EN
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

export default LanguageSelector;
