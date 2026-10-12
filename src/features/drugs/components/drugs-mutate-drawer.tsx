import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  updateDrugSchema, type DqgNationalDrug, type DrugConversionInput,
  type DrugListItem, type DrugType, type UpdateDrugInput,
} from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useCreateDrug, useUpdateDrug } from '@/api/hooks/use-drugs'
import { useUnits } from '@/api/hooks/use-units'
import { validateConversions } from '@/lib/unit-conversion'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import {
  Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle,
} from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { collectConversionErrors, mapDrugApiError, tabOfErrors, type DrugFormTab } from './drug-form-errors'
import { DrugFormDescriptionTab } from './drug-form-description-tab'
import { DrugFormExtraFields } from './drug-form-extra-fields'
import { DrugFormFields } from './drug-form-fields'
import { DrugFormHiddenErrors } from './drug-form-inputs'
import { DrugFormNationalFields, applyNationalDrug } from './drug-form-national-fields'
import { DrugFormUnitsSection } from './drug-form-units-section'
import { createDefaults, toFormValues, withBaseUnitRow } from './drug-form-values'
import { GoodsFormStockFields } from './goods-form-stock-fields'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: DrugListItem
  /** Loại hàng khi tạo — không đổi được trong form. */
  createType?: DrugType
  /** Giá trị điền sẵn khi "Sao chép". */
  prefill?: UpdateDrugInput | null
  /** Thuốc DQG điền sẵn khi "Thêm vào hàng hóa" từ màn tra cứu. */
  prefillNational?: DqgNationalDrug | null
}

