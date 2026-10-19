import { useMemo, useState } from 'react'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { illustrativeInt } from '@/lib/illustrative-values'
import { BeMissing } from '@/components/be-missing'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

/**
 * "Chọn nhóm hàng" như KiotViet: tick nhóm → Xong trả về id nhóm đã chọn KÈM mọi nhóm con
 * (productCount của nhóm cha đã cộng dồn nhóm con nên chọn cha = lấy cả con).
 */
export function DocCategoryPickerDialog({ open, onClose, onDone }: {
  open: boolean
  onClose: () => void
  onDone: (categoryIds: string[]) => void
}) {
  const { data: cats = [], isLoading } = useDrugCategories()
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<Set<string>>(new Set())

  // Xếp theo cây (cha rồi con) để thụt lề; nhóm mồ côi coi như gốc.
  const rows = useMemo(() => {
    const ids = new Set(cats.map((c) => c.id))
    const kids = new Map<string | null, typeof cats>()
    for (const c of cats) {
      const p = c.parentId && ids.has(c.parentId) ? c.parentId : null
      kids.set(p, [...(kids.get(p) ?? []), c])
    }
    const out: { cat: (typeof cats)[number]; depth: number }[] = []
    const walk = (p: string | null, depth: number) => {
      for (const c of [...(kids.get(p) ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'vi'))) {
        out.push({ cat: c, depth })
        walk(c.id, depth + 1)
      }
    }
    walk(null, 0)
    return out
  }, [cats])
  const needle = q.trim().toLowerCase()
  const shown = rows.filter((r) => r.cat.name.toLowerCase().includes(needle))
  const allShown = shown.length > 0 && shown.every((r) => picked.has(r.cat.id))

  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s)
      if (!n.delete(id)) n.add(id)
      return n
    })
  const toggleAll = () =>
    setPicked((s) => {
      const n = new Set(s)
      for (const r of shown) {
        if (allShown) n.delete(r.cat.id)
        else n.add(r.cat.id)
      }
      return n
    })

  const close = () => { setQ(''); setPicked(new Set()); onClose() }
  const done = () => {
    // Mở rộng xuống mọi nhóm con.
    const all = new Set(picked)
    let grew = true
    while (grew) {
      grew = false
      for (const c of cats) if (c.parentId && all.has(c.parentId) && !all.has(c.id)) { all.add(c.id); grew = true }
    }
    const ids = [...all]
    close()
    onDone(ids)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className='sm:max-w-md'>
        <DialogHeader className='text-start'>
          <DialogTitle>Chọn nhóm hàng</DialogTitle>
          <DialogDescription className='sr-only'>Chọn các nhóm hàng để thêm toàn bộ hàng đang kinh doanh của nhóm vào phiếu</DialogDescription>
        </DialogHeader>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder='Tìm nhóm hàng' aria-label='Tìm nhóm hàng' />
        <label className='flex cursor-pointer items-center gap-2 text-sm font-medium'>
          <Checkbox checked={allShown} onCheckedChange={toggleAll} aria-label='Chọn tất cả' />
          Chọn tất cả
        </label>
        <ul className='max-h-80 overflow-y-auto rounded-md border'>
          {isLoading && <li className='text-muted-foreground px-3 py-2 text-sm'>Đang tải...</li>}
          {!isLoading && shown.length === 0 && <li className='text-muted-foreground px-3 py-2 text-sm'>Không có nhóm hàng</li>}
          {shown.map(({ cat, depth }) => (
            <li key={cat.id}>
              <label className='hover:bg-accent flex cursor-pointer items-center gap-2 px-3 py-2 text-sm' style={{ paddingInlineStart: 12 + (needle ? 0 : depth * 20) }}>
                <Checkbox checked={picked.has(cat.id)} onCheckedChange={() => toggle(cat.id)} />
                <span className='min-w-0 flex-1 truncate'>{cat.name}</span>
                <span className='text-muted-foreground text-xs'>
                  {cat.productCount === undefined
                    ? <BeMissing>{illustrativeInt(`cat:${cat.id}`, 0, 40)}</BeMissing>
                    : cat.productCount.toLocaleString('vi-VN')}
                </span>
              </label>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant='outline' onClick={close}>Bỏ qua</Button>
          <Button onClick={done} disabled={picked.size === 0}>Xong</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
