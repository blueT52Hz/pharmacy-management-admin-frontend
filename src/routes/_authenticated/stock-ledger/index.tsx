import { createFileRoute } from '@tanstack/react-router'
import { requirePermission } from '@/lib/require-permission'
import { StockLedger } from '@/features/stock-ledger'

export const Route = createFileRoute('/_authenticated/stock-ledger/')({
  beforeLoad: requirePermission('stock:read'),
  component: StockLedger,
})
