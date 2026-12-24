import { load as yamlLoad } from 'js-yaml';
import type { FlowTranspiler } from '../FlowTranspiler';
import { type CanonOptions, canonicalizeConfig } from './canonicalize';
import { semanticDiff } from './diff';
import { isJson, type Json } from './json';

export type RoundTripStatus = 'ok' | 'open-fail' | 'emit-fail' | 'diff';

/** How one version of a config differs from another. */
export interface ConfigChanges {
  /** Differences in behavior (and, compared strictly, in shape). */
  diffs: string[];
  /** Prose (alias / note) present in the first version but missing from the second. */
  lostAliases: string[];
  lostNotes: string[];
}

/** What changed from `before` to `after`; the lists are empty when they mean the same. */
export function compareConfigs(
  before: Json,
  after: Json,
  options: CanonOptions = {}
): ConfigChanges {
  const from = canonicalizeConfig(before, options);
  const to = canonicalizeConfig(after, options);
  return {
    diffs: semanticDiff(from.canon, to.canon),
    lostAliases: from.prose.aliases.filter((alias) => !to.prose.aliases.includes(alias)),
    lostNotes: from.prose.notes.filter((note) => !to.prose.notes.includes(note)),
  };
}

export interface RoundTripResult extends ConfigChanges {
  status: RoundTripStatus;
  /** Parse or emit failure messages (status `open-fail` / `emit-fail`). */
  errors: string[];
  /** Parser/generator warnings. */
  warnings: string[];
  /** The regenerated config, when emission succeeded. */
  regenerated?: Json;
}

function failure(status: 'open-fail' | 'emit-fail', errors: string[]): RoundTripResult {
  return { status, errors, diffs: [], lostAliases: [], lostNotes: [], warnings: [] };
}

/**
 * Open a Home Assistant automation/script config in Flow, save it back out
 * unchanged, and report whether the saved config means the same thing.
 *
 * This is the acceptance check behind "saving from Flow without edits changes
 * nothing": regenerated YAML that merely re-parses can still be WRONG (a real
 * defect once moved an if-guard's conditions into a `repeat.until`, turning a
 * guarded lock into an unconditional one), so the comparison is semantic.
 */
export async function roundTripConfig(
  transpiler: FlowTranspiler,
  original: Json,
  options: CanonOptions = {}
): Promise<RoundTripResult> {
  const parsed = await transpiler.fromYaml(JSON.stringify(original), { kind: options.kind });
  if (!parsed.success || !parsed.graph) {
    return failure('open-fail', parsed.errors ?? ['unknown parse error']);
  }

  let regenerated: Json;
  try {
    const loaded: unknown = yamlLoad(transpiler.toYaml(parsed.graph));
    if (!isJson(loaded)) return failure('emit-fail', ['regenerated YAML is not plain JSON data']);
    regenerated = loaded;
  } catch (e) {
    return failure('emit-fail', [e instanceof Error ? e.message : String(e)]);
  }

  // Both sides are read as the same kind: the one Flow opened the config as.
  const changes = compareConfigs(original, regenerated, { ...options, kind: parsed.graph.kind });

  return {
    status: changes.diffs.length === 0 ? 'ok' : 'diff',
    errors: [],
    ...changes,
    warnings: parsed.warnings ?? [],
    regenerated,
  };
}