export function DrugsMutateDrawer({
  open, onOpenChange, currentRow, createType, prefill, prefillNational,
}: Props) {
  const isUpdate = !!currentRow
  const { data: units = [] } = useUnits()
  const { data: categories = [] } = useDrugCategories()
  const createDrug = useCreateDrug()
  const updateDrug = useUpdateDrug()
  // Lỗi bộ quy đổi do server trả (INVALID_CONVERSIONS), hiện ở khối editor.
  const [serverConvErrors, setServerConvErrors] = useState<string[]>([])
  const [tab, setTab] = useState<DrugFormTab>('info')

  // Cùng một schema cho cả tạo và sửa: tạo thì status mặc định 'active'.
  const form = useForm<UpdateDrugInput>({
    resolver: zodResolver(updateDrugSchema),
    defaultValues: currentRow
      ? toFormValues(currentRow)
      : (prefill ?? createDefaults(createType ?? 'drug')),
  })

  const type = form.watch('type')
  const baseUnitId = form.watch('baseUnitId')
  const conversions = form.watch('conversions')

  const setConversions = (rows: DrugConversionInput[]) => {
    setServerConvErrors([])
    form.setValue('conversions', rows, { shouldValidate: form.formState.isSubmitted })
  }

  // Đổi đơn vị gốc: dòng của đơn vị đó phải có hệ số 1.
  const handleBaseUnitChange = (unitId: string) =>
    setConversions(withBaseUnitRow(form.getValues('conversions'), unitId))

  // Điền từ DQG (màn tra cứu) khi mở — chờ danh sách đơn vị để ghép đơn vị gốc theo tên.
  const appliedNationalId = useRef<string | null>(null)
  useEffect(() => {
    if (!open || !prefillNational || units.length === 0) return
    if (appliedNationalId.current === prefillNational.nationalDrugId) return
    appliedNationalId.current = prefillNational.nationalDrugId
    applyNationalDrug(form, prefillNational, units)
    const unitId = form.getValues('baseUnitId')
    if (unitId) form.setValue('conversions', withBaseUnitRow(form.getValues('conversions'), unitId))
  }, [open, prefillNational, units, form])

  const onSubmit = async (data: UpdateDrugInput) => {
    // Cùng hàm với handler — editor đã hiện lỗi, ở đây chỉ chặn không cho gửi.
    if (validateConversions(data.baseUnitId, data.conversions).length > 0) return
    try {
      if (currentRow) await updateDrug.mutateAsync({ id: currentRow.id, input: data })
      else await createDrug.mutateAsync(data)
      toast.success(data.type === 'drug' ? 'Đã lưu thuốc' : 'Đã lưu hàng hóa')
      onOpenChange(false)
      form.reset()
      setTab('info') // đóng sau khi lưu không đi qua onOpenChange của Sheet → tự đưa tab về Thông tin
    } catch (error) {
      const apiError = getApiError(error)
      // Mọi ô nhận lỗi server đều ở tab Thông tin.
      if (mapDrugApiError(form, apiError, setServerConvErrors)) setTab('info')
      else toast.error(apiError?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  const shownErrors = [
    ...collectConversionErrors(form.formState.errors.conversions),
    ...serverConvErrors,
  ]

  const isPending = createDrug.isPending || updateDrug.isPending
  const isDrug = type === 'drug'
  const noun = isDrug ? 'thuốc' : 'hàng hóa'

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v)
        form.reset()
        setServerConvErrors([])
        setTab('info')
      }}
    >
      <SheetContent className='flex flex-col sm:max-w-3xl'>
        <SheetHeader className='text-start'>
          <SheetTitle>{isUpdate ? `Sửa ${noun}` : `Thêm ${noun}`}</SheetTitle>
          <SheetDescription>
            {isUpdate
              ? `Cập nhật thông tin ${noun} và bộ đơn vị quy đổi. `
              : `Nhập thông tin ${noun} mới và cấu hình đơn vị quy đổi. `}
            Bấm Lưu khi hoàn tất.
          </SheetDescription>
        </SheetHeader>
        <Form {...form}>
          <form
            id='drugs-form'
            onSubmit={form.handleSubmit(onSubmit, (errors) => setTab(tabOfErrors(errors)))}
            className='flex-1 overflow-y-auto px-4'
          >
            <Tabs value={tab} onValueChange={(v) => setTab(v as DrugFormTab)}>
              <TabsList>
                <TabsTrigger value='info'>Thông tin</TabsTrigger>
                <TabsTrigger value='description'>
                  Mô tả
                  {(form.formState.errors.description || form.formState.errors.orderNote) && (
                    <span className='bg-destructive ms-1 size-2 rounded-full' aria-label='Có lỗi' />
                  )}
                </TabsTrigger>
              </TabsList>
              <TabsContent value='info' className='space-y-6 pt-2'>
                {/* Lỗi của field không có ô ở loại hàng này (TYPE_LOCKED, field dược bị ẩn...). */}
                <DrugFormHiddenErrors
                  form={form}
                  names={isDrug ? ['type', 'trackLots', 'openingStock'] : ['type', 'isPrescriptionOnly', 'nationalDrugId']}
                />
                {isDrug && (
                  <DrugFormNationalFields
                    form={form}
                    units={units}
                    isUpdate={isUpdate}
                    onBaseUnitChange={handleBaseUnitChange}
                  />
                )}
                <DrugFormFields form={form} categories={categories} />
                <DrugFormExtraFields form={form} />
                {!isDrug && (
                  <GoodsFormStockFields
                    form={form}
                    isUpdate={isUpdate}
                    lotsLocked={isUpdate && (currentRow?.qtyOnHand ?? 0) !== 0}
                  />
                )}
                <DrugFormUnitsSection
                  form={form}
                  units={units}
                  baseUnitId={baseUnitId}
                  conversions={conversions}
                  onConversionsChange={setConversions}
                  onBaseUnitChange={handleBaseUnitChange}
                  errors={shownErrors}
                  disabled={isPending}
                />
              </TabsContent>
              <TabsContent value='description' className='pt-2'>
                <DrugFormDescriptionTab form={form} />
              </TabsContent>
            </Tabs>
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
