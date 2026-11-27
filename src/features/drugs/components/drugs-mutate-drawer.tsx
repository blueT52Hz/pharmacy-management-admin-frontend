import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  updateDrugSchema, type DqgNationalDrug, type DrugConversionInput,
  type DrugListItem, type DrugType, type UpdateDrugInput,
} from '@/api/contract'
import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { fetchCatalogDrugByCode } from '@/api/hooks/use-catalog-drugs-be'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useUnits } from '@/api/hooks/use-units'
import { validateConversions } from '@/lib/unit-conversion'
import { getApiError } from '@/lib/get-api-error'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { beUpdateDrugSchema } from './drug-form-be-schema'
import {
  collectConversionErrors, mapBeProductError, mapDrugApiError, tabOfErrors, type DrugFormTab,
} from './drug-form-errors'
import { DrugFormDescriptionTab } from './drug-form-description-tab'
import { DrugFormInfoTab } from './drug-form-info-tab'
import { applyNationalDrug } from './drug-form-national-fields'
import { createDefaults, toFormValues, withBaseUnitRow } from './drug-form-values'
import { UNDERLINE_TAB, UNDERLINE_TAB_LIST } from './underline-tabs-classes'
import { useApplyCatalogDrug } from './use-apply-catalog-drug'
import { useDrugFormPersist } from './use-drug-form-persist'
import { SCROLL_BODY, SCROLL_DIALOG_CONTENT } from '@/components/ui/scroll-layout'

/**
 * Kích thước đo từ form Tạo thuốc của KiotViet: nhãn 12px chữ thường cách ô 4px,
 * ô nhập/chọn cao 32px bo 8px. Áp cho mọi ô trong form thay vì sửa từng component dùng chung.
 */
