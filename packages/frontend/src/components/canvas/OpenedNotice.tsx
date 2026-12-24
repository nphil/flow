import { X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfigChangesDetails } from '@/components/panels/SaveCheckNotice';
import { Button } from '@/components/ui/button';
import { useFlowStore } from '@/store/flow-store';

/**
 * Shown on the canvas when Flow cannot keep the open automation or script exactly as it is stored,
 * so nobody starts editing one that a save would alter. It can be closed; the save asks again.
 */
export function OpenedNotice() {
  const { t } = useTranslation(['dialogs', 'common']);
  const changes = useFlowStore((s) => s.opened?.changes ?? null);
  const [closed, setClosed] = useState<typeof changes>(null);
  if (!changes || closed === changes) return null;

  return (
    <div
      role="alert"
      className="absolute inset-x-3 top-3 z-10 mx-auto flex max-w-md items-start gap-2 rounded-flow-card border border-flow-warn bg-flow-elevated p-3 text-flow-text text-sm shadow-flow-pop"
    >
      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-flow-warn" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <p>{t('dialogs:saveCheck.opened')}</p>
        <ConfigChangesDetails changes={changes} />
      </div>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        onClick={() => setClosed(changes)}
        aria-label={t('common:buttons.close')}
        className="-mt-1 -mr-1 h-8 w-8 shrink-0"
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
