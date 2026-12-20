import SidebarButton from '@/layouts/sidebarLayout/SidebarButton';
import styles from './sidebar-layout.module.scss';
import { SidebarButtonType } from '@/shared';
import { useLocation } from 'react-router-dom';
import { useTranslations } from '@/i18n/useTranslations';
import { useRunningTransactions } from '@/modules/runningTransactions';

interface SideNavbarProps {
  buttons: SidebarButtonType<string>[];
  ariaLabel: string;
}

function SideNavbar({
  buttons,
  ariaLabel,
}: SideNavbarProps): import('react').JSX.Element {
  const location = useLocation();

  const { t } = useTranslations();

  const { openRunningTransactions } = useRunningTransactions();

  const pathname = location.pathname;

  return (
    <aside className={styles.sidebar} aria-label={ariaLabel}>
      <nav className={styles.navigation}>
        {buttons.map((button): import('react').JSX.Element => {
          return (
            <SidebarButton
              key={button.id}
              button={button}
              level={0}
              pathname={pathname}
            />
          );
        })}
      </nav>
      <button
        type="button"
        className={`${styles.link} ${styles.highlighted} ${styles.footerAction}`}
        onClick={openRunningTransactions}
        aria-haspopup="dialog"
      >
        <span className={styles.label}>
          {t('RUNNING_TRANSACTIONS_MODAL.TITLE')}
        </span>
      </button>
    </aside>
  );
}

export default SideNavbar;
