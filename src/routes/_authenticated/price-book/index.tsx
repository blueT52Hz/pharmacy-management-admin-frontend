import { createFileRoute } from '@tanstack/react-router'
import { requireChainWide } from '@/lib/require-permission'
import { PriceBookPage } from '@/features/price-book'
import { priceBookSearchSchema } from '@/features/price-book/price-book-search'

export const Route = createFileRoute('/_authenticated/price-book/')({
  beforeLoad: requireChainWide('product:read'),
  component: PriceBookPage,
  validateSearch: priceBookSearchSchema,
})
