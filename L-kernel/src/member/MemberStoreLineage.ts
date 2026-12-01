import { parseCanonicalTimestamp } from '../node/NodeParsing.ts';
import { parseSflNodeTopology, type NodeRelationRecord, type SflNodeTopology } from '../node/NodeTopology.ts';

/** New ST references an existing MB lineage; neither the MB nor its relations are rewritten. */
export interface MemberStoreLineageReference {
  readonly member_membership_id: string;
  readonly member_node_id: string;
  readonly storefront_node_id: string;
}

export function referencedMemberRelations(
  topology: SflNodeTopology,
  reference: MemberStoreLineageReference,
  at: string,
): readonly NodeRelationRecord[] {
  const parsed = parseSflNodeTopology(topology);
  const instant = parseCanonicalTimestamp(at);
  const children = new Map<string, NodeRelationRecord[]>();
  let member: NodeRelationRecord | undefined;
  for (const relation of parsed.relations) {
    if (relation.effective_at > instant || (relation.superseded_at !== null && instant >= relation.superseded_at)) continue;
    if (relation.node_id === reference.member_node_id) member = relation;
    if (relation.parent_node_id === null) continue;
    const siblings = children.get(relation.parent_node_id) ?? [];
    siblings.push(relation);
    children.set(relation.parent_node_id, siblings);
  }
  if (member === undefined) {
    throw new Error(`SFL_NODE_RELATION_NOT_UNIQUE:${reference.member_node_id}:${instant}`);
  }
  const result = [member];
  for (const relation of result) {
    for (const child of children.get(relation.node_id) ?? []) result.push(child);
  }
  return Object.freeze(result);
}
