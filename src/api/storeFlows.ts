/**
 * Lunettiq live: the website's lens flows → the store's own copies in Foundry admin
 * ("iPad · Optical", "iPad · Sunglasses"). Same steps and prices, but every prescription
 * lens can be picked (the website shows them as coming soon) and there is no Book
 * Appointment / Learn more step. The copies have no product rules, so the website never
 * resolves them; the store asks for them by ID. Other tenants have no entry and keep the
 * flow their products resolve to.
 */
export const STORE_FLOW_FOR: Readonly<Record<string, string>> = {
  '3ed68465-5ce3-438d-af25-30e6300df51b': '8f47a827-566d-4084-a66b-e52ec55b013b', // Optical → iPad · Optical
  'af00b4c5-dfee-44d1-9f67-279e26ad8bd8': '874b6a0a-8750-487d-b7f0-c57e571997f7', // Sunglasses → iPad · Sunglasses
};

/** The flow the store uses for a product whose website flow is `flowId`. */
export function storeFlowFor(flowId: string): string {
  return STORE_FLOW_FOR[flowId] ?? flowId;
}

/** The website flow a store copy was made from, or null when `flowId` is no store copy. */
export function websiteFlowFor(flowId: string): string | null {
  return Object.entries(STORE_FLOW_FOR).find(([, copy]) => copy === flowId)?.[0] ?? null;
}
