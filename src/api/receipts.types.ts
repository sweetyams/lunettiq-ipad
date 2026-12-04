export interface Receipt {
  id: string;
  customerId: string;
  orderId?: string;
  amount?: number;
  insurerName?: string;
  /** R2 key (list rows). */
  pdfUrl?: string;
  /** 1-hour signed PDF link, on GET /api/admin/receipts/{id}. */
  signedPdfUrl?: string;
  receiptDate?: string;
  deliveryMode?: 'immediate' | 'scheduled' | 'print' | 'manual';
  scheduledDate?: string | null;
  scheduleReason?: ScheduleReason | null;
  status: 'draft' | 'sent' | 'scheduled' | 'delivered' | 'cancelled' | 'failed' | 'generated' | 'viewed';
  sentAt?: string;
  createdAt: string;
}

export interface SendReceiptPayload {
  resend?: boolean;
}

export type ScheduleReason = 'benefits_renewal' | 'fsa_year' | 'tax_year_split' | 'custom_hold';

/** Body of POST /api/admin/orders/{orderId}/receipt (Foundry insurance-receipts types.ts:89). */
export interface CreateReceiptPayload {
  receiptDate?: string;
  deliveryMode: 'immediate' | 'scheduled' | 'print' | 'manual';
  sendImmediately: boolean;
  scheduledDate?: string;
  scheduleReason?: ScheduleReason;
  scheduleNote?: string;
}
