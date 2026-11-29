import type { SidebarButtonItemProps } from '@/shared/types/layout';

import styles from './sidebar-layout.module.scss';
import { Link, matchPath } from 'react-router-dom';
import { useEffect, useState } from 'react';

/** Render a navigation link with active/highlighted styling and any nested choices. */
function SidebarButton({
  button,
  level,
  pathname,
}: SidebarButtonItemProps): import('react').JSX.Element {
  const [expanded, setExpanded] = useState(false);
  const hasChildren = Boolean(button.children?.length);
  const isActive = !button.disabled && Boolean(button.linkTo) && isRouteActive(button.linkTo!, pathname);

  useEffect(() => {
    if (button.expandOnActive && isActive) setExpanded(true);
  }, [button.expandOnActive, isActive, pathname]);

  /** Match the sidebar destination against the current URL. */
  function isRouteActive(linkTo: string, pathname: string): boolean {
    return Boolean(matchPath({ path: linkTo, end: true }, pathname));
  }

  /** Prevent disabled navigation and expand enabled top-level groups. */
  const handleClick = (
    event: import('react').MouseEvent<HTMLAnchorElement>,
  ): void => {
    if (button.disabled) {
      event.preventDefault();
      return;
    }
    if (level === 0) setExpanded(!expanded);
  };

  return (
    <>
      {button.separatorBefore ? (
        <div className={styles.separator} role="separator" />
      ) : null}
      <div className={styles.item}>
        {button.onClick || !button.linkTo ? (
          <button
            type="button"
            disabled={button.disabled}
            aria-current={isActive ? 'page' : undefined}
            onClick={() => {
              button.onClick?.();
              if (level === 0) setExpanded(!expanded);
            }}
            className={[
              styles.link,
              isActive && styles.active,
              button.highlighted && styles.highlighted,
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <span className={styles.label}>{button.label}</span>
          </button>
        ) : (
          <Link
            to={button.linkTo}
            aria-disabled={button.disabled || undefined}
            aria-current={isActive ? 'page' : undefined}
            tabIndex={button.disabled ? -1 : undefined}
            onClick={handleClick}
            className={[
              styles.link,
              isActive && styles.active,
              button.highlighted && styles.highlighted,
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <span className={styles.label}>{button.label}</span>
          </Link>
        )}
        {hasChildren && expanded ? (
          <div className={styles.submenu}>
            {button.children?.map((child): import('react').JSX.Element => (
              <SidebarButton
                key={child.id}
                button={child}
                level={level + 1}
                pathname={pathname}
              />
            ))}
          </div>
        ) : null}
      </div>
      {button.separatorAfter ? (
        <div className={styles.separator} role="separator" />
      ) : null}
    </>
  );
}

export default SidebarButton;
