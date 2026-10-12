import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { PriceBookPage } from '@/features/price-book'
import { priceBookSearchSchema } from '@/features/price-book/price-book-search'

export const Route = createFileRoute('/_authenticated/price-book/')({
  beforeLoad: requirePermission('drug:view'),
  component: PriceBookPage,
  validateSearch: priceBookSearchSchema,
})
