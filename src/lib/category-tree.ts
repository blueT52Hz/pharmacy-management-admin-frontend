import type { DrugCategory } from '@/api/contract'

export type CategoryNode = DrugCategory & { depth: number; children: CategoryNode[] }

/** Dựng cây từ danh sách phẳng (parentId). Nhóm có cha không tồn tại coi là gốc. Sắp theo thứ tự rồi tên. */
export function buildCategoryTree(cats: DrugCategory[]): CategoryNode[] {
  const ids = new Set(cats.map((c) => c.id))
  const byParent = new Map<string | null, DrugCategory[]>()
  for (const c of cats) {
    const key = c.parentId && ids.has(c.parentId) ? c.parentId : null
    byParent.set(key, [...(byParent.get(key) ?? []), c])
  }
  const build = (parentId: string | null, depth: number): CategoryNode[] =>
    (byParent.get(parentId) ?? [])
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'vi'))
      .map((c) => ({ ...c, depth, children: build(c.id, depth + 1) }))
  return build(null, 0)
}

/** Duỗi cây thành danh sách theo thứ tự hiển thị (cha trước con). */
export function flattenTree(nodes: CategoryNode[]): CategoryNode[] {
  return nodes.flatMap((n) => [n, ...flattenTree(n.children)])
}

/** Tập id gồm các nhóm gốc và MỌI nhóm con cháu — lọc theo nhóm cha phải ra cả hàng nhóm con. */
export function descendantCategoryIds(cats: DrugCategory[], rootIds: string[]): Set<string> {
  const out = new Set(rootIds)
  let grew = true
  while (grew) {
    grew = false
    for (const c of cats) {
      if (c.parentId && out.has(c.parentId) && !out.has(c.id)) {
        out.add(c.id)
        grew = true
      }
    }
  }
  return out
}
