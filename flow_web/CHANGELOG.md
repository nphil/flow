## 1.4.4

- Fix: after a save, Flow kept showing "Unsaved changes" and asked to save again before opening another automation.

## 1.4.3

- Fix: after an update, browsers and phones could keep showing the previous version of Flow for days. The page is now asked for again every time it is opened.

## 1.4.2

- **Flow now warns before a save changes more than you changed.** It reads every save back first. If your lines no longer fit into normal steps, if steps in a script lost the line that leads to them, or if the automation holds something Flow cannot keep, the save dialog says so in plain words and the button turns into **Save anyway**. Opening an automation that Flow cannot keep completely shows a notice too.
- Fix: adding a step on a "False" line could switch off the conditions that came after it, so the automation's steps ran when they should not have. The new step now goes where the line is.
- Fix: several ifs on trigger ids in a row (one trigger draws only its own lines) are saved as written instead of being pulled into each other.
- Fix: a step added, moved or removed on the canvas is saved as normal steps in far more cases; the state machine is only written when no normal steps say the same.
- Fix: the name of the second and later condition in a row is kept when you change it.
- Fix: automations with a step that Flow keeps as written, or with several event types in one wait, can be saved again.
- Fix: a State condition or trigger on several entities or states shows all of them as chips instead of an empty field, and a Time condition shows the sensor it takes its time from.
- Fix: `continue_on_error` on an if, choose, repeat or parallel block, and a template as `enabled` on a plain step, are no longer dropped by a save.
- Fix: dialogs open in the middle of the screen again (they sat in the lower right corner and were cut off on a phone).
- Error messages name the step by its title instead of an internal id.

## 1.4.1

- Home Assistant 2026.11 compatibility. The assistant/MCP tools ("Flow Automations") failed to load on 2026.11 because Home Assistant moved the automation code around; they now load on both 2026.10 and 2026.11, return the new tool result type and say who provides them and whether they only read or also change things.
- Entity names in the pickers and lists come from Home Assistant's own name composer when it has one, falling back to the old `friendly_name`.
- Flow's Home Assistant integration now has tests that run against the stable and the beta Home Assistant every week.

## 1.4.0

- Scripts: a new **Scripts** tab opens any Home Assistant script on the canvas, lets you edit it and saves it back with the same steps. Fields, icon, mode and variables are kept, and Run starts a script.
- Automations and scripts made from a blueprint open read-only (Home Assistant builds their steps), showing the blueprint and its inputs, instead of failing to open.
- New **Readability** tab: plain-language tips on the open automation or script (steps without a name, templates a built-in condition can replace, literal `device_id`s, state triggers that fire when a sensor comes back from `unavailable`) with one-click fixes, and a small dot on the nodes that have a tip.
- Round trip: every automation and script in the 353-fixture test set now opens and saves back as written, with the same steps in the same shape. `choose` stays `choose`, an inline condition step stays a step, `service:` stays `service:`, shorthand `and:`/`or:`/`not:` conditions, templated triggers, waits, delays and settings keep what they had, and a step Flow has no node for (such as `scene:`) is saved exactly as written and shown as such.
- Fix: saving an automation no longer drops its top-level `variables`, and nodes keep the positions you gave them after a save (they used to trade places when a block was followed by more steps).
- Fix: a `repeat` loop (`until` or `count`) whose body starts with a `parallel` block opens and saves back as written instead of being rewritten.
- Fix: an `if` with no else followed by a `parallel` block no longer pulls the rest of the steps into an `else`, and a script that starts with a `parallel` block keeps its alias and note.
- Fix: the state-machine fallback keeps `max`, `max_exceeded`, `initial_state`, `trace` and `trigger_variables`.
- Fix: when a `choose` runs its default branch, the live trace now lights up the default's own step instead of the first condition.
- `yarn verify:ha` checks scripts as well as automations and now needs `HA_URL` and a token instead of built-in addresses.

## 1.3.0

- Round-trip fix: automations that stop a branch early (`stop` guards), wait with a timeout, use root conditions, `variables` lookup steps, `max`/`max_exceeded`, or a templated `repeat.for_each` now open and save back exactly as written. They used to fall back to a lossy state-machine rewrite (or fail to open).
- A branch that ends in `stop` is shown as a dead end on the canvas, and the steps after the guard stay at the same level in the saved YAML instead of being nested into an `else`.
- Empty `else: []` / `default: []` are no longer written.
- Every card on the canvas now says in plain English what the step does: timeouts, loops, stops, variables, trigger details. Your own alias stays the title.
- Editing a templated `repeat.for_each` keeps the template instead of replacing it with a list.
- New acceptance gate (`yarn verify:ha`) and an offline fixture corpus compare what Home Assistant stores with what Flow saves.

## 1.2.2

- Header and canvas polish: marquee floor tuned so no readable character is unrevealable.

## 1.2.1

- Marquee jitter fix for clipped text.

## 1.2.0

- Stacked header identity, auto-scrolling clipped labels, palette drag-and-drop, and lossless alias/note round-trips.

## 1.1.0

- Canvas toolbar merged into the top bar, more readable nodes, and the transpiler opens any Home Assistant-valid automation.

## 1.0.2

- Consistent Flow styling everywhere: legacy CAFE token system removed; all inputs, selects, dialogs, menus, and the nested-condition editor restyled to the Flow design system.
- Responsive right panel: content reflows via container queries at any panel width, long entity ids truncate, button rows wrap.
- Tab strip and filter chips scroll horizontally with an edge fade when the panel is narrow.

## 1.0.1

- Fix: saving no longer rejects automations using shared trigger ids or trigger-condition references (Home Assistant-legal patterns).

<!-- https://developers.home-assistant.io/docs/apps/presentation#keeping-a-changelog -->

## 1.0.0

- Initial release. Serves the `v1.0.0` Flow web bundle; standalone (Home Assistant URL +
  long-lived token) mode only, no ingress.
