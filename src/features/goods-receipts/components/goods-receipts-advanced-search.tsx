import { useState, type FormEvent } from 'react'
import { ChevronDown } from 'lucide-react'
import { isRealDomain } from '@/api/real-domains'
import { BeMissingNote } from '@/components/be-missing'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useGoodsReceiptsSearch } from './use-goods-receipts-search'

type Fields = { code: string; productQ: string; supplierQ: string; lotQ: string; noteQ: string; itemNoteQ: string }
const EMPTY: Fields = { code: '', productQ: '', supplierQ: '', lotQ: '', noteQ: '', itemNoteQ: '' }

/** Nút ▾ cạnh ô tìm (KiotViet): mã phiếu, mã/tên hàng, mã/tên NCC; "Mở rộng" thêm lô/HSD, ghi chú phiếu / ghi chú hàng hóa. */
export function GoodsReceiptsAdvancedSearch() {
  const { search, patch } = useGoodsReceiptsSearch()
  const [open, setOpen] = useState(false)
  const [more, setMore] = useState(false)
  const [f, setF] = useState<Fields>(EMPTY)
  const real = isRealDomain('goods-receipt')
  // Chế độ BE chỉ tìm theo mã phiếu / số HĐ (`search`); các ô còn lại khoá.
  const BE_FIELDS: Array<keyof Fields> = ['code']
  const active = Boolean(search.productQ || search.supplierQ || search.lotQ || search.noteQ || search.itemNoteQ)

  const onOpenChange = (o: boolean) => {
    if (o) {
      setF({ code: search.code ?? '', productQ: search.productQ ?? '', supplierQ: search.supplierQ ?? '', lotQ: search.lotQ ?? '', noteQ: search.noteQ ?? '', itemNoteQ: search.itemNoteQ ?? '' })
      setMore(Boolean(search.lotQ || search.noteQ || search.itemNoteQ))
    }
    setOpen(o)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v = (s: string) => s.trim() || undefined
    patch(real
      ? { code: v(f.code) }
      : { code: v(f.code), productQ: v(f.productQ), supplierQ: v(f.supplierQ), lotQ: v(f.lotQ), noteQ: v(f.noteQ), itemNoteQ: v(f.itemNoteQ) })
    setOpen(false)
  }
  const field = (key: keyof Fields, label: string, placeholder: string) => {
    const locked = real && !BE_FIELDS.includes(key)
    return (
      <div className='grid gap-1.5'>
        <Label htmlFor={`gr-adv-${key}`} className='text-xs'>{label}</Label>
        <Input id={`gr-adv-${key}`} className='h-8' placeholder={placeholder} disabled={locked} value={locked ? '' : f[key]}
          onChange={(e) => setF((x) => ({ ...x, [key]: e.target.value }))} />
        {locked && <BeMissingNote />}
      </div>
    )
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button variant={active ? 'secondary' : 'ghost'} size='icon' className='size-8' aria-label='Tìm kiếm nâng cao'>
          <ChevronDown className='size-4' />
        </Button>
      </PopoverTrigger>
      <PopoverContent align='end' className='w-80'>
        <form onSubmit={submit} className='space-y-3'>
          {field('code', 'Theo mã phiếu nhập', 'Mã phiếu')}
          {field('productQ', 'Theo mã, tên hàng', 'Mã hoặc tên hàng')}
          {field('supplierQ', 'Theo mã, tên NCC', 'Mã hoặc tên nhà cung cấp')}
          {more ? (
            <>
              {field('lotQ', 'Theo lô, hạn sử dụng', 'Số lô hoặc HSD (dd/mm/yyyy)')}
              {field('noteQ', 'Theo ghi chú', 'Ghi chú phiếu nhập')}
              {field('itemNoteQ', 'Theo ghi chú hàng hóa', 'Ghi chú hàng hóa')}
            </>
          ) : (
            <Button type='button' variant='link' size='sm' className='h-auto p-0' onClick={() => setMore(true)}>Mở rộng</Button>
          )}
          <div className='flex justify-end gap-2'>
            <Button type='submit' size='sm'>Tìm kiếm</Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