const KV_FORM_DENSITY = [
  '[&_[data-slot=form-label]]:text-xs [&_[data-slot=form-label]]:leading-4 [&_[data-slot=form-label]]:font-normal [&_[data-slot=form-item]]:gap-1',
  // Label thường (thẻ Tồn kho, Giá) cùng cỡ với FormLabel → ô cùng hàng thẳng nhau.
  '[&_[data-slot=label]]:text-xs [&_[data-slot=label]]:leading-4 [&_[data-slot=label]]:font-normal',
  // Input trong FormControl mang data-slot='form-control' nên chọn theo thẻ input.
  '[&_input]:h-8! [&_input]:rounded-[8px]',
  '[&_[data-slot=select-trigger]]:h-8! [&_[data-slot=select-trigger]]:rounded-[8px]',
  // Picker chọn nhiều (data-multiple) có chip bên trong → cao dần, không ép h-8.
  '[&_button[role=combobox]:not([data-multiple])]:h-8! [&_button[role=combobox]]:rounded-[8px]',
].join(' ')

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
  // Mock toàn phần ghi qua /drugs, chế độ BE ghi thẳng /product (xem use-drug-form-persist).
  const { persist, isPending } = useDrugFormPersist()
  const beMode = isProductFromBe()
  // Lỗi bộ quy đổi do server trả (INVALID_CONVERSIONS), hiện ở khối editor.
  const [serverConvErrors, setServerConvErrors] = useState<string[]>([])
  const [tab, setTab] = useState<DrugFormTab>('info')
  // Nút nào bấm submit: "Lưu & Tạo thêm" giữ modal mở.
  const saveAndNew = useRef(false)

  // Cùng một schema cho cả tạo và sửa: tạo thì status mặc định 'active'.
  // Chế độ BE dùng biến thể bỏ các luật gắn với trường BE chưa có (ô đã khoá).
  const form = useForm<UpdateDrugInput>({
    resolver: zodResolver(beMode ? beUpdateDrugSchema : updateDrugSchema),
    defaultValues: currentRow
      ? toFormValues(currentRow)
      : (prefill ?? createDefaults(createType ?? 'drug')),
  })
  const applyCatalogDrug = useApplyCatalogDrug(form)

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
    // Chế độ BE: điền theo thuốc trong danh mục CSDL Dược (có `catalogDrugId` để gửi `drugId`).
    if (isProductFromBe()) {
      void fetchCatalogDrugByCode(prefillNational.nationalDrugId)
        .then((drug) => {
          if (drug) void applyCatalogDrug(drug)
          else toast.error('Không tìm thấy thuốc trong danh mục CSDL Dược')
        })
        .catch(() => toast.error('Không tải được thuốc từ danh mục CSDL Dược'))
      return
    }
    applyNationalDrug(form, prefillNational, units)
    const unitId = form.getValues('baseUnitId')
    if (unitId) form.setValue('conversions', withBaseUnitRow(form.getValues('conversions'), unitId))
  }, [open, prefillNational, units, form, applyCatalogDrug])

  const onSubmit = async (data: UpdateDrugInput) => {
    // Cùng hàm với handler — editor đã hiện lỗi, ở đây chỉ chặn không cho gửi.
    if (validateConversions(data.baseUnitId, data.conversions).length > 0) return
    try {
      // saved=false: chế độ BE, sửa mà không đổi gì → đóng form, không gọi API, không toast.
      const saved = await persist(data, currentRow)
      if (saved) toast.success(data.type === 'drug' ? 'Đã lưu thuốc' : 'Đã lưu hàng hóa')
      setTab('info') // đóng sau khi lưu không đi qua onOpenChange của Dialog → tự đưa tab về Thông tin
      if (saveAndNew.current) {
        // "Lưu & Tạo thêm": giữ modal mở, form trống cùng loại hàng.
        form.reset(createDefaults(data.type))
        return
      }
      onOpenChange(false)
      form.reset()
    } catch (error) {
      const apiError = getApiError(error)
      // Mọi ô nhận lỗi server đều ở tab Thông tin. Chế độ BE chỉ dùng bộ ánh xạ của BE: rơi sang bộ của mock
      // thì DUPLICATE_CODE (trùng mã vạch) lại bị gắn vào ô Mã hàng.
      const mapped = beMode
        ? mapBeProductError(form, apiError)
        : mapDrugApiError(form, apiError, setServerConvErrors)
      if (mapped) setTab('info')
      else toast.error(apiError?.message ?? 'Đã có lỗi xảy ra!')
    }
  }

  const shownErrors = [
    ...collectConversionErrors(form.formState.errors.conversions),
    ...serverConvErrors,
  ]

  const isDrug = type === 'drug'
  const noun = isDrug ? 'thuốc' : 'hàng hóa'

  // Modal giữa màn hình như KiotViet: đầu/cuối cố định, chỉ thân form cuộn.
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v)
        form.reset()
        setServerConvErrors([])
        setTab('info')
      }}
    >
      <DialogContent
        className={`${SCROLL_DIALOG_CONTENT} rounded-xl sm:max-w-[1200px]`}
        // Bấm nhầm ra ngoài không được làm mất cả form đang nhập.
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader className='px-6 pt-5 pb-3 text-start'>
          <DialogTitle>{isUpdate ? `Sửa ${noun}` : `Thêm ${noun}`}</DialogTitle>
          <DialogDescription className='sr-only'>
            {isUpdate ? `Cập nhật thông tin ${noun} và bộ đơn vị quy đổi.` : `Nhập thông tin ${noun} mới.`}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id='drugs-form'
            onSubmit={form.handleSubmit(onSubmit, (errors) => setTab(tabOfErrors(errors)))}
            className={`${SCROLL_BODY} px-6 pb-4 ${KV_FORM_DENSITY}`}
          >
            <Tabs value={tab} onValueChange={(v) => setTab(v as DrugFormTab)} className='gap-4'>
              {/* Dính đầu vùng cuộn để luôn chuyển tab được. */}
              <TabsList className={`${UNDERLINE_TAB_LIST} bg-background sticky top-0 z-10`}>
                <TabsTrigger value='info' className={UNDERLINE_TAB}>Thông tin</TabsTrigger>
                <TabsTrigger value='description' className={UNDERLINE_TAB}>
                  Mô tả
                  {(form.formState.errors.description || form.formState.errors.orderNote) && (
                    <span className='bg-destructive ms-1 size-2 rounded-full' aria-label='Có lỗi' />
                  )}
                </TabsTrigger>
              </TabsList>
              <TabsContent value='info'>
                <DrugFormInfoTab
                  form={form}
                  units={units}
                  categories={categories}
                  currentRow={currentRow}
                  conversions={conversions}
                  baseUnitId={baseUnitId}
                  onConversionsChange={setConversions}
                  onBaseUnitChange={handleBaseUnitChange}
                  conversionErrors={shownErrors}
                  disabled={isPending}
                />
              </TabsContent>
              <TabsContent value='description'>
                <DrugFormDescriptionTab form={form} />
              </TabsContent>
            </Tabs>
          </form>
        </Form>
        {/* Nút cao 40px, chữ đậm như KiotViet. */}
        <DialogFooter className='border-t px-6 py-3 [&_button]:h-10 [&_button]:rounded-[8px] [&_button]:px-4 [&_button]:font-semibold'>
          <DialogClose asChild>
            <Button variant='outline'>Huỷ</Button>
          </DialogClose>
          {!isUpdate && (
            <Button
              form='drugs-form'
              type='submit'
              variant='outline'
              disabled={isPending}
              onClick={() => { saveAndNew.current = true }}
            >
              Lưu & Tạo thêm {isDrug ? 'thuốc' : 'hàng'}
            </Button>
          )}
          <Button form='drugs-form' type='submit' disabled={isPending} onClick={() => { saveAndNew.current = false }}>
            Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
