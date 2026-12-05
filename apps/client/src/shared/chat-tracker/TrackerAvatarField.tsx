import { InputRHF } from '@em-app/form-rhf';
import { useTranslations } from '@/i18n/useTranslations';

/** Render the avatar name field inside the tracker settings form. */
export function TrackerAvatarField() {
  const { t } = useTranslations();
  return <InputRHF name="avatarName" label={t('TRACKER.AVATAR')} maxLength={100} />;
}
