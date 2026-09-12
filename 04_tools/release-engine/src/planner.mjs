import { matchesAny } from './glob.mjs';
import { digest } from './stable.mjs';
import { changedFiles, currentHead, resolveGitRef } from './git.mjs';
import { invariant } from './errors.mjs';
import { resolveDeployment } from './adapter.mjs';

export async function createPlan(adapter, options = {}) {
  const fromRef = options.from ?? adapter.defaultBaseRef ?? 'HEAD^';
  const toRef = options.to ?? 'HEAD';
  const [fromSha, toSha] = await Promise.all([
    resolveGitRef(adapter.projectRoot, fromRef),
    resolveGitRef(adapter.projectRoot, toRef),
  ]);
  const changes = await changedFiles(adapter.projectRoot, fromSha, toSha, options.files ?? []);
  const initial = classifyChanges(adapter, changes);
  const classification = await refineDynamicImpact(adapter, initial, changes, { fromSha, toSha });
  const targets = expandTargetDependencies(adapter, classification.targets);
  const requestedNodes = options.nodes ?? [];
  for (const node of requestedNodes) invariant(Boolean(adapter.nodes[node]), 'PLAN_NODE_UNKNOWN', `Unknown node ${node}`);
  const eligibleNodes = eligibleNodesForTargets(adapter, targets);
  for (const node of requestedNodes) {
    for (const target of targets) invariant(Boolean(adapter.nodes[node].deployments[target]), 'PLAN_NODE_TARGET_UNSUPPORTED', `${node} does not deploy ${target}`);
  }
  const actions = materializeActions(adapter, targets, requestedNodes, changes);
  const deploymentOrder = orderTargets(adapter, targets);
  const plan = {
    schema: 'ai.delivery.plan.v2', engineVersion: 2, project: adapter.project, adapter: adapter.adapterPath,
    from: { ref: fromRef, sha: fromSha }, to: { ref: toRef, sha: toSha }, deployRequired: targets.length > 0,
    changes, classifications: classification.files, reasons: classification.reasons, targets,
    impact: { flags: classification.touches, unknownFiles: classification.unknownFiles },
    dependencyInstallRequired: actions.build.length > 0,
    artifacts: targets.map((target) => ({ target, inputs: adapter.targets[target].artifactInputs })),
    deploymentOrder, eligibleNodes, selectedNodes: requestedNodes,
    selectedRealms: requestedNodes.map((node) => adapter.nodes[node].realmId).filter(Boolean),
    impactFlags: classification.touches, actions,
    estimates: estimate(adapter, targets, actions),
  };
  return Object.freeze({ ...plan, generatedAt: new Date().toISOString(), planDigest: digest(plan) });
}

export function classifyChanges(adapter, changes) {
  if (changes.length === 0) return Object.freeze({ targets: [], files: [], reasons: ['no changes'], touches: [], unknownFiles: [] });
  const files = [], targets = new Set(), reasons = new Set(), touches = new Set(), unknownFiles = [];
  for (const change of changes) {
    const paths = [change.path, change.sourcePath].filter(Boolean);
    const allMatched = adapter.rules.filter((rule) => paths.some((path) => matchesAny(path, rule.include) && !matchesAny(path, rule.exclude ?? [])));
    const matched = allMatched.some((rule) => rule.validationOnly) ? allMatched.filter((rule) => rule.validationOnly) : allMatched;
    if (matched.length === 0) {
      const upperBound = reachableRuntimeTargets(adapter);
      for (const target of upperBound) targets.add(target);
      unknownFiles.push(change.path);
      reasons.add(`unclassified:${change.path}; selected reachable runtime target upper bound`);
      files.push({ ...change, targets: upperBound, rules: [], impact: 'reachable-upper-bound' });
      continue;
    }
    const fileTargets = [...new Set(matched.flatMap((rule) => rule.targets ?? []))].sort();
    for (const target of fileTargets) targets.add(target);
    for (const rule of matched) {
      for (const touch of rule.touches ?? []) touches.add(touch);
      reasons.add(rule.reason ?? rule.id);
    }
    files.push({ ...change, targets: fileTargets, rules: matched.map((rule) => rule.id).sort(),
      dynamicImpact: [...new Set(matched.map((rule) => rule.dynamicImpact).filter(Boolean))],
      impact: fileTargets.length > 0 ? 'runtime' : 'validation-only' });
  }
  return Object.freeze({ targets: [...targets].sort(), files, reasons: [...reasons].sort(), touches: [...touches].sort(), unknownFiles: unknownFiles.sort() });
}

