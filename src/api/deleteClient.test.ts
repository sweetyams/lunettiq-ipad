import { describe, it, expect, vi } from 'vitest';

vi.mock('./client', () => {
  class APIError extends Error {
    constructor(public code: string, message: string, public details?: unknown, public status?: number) { super(message); }
  }
  return { api: {}, APIError };
});

import { APIError } from './client';
import { canDeleteClients, confirmsDelete, deleteClientProblem } from './deleteClient';

describe('deleting a client', () => {
  it('is for managers, admins and owners only', () => {
    expect(canDeleteClients('owner')).toBe(true);
    expect(canDeleteClients('admin')).toBe(true);
    expect(canDeleteClients('manager')).toBe(true);
    expect(canDeleteClients('staff')).toBe(false);
    expect(canDeleteClients(undefined)).toBe(false);
  });

  it('needs the word typed, in any case', () => {
    expect(confirmsDelete(' delete ')).toBe(true);
    expect(confirmsDelete('DELET')).toBe(false);
    expect(confirmsDelete('')).toBe(false);
  });

  it('says why Foundry refused', () => {
    expect(deleteClientProblem(new APIError('CONFLICT', 'x', undefined, 409))[0]).toBe('Already being deleted');
    expect(deleteClientProblem(new APIError('FORBIDDEN', 'x', undefined, 403))[0]).toBe('A manager has to do this');
    expect(deleteClientProblem(new APIError('NOT_FOUND', 'x', undefined, 404))[0]).toBe('Client not found');
    expect(deleteClientProblem(new APIError('HTTP_ERROR', 'HTTP 404', undefined, 404))[0]).toBe('Can’t delete from this iPad yet');
    expect(deleteClientProblem(new Error('offline'))[0]).toBe('Couldn’t delete the client');
  });
});
