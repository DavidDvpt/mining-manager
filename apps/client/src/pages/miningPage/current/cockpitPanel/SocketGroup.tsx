import { MiningEnhancerUsageResponse } from '@/api/generated/model';
import { useTranslations } from '@/i18n/useTranslations';
import {
  EntropiaImage,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared';

import styles from './mining-session-cockpit.module.scss';
import { ChevronDown, ChevronUp } from 'lucide-react';

/** Show selected sockets with their stock, usage and bounded adjustment controls. */
type SocketGroupProps = {
  label: string;
  enhancers: MiningEnhancerUsageResponse[];
  onAdjust: (itemId: string, delta: -1 | 1) => void;
  disabled: boolean;
};

export function SocketGroup({
  label,
  enhancers,
  onAdjust,
  disabled,
}: SocketGroupProps) {
  const { t } = useTranslations();
  if (!enhancers.length) return null;

  return (
    <TooltipProvider>
      <ul className={styles.sockets} aria-label={label}>
        {enhancers.map(({ socket, item, quantity, stock }) => (
          <li className={styles.socket} key={item.id}>
            <span>S{socket}</span>
            <Tooltip>
              <TooltipTrigger asChild>
                <span tabIndex={0}>
                  <EntropiaImage
                    imageId={item.imgId}
                    alt={item.name}
                    size="small"
                  />
                </span>
              </TooltipTrigger>
              <TooltipContent>{item.name}</TooltipContent>
            </Tooltip>
            <span
              title={`${t('MINING.ENHANCER_STOCK').replace('{stock}', String(stock))} / ${t('MINING.ENHANCER_USED')}`}
            >
              {stock} / {quantity}
            </span>
            <div className={styles.socketControls}>
              <button
                type="button"
                onClick={() => onAdjust(item.id, -1)}
                disabled={disabled || quantity <= 0}
                aria-label={t('MINING.ENHANCER_DECREMENT').replace(
                  '{item}',
                  item.name,
                )}
              >
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onAdjust(item.id, 1)}
                disabled={disabled || quantity >= stock}
                aria-label={t('MINING.ENHANCER_INCREMENT').replace(
                  '{item}',
                  item.name,
                )}
              >
                <ChevronUp size={16} aria-hidden="true" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </TooltipProvider>
  );
}
