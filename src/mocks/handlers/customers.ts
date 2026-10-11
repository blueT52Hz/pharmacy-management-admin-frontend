import { createCustomerSchema, type CreateCustomerInput, type Customer } from '@/api/contract'
import { createCrudHandlers } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'

export const customerHandlers = createCrudHandlers<Customer, CreateCustomerInput>({
  permissionPrefix: 'customer',
  path: 'customers',
  collection: () => store.customers,
  createSchema: createCustomerSchema,
  idPrefix: 'k',
  auditEntityType: 'customer',
  auditLabel: (c) => `Khách hàng ${c.name}`,
  searchFields: (c) => [c.name, c.phone ?? '', c.address ?? ''],
  createDefaults: { isActive: true },
  // Hoá đơn ở Plan 05 trỏ customerId → không xoá cứng.
  deleteMode: 'soft',
  checkDuplicate: (input, items, editingId) => {
    // Nhiều khách KHÔNG có số điện thoại là hợp lệ (khách lẻ).
    // Chỉ chặn trùng khi thực sự có số.
    if (!input.phone) return null
    if (items.some((c) => c.phone === input.phone && c.id !== editingId)) {
      return { code: 'DUPLICATE_PHONE', message: 'Số điện thoại đã có khách khác dùng' }
    }
    return null
  },
})
