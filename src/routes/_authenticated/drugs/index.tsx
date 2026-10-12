import { createFileRoute, redirect } from '@tanstack/react-router'

// Link cũ /drugs → Danh sách hàng hóa.
export const Route = createFileRoute('/_authenticated/drugs/')({
  beforeLoad: () => {
    throw redirect({ to: '/products' })
  },
})
