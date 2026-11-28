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
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { LeafletDraftDrawerBody } from '../leaflet/leaflet-draft-drawer-body'
import { RegistrationDuplicateDialog } from '../leaflet/registration-duplicate-dialog'
import { useLeafletDraftForm } from '../leaflet/use-leaflet-draft-form'
import { useManualDrugEdit } from '../leaflet/use-manual-drug-edit'
import { beUpdateDrugSchema } from './drug-form-be-schema'
import {
  collectConversionErrors, mapBeProductError, mapDrugApiError, tabOfErrors, type DrugFormTab,
} from './drug-form-errors'
import { DrugFormInfoTab } from './drug-form-info-tab'
import { applyNationalDrug } from './drug-form-national-fields'
import { createDefaults, toFormValues, withBaseUnitRow } from './drug-form-values'
import { DrugsMutateDrawerFooter } from './drugs-mutate-drawer-footer'
import { DrugsMutateDrawerFormBody } from './drugs-mutate-drawer-form-body'
import { useApplyCatalogDrug } from './use-apply-catalog-drug'
import { useDrugFormPersist } from './use-drug-form-persist'
import { SCROLL_DIALOG_CONTENT } from '@/components/ui/scroll-layout'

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
  /** Bản nháp tờ HDSD (READY) điền sẵn khi tạo: form thuốc nhập tay, chấm sao, lưu qua `/drug-leaflet-draft/:id/save`. */
  leafletDraftId?: string | null
}

