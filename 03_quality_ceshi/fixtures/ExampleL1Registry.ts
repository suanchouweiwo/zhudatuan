import { identityNodeManifestProjection } from '@shop/config/identity-node-manifest';
import { materializeNodeManifestRegistryDeclaration } from '@shop/config/sfl-node-kernel';
import { SFL_NODE_REGISTRY, type SflNodeRegistryDeclaration } from '@shop/config/sfl-node-registry';
import { identityNodeRegistryFromManifest } from '@shop/sdk/identity-node';
import exampleL1 from './example-l1-node.json' with { type: 'json' };

export const exampleL1RegistryDeclaration: SflNodeRegistryDeclaration = {
  ...SFL_NODE_REGISTRY,
  manifests: [...SFL_NODE_REGISTRY.manifests, exampleL1.manifest as SflNodeRegistryDeclaration['manifests'][number]],
  node_bindings: [...SFL_NODE_REGISTRY.node_bindings, exampleL1.nodeBinding as SflNodeRegistryDeclaration['node_bindings'][number]],
};

export const exampleL1IdentityNodeManifest = identityNodeManifestProjection(exampleL1RegistryDeclaration);
export const exampleL1IdentityRegistry = identityNodeRegistryFromManifest(exampleL1IdentityNodeManifest);

export function materializeExampleL1Registry() {
  return materializeNodeManifestRegistryDeclaration(exampleL1RegistryDeclaration);
}
