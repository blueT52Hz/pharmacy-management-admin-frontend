import type { PageTour } from './guided-tour-types'

// Gom mọi file *-tour-steps.ts của các feature (registry rỗng là hợp lệ).
const modules = import.meta.glob<{ pageTours: PageTour[] }>('/src/features/**/*-tour-steps.ts', { eager: true })

const tourByRouteId = new Map<string, PageTour>()
for (const mod of Object.values(modules)) {
  for (const tour of mod.pageTours) {
    for (const routeId of tour.routeIds) {
      if (tourByRouteId.has(routeId)) {
        // Trùng routeId: giữ bản đầu, cảnh báo khi dev.
        if (import.meta.env.DEV) console.warn(`[guided-tour] routeId bị khai báo trùng: ${routeId}`)
        continue
      }
      tourByRouteId.set(routeId, tour)
    }
  }
}

/** Nhận routeId theo thứ tự gốc -> lá, trả tour của route sâu nhất có trong registry. */
export function findPageTour(matchedRouteIds: string[]): PageTour | undefined {
  for (let i = matchedRouteIds.length - 1; i >= 0; i--) {
    const tour = tourByRouteId.get(matchedRouteIds[i])
    if (tour) return tour
  }
  return undefined
}