async function refineDynamicImpact(adapter, classification, changes, refs) {
  const dynamicFiles = classification.files.filter((file) => (file.dynamicImpact ?? []).length > 0);
  if (dynamicFiles.length === 0) return classification;
  if (refs.toSha !== await currentHead(adapter.projectRoot)) return { ...classification, reasons: [...classification.reasons, 'dynamic impact requires target commit checked out'] };
  const dynamicPaths = new Set(dynamicFiles.flatMap((file) => [file.path, file.sourcePath].filter(Boolean)));
  const staticTargets = new Set(classification.targets);
  for (const file of dynamicFiles) for (const target of file.targets) staticTargets.delete(target);
  const dynamicTargets = new Set(), dynamicReasons = [], resolvedByPath = new Map();
  const resolverIds = [...new Set(dynamicFiles.flatMap((file) => file.dynamicImpact))].sort();
  for (const resolverId of resolverIds) {
    const definition = adapter.impactResolvers?.[resolverId];
    invariant(Boolean(definition), 'IMPACT_RESOLVER_UNKNOWN', `Unknown impact resolver ${resolverId}`);
    const resolver = await import(new URL(definition.module, `file://${adapter.adapterPath}`).href);
    invariant(typeof resolver.resolveImpact === 'function', 'IMPACT_RESOLVER_INVALID', `${resolverId} must export resolveImpact`);
    const resolverPaths = new Set(dynamicFiles.filter((file) => file.dynamicImpact.includes(resolverId)).flatMap((file) => [file.path, file.sourcePath].filter(Boolean)));
    const resolverChanges = changes.filter((change) => [change.path, change.sourcePath].filter(Boolean).some((path) => resolverPaths.has(path)));
    const impact = await resolver.resolveImpact({ adapter, changes: resolverChanges, refs, definition });
    invariant(Array.isArray(impact?.targets) && impact.targets.every((target) => Boolean(adapter.targets[target])), 'IMPACT_TARGET_INVALID', `${resolverId} returned unknown targets`);
    for (const target of impact.targets) dynamicTargets.add(target);
    dynamicReasons.push(...(impact.reasons ?? [`dynamic:${resolverId}`]));
    for (const path of resolverPaths) resolvedByPath.set(path, impact.targets);
  }
  const targets = [...new Set([...staticTargets, ...dynamicTargets])].sort();
  return { ...classification, targets,
    reasons: [...new Set([...classification.reasons, ...dynamicReasons])].sort(),
    files: classification.files.map((file) => dynamicPaths.has(file.path)
      ? { ...file, targets: resolvedByPath.get(file.path) ?? [], impact: (resolvedByPath.get(file.path) ?? []).length > 0 ? 'runtime' : 'validation-only' }
      : file) };
}

function reachableRuntimeTargets(adapter) {
  return Object.entries(adapter.targets).filter(([, target]) => target.kind !== 'migration' && target.unknownImpact !== false).map(([target]) => target).sort();
}

function expandTargetDependencies(adapter, targets) {
  const selected = new Set(targets);
  const visit = (target) => {
    for (const dependency of adapter.targets[target]?.requires ?? []) if (!selected.has(dependency)) { selected.add(dependency); visit(dependency); }
  };
  for (const target of [...selected]) visit(target);
  return [...selected].sort();
}

function orderTargets(adapter, targets) {
  const selected = new Set(targets), ordered = [], visiting = new Set(), visited = new Set();
  const visit = (target) => {
    invariant(!visiting.has(target), 'TARGET_DEPENDENCY_CYCLE', `Target dependency cycle at ${target}`);
    if (visited.has(target)) return;
    visiting.add(target);
    for (const dependency of adapter.targets[target]?.after ?? []) if (selected.has(dependency)) visit(dependency);
    visiting.delete(target); visited.add(target); ordered.push(target);
  };
  for (const target of [...selected].sort()) visit(target);
  return ordered;
}

function eligibleNodesForTargets(adapter, targets) {
  if (targets.length === 0) return [];
  return Object.entries(adapter.nodes).filter(([, node]) => targets.every((target) => Boolean(node.deployments[target]))).map(([key]) => key).sort();
}

function materializeActions(adapter, targets, selectedNodes, changes) {
  const changed = changes.map((change) => change.path);
  const build = [], artifactInputs = [];
  for (const targetId of targets) {
    const target = adapter.targets[targetId];
    build.push(...decorateCommands(target.build, targetId, changed));
    artifactInputs.push(...target.artifactInputs.map((input) => ({ ...input, target: targetId })));
  }
  const deployments = new Map();
  for (const requestedNode of selectedNodes) for (const targetId of targets) {
    const resolved = resolveDeployment(adapter, requestedNode, targetId);
    const { executionNode, deployment } = resolved, key = `${executionNode}:${targetId}`, existing = deployments.get(key);
    if (existing) { existing.requestedNodes.push(requestedNode); continue; }
    deployments.set(key, { node: executionNode, nodeId: resolved.node.nodeId, realmId: resolved.node.realmId,
      requestedNodes: [requestedNode], target: targetId, pointerRoot: deployment.pointerRoot,
      currentPointer: `${deployment.pointerRoot}/current`, previousPointer: `${deployment.pointerRoot}/previous`,
      service: deployment.service, restart: deployment.restart ?? 'systemd', health: deployment.health ?? [] });
  }
  return { build: uniqueCommands(build), artifactInputs, deployments: [...deployments.values()] };
}

function uniqueCommands(commands) {
  const seen = new Set();
  return commands.filter((command) => { const key = JSON.stringify({ argv: command.argv, cwd: command.cwd ?? null, environment: command.environment ?? null });
    if (seen.has(key)) return false; seen.add(key); return true; });
}

function decorateCommands(commands = [], target, changedFiles) { return commands.map((command) => ({ ...command, target, changedFiles })); }

function estimate(adapter, targets, actions) {
  return { estimatedSeconds: targets.reduce((total, target) => total + (adapter.targets[target].estimateSeconds ?? 0), 0),
    targetCount: targets.length, buildCount: actions.build.length };
}
