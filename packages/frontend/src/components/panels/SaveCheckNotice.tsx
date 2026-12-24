import type { ConfigChanges } from '@flow/transpiler';
import { AlertTriangle, ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useDescribeNode } from '@/components/nodes/useNodeDescription';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import type { SaveCheck } from '@/lib/save-check';
import { useFlowStore } from '@/store/flow-store';

/** Lost names are quoted so that names with a comma or a dash stay readable in a row. */
function quoted(names: string[]): string {
  return names.map((name) => `"${name}"`).join(', ');
}

/** What Flow cannot keep of a stored config: the names people gave, then the places, on demand. */
export function ConfigChangesDetails({ changes }: { changes: ConfigChanges }) {
  const { t } = useTranslation('dialogs');
  const { diffs, lostAliases, lostNotes } = changes;
  return (
    <Collapsible>
      <CollapsibleTrigger className="ui-focus-ring group flex items-center gap-1 rounded-flow-control font-mono text-flow-text-secondary text-xs hover:text-flow-text">
        <ChevronDown className="h-3.5 w-3.5 transition-transform group-data-[state=open]:rotate-180" />
        {t('saveCheck.details')}
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-1.5 max-h-48 space-y-1.5 overflow-y-auto text-flow-text-secondary text-xs">
        {lostAliases.length > 0 && (
          <p>{t('saveCheck.lostNames', { names: quoted(lostAliases) })}</p>
        )}
        {lostNotes.length > 0 && <p>{t('saveCheck.lostNotes', { count: lostNotes.length })}</p>}
        {diffs.length > 0 && (
          <ul className="space-y-0.5 font-mono text-[11px] text-flow-text-muted">
            {diffs.map((diff) => (
              <li key={diff} className="break-all">
                {diff}
              </li>
            ))}
          </ul>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

/** Tells, before a save, what it would change beyond the user's own edits. */
export function SaveCheckNotice({ check }: { check: SaveCheck }) {
  const { t } = useTranslation('dialogs');
  const describeNode = useDescribeNode();
  const nodes = useFlowStore((s) => s.nodes);
  const startNames = nodes
    .filter((node) => check.startsTogether.includes(node.id))
    .map((node) => describeNode(node.type, node.data).title);

  const reasons: ReactNode[] = [
    check.startsTogether.length > 0 && t('saveCheck.startsTogether', { names: quoted(startNames) }),
    check.drawsDifferently && t('saveCheck.drawsDifferently'),
    check.becomesLoop && t('saveCheck.becomesLoop'),
    check.changes && t('saveCheck.changes'),
  ].filter(Boolean);

  return (
    <div
      role="alert"
      className="space-y-2 rounded-flow-control border border-[var(--warn)] p-3 text-flow-text text-sm"
    >
      <p className="flex items-start gap-2 font-semibold">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warn)]" />
        {t('saveCheck.title')}
      </p>
      {reasons.map((reason) => (
        <p key={String(reason)} className="text-flow-text-secondary">
          {reason}
        </p>
      ))}
      {check.changes && <ConfigChangesDetails changes={check.changes} />}
      <p>{t('saveCheck.advice')}</p>
    </div>
  );
}
