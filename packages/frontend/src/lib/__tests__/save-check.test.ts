import type { FlowEdge, FlowGraph, FlowKind, FlowNode } from '@flow/shared';
import { FlowTranspiler } from '@flow/transpiler';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkOpened, checkSave } from '../save-check';

const step = (alias: string) => ({ alias, action: `script.${alias.toLowerCase()}` });
const when = (alias: string) => ({
  alias,
  condition: 'state',
  entity_id: 'light.lamp',
  state: 'on',
});

async function open(kind: FlowKind, steps: unknown[]) {
  const stored =
    kind === 'script'
      ? { alias: 'Lamp', sequence: steps }
      : { alias: 'Lamp', triggers: [{ trigger: 'event', event_type: 'go' }], actions: steps };
  const { graph } = await new FlowTranspiler().fromYaml(JSON.stringify(stored), { kind });
  if (!graph) throw new Error('did not open');
  return { graph, stored, opened: checkOpened(graph, stored) };
}

const idOf = (graph: FlowGraph, alias: string): string =>
  graph.nodes.find((node) => node.data.alias === alias)?.id ?? '';

const line = (source: string, target: string, sourceHandle?: string): FlowEdge => ({
  id: `${source}-${sourceHandle ?? ''}-${target}`,
  source,
  target,
  sourceHandle,
});

const newStep: FlowNode = {
  id: 'action_1_1',
  type: 'action',
  position: { x: 0, y: 0 },
  data: { alias: 'New', service: 'script.new' },
};

afterEach(() => vi.restoreAllMocks());

describe('opening', () => {
  it('finds nothing in a config Flow keeps', async () => {
    const { opened } = await open('automation', [{ if: [when('On?')], then: [step('A')] }]);
    expect(opened).toEqual({ changes: null, isLoop: false });
  });

  it('lists what a save would change by itself, and the save says it again', async () => {
    const { graph, stored } = await open('automation', [step('A'), step('B')]);
    const written = { ...stored, actions: [step('A'), { action: 'script.b' }, step('C')] };
    vi.spyOn(FlowTranspiler.prototype, 'transpile').mockReturnValue({
      success: true,
      config: written,
      matchesDrawing: true,
      warnings: [],
    });

    const opened = checkOpened(graph, stored);

    expect(opened.changes?.lostAliases).toEqual(['B']);
    expect(opened.changes?.diffs).not.toEqual([]);
    expect(checkSave(graph, opened)?.changes).toBe(opened.changes);
  });
});

describe('saving', () => {
  it('is silent about an edit Flow can store', async () => {
    const { graph, opened } = await open('automation', [when('On?'), step('A')]);
    graph.nodes.push(newStep);
    graph.edges.push(line(idOf(graph, 'On?'), newStep.id, 'false'));
    expect(checkSave(graph, opened)).toBeNull();
  });

  it('warns when the steps would become one large loop', async () => {
    const { graph, opened } = await open('automation', [step('A'), step('B')]);
    const [trigger] = graph.nodes;
    // A second trigger with a step of its own before the shared ones.
    graph.nodes.push({ ...trigger, id: 'trigger_9_9' }, newStep);
    graph.edges.push(line('trigger_9_9', newStep.id), line(newStep.id, idOf(graph, 'A')));

    expect(checkSave(graph, opened)?.becomesLoop).toBe(true);
    expect(checkSave(graph, { changes: null, isLoop: true })?.becomesLoop ?? false).toBe(false);
  });

  it('names the steps of a script that nothing leads to', async () => {
    const { graph, opened } = await open('script', [step('A'), step('B'), step('C')]);
    const middle = idOf(graph, 'B');
    graph.nodes = graph.nodes.filter((node) => node.id !== middle);
    graph.edges = graph.edges.filter((e) => e.source !== middle && e.target !== middle);

    const starts = checkSave(graph, opened)?.startsTogether;

    expect(starts).toEqual([idOf(graph, 'A'), idOf(graph, 'C')]);
  });

  it('accepts a script that was written to start with a parallel block', async () => {
    const { graph, opened } = await open('script', [{ parallel: [step('A'), step('B')] }]);
    expect(checkSave(graph, opened)).toBeNull();
  });

  it('warns when what is stored would not draw the same lines again', async () => {
    const { graph, opened } = await open('automation', [step('A')]);
    const { transpile } = FlowTranspiler.prototype;
    vi.spyOn(FlowTranspiler.prototype, 'transpile').mockImplementation(function (
      this: FlowTranspiler,
      input
    ) {
      return { ...transpile.call(this, input), matchesDrawing: false };
    });
    expect(checkSave(graph, opened)?.drawsDifferently).toBe(true);
  });
});
