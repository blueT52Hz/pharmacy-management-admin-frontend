export type TourPlacement = 'top' | 'bottom' | 'left' | 'right' | 'center' | 'auto'

export type TourStep = {
  /** Giá trị data-tour của phần tử, KHÔNG kèm selector (ví dụ 'products-add'). */
  target: string
  title: string
  content: string
  /** Mặc định 'bottom'. */
  placement?: TourPlacement
}

export type PageTour = {
  /** routeId TanStack, ví dụ '/_authenticated/products/', '/_authenticated/goods-receipts/$id'. */
  routeIds: string[]
  title: string
  steps: TourStep[]
}

// Quy ước file bước: src/features/**/*-tour-steps.ts, export const pageTours: PageTour[] = [...]
