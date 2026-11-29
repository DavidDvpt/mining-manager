import { ItemSummaryResponse } from "@/api/generated/model";
import { EntropiaImage } from "@/shared";

import styles from './mining-session-cockpit.module.scss'

/** Show an equipment thumbnail and catalogue name, with the tier when supplied. */
export function EquipmentRow({
  item,
  tier,
}: {
  item: ItemSummaryResponse;
  tier?: number | null;
}) {
  return (
    <div className={styles.equipmentRow}>
      <EntropiaImage
        imageId={item.imgId}
        alt=""
        size="small"
      />
      <span>
        {item.name}
        {tier != null && ` T${tier}`}
      </span>
    </div>
  );
}