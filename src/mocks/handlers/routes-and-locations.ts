import {
  createLocationSchema, createRouteSchema,
  type AdministrationRoute, type ShelfLocation,
} from '@/api/contract'
import { store } from '@/mocks/store'
import { createNameCatalogHandlers } from './name-catalog-handlers'

export const routeHandlers = createNameCatalogHandlers<AdministrationRoute>({
  path: 'routes',
  idPrefix: 'r',
  auditEntityType: 'route',
  label: 'Đường dùng',
  createSchema: createRouteSchema,
  collection: () => store.routes,
  setCollection: (next) => {
    store.routes = next
  },
  usageCount: (id) => store.drugs.filter((d) => d.routeId === id).length,
})

export const locationHandlers = createNameCatalogHandlers<ShelfLocation>({
  path: 'locations',
  idPrefix: 'l',
  auditEntityType: 'location',
  label: 'Vị trí',
  createSchema: createLocationSchema,
  collection: () => store.locations,
  setCollection: (next) => {
    store.locations = next
  },
  usageCount: (id) => store.drugs.filter((d) => d.locationIds.includes(id)).length,
})
