import { useMutation } from '@tanstack/react-query';
import { api, APIError } from './client';

export interface ClientMessageInput {
  clientId: string;
  channel: 'sms' | 'email';
  /** Where it goes; defaults on Foundry's side to the client's phone or email on file. */
  to?: string | null;
  subject?: string;
  body: string;
  /** The template it came from, for the client's history. */
  template?: string;
  locale: 'en' | 'fr';
}

export interface ClientMessageResult { channel: 'sms' | 'email'; to?: string; sentAt?: string }

/**
 * Sends a message to a client from Foundry (email or text), logged on their history.
 * `POST /api/clients/{id}/messages`. Asked of Foundry on 2026-12-06; until it exists the
 * sheet falls back to the iPad's Mail / Messages (see `sendNotAvailable`).
 */
export function useSendClientMessage() {
  return useMutation({
    mutationFn: ({ clientId, ...body }: ClientMessageInput) =>
      api.post<ClientMessageResult>(`/api/clients/${clientId}/messages`, body),
  });
}

/** This Foundry has no message sending yet (an older deploy): the route isn't there. */
export function sendNotAvailable(e: unknown): boolean {
  return e instanceof APIError && (e.status === 404 || e.status === 405 || e.code === 'PARSE_ERROR' || e.code === 'NOT_FOUND');
}
