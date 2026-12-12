import { closure, moduleLabel, modules } from '../catalog/modules.mjs';

export function incomingFor(graph) {
  const incoming = new Map(graph.map(module => [module.id, []]));
  for (const module of graph) {
    for (const dependency of module.dependencies) incoming.get(dependency)?.push(module.id);
  }
  return incoming;
}

export function topologyLevels(graph) {
  const remaining = new Map(graph.map(module => [module.id, new Set(module.dependencies)]));
  const levels = [];
  while (remaining.size) {
    const released = [...remaining].filter(([, dependencies]) => !dependencies.size).map(([id]) => id);
    if (!released.length) break;
    const level = new Set(released);
    for (const id of released) remaining.delete(id);
    for (const dependencies of remaining.values()) {
      for (const id of level) dependencies.delete(id);
    }
    levels.push(released);
  }
  return { levels, unplaced: [...remaining.keys()] };
}

export function structuralPath(root, graph) {
  const directory = new Map(graph.map(module => [module.id, module]));
  function descend(id, seen) {
    if (seen.has(id)) return [];
    const module = directory.get(id);
    if (!module) return [];
    const path = new Set(seen).add(id);
    const choices = module.dependencies.map(child => descend(child, path));
    const longest = choices.reduce((best, candidate) => candidate.length > best.length ? candidate : best, []);
    return [id, ...longest];
  }
  return descend(root, new Set());
}

export function edgeRows(graph) {
  const incoming = incomingFor(graph);
  return graph.map(module => ({
    id: module.id,
    title: module.label,
    owner: module.owner,
    requires: module.dependencies.map(moduleLabel),
    requestedBy: incoming.get(module.id).map(moduleLabel),
  }));
}

export function transferFor(id, resources) {
  return resources.reduce((total, resource) => resource.id === id ? total + (resource.transfer ?? 0) : total, 0);
}

export function branchCosts(root, resources) {
  const entry = modules.get(root);
  if (!entry) return [];
  return entry.dependencies.filter(id => id !== 'stage').map(id => {
    const members = closure(id);
    const bytes = members.reduce((total, member) => total + transferFor(member, resources), 0);
    return {
      id, name: moduleLabel(id), members, bytes,
      observed: members.filter(member => resources.some(resource => resource.id === member)).length,
    };
  });
}

export function graphLeaves(graph) {
  return graph.filter(module => module.dependencies.length === 0);
}

export function moduleNeighbors(graph, id) {
  const record = graph.find(module => module.id === id);
  if (!record) return null;
  const incoming = incomingFor(graph);
  return {
    direct: record.dependencies.map(dependency => ({ id: dependency, label: moduleLabel(dependency) })),
    consumers: incoming.get(id).map(consumer => ({ id: consumer, label: moduleLabel(consumer) })),
  };
}
