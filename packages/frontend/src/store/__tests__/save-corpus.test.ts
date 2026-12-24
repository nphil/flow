// @vitest-environment node
//
// The app's own way from opening to saving: Home Assistant's config, the canvas state, the step
// checks, the config that is written. The transpiler has a corpus test of its own; what it cannot
// see is a step the app refuses to save or fills in with something of its own.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FlowKind } from '@flow/shared';
import { compareConfigs, isJson } from '@flow/transpiler';
import { load as yamlLoad } from 'js-yaml';
import { describe, expect, it, vi } from 'vitest';
import { getHomeAssistantAPI, type HomeAssistantAPI } from '@/lib/ha-api';
import { checkSave } from '@/lib/save-check';
import type { FlowConfig, HomeAssistant } from '@/types/hass';
import { useFlowStore } from '../flow-store';

vi.mock('@/lib/ha-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/ha-api')>();
  return { ...actual, getHomeAssistantAPI: vi.fn() };
});

const FIXTURES = join(__dirname, '../../../../../__tests__/ha-roundtrip-fixtures');
const hass = {} as HomeAssistant;

/** Opens the config in the app and saves it untouched; resolves to what Home Assistant would get. */
async function openAndSave(kind: FlowKind, stored: unknown): Promise<unknown> {
  let written: unknown;
  const api = {
    isConnected: () => true,
    getFlowConfigWithFallback: async () => stored,
    updateFlow: async (_kind: FlowKind, _id: string, config: FlowConfig) => {
      written = JSON.parse(JSON.stringify(config));
    },
  };
  vi.mocked(getHomeAssistantAPI).mockReturnValue(api as unknown as HomeAssistantAPI);
  await useFlowStore.getState().openFlowById(kind, 'fixture');
  if (useFlowStore.getState().blueprint) return stored;
  await useFlowStore.getState().updateFlow(hass);
  return written;
}

describe.each([
  ['automations', 'automation'],
  ['scripts', 'script'],
] as const)('%s opened in the app', (folder, kind) => {
  const files = readdirSync(join(FIXTURES, folder)).filter((file) => file.endsWith('.yaml'));

  it.each(files)('%s is saved as it was, without a warning', async (file) => {
    const stored = yamlLoad(readFileSync(join(FIXTURES, folder, file), 'utf8'));
    if (!isJson(stored)) throw new Error(`${file} is not plain data`);

    const written = await openAndSave(kind, structuredClone(stored));

    if (!isJson(written)) throw new Error(`${file} was not written as plain data`);
    expect(compareConfigs(stored, written, { strict: true, kind })).toEqual({
      diffs: [],
      lostAliases: [],
      lostNotes: [],
    });
    const { opened, toFlowGraph } = useFlowStore.getState();
    expect(checkSave(toFlowGraph(), opened)).toBeNull();
  });
});
