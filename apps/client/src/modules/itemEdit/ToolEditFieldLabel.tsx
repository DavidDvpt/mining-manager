import type { ToolEditFieldLabelProps } from './types';
import styles from './tool-edit-modal.module.scss';

/** Render a compact tool-edit label with a muted input range hint. */
export function ToolEditFieldLabel({
  children,
  range,
}: ToolEditFieldLabelProps): import('react').JSX.Element {
  return (
    <>
      {children}&nbsp;
      <span className={styles.mutedHint}>({range})</span>
    </>
  );
}

export default ToolEditFieldLabel;
