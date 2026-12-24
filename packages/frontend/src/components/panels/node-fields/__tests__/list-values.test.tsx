import type { FlowNode } from '@flow/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DynamicFieldRenderer } from '@/components/ui/DynamicFieldRenderer';
import { getConditionFields } from '@/config/conditionFields';
import type { HassEntity } from '@/types/hass';
import { StateTriggerFields } from '../StateTriggerFields';

const entity = (entity_id: string, friendly_name: string): HassEntity => ({
  entity_id,
  state: 'off',
  attributes: { friendly_name },
  last_changed: '',
  last_updated: '',
  context: { id: '', user_id: null, parent_id: null },
});
const entities = [
  entity('media_player.tv', 'The TV'),
  entity('light.lamp', 'The lamp'),
  entity('sensor.sunrise', 'Sunrise today'),
];

vi.mock('@/contexts/HassContext', () => ({
  useHass: () => ({
    entities,
    hass: undefined,
    areas: [],
    devices: [],
    getAreaNameForEntity: () => undefined,
  }),
}));
vi.mock('@/hooks/useNodeErrors', () => ({ useNodeErrors: () => ({ getFieldError: () => '' }) }));

/** The markup of one field of a condition, holding `value`. */
function conditionField(type: 'state' | 'time', name: string, value: unknown): string {
  const field = getConditionFields(type).find((candidate) => candidate.name === name);
  if (!field) throw new Error(`no field ${name}`);
  return renderToStaticMarkup(
    <DynamicFieldRenderer field={field} value={value} onChange={vi.fn()} entities={entities} />
  );
}

describe('a step written with several values', () => {
  it('shows each state of a condition on its own, not joined into one text', () => {
    const html = conditionField('state', 'state', ['off', 'unavailable']);
    expect(html).toContain('>off<');
    expect(html).toContain('>unavailable<');
    expect(html).not.toContain('off,unavailable');
  });

  it('shows each entity of a condition on its own', () => {
    const html = conditionField('state', 'entity_id', ['media_player.tv', 'light.lamp']);
    expect(html).toContain('The TV');
    expect(html).toContain('The lamp');
    expect(html).not.toContain('media_player.tv,light.lamp');
  });

  it('keeps the plain text field for one state', () => {
    expect(conditionField('state', 'state', 'off')).toContain('value="off"');
  });

  it('shows the states of a trigger instead of an empty field', () => {
    const node: FlowNode = {
      id: 'tv',
      type: 'trigger',
      position: { x: 0, y: 0 },
      data: { trigger: 'state', entity_id: 'media_player.tv', to: ['playing', 'paused'] },
    };
    const html = renderToStaticMarkup(
      <StateTriggerFields node={node} onChange={vi.fn()} entities={entities} />
    );
    expect(html).toContain('>playing<');
    expect(html).toContain('>paused<');
  });
});

describe('the time of a condition', () => {
  it('shows the sensor it is read from, by name', () => {
    const html = conditionField('time', 'after', 'sensor.sunrise');
    expect(html).toContain('Sunrise today');
    expect(html).not.toContain('type="time"');
  });

  it('is a clock for a fixed time', () => {
    const html = conditionField('time', 'after', '07:00:00');
    expect(html).toContain('type="time"');
    expect(html).toContain('value="07:00:00"');
  });
});
