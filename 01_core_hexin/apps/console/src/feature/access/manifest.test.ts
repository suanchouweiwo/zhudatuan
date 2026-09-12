import { describe, expect, it } from 'vitest';
import { accessModule } from './manifest';

describe('access module navigation', () => {
  it('opens the administrator directory and keeps the former access URL compatible', () => {
    expect(accessModule.routes.find(({ kind }) => kind === 'entry')?.path).toBe('settings/members');
    expect(accessModule.routes.find(({ path }) => path === 'settings/access')?.presentation.title).toBe('成员管理');
  });
});
