import { useMemo, useState } from 'react'
import { containsVi } from '@/lib/text'
import type { CategoryNode } from '@/lib/category-tree'

/**
 * Trạng thái mở/thu cây. Lưu tập nhóm ĐÓNG (không phải tập mở) để mặc định mọi nhóm
 * đều mở kể cả khi dữ liệu về sau lần render đầu.
 * Khi có từ khoá: hiện nhóm khớp + mọi tổ tiên (tự mở cha); nếu cha khớp thì hiện
 * toàn bộ con cháu để giữ ngữ cảnh; nhánh không khớp gì thì ẩn.
 */
export function useCategoryTreeState(nodes: CategoryNode[], search: string) {
  const [closed, setClosed] = useState<Set<string>>(() => new Set())

  const visible = useMemo(() => {
    const out: CategoryNode[] = []
    // ancestorHit: có tổ tiên khớp từ khoá → giữ nguyên nhánh này.
    const walk = (list: CategoryNode[], ancestorHit: boolean): boolean => {
      let any = false
      for (const n of list) {
        const start = out.length
        out.push(n)
        const hit = ancestorHit || !search || containsVi(n.name, search)
        const showChildren = search ? true : !closed.has(n.id)
        const childHit =
          n.children.length > 0 && showChildren
            ? walk(n.children, hit && !!search)
            : false
        // Khi tìm kiếm: bỏ cả nhánh nếu không khớp chính nó, tổ tiên, hay con cháu.
        if (search && !hit && !childHit) out.splice(start)
        else any = true
      }
      return any
    }
    walk(nodes, false)
    return out
  }, [nodes, search, closed])

  return {
    visible,
    isOpen: (id: string) => Boolean(search) || !closed.has(id),
    toggle: (id: string) =>
      setClosed((prev) => {
        const next = new Set(prev)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        return next
      }),
  }
}
