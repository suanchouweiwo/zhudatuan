import { CommandBus } from '../foundation/application/CommandBus';
import { QueryBus } from '../foundation/application/QueryBus';
import type { Telemetry } from '@shop/telemetry';
import {
  createNodeContextResolver,
  materializeNodeManifestRegistryDeclaration,
  SFL_NODE_MANIFEST_REGISTRY_SCHEMA_VERSION,
  type NodeContextResolver,
  type NodeManifest,
  type NodeManifestRegistry,
} from '@shop/config/sfl-node-kernel';
import { SFL_NODE_MANIFEST_REGISTRY_DECLARATION } from '@shop/config/sfl-node-registry';
import { HttpApp } from '../foundation/interface/HttpApp';
import { OperationMetrics } from '../foundation/telemetry/OperationMetrics';
import { Container, token } from './Container';
import type { ExtensionRegistry } from './ExtensionRegistry';
import { JobRegistry } from './JobRegistry';
import type { CommerceModule } from './ModuleRegistry';
import { ModuleRegistry } from './ModuleRegistry';
import { RouteRegistry } from './RouteRegistry';
import type { OperationId } from '@shop/contract';

export const NODE_MANIFEST_REGISTRY = token<NodeManifestRegistry>('foundation.node-manifest-registry');
export const SERVER_NODE_MANIFEST_REGISTRY = await materializeNodeManifestRegistryDeclaration(
  SFL_NODE_MANIFEST_REGISTRY_DECLARATION,
);

export function bindServerNodeManifestRegistry(
  container: Container,
  registry: NodeManifestRegistry = SERVER_NODE_MANIFEST_REGISTRY,
): void {
  container.bind(NODE_MANIFEST_REGISTRY, registry);
}

export function singleNodeManifestRegistry(manifest: NodeManifest): NodeManifestRegistry {
  return Object.freeze({
    schema_version: SFL_NODE_MANIFEST_REGISTRY_SCHEMA_VERSION,
    registry_version: `runtime:${manifest.manifest_id}:${manifest.manifest_version}`,
    generated_at: manifest.generated_at,
    manifests: Object.freeze([manifest]),
  });
}

export function runtimeNodeManifestRegistry(manifest: NodeManifest): NodeManifestRegistry {
  return manifest.signed_level === 'L0' ? SERVER_NODE_MANIFEST_REGISTRY : singleNodeManifestRegistry(manifest);
}

export interface ApiBootstrapOptions {
  readonly modules: readonly CommerceModule[];
  readonly extensions: ExtensionRegistry;
  readonly configure?: (container: Container) => void | Promise<void>;
  readonly allowedOrigins: readonly string[];
  readonly telemetry: Telemetry;
  readonly operationIds?: readonly OperationId[];
  readonly nodeManifestRegistry?: NodeManifestRegistry;
}

export async function bootstrapApi(options: ApiBootstrapOptions): Promise<Readonly<{
  app: HttpApp;
  modules: readonly string[];
  routes: RouteRegistry;
  nodeContextResolver: NodeContextResolver | undefined;
}>> {
  const container = new Container();
  await options.configure?.(container);
  const commands = new CommandBus();
  const queries = new QueryBus();
  const routes = new RouteRegistry(options.operationIds);
  const jobs = new JobRegistry();
  const modules = new ModuleRegistry();
  for (const module of options.modules) modules.add(module);
  await modules.load({ workload: 'api', container, commands, queries, routes, jobs, extensions: options.extensions });
  commands.freeze();
  queries.freeze();
  routes.freeze();
  jobs.freeze();
  options.extensions.freeze();
  const nodeManifestRegistry = options.nodeManifestRegistry
    ?? (container.has(NODE_MANIFEST_REGISTRY) ? container.get(NODE_MANIFEST_REGISTRY) : undefined);
  container.freeze();
  const nodeContextResolver = nodeManifestRegistry === undefined ? undefined : createNodeContextResolver(nodeManifestRegistry);
  const allowedOrigins = nodeManifestRegistry === undefined
    ? options.allowedOrigins
    : expandRuntimeOrigins(options.allowedOrigins, nodeManifestRegistry);
  return Object.freeze({ app: new HttpApp(routes, allowedOrigins, undefined, undefined, new OperationMetrics(options.telemetry),
    nodeContextResolver),
    modules: modules.catalog(), routes, nodeContextResolver });
}

function expandRuntimeOrigins(origins: readonly string[], registry: NodeManifestRegistry): readonly string[] {
  const surfaces = new Set(registry.manifests.flatMap((manifest) => manifest.domain_bindings
    .filter((binding) => origins.includes(`https://${binding.host}`))
    .map((binding) => binding.surface_ref)));
  if (surfaces.size === 0) return origins;
  return Object.freeze([...new Set([...origins, ...registry.manifests.flatMap((manifest) => manifest.domain_bindings
    .filter((binding) => surfaces.has(binding.surface_ref))
    .map((binding) => `https://${binding.host}`))])]);
}
