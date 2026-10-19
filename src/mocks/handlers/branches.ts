import { http, HttpResponse } from 'msw'
import { visibleBranchIds } from '@/lib/authz'
import { store } from '@/mocks/store'
import { requireAuth } from './auth'

export const branchHandlers = [
  http.get('/api/branches', ({ request }) => {
    const auth = requireAuth(request)
    if (auth instanceof Response) return auth

    // Superadmin cần đủ danh sách để gán chi nhánh cho user (tên chi nhánh không
    // phải dữ liệu nghiệp vụ). Phạm vi chi nhánh ALL thấy tất cả; còn lại chỉ chi nhánh được gán.
    if (auth.session.isSuperAdmin) return HttpResponse.json(store.branches)
    const allowed = visibleBranchIds(auth.session, store.branches.map((b) => b.id))
    return HttpResponse.json(store.branches.filter((b) => allowed.includes(b.id)))
  }),
]
