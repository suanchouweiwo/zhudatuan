import type { OperationId } from '@shop/contract';
import type { ModuleContext } from '../../../bootstrap/ModuleRegistry';
import { AUDIT_SINK } from '../../../foundation/application/AuditSink';
import { ModuleOperations, requireAccess, rowResult, type OperationActions } from '../../../foundation/application/ModuleOperations';
import { bodyRecord, textField } from '../../../foundation/interface/Validation';
import { DATABASE_POOL } from '../../../foundation/persistence/Pool';
import { catalogImportOperations } from './CatalogImportOperations';
import { setListingBatchPublication, setListingPublication } from './CatalogListingPublication';

export const CATALOG_OPERATOR_OPERATION_IDS = Object.freeze([
  'catalog.imports.create',
  'catalog.imports.read',
  'catalog.listings.publish',
  'catalog.listings.unpublish',
  'catalog.listings.batch',
  'catalog.products.update',
] as const satisfies readonly OperationId[]);

export function catalogOperatorOperations(context: ModuleContext): ModuleOperations {
  const imports = catalogImportOperations(context);
  const selected: OperationActions = {
    ...imports,
    'catalog.listings.publish': (request, database) => setListingPublication(request, database, 'published'),
    'catalog.listings.unpublish': (request, database) => setListingPublication(request, database, 'unpublished'),
    'catalog.listings.batch': setListingBatchPublication,
    'catalog.products.update': async (request, database) => {
      const access = requireAccess(request);
      const body = bodyRecord(request);
      const title = textField(body, 'title', 255);
      const attributes = body.attributes;
      if (attributes === null || typeof attributes !== 'object' || Array.isArray(attributes)) throw new Error('VALIDATION_FAILED:attributes');
      const value = attributes as Record<string, unknown>;
      const description = textField(value, 'description', 10000);
      const coverUrl = textField(value, 'coverUrl', 2048);
      if (new URL(coverUrl).protocol !== 'https:') throw new Error('VALIDATION_FAILED:coverUrl');
      const version = request.input.expectedVersion;
      if (version === undefined) throw new Error('EXPECTED_VERSION_REQUIRED');
      const productId = request.input.path.productid!;
      const result = await database.query(`update catalog.product product set title=$2,
        attributes=jsonb_set(product.attributes||jsonb_build_object('description',$3::text,'coverUrl',$4::text),
          '{media}',case when jsonb_typeof(product.attributes->'media')='array'
            then jsonb_build_array(jsonb_build_object('kind','image','url',$4::text)) ||
              coalesce((select jsonb_agg(item) from jsonb_array_elements(product.attributes->'media') item
              where item->>'url' is distinct from product.attributes->>'coverUrl' and item->>'url' is distinct from $4::text),'[]'::jsonb)
            else jsonb_build_array(jsonb_build_object('kind','image','url',$4::text)) end),
        version=version+1,updated_at=clock_timestamp()
        where product.id=$1 and product.version=$5 and exists(select 1 from catalog.sku sku join catalog.listing listing
          on listing.sku_id=sku.id join organization.unitclosure closure on closure.descendant_id=listing.scope_id
          where sku.product_id=product.id and closure.ancestor_id=$6)
        returning *`, [productId,title,description,coverUrl,version,access.scope.id]);
      if (!result.rows[0]) throw new Error('VERSION_CONFLICT_OR_RESOURCE_NOT_FOUND');
      await database.query(`update catalog.listing listing set title=$2,version=version+1,updated_at=clock_timestamp()
        where exists(select 1 from catalog.sku sku where sku.id=listing.sku_id and sku.product_id=$1)
          and exists(select 1 from organization.unitclosure closure where closure.descendant_id=listing.scope_id and closure.ancestor_id=$3)`,
        [productId,title,access.scope.id]);
      return rowResult(result);
    },
  };
  return new ModuleOperations(
    'catalog',
    context.container.get(DATABASE_POOL),
    context.container.get(AUDIT_SINK),
    selected,
    CATALOG_OPERATOR_OPERATION_IDS,
  );
}