export function DrugsMutateDrawer({
  open, onOpenChange, currentRow, createType, prefill, prefillNational, leafletDraftId,
}: Props) {
  const isUpdate = !!currentRow
  const { data: units = [] } = useUnits()
  const { data: categories = [] } = useDrugCategories()
  // Mock toàn phần ghi qua /drugs, chế độ BE ghi thẳng /product (xem use-drug-form-persist).
  const { persist, isPending, buildLeafletInput, saveLeafletDraft, buildUpdatePatch, savePatch } = useDrugFormPersist()
  const beMode = isProductFromBe()
  // Lỗi bộ quy đổi do server trả (INVALID_CONVERSIONS), hiện ở khối editor.
  const [serverConvErrors, setServerConvErrors] = useState<string[]>([])
  const [tab, setTab] = useState<DrugFormTab>('info')
  // Nút nào bấm submit: "Lưu & Tạo thêm" giữ modal mở.
  const saveAndNew = useRef(false)
  // Nguồn bản nháp tờ HDSD chỉ khi tạo; sửa sản phẩm gắn thuốc nhập tay (chế độ BE) đi luồng sửa thuốc nhập tay.
  const isLeaflet = !isUpdate && !!leafletDraftId
  const isManualEdit = beMode && currentRow?.drugSource === 'MANUAL'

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

  // Điền từ DQG (màn tra cứu) khi mở — chờ danh sách đơn vị để ghép đơn vị gốc theo tên.
  // Nguồn bản nháp đang mở thì bỏ qua: form do bản nháp điền, không trộn thuốc DQG vào.
  const appliedNationalId = useRef<string | null>(null)
  useEffect(() => {
    if (!open || isLeaflet || !prefillNational || units.length === 0) return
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
  }, [open, isLeaflet, prefillNational, units, form, applyCatalogDrug])

  const handleSaveError = (error: unknown) => {
    const apiError = getApiError(error)
    // Mọi ô nhận lỗi server đều ở tab Thông tin. Chế độ BE chỉ dùng bộ ánh xạ của BE: rơi sang bộ của mock
    // thì DUPLICATE_CODE (trùng mã vạch) lại bị gắn vào ô Mã hàng.
    const mapped = beMode
      ? mapBeProductError(form, apiError, !currentRow)
      : mapDrugApiError(form, apiError, setServerConvErrors)
    if (mapped) setTab('info')
    else toast.error(apiError?.message ?? 'Đã có lỗi xảy ra!')
  }

  /**
   * Lưu xong (không phải bản nháp): báo, đóng form. saved=false: sửa mà không đổi gì → đóng, không toast.
   * Tạo mới: báo kèm mã hàng hệ thống vừa sinh (`saved.code`).
   */
  const finishSave = (saved: false | { code?: string }, data: UpdateDrugInput) => {
    if (saved) {
      const noun = data.type === 'drug' ? 'thuốc' : 'hàng hóa'
      toast.success(saved.code && !currentRow ? `Đã tạo ${noun} mã ${saved.code}` : `Đã lưu ${noun}`)
    }
    setTab('info') // đóng sau khi lưu không đi qua onOpenChange của Dialog → tự đưa tab về Thông tin
    if (saveAndNew.current) {
      // "Lưu & Tạo thêm": giữ modal mở, form trống cùng loại hàng.
      form.reset(createDefaults(data.type))
      return
    }
    onOpenChange(false)
    form.reset()
  }

  // Drawer đóng thì thôi theo dõi bản nháp.
  const leaflet = useLeafletDraftForm({
    draftId: open && isLeaflet ? (leafletDraftId ?? null) : null,
    form,
    buildInput: buildLeafletInput,
    save: saveLeafletDraft,
    onDone: () => {
      setTab('info')
      onOpenChange(false)
    },
    onSaveError: handleSaveError,
  })
  // Sửa luôn là "Lưu" (không có "Lưu & Tạo thêm") nên chỉ cần loại hàng của form lúc lưu.
  const manualEdit = useManualDrugEdit({
    currentRow: isManualEdit ? currentRow : undefined,
    buildPatch: buildUpdatePatch,
    savePatch,
    onSaved: (saved) => finishSave(saved && {}, form.getValues()),
    onSaveError: handleSaveError,
  })

  const onSubmit = async (data: UpdateDrugInput) => {
    // Cùng hàm với handler — editor đã hiện lỗi, ở đây chỉ chặn không cho gửi.
    if (validateConversions(data.baseUnitId, data.conversions).length > 0) return
    if (isLeaflet) return leaflet.submit(data)
    if (isManualEdit) return manualEdit.submit(data)
    try {
      // saved=false: chế độ BE, sửa mà không đổi gì → đóng form, không gọi API, không toast. Tạo mới: báo mã vừa sinh.
      finishSave(await persist(data, currentRow), data)
    } catch (error) {
      handleSaveError(error)
    }
  }

  const shownErrors = [
    ...collectConversionErrors(form.formState.errors.conversions),
    ...serverConvErrors,
  ]

  const isDrug = type === 'drug'
  const noun = isDrug ? 'thuốc' : 'hàng hóa'
  // Gồm cả lúc tải ảnh lên trước khi gửi (bản nháp, sửa thuốc nhập tay) - chưa tính vào isPending của mutation.
  const busy = isPending || leaflet.pending || leaflet.loading || manualEdit.pending

  const formNode = (
    <DrugsMutateDrawerFormBody
      form={form}
      tab={tab}
      onTabChange={setTab}
      onSubmit={onSubmit}
      onInvalid={(errors) => {
        setTab(tabOfErrors(errors))
        if (isLeaflet) leaflet.markRatingIfMissing()
      }}
      infoTab={
        <DrugFormInfoTab
          form={form}
          units={units}
          categories={categories}
          currentRow={currentRow}
          conversions={conversions}
          baseUnitId={baseUnitId}
          onConversionsChange={setConversions}
          conversionErrors={shownErrors}
          disabled={busy}
        />
      }
    />
  )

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
        // Nguồn bản nháp rộng hơn để đặt khung ảnh tờ HDSD cạnh form.
        className={`${SCROLL_DIALOG_CONTENT} rounded-xl ${isLeaflet ? 'sm:max-w-[1560px]' : 'sm:max-w-[1200px]'}`}
        // Bấm nhầm ra ngoài không được làm mất cả form đang nhập.
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader className='px-6 pt-5 pb-3 text-start'>
          <DialogTitle>{isUpdate ? `Sửa ${noun}` : isLeaflet ? 'Thêm thuốc từ ảnh tờ HDSD' : `Thêm ${noun}`}</DialogTitle>
          <DialogDescription className='sr-only'>
            {isUpdate ? `Cập nhật thông tin ${noun} và bộ đơn vị quy đổi.` : `Nhập thông tin ${noun} mới.`}
          </DialogDescription>
        </DialogHeader>
        {isLeaflet && leafletDraftId ? (
          <LeafletDraftDrawerBody draftId={leafletDraftId} imageCount={leaflet.imageCount} loading={leaflet.loading}>
            {formNode}
          </LeafletDraftDrawerBody>
        ) : formNode}
        <DrugsMutateDrawerFooter
          isUpdate={isUpdate}
          isDrug={isDrug}
          busy={busy}
          rating={isLeaflet ? { value: leaflet.rating, onChange: leaflet.setRating, error: leaflet.ratingError } : undefined}
          onSubmitIntent={(v) => { saveAndNew.current = v }}
        />
        {isLeaflet && <RegistrationDuplicateDialog {...leaflet.duplicateDialog} />}
        {isManualEdit && <RegistrationDuplicateDialog {...manualEdit.duplicateDialog} />}
      </DialogContent>
    </Dialog>
  )
}
