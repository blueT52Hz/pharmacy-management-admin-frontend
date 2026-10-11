import type { UseFormReturn } from 'react-hook-form'
import type { Supplier } from '@/api/contract'
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import type { HeaderValues } from './goods-receipt-line-rules'

type Props = {
  form: UseFormReturn<HeaderValues>
  branchName: string
  /** Chỉ NCC đang hợp tác (cộng NCC của phiếu đang sửa/xem nếu đã ngừng). */
  suppliers: Supplier[]
  disabled?: boolean
}

/** Đầu phiếu: chi nhánh (chỉ đọc), nhà cung cấp, ngày nhập, số hoá đơn, ghi chú. */
export function GoodsReceiptHeaderFields({
  form,
  branchName,
  suppliers,
  disabled,
}: Props) {
  return (
    <div className='grid gap-4 sm:grid-cols-2'>
      {/* Chỉ đọc: nhập vào chi nhánh đang làm việc, đổi ở switcher trên sidebar.
          Không dùng FormItem/FormLabel vì chúng cần FormField bao ngoài. */}
      <div className='space-y-2'>
        <Label>Chi nhánh</Label>
        <Input value={branchName} readOnly disabled />
      </div>

      <FormField
        control={form.control}
        name='supplierId'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Nhà cung cấp *</FormLabel>
            <Select
              value={field.value}
              onValueChange={field.onChange}
              disabled={disabled}
            >
              <FormControl>
                <SelectTrigger className='w-full'>
                  <SelectValue placeholder='Chọn nhà cung cấp' />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {suppliers.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name='receiptDate'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Ngày nhập *</FormLabel>
            <FormControl>
              <Input type='date' {...field} disabled={disabled} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name='invoiceNo'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Số hoá đơn</FormLabel>
            <FormControl>
              <Input {...field} value={field.value ?? ''} disabled={disabled} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name='note'
        render={({ field }) => (
          <FormItem className='sm:col-span-2'>
            <FormLabel>Ghi chú</FormLabel>
            <FormControl>
              <Textarea
                rows={2}
                {...field}
                value={field.value ?? ''}
                disabled={disabled}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  )
}
