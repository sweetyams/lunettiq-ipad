import { describe, it, expect } from 'vitest';
import { STORE_FLOW_FOR, storeFlowFor } from '@/src/api/storeFlows';

describe('store lens flows', () => {
  it('sends the website Optical and Sunglasses flows to the store copies', () => {
    expect(storeFlowFor('3ed68465-5ce3-438d-af25-30e6300df51b')).toBe('8f47a827-566d-4084-a66b-e52ec55b013b');
    expect(storeFlowFor('af00b4c5-dfee-44d1-9f67-279e26ad8bd8')).toBe('874b6a0a-8750-487d-b7f0-c57e571997f7');
  });

  it('keeps any other flow as it is', () => {
    expect(storeFlowFor('some-demo-flow')).toBe('some-demo-flow');
  });

  it('never maps a store copy onward', () => {
    for (const copy of Object.values(STORE_FLOW_FOR)) expect(storeFlowFor(copy)).toBe(copy);
  });
});
