// @vitest-environment node
//
// What a person does on the canvas: add a step, put one between two others, take one out, rename.
// The saved config must run what is drawn, so every edit is saved, opened again and compared with
// the drawing. Where Flow cannot store a drawing it has to say so (`matchesDrawing`).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FlowGraph, FlowNode } from '@flow/shared';
import { load as yamlLoad } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { FlowTranspiler, type TranspileResult } from '../FlowTranspiler';

const FIXTURES = join(__dirname, '../../../../__tests__/ha-roundtrip-fixtures/automations');
const transpiler = new FlowTranspiler();

const added: FlowNode = {
  id: 'action_1_1',
  type: 'action',
  position: { x: 0, y: 0 },
  data: { alias: 'New step', service: 'script.new_step' },
};

async function open(config: unknown): Promise<FlowGraph> {
  const { graph } = await transpiler.fromYaml(JSON.stringify(config));
  if (!graph) throw new Error('did not open');
  return graph;
}

/** The lines between the steps, by their ids. */
function linesOf(graph: FlowGraph): string {
  const lines = graph.edges.map((e) => `${e.source} ${e.sourceHandle ?? ''} ${e.target}`);
  return [...new Set(lines)].sort().join();
}

const sameLines = (a: FlowGraph, b: FlowGraph): boolean => linesOf(a) === linesOf(b);

/** The saved config as Flow opens it again; it can be one that does not open at all. */
async function reopened(result: TranspileResult): Promise<FlowGraph | undefined> {
  return (await transpiler.fromYaml(result.yaml ?? '')).graph;
}

const hasFreeFalse = (graph: FlowGraph, node: FlowNode): boolean =>
  node.type === 'condition' &&
  !graph.edges.some((e) => e.source === node.id && e.sourceHandle === 'false');

/** Every version of the graph with one new step: on each line, and on each free false handle. */
function withOneStepAdded(graph: FlowGraph): FlowGraph[] {
  const nodes = [...graph.nodes, added];
  const onLines = graph.edges.map((line) => ({
    ...graph,
    nodes,
    edges: [
      ...graph.edges.filter((e) => e !== line),
      { ...line, id: 'to-new', target: added.id },
      { id: 'from-new', source: added.id, target: line.target },
    ],
  }));
  const onFalse = graph.nodes
    .filter((node) => hasFreeFalse(graph, node))
    .map((node) => ({
      ...graph,
      nodes,
      edges: [
        ...graph.edges,
        { id: 'to-new', source: node.id, sourceHandle: 'false', target: added.id },
      ],
    }));
  return [...onLines, ...onFalse];
}

describe('one step added to a fixture', () => {
  const files = readdirSync(FIXTURES).filter((file) => file.endsWith('.yaml'));

  it.each(files)('%s runs what is drawn, or Flow says that it cannot store it', async (file) => {
    const graph = await open(yamlLoad(readFileSync(join(FIXTURES, file), 'utf8')));
    for (const edited of withOneStepAdded(graph)) {
      const result = transpiler.transpile(edited);
      if (!result.success) continue;
      const saved = await reopened(result);
      const isSame = saved !== undefined && sameLines(saved, edited);
      expect(result.matchesDrawing).toBe(isSame);
      if (result.output?.strategy === 'native') expect(isSame).toBe(true);
    }
  });
});

const when = (alias: string) => ({
  alias,
  condition: 'state',
  entity_id: `binary_sensor.${alias.toLowerCase()}`,
  state: 'on',
});
const step = (alias: string) => ({ alias, action: `script.${alias.toLowerCase()}` });
const automation = (parts: Record<string, unknown>) => ({
  alias: 'Hall light',
  triggers: [{ trigger: 'event', event_type: 'go' }],
  mode: 'single',
  ...parts,
});
const idOf = (graph: FlowGraph, alias: string): string =>
  graph.nodes.find((node) => node.data.alias === alias)?.id ?? '';

describe('conditions keep guarding the steps behind them', () => {
  it('when the first condition of the automation gets a step for "false"', async () => {
    const graph = await open(
      automation({ conditions: [when('Home'), when('Dark')], actions: [step('Light')] })
    );
    graph.nodes.push(added);
    graph.edges.push({
      id: 'new',
      source: idOf(graph, 'Home'),
      sourceHandle: 'false',
      target: added.id,
    });

    expect(transpiler.transpile(graph).config).toMatchObject({
      actions: [
        {
          alias: 'Home',
          then: [{ alias: 'Dark', then: [{ alias: 'Light' }] }],
          else: [{ alias: 'New step' }],
        },
      ],
    });
  });

  it('when a step is put between two conditions of one list', async () => {
    const graph = await open(
      automation({
        actions: [{ if: [when('Home'), when('Dark')], then: [step('Light')] }, step('Done')],
      })
    );
    const [home, dark] = [idOf(graph, 'Home'), idOf(graph, 'Dark')];
    graph.nodes.push(added);
    graph.edges = graph.edges.filter((e) => !(e.source === home && e.target === dark));
    graph.edges.push(
      { id: 'to-new', source: home, sourceHandle: 'true', target: added.id },
      { id: 'from-new', source: added.id, target: dark }
    );

    expect(transpiler.transpile(graph).config).toMatchObject({
      actions: [
        {
          if: [{ alias: 'Home' }],
          then: [{ alias: 'New step' }, { if: [{ alias: 'Dark' }], then: [{ alias: 'Light' }] }],
        },
        { alias: 'Done' },
      ],
    });
  });
});

describe('a new name is saved', () => {
  const lists: Record<string, Record<string, unknown>> = {
    'the automation': { conditions: [when('First'), when('Second')], actions: [step('A')] },
    'an if': { actions: [{ if: [when('First'), when('Second')], then: [step('A')] }] },
    'a choose branch': {
      actions: [
        { choose: [{ conditions: [when('First'), when('Second')], sequence: [step('A')] }] },
      ],
    },
    'a repeat while': {
      actions: [{ repeat: { while: [when('First'), when('Second')], sequence: [step('A')] } }],
    },
    'a repeat until': {
      actions: [{ repeat: { until: [when('First'), when('Second')], sequence: [step('A')] } }],
    },
  };

  it.each(Object.entries(lists))('for each condition of %s', async (_, parts) => {
    for (const alias of ['First', 'Second']) {
      const graph = await open(automation(parts));
      const node = graph.nodes.find((candidate) => candidate.data.alias === alias);
      if (!node) throw new Error(`no condition ${alias}`);
      node.data.alias = 'Renamed';

      const saved = await reopened(transpiler.transpile(graph));

      const names = saved?.nodes.map((n) => n.data.alias);
      expect(names).toContain('Renamed');
      expect(names).toHaveLength(graph.nodes.length);
    }
  });
});
