/**
 * The Shopify variant a frame is sold as. A payment link is made of variants, so an order
 * without one can't be paid from the iPad. The catalogue list may not carry variants; the
 * product page always does, so that is the fallback.
 */
import type { QueryClient } from '@tanstack/react-query';
import { api } from '@/src/api/client';
import type { Product, ProductDetail, ProductVariant } from '@/src/api/products.types';
import { pickFrameVariant } from './families';

type WithVariants = Product & { variants?: ProductVariant[] };

/** From what the iPad already holds; undefined when the list has no variants. */
export function listedFrameVariantId(product: Product | undefined): string | undefined {
  return pickFrameVariant((product as WithVariants | undefined)?.variants)?.shopifyId;
}

/** As above, asking Foundry for the product when the list has no variants. */
export async function frameVariantId(qc: QueryClient, product: Product): Promise<string | undefined> {
  const listed = listedFrameVariantId(product);
  if (listed) return listed;
  const id = product.id ?? product.shopifyId;
  if (!id) return undefined;
  try {
    const detail = await qc.fetchQuery({
      queryKey: ['products', 'variants-of', id],
      queryFn: () => api.get<ProductDetail>(`/api/storefront/products/${id}`),
      staleTime: 5 * 60 * 1000,
    });
    return pickFrameVariant(detail?.variants)?.shopifyId;
  } catch {
    return undefined;
  }
}
