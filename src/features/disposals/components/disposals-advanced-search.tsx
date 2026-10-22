import { useState, type FormEvent } from 'react'
import { ChevronDown } from 'lucide-react'
import { isRealDomain } from '@/api/real-domains'
import { BeMissingNote } from '@/components/be-missing'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useDisposalsSearch } from './use-disposals-search'

type Fields = { code: string; productQ: string; lotQ: string }

/**
 * Nút ▾ cạnh ô tìm (KiotViet): tìm theo mã phiếu, mã/tên hàng, lô/HSD.
 * Mở ra lấy giá trị đang lọc trên URL; bấm Tìm mới ghi URL (không gọi API mỗi phím).
 */
export function DisposalsAdvancedSearch() {
  const { search, patch } = useDisposalsSearch()
  const [open, setOpen] = useState(false)
  const [f, setF] = useState<Fields>({ code: '', productQ: '', lotQ: '' })
  // Chế độ BE chỉ tìm theo mã phiếu; hàng/lô khoá (R16).
  const real = isRealDomain('disposal')
  const active = Boolean(search.productQ || search.lotQ)

  const onOpenChange = (o: boolean) => {
    if (o) setF({ code: search.code ?? '', productQ: search.productQ ?? '', lotQ: search.lotQ ?? '' })
    setOpen(o)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v = (s: string) => s.trim() || undefined
    patch(real ? { code: v(f.code) } : { code: v(f.code), productQ: v(f.productQ), lotQ: v(f.lotQ) })
    setOpen(false)
  }
  const field = (key: keyof Fields, label: string, placeholder: string) => {
    const locked = real && key !== 'code'
    return (
      <div className='grid gap-1.5'>
        <Label htmlFor={`dp-adv-${key}`} className='text-xs'>{label}</Label>
        <Input id={`dp-adv-${key}`} className='h-8' placeholder={placeholder} disabled={locked} value={locked ? '' : f[key]}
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
          {field('code', 'Theo mã xuất hủy', 'Mã phiếu')}
          {field('productQ', 'Theo mã, tên hàng', 'Mã hoặc tên hàng')}
          {field('lotQ', 'Theo lô, hạn sử dụng', 'Số lô hoặc HSD (dd/mm/yyyy)')}
          <div className='flex justify-end gap-2'>
            <Button type='button' variant='ghost' size='sm'
              onClick={() => setF({ code: '', productQ: '', lotQ: '' })}>Xoá</Button>
            <Button type='submit' size='sm'>Tìm</Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
