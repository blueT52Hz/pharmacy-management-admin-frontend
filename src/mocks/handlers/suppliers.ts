import { createSupplierSchema, type CreateSupplierInput, type Supplier } from '@/api/contract'
import { createCrudHandlers } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'

export const supplierHandlers = createCrudHandlers<Supplier, CreateSupplierInput>({
  permissionPrefix: 'supplier',
  path: 'suppliers',
  collection: () => store.suppliers,
  createSchema: createSupplierSchema,
  idPrefix: 's',
  auditEntityType: 'supplier',
  auditLabel: (s) => `Nhà cung cấp ${s.name}`,
  searchFields: (s) => [s.code, s.name, s.taxCode, s.phone, s.contactPerson],
  createDefaults: { isActive: true },
  // Phiếu nhập ở Plan 04 trỏ supplierId → không xoá cứng.
  deleteMode: 'soft',
  checkDuplicate: (input, items, editingId) => {
    if (items.some((s) => s.code === input.code && s.id !== editingId)) {
      return { code: 'DUPLICATE_CODE', message: `Mã ${input.code} đã tồn tại` }
    }
    if (items.some((s) => s.taxCode === input.taxCode && s.id !== editingId)) {
      return { code: 'DUPLICATE_TAX_CODE', message: 'Mã số thuế đã tồn tại' }
    }
    return null
  },
})
