import { requireAccess, rowResult, type OperationAction } from '../../../../foundation/application/ModuleOperations';
import { bodyRecord, textField } from '../../../../foundation/interface/Validation';

export const approvePhysicalReturn: OperationAction = async (request, database) => {
  const access = requireAccess(request);
  const body = bodyRecord(request);
  const result = await database.query('select * from ordering.approve_physical_return($1,$2,$3,$4::jsonb,$5::jsonb,$6)', [
    request.input.path.aftersaleid!, request.input.expectedVersion ?? null, textField(body, 'reason', 1000),
    body.evidence == null ? null : JSON.stringify(body.evidence),
    JSON.stringify({ permission: 'order.aftersale.decide', scope: access.scope }), access.trace,
  ]);
  return rowResult(result);
};
