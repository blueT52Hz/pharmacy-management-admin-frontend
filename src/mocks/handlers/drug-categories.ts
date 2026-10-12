import { http, HttpResponse } from 'msw'
import {
  createDrugCategorySchema,
  type CreateDrugCategoryInput, type DrugCategory,
} from '@/api/contract'
import { descendantCategoryIds } from '@/lib/category-tree'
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
  auditLabel: (c) => `Nhóm hàng ${c.name}`,
  searchFields: (c) => [c.name],
  createDefaults: {},
  // Nhóm không bị dữ liệu giao dịch tham chiếu, chỉ bị Drug — nên xoá cứng được,
  // với điều kiện không còn hàng hóa nào thuộc nhóm.
  deleteMode: 'hard',
  blockDelete: (c) => {
    const count = store.drugs.filter((d) => d.categoryId === c.id).length
    return count > 0
      ? `Không thể xoá: còn ${count} hàng hóa thuộc nhóm này. Hãy chuyển chúng sang nhóm khác trước.`
      : null
  },
  checkDuplicate: (input, items, editingId) => {
    if (items.some((c) => c.name === input.name && c.id !== editingId)) {
      return { code: 'DUPLICATE_NAME', message: 'Tên nhóm đã tồn tại' }
    }
    if (input.parentId && editingId) {
      if (input.parentId === editingId) {
        return { code: 'INVALID_PARENT', message: 'Nhóm không thể là nhóm cha của chính nó' }
      }
      // Cha mới nằm trong cây con của chính nó → vòng (mọi độ sâu).
      if (descendantCategoryIds(items, [editingId]).has(input.parentId)) {
        return { code: 'INVALID_PARENT', message: 'Không thể chọn nhóm con làm nhóm cha' }
      }
    }
    return null
  },
})

export const drugCategoryHandlers = [
  http.get('/api/drug-categories', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth
    // Đếm cộng dồn nhóm con, chỉ hàng đang kinh doanh.
    const active = store.drugs.filter((d) => d.status === 'active')
    return HttpResponse.json(
      store.drugCategories.map((c) => {
        const ids = descendantCategoryIds(store.drugCategories, [c.id])
        return { ...c, productCount: active.filter((d) => ids.has(d.categoryId)).length }
      })
    )
  }),
  // Bỏ handler GET của factory (phần tử đầu) để không chồng lên handler trên.
  ...crud.slice(1),
]
