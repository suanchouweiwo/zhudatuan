import { Button, Dialog, Form } from '@shop/design';
import { createFetchCatalogProductsUpdate } from '@shop/sdk/catalog';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useConsoleContext } from '../../entity/session/ConsoleContext';
import { consoleCommand } from '../../shared/api/Client';
import { appConfig } from '../../shared/config/AppConfig';
import { safeQueryError } from '../../shared/api/QueryState';
import type { Listing } from './ProductSchema';

const updateProduct = createFetchCatalogProductsUpdate(appConfig.apiBaseUrl);

export function ProductEditDialog({ listing, onClose }: Readonly<{ listing: Listing; onClose: () => void }>) {
  const context = useConsoleContext();
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (form: FormData) => {
      const title = String(form.get('title') ?? '').trim();
      const description = String(form.get('description') ?? '').trim();
      const coverUrl = String(form.get('coverUrl') ?? '').trim();
      if (!title || !description || new URL(coverUrl).protocol !== 'https:' || listing.product_version === undefined) {
        throw new Error('请填写商品标题、描述和 HTTPS 图片地址');
      }
      return updateProduct({ path: { productid: listing.product_id }, body: { title, attributes: { description, coverUrl } } },
        consoleCommand(context.scope, {
          accessVersion: context.session.accessVersion,
          expectedVersion: listing.product_version,
          ...(context.session.csrf === undefined ? {} : { csrfToken: context.session.csrf }),
        }));
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['console', context.scope.kind, context.scope.id, context.session.accessVersion, 'catalog.listings.read'] });
      onClose();
    },
  });
  return <Dialog open title="编辑商品" eyebrow="商品管理" dismissable={!mutation.isPending} onClose={onClose}>
    <Form className="productcreateform" label="编辑商品" onSubmit={event => {
      event.preventDefault();
      mutation.mutate(new FormData(event.currentTarget));
    }}>
      <div className="productcreategrid">
        <label>商品标题<input name="title" defaultValue={listing.title} required maxLength={255} /></label>
        <label>供应商<input value={listing.supplier_name ?? '待关联'} readOnly /></label>
        <label>商品图片地址<input type="url" name="coverUrl" defaultValue={listing.cover_url ?? ''} required maxLength={2048} /></label>
        <label>商品描述<textarea name="description" defaultValue={listing.description ?? ''} required maxLength={10000} /></label>
      </div>
      {mutation.error ? <p role="alert">{safeQueryError(mutation.error)}</p> : null}
      <footer><Button type="button" onPress={onClose} isDisabled={mutation.isPending}>取消</Button>
        <Button type="submit" tone="primary" isPending={mutation.isPending}>保存商品</Button></footer>
    </Form>
  </Dialog>;
}
