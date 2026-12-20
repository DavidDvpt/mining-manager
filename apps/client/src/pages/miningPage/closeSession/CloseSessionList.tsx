import { DataList } from '@em-app/ui';
import { useTranslations } from '@/i18n/useTranslations';
import {
  createDataListHeader,
  createDataListRows,
} from '@/shared/utils/dataList';
import {
  createCloseSessionColumns,
  type CloseSessionLine,
} from './closeSessionColumns';
import styles from './close-session.module.scss';

/** Render close-session lines as a list built from the shared column definition. */
export function CloseSessionList({
  lines,
  ariaLabel,
  editsValue,
}: {
  lines: CloseSessionLine[];
  ariaLabel: string;
  editsValue?: boolean;
}) {
  const { t } = useTranslations();
  const columns = createCloseSessionColumns(t, editsValue);

  return (
    <DataList
      ariaLabel={ariaLabel}
      listClassName={styles.list}
      rows={[
        createDataListHeader(columns),
        ...createDataListRows(lines, columns, (line) => line.id),
      ]}
      loadingMessage=""
      errorMessage=""
      emptyMessage=""
    />
  );
}
