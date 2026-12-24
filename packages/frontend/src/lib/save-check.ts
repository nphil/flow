import type { FlowGraph } from '@flow/shared';
import { readNodeHints } from '@flow/shared';
import {
  type ConfigChanges,
  compareConfigs,
  FlowTranspiler,
  isJson,
  type Json,
} from '@flow/transpiler';

/**
 * Checks whether a save would change more in Home Assistant than the user changed. Flow turns nested
 * steps into a flat drawing and back; where that goes wrong a save would silently alter what an
 * automation does. The user is told before that happens, when a flow is opened and when it is saved.
 */

/** How Flow stores the flow it opened when nothing was edited yet. */
export interface OpenedState {
  /** What a save would change by itself, null when nothing (the normal case). */
  changes: ConfigChanges | null;
  /** The steps are stored as one large loop (the state machine). */
  isLoop: boolean;
}

/** What a save would do beyond the user's own edits. */
export interface SaveCheck {
  changes: ConfigChanges | null;
  /** The steps were stored as nested steps before and would now become one large loop. */
  becomesLoop: boolean;
  /** Opened again, some steps would be connected differently from the drawing. */
  drawsDifferently: boolean;
  /** Ids of the steps of a script that would start together because nothing leads to them. */
  startsTogether: string[];
}

/** The config as Home Assistant gets it: plain JSON data, keys without a value left out. */
function asJson(config: Record<string, unknown>): Json {
  const plain: unknown = JSON.parse(JSON.stringify(config));
  return isJson(plain) ? plain : null;
}

export function checkOpened(graph: FlowGraph, stored: Record<string, unknown>): OpenedState {
  const { success, config, output } = new FlowTranspiler().transpile(graph);
  // A flow that cannot be written at all is not saved either: the save says why.
  if (!success || !config) return { changes: null, isLoop: false };

  const options = { strict: true, kind: graph.kind };
  const changes = compareConfigs(asJson(stored), asJson(config), options);
  const isChanged = Object.values(changes).some((list) => list.length > 0);
  return { changes: isChanged ? changes : null, isLoop: output?.strategy === 'state-machine' };
}

/** Null when a save changes nothing but what the user edited. */
export function checkSave(graph: FlowGraph, opened: OpenedState | null): SaveCheck | null {
  const { success, output, analysis, matchesDrawing } = new FlowTranspiler().transpile(graph);
  if (!success || graph.blueprint) return null;

  const starts = graph.kind === 'script' ? (analysis?.entryNodes ?? []) : [];
  const isParallelBlock = graph.nodes
    .filter((node) => starts.includes(node.id))
    .every((node) => readNodeHints(node.data).parallelPath !== undefined);
  const check: SaveCheck = {
    changes: opened?.changes ?? null,
    becomesLoop: output?.strategy === 'state-machine' && !opened?.isLoop,
    drawsDifferently: matchesDrawing === false,
    startsTogether: starts.length > 1 && !isParallelBlock ? starts : [],
  };
  const isClean =
    !check.changes &&
    !check.becomesLoop &&
    !check.drawsDifferently &&
    check.startsTogether.length === 0;
  return isClean ? null : check;
}
