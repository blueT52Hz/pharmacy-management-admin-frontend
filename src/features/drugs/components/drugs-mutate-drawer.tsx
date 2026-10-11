import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  updateDrugSchema,
  type DrugConversionInput,
  type DrugWithUnits,
  type UpdateDrugInput,
} from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useCreateDrug, useUpdateDrug } from '@/api/hooks/use-drugs'
import { useUnits } from '@/api/hooks/use-units'
import { validateConversions } from '@/lib/unit-conversion'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { getApiError } from '@/lib/get-api-error'
import { CREATE_DEFAULTS, toFormValues } from './drug-form-values'
import { DrugFormFields, RequiredSelectField } from './drug-form-fields'
import { DrugUnitConversionEditor } from './drug-unit-conversion-editor'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: DrugWithUnits
}

export function DrugsMutateDrawer({ open, onOpenChange, currentRow }: Props) {
  const isUpdate = !!currentRow
  const { data: units = [] } = useUnits()
  const { data: categories = [] } = useDrugCategories()
  const createDrug = useCreateDrug()
  const updateDrug = useUpdateDrug()
  // Lỗi bộ quy đổi do server trả (INVALID_CONVERSIONS), hiện ở khối editor.
  const [serverConvErrors, setServerConvErrors] = useState<string[]>([])

  // Cùng một schema cho cả tạo và sửa: tạo thì status mặc định 'active' và
  // server tự bỏ qua trường thừa.
  const form = useForm<UpdateDrugInput>({
    resolver: zodResolver(updateDrugSchema),
    defaultValues: currentRow ? toFormValues(currentRow) : CREATE_DEFAULTS,
  })

  const baseUnitId = form.watch('baseUnitId')
  const conversions = form.watch('conversions')

  const setConversions = (rows: DrugConversionInput[]) => {
    setServerConvErrors([])
    form.setValue('conversions', rows, { shouldValidate: form.formState.isSubmitted })
  }

  // Đổi đơn vị gốc: dòng của đơn vị đó phải có hệ số 1.
  const handleBaseUnitChange = (unitId: string) => {
    const rows = form.getValues('conversions')
    if (rows.some((r) => r.unitId === unitId)) {
      setConversions(rows.map((r) => (r.unitId === unitId ? { ...r, factor: 1 } : r)))
    } else if (rows.some((r) => !r.unitId)) {
      // Tái dùng dòng trống đầu tiên thay vì thêm dòng mới.
      let used = false
      setConversions(
        rows.map((r) => {
          if (used || r.unitId) return r
          used = true
          return { ...r, unitId, factor: 1 }
        })
      )
    } else {
      setConversions([
        ...rows,
        { unitId, factor: 1, allowLooseSale: true, sellPrice: 0 },
      ])
    }
  }

  const onSubmit = async (data: UpdateDrugInput) => {
    // Cùng hàm với handler — editor đã hiện lỗi, ở đây chỉ chặn không cho gửi.
    if (validateConversions(data.baseUnitId, data.conversions).length > 0) return

    try {
      if (currentRow) {
        await updateDrug.mutateAsync({ id: currentRow.id, input: data })
      } else {
        await createDrug.mutateAsync(data)
      }
      toast.success('Đã lưu thuốc')
      onOpenChange(false)
      form.reset()
    } catch (error) {
      const apiError = getApiError(error)
      if (apiError?.code === 'DUPLICATE_CODE') {
        form.setError('code', { message: apiError.message })
      } else if (apiError?.code === 'DUPLICATE_REGISTRATION') {
        form.setError('registrationNumber', { message: apiError.message })
      } else if (apiError?.code === 'INVALID_CONVERSIONS') {
        const details = Array.isArray(apiError.details)
          ? apiError.details.filter((d): d is string => typeof d === 'string')
          : []
        setServerConvErrors(details.length > 0 ? details : [apiError.message])
      } else {
        toast.error(apiError?.message ?? 'Đã có lỗi xảy ra!')
      }
    }
  }

  // Lỗi zod của từng dòng quy đổi (hệ số, giá, chưa chọn đơn vị) gom lại hiện dưới editor.
  const rowErrors = new Set<string>()
  const convFieldErrors = form.formState.errors.conversions
  if (convFieldErrors?.message) rowErrors.add(convFieldErrors.message)
  if (Array.isArray(convFieldErrors)) {
    for (const e of convFieldErrors) {
      if (e?.unitId) rowErrors.add('Có dòng chưa chọn đơn vị')
      if (e?.factor?.message) rowErrors.add(e.factor.message)
      if (e?.sellPrice?.message) rowErrors.add(e.sellPrice.message)
    }
  }
  const shownErrors = [...rowErrors, ...serverConvErrors]

  const isPending = createDrug.isPending || updateDrug.isPending

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v)
        form.reset()
        setServerConvErrors([])
      }}
    >
      <SheetContent className='flex flex-col sm:max-w-3xl'>
        <SheetHeader className='text-start'>
          <SheetTitle>{isUpdate ? 'Sửa thuốc' : 'Thêm thuốc'}</SheetTitle>
          <SheetDescription>
            {isUpdate
              ? 'Cập nhật thông tin thuốc và bộ đơn vị quy đổi. '
              : 'Nhập thông tin thuốc mới và cấu hình đơn vị quy đổi. '}
            Bấm Lưu khi hoàn tất.
          </SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form
            id='drugs-form'
            onSubmit={form.handleSubmit(onSubmit)}
            className='flex-1 space-y-6 overflow-y-auto px-4'
          >
            <DrugFormFields form={form} categories={categories} />

            <section className='space-y-3'>
              <h3 className='text-sm font-semibold'>Đơn vị và giá bán</h3>
              <div className='sm:w-1/2'>
                <RequiredSelectField
                  form={form}
                  name='baseUnitId'
                  label='Đơn vị gốc'
                  emptyMessage='Chưa chọn đơn vị gốc'
                  items={units.map((u) => ({ value: u.id, label: u.name }))}
                  onChange={handleBaseUnitChange}
                />
              </div>
              <DrugUnitConversionEditor
                value={conversions}
                onChange={setConversions}
                baseUnitId={baseUnitId}
                units={units}
                disabled={isPending}
              />
              {shownErrors.length > 0 && (
                <ul className='text-destructive space-y-1 text-sm'>
                  {shownErrors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
            </section>
          </form>
        </Form>
        <SheetFooter className='gap-2'>
          <SheetClose asChild>
            <Button variant='outline'>Đóng</Button>
          </SheetClose>
          <Button form='drugs-form' type='submit' disabled={isPending}>
            Lưu
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
