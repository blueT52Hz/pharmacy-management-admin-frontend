import { useState, type FormEvent } from 'react'
import { ChevronDown } from 'lucide-react'
import { isRealDomain } from '@/api/real-domains'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { usePurchaseReturnsSearch } from './use-purchase-returns-search'

type Fields = { code: string; productQ: string; supplierQ: string; receiptQ: string; noteQ: string }
const EMPTY: Fields = { code: '', productQ: '', supplierQ: '', receiptQ: '', noteQ: '' }

/** Nút ▾ cạnh ô tìm: mã phiếu trả, mã/tên hàng, mã/tên NCC; "Mở rộng" thêm mã phiếu nhập, ghi chú. */
export function PurchaseReturnsAdvancedSearch() {
  const { search, patch } = usePurchaseReturnsSearch()
  const [open, setOpen] = useState(false)
  const [more, setMore] = useState(false)
  const [f, setF] = useState<Fields>(EMPTY)
  // BE chỉ tìm theo mã phiếu: các ô còn lại khoá.
  const real = isRealDomain('purchase-return')
  const active = Boolean(search.productQ || search.supplierQ || search.receiptQ || search.noteQ)

  const onOpenChange = (o: boolean) => {
    if (o) {
      setF({ code: search.code ?? '', productQ: search.productQ ?? '', supplierQ: search.supplierQ ?? '', receiptQ: search.receiptQ ?? '', noteQ: search.noteQ ?? '' })
      setMore(Boolean(search.receiptQ || search.noteQ))
    }
    setOpen(o)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v = (s: string) => s.trim() || undefined
    if (real) patch({ code: v(f.code) })
    else patch({ code: v(f.code), productQ: v(f.productQ), supplierQ: v(f.supplierQ), receiptQ: v(f.receiptQ), noteQ: v(f.noteQ) })
    setOpen(false)
  }
  const field = (key: keyof Fields, label: string, placeholder: string) => (
    <div className='grid gap-1.5'>
      <Label htmlFor={`pr-adv-${key}`} className='text-xs'>{label}</Label>
      <Input id={`pr-adv-${key}`} className='h-8' disabled={real && key !== 'code'} placeholder={real && key !== 'code' ? 'BE chưa hỗ trợ' : placeholder} value={f[key]}
        onChange={(e) => setF((x) => ({ ...x, [key]: e.target.value }))} />
    </div>
  )

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button variant={active ? 'secondary' : 'ghost'} size='icon' className='size-8' aria-label='Tìm kiếm nâng cao'>
          <ChevronDown className='size-4' />
        </Button>
      </PopoverTrigger>
      <PopoverContent align='end' className='w-80'>
        <form onSubmit={submit} className='space-y-3'>
          {field('code', 'Theo mã phiếu trả', 'Mã phiếu trả')}
          {field('productQ', 'Theo mã, tên hàng', 'Mã hoặc tên hàng')}
          {field('supplierQ', 'Theo mã, tên NCC', 'Mã hoặc tên nhà cung cấp')}
          {more ? (
            <>
              {field('receiptQ', 'Theo mã phiếu nhập', 'Mã phiếu nhập gốc')}
              {field('noteQ', 'Theo ghi chú', 'Ghi chú phiếu trả')}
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
