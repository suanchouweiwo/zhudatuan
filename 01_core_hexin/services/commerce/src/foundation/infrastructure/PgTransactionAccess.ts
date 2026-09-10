import type { QueryResult, QueryResultRow } from 'pg';
import type { Transaction } from '../application/UnitOfWork';
import type { ReadTx, WriteTx } from '../persistence/TransactionContext';

export interface TransactionDatabase {
  query<R extends QueryResultRow = QueryResultRow>(text: string, values?: readonly unknown[]): Promise<QueryResult<R>>;
}

export class PgTransactionAccess {
  private readonly active = new WeakMap<ReadTx, Transaction>();

  async withActiveContext<TContext extends ReadTx, TResult>(context: TContext, transaction: Transaction,
    callback: (active: TContext) => Promise<TResult>): Promise<TResult> {
    if (this.active.has(context)) throw new Error('TRANSACTION_CONTEXT_ALREADY_ACTIVE');
    this.active.set(context, transaction);
    try {
      return await callback(context);
    } finally {
      this.active.delete(context);
    }
  }

  database(context: ReadTx): TransactionDatabase {
    this.requireActive(context);
    return Object.freeze({
      query: <R extends QueryResultRow = QueryResultRow>(text: string, values?: readonly unknown[]) => {
        if (context.mode === 'read' && isWriteStatement(text)) throw new Error('READ_TRANSACTION_WRITE_FORBIDDEN');
        return this.requireActive(context).query<R>(text, values);
      },
    });
  }

  /** @internal D-class bridge for domain ports that have not adopted branded transaction contexts. */
  legacyClient(context: WriteTx): Transaction {
    return this.requireActive(context);
  }

  private requireActive(context: ReadTx): Transaction {
    const transaction = this.active.get(context);
    if (!transaction) throw new Error('TRANSACTION_CONTEXT_INACTIVE');
    return transaction;
  }
}

export const pgTransactionAccess = new PgTransactionAccess();

function isWriteStatement(text: string): boolean {
  const statement = text.replace(/^(?:\s|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)+/, '').toLowerCase();
  if (/^(select|show|values)\b/.test(statement)) return false;
  if (/^with\b/.test(statement)) return /\b(insert|update|delete|merge)\b/.test(statement);
  return true;
}
