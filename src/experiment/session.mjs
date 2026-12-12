import { settingsFor } from '../catalog/scenarios.mjs';

export const statuses = Object.freeze({
  loading: '启动中',
  ready: '组件已就绪',
  failed: '启动失败',
  timeout: '超过上限',
});

export class ExperimentSession {
  #runs;
  #selected;
  settings;

  constructor(initial) {
    this.#runs = new Map((initial?.runs ?? []).map(run => [run.id, run]));
    this.#selected = this.#runs.has(initial?.selected) ? initial.selected : this.#runs.keys().next().value;
    this.settings = settingsFor(initial?.settings);
  }

  get selected() {
    return this.#runs.get(this.#selected) ?? null;
  }

  get runs() {
    return [...this.#runs.values()];
  }

  configure(input) {
    this.settings = settingsFor(input);
    return this.settings;
  }

  #keep(run) {
    const next = new Map([[run.id, run]]);
    for (const [id, record] of this.#runs) {
      if (id !== run.id) next.set(id, record);
      if (next.size >= 24) break;
    }
    this.#runs = next;
  }

  receive(kind, run) {
    if (kind === 'running') {
      this.#keep(run);
      this.#selected = run.id;
      return;
    }
    if (this.#runs.has(run.id)) this.#runs.set(run.id, run);
  }

  select(id) {
    if (this.#runs.has(id)) this.#selected = id;
    return this.selected;
  }

  import(run) {
    this.#keep(run);
    this.#selected = run.id;
    return run;
  }

  remove(id) {
    const deleted = this.#runs.delete(id);
    if (id === this.#selected) this.#selected = this.#runs.keys().next().value;
    return deleted;
  }

  stored() {
    return {
      settings: this.settings,
      selected: this.#selected,
      runs: this.runs.filter(run => run.status !== 'loading'),
    };
  }
}
