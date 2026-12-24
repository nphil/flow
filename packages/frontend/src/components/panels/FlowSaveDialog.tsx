import { AlertTriangle, Check, Copy, Loader2, Save } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SaveCheckNotice } from '@/components/panels/SaveCheckNotice';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useHass } from '@/contexts/HassContext';
import { FLOW_TEXT } from '@/lib/flow-kind-text';
import { getHomeAssistantAPI } from '@/lib/ha-api';
import { checkSave } from '@/lib/save-check';
import { useFlowStore } from '@/store/flow-store';

interface FlowSaveDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (flowId: string) => void;
}

export function FlowSaveDialog({ isOpen, onClose, onSaved }: FlowSaveDialogProps) {
  const { t } = useTranslation(['common', 'dialogs', 'errors']);
  const {
    flowName,
    flowDescription,
    flowKind,
    automationId,
    isSaving,
    setFlowName,
    setFlowDescription,
    setAutomationId,
    saveFlow,
    updateFlow,
  } = useFlowStore();
  const text = FLOW_TEXT[flowKind];

  const { hass, config: hassConfig } = useHass();

  const [localDescription, setLocalDescription] = useState(flowDescription);
  const [error, setError] = useState<string | null>(null);
  const [suggestedName, setSuggestedName] = useState<string | null>(null);

  const isUpdate = !!automationId;
  // The steps cannot change while the dialog is open, so one check per opening is enough.
  const saveCheck = useMemo(() => {
    if (!isOpen) return null;
    const state = useFlowStore.getState();
    return checkSave(state.toFlowGraph(), state.opened);
  }, [isOpen]);

  // Sync local description with store when dialog opens
  useEffect(() => {
    if (isOpen) {
      setLocalDescription(flowDescription);
      setError(null);
      setSuggestedName(null);
    }
  }, [isOpen, flowDescription]);

  // Check for name conflicts when name changes
  const checkNameConflict = async (name: string) => {
    if (!name.trim()) {
      setSuggestedName(null);
      return;
    }

    try {
      const exists = await getHomeAssistantAPI(hass, hassConfig).flowExistsByAlias(flowKind, name);
      if (exists && !isUpdate) {
        const uniqueName = await getHomeAssistantAPI(hass, hassConfig).getUniqueFlowAlias(
          flowKind,
          name
        );
        setSuggestedName(uniqueName);
      } else {
        setSuggestedName(null);
      }
    } catch (err) {
      console.warn('Failed to check name conflict:', err);
      setSuggestedName(null);
    }
  };

  const handleSave = async () => {
    if (!hass) {
      setError(t('errors:connection.notConnected'));
      return;
    }

    if (!flowName.trim()) {
      setError(t('errors:form.nameRequired'));
      return;
    }

    setError(null);

    try {
      // Update the flow store with the description
      setFlowDescription(localDescription.trim());

      let resultId: string;
      if (isUpdate) {
        await updateFlow(hass);
        resultId = automationId || '';
      } else {
        resultId = await saveFlow(hass);
      }

      onSaved?.(resultId);
      onClose();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : t('errors:api.unknownError');
      setError(errorMessage);
    }
  };

  const handleClose = () => {
    setError(null);
    setSuggestedName(null);
    onClose();
  };

  const handleNameChange = (name: string) => {
    setFlowName(name);
    checkNameConflict(name);
  };

  const useSuggestedName = () => {
    if (suggestedName) {
      setFlowName(suggestedName);
      setSuggestedName(null);
    }
  };

  const handleSaveAsCopy = async () => {
    if (!hass) {
      setError(t('errors:connection.notConnected'));
      return;
    }

    setError(null);

    try {
      // Get a unique name for the copy
      const copyName = await getHomeAssistantAPI(hass, hassConfig).getUniqueFlowAlias(
        flowKind,
        flowName
      );
      setFlowName(copyName);
      setFlowDescription(localDescription.trim());

      // Clear the stored id to force creating a new one
      setAutomationId(null);

      // Save as new automation or script
      const resultId = await saveFlow(hass);

      onSaved?.(resultId);
      onClose();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : t('errors:api.unknownError');
      setError(errorMessage);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto border-flow-border bg-flow-panel text-flow-text shadow-flow-modal">
        <DialogHeader className="text-left">
          <DialogTitle className="flex items-center gap-2 text-flow-text">
            <Save className="h-5 w-5" />
            {isUpdate ? t(text.saveTitleUpdate) : t(text.saveTitle)}
          </DialogTitle>
          <DialogDescription className="text-flow-text-secondary">
            {isUpdate ? t(text.saveDescriptionUpdate) : t(text.saveDescription)}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="automation-name" className="font-mono text-flow-text-muted text-xs">
              {t(text.saveNameLabel)}
            </Label>
            <Input
              id="automation-name"
              value={flowName}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder={t(text.enterName)}
              disabled={isSaving}
              className="border-flow-border bg-flow-bg font-mono text-flow-text placeholder:text-flow-text-muted focus-visible:ring-[var(--accent)]"
            />
          </div>

          {suggestedName && (
            <div className="flex items-center justify-between gap-2 rounded-flow-control border border-[var(--warn)] p-2.5 font-mono text-[var(--warn)] text-xs">
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {t('dialogs:save.nameConflict', { suggestedName })}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={useSuggestedName}
                disabled={isSaving}
                className="h-7 border-[var(--warn)] text-[var(--warn)] hover:bg-flow-elevated"
              >
                {t('buttons.use')}
              </Button>
            </div>
          )}

          <div className="space-y-1.5">
            <Label
              htmlFor="automation-description"
              className="font-mono text-flow-text-muted text-xs"
            >
              {t('dialogs:save.descriptionLabel')}
            </Label>
            <Textarea
              id="automation-description"
              value={localDescription}
              onChange={(e) => setLocalDescription(e.target.value)}
              placeholder={t(text.describe)}
              rows={3}
              disabled={isSaving}
              className="border-flow-border bg-flow-bg font-mono text-flow-text text-sm placeholder:text-flow-text-muted focus-visible:ring-[var(--accent)]"
            />
          </div>

          {saveCheck && <SaveCheckNotice check={saveCheck} />}

          {error && (
            <div className="flex items-start gap-2 rounded-flow-control border border-[var(--danger)] p-2.5 font-mono text-[var(--danger)] text-xs">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 max-sm:[&>button]:grow">
            <Button
              variant="ghost"
              onClick={handleClose}
              disabled={isSaving}
              className="text-flow-text hover:bg-flow-elevated"
            >
              {t('buttons.cancel')}
            </Button>
            {isUpdate && (
              <Button
                variant="outline"
                onClick={handleSaveAsCopy}
                disabled={isSaving || !flowName.trim()}
                className="border-flow-border text-flow-text hover:bg-flow-elevated"
              >
                {isSaving ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Copy className="mr-2 h-4 w-4" />
                )}
                {t('buttons.saveAsCopy')}
              </Button>
            )}
            <Button
              variant={saveCheck ? 'outline' : 'default'}
              onClick={handleSave}
              disabled={isSaving || !flowName.trim()}
              className={
                saveCheck
                  ? 'border-[var(--warn)] text-[var(--warn)] hover:bg-flow-elevated'
                  : 'bg-flow-accent text-flow-on-accent hover:bg-flow-accent-hover'
              }
            >
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isUpdate ? t('status.updating') : t('status.saving')}
                </>
              ) : (
                <>
                  {saveCheck ? (
                    <AlertTriangle className="mr-2 h-4 w-4" />
                  ) : (
                    <Check className="mr-2 h-4 w-4" />
                  )}
                  {saveCheck
                    ? t('dialogs:saveCheck.saveAnyway')
                    : t(isUpdate ? 'buttons.update' : 'buttons.save')}
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
