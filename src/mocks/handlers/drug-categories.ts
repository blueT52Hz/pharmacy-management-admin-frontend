import { http, HttpResponse } from 'msw'
import {
  createDrugCategorySchema,
  type CreateDrugCategoryInput, type DrugCategory,
} from '@/api/contract'
import { createCrudHandlers } from '@/mocks/lib/crud-handlers'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

const crud = createCrudHandlers<DrugCategory, CreateDrugCategoryInput>({
  permissionPrefix: 'drug_category',
  path: 'drug-categories',
  collection: () => store.drugCategories,
  setCollection: (next) => {
    store.drugCategories = next
  },
  createSchema: createDrugCategorySchema,
  idPrefix: 'c',
  auditEntityType: 'drug_category',
  auditLabel: (c) => `Nhóm thuốc ${c.name}`,
  searchFields: (c) => [c.name],
  createDefaults: {},
  // Nhóm không bị dữ liệu giao dịch tham chiếu, chỉ bị Drug — nên xoá cứng được,
  // với điều kiện không còn thuốc nào thuộc nhóm.
  deleteMode: 'hard',
  blockDelete: (c) => {
    const count = store.drugs.filter((d) => d.categoryId === c.id).length
    return count > 0
      ? `Không thể xoá: còn ${count} thuốc thuộc nhóm này. Hãy chuyển chúng sang nhóm khác trước.`
      : null
  },
  checkDuplicate: (input, items, editingId) => {
    if (items.some((c) => c.name === input.name && c.id !== editingId)) {
      return { code: 'DUPLICATE_NAME', message: 'Tên nhóm đã tồn tại' }
    }
    // parentId trỏ vào chính nó, hoặc trỏ vào nhóm đã là con của nó → vòng.
    if (input.parentId && editingId) {
      if (input.parentId === editingId) {
        return { code: 'INVALID_PARENT', message: 'Nhóm không thể là nhóm cha của chính nó' }
      }
      const child = items.find((c) => c.id === input.parentId)
      if (child?.parentId === editingId) {
        return { code: 'INVALID_PARENT', message: 'Không thể tạo vòng lặp nhóm cha con' }
      }
    }
    return null
  },
})

export const drugCategoryHandlers = [
  http.get('/api/drug-categories', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    return HttpResponse.json(store.drugCategories)
  }),
  // Bỏ handler GET của factory (phần tử đầu) để không chồng lên handler trên.
  ...crud.slice(1),
]
