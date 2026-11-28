import { ItemSummaryResponse } from "@/api/generated/model";
import { getItemImageUrl } from "@/config/images";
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
        url={getItemImageUrl(item.imgId, 'micro')}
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