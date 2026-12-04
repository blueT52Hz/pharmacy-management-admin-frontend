import { useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import type { DrugBrief, DuplicateResolution } from '@/api/contract'
import {
  useAttachAndUpdateLeaflet, useAttachLeaflet, useCreateManualDrug, useUpdateManualDrug, type CreateManualDrugBody,
} from '@/api/hooks/use-manual-drugs'
import { useCan } from '@/hooks/use-can'
import { getApiError } from '@/lib/get-api-error'
import {
  toRegistrationDuplicateError, type ManualRegistrationDuplicateError,
} from '@/features/drugs/leaflet/registration-duplicate-error'
import { toLeafletFieldsBody, toManualDrugInput, type CatalogDrugFormValues } from './catalog-drug-form-schema'
import { LEAFLET_DRAFT_CLOSED_MESSAGE } from './use-catalog-drug-leaflet-prefill'

export type CatalogDrugMode = { type: 'create' } | { type: 'edit'; drugId: string }

type Options = {
  mode: CatalogDrugMode
  /** Bản nháp tờ HDSD đã điền form; lưu kèm để BE gắn bản duyệt thành version. */
  draftId: string | null
  /** Thuốc đích cần ghi thông tin rồi gắn (tải tờ HDSD cho thuốc tự thêm đã có); null = thêm thuốc mới. */
  updateTargetId: string | null
  /** Lưu xong hoặc bản nháp đã đóng: drawer đóng. */
  onDone: () => void
}

/**
 * Lưu form thuốc: thêm (`POST /drug`), sửa (`PATCH /drug/:id`), cập nhật thuốc đích rồi gắn tờ HDSD, hoặc chỉ gắn.
 * - 1617 khi thêm: mở modal ghi đè thuốc tự thêm trùng số đăng ký, "Ghi đè" gửi lại cùng body kèm `resolution`.
 * - 1616 (trùng thuốc CSDL Dược): không tạo, drawer hiện khung báo thuốc đã có (`dqgDuplicate`), gắn được tờ HDSD vào đó.
 * - 1614: bản nháp đã đóng -> báo và đóng drawer. Lỗi khác: toast message của BE.
 * Thêm xong: toast kèm nút "Tạo hàng hóa luôn" (mở form hàng hoá điền sẵn thuốc vừa thêm).
 */
export function useCatalogDrugSave({ mode, draftId, updateTargetId, onDone }: Options) {
  const navigate = useNavigate()
  const canCreateProduct = useCan('product:create')
  const create = useCreateManualDrug()
  const update = useUpdateManualDrug()
  const attach = useAttachLeaflet()
  const attachAndUpdate = useAttachAndUpdateLeaflet()
  // Chặn bấm đúp: lần gửi thứ hai với bản nháp sẽ nhận 1614 và báo nhầm "người khác đã lưu".
  const saving = useRef(false)
  const [pending, setPending] = useState(false)
  const [duplicate, setDuplicate] = useState<{ error: ManualRegistrationDuplicateError; body: CreateManualDrugBody } | null>(null)
  const [dqgDuplicate, setDqgDuplicate] = useState<DrugBrief[] | null>(null)

  const handleError = (error: unknown, body?: CreateManualDrugBody) => {
    const apiError = getApiError(error)
    const dup = toRegistrationDuplicateError(error)
    setDuplicate(null)
    if (apiError?.code === 'DRUG_LEAFLET_DRAFT_CLOSED') {
      toast.error(LEAFLET_DRAFT_CLOSED_MESSAGE)
      onDone()
    } else if (dup?.code === 'DRUG_REGISTRATION_DUPLICATE_DQG') setDqgDuplicate(dup.drugs)
    else if (dup && body) setDuplicate({ error: dup, body })
    // Sửa đổi số đăng ký trùng thuốc tự thêm khác: không gộp hai thuốc, báo rõ thuốc trùng (câu của BE dùng chữ cũ).
    else if (dup) toast.error(`Số đăng ký đã có ở thuốc tự thêm khác: ${dup.drug.name} · ${dup.drug.code}`)
    else toast.error(apiError?.message ?? 'Đã có lỗi xảy ra!')
  }

  const run = async (work: () => Promise<void>, body?: CreateManualDrugBody) => {
    if (saving.current) return
    saving.current = true
    setPending(true)
    setDqgDuplicate(null)
    try {
      await work()
    } catch (error) {
      handleError(error, body)
    } finally {
      saving.current = false
      setPending(false)
    }
  }

  const sendCreate = (body: CreateManualDrugBody) =>
    run(async () => {
      const drug = await create.mutateAsync(body)
      setDuplicate(null)
      toast.success(
        `Đã thêm thuốc mã ${drug.code}`,
        canCreateProduct
          ? {
              action: {
                label: 'Tạo hàng hóa luôn',
                onClick: () => navigate({ to: '/products', search: { addNational: drug.code } }),
              },
            }
          : undefined,
      )
      onDone()
    }, body)

  /** Chỉ gắn bản duyệt vào một thuốc, thông tin thuốc giữ nguyên. */
  const attachOnly = (drugId: string, values: CatalogDrugFormValues) => {
    if (!draftId) return
    return run(async () => {
      await attach.mutateAsync({ draftId, drugId, fields: toLeafletFieldsBody(values) })
      toast.success('Đã gắn tờ HDSD vào thuốc')
      onDone()
    })
  }

  /** Gửi form đã hợp lệ. */
  const submit = (values: CatalogDrugFormValues) => {
    const input = toManualDrugInput(values)
    if (mode.type === 'edit') {
      return run(async () => {
        await update.mutateAsync({ id: mode.drugId, input })
        toast.success('Đã lưu thuốc')
        onDone()
      })
    }
    if (draftId && updateTargetId) {
      return run(async () => {
        const result = await attachAndUpdate.mutateAsync({ draftId, drugId: updateTargetId, drug: input })
        toast.success(
          result.drugUpdated ? 'Đã cập nhật thuốc và gắn tờ HDSD' : 'Đã gắn tờ HDSD, thông tin thuốc CSDL Dược giữ nguyên',
        )
        onDone()
      })
    }
    return sendCreate(draftId ? { ...input, leafletDraftId: draftId } : input)
  }

  return {
    submit,
    attachOnly,
    pending,
    /** Thuốc CSDL Dược trùng số đăng ký (1616); null = không có. */
    dqgDuplicate,
    /** Đóng drawer: bỏ cảnh báo trùng còn sót, lần mở sau không hiện lại. */
    resetErrors: () => {
      setDqgDuplicate(null)
      setDuplicate(null)
    },
    duplicateDialog: {
      error: duplicate?.error ?? null,
      pending,
      onResolve: (resolution: DuplicateResolution) => {
        if (duplicate) void sendCreate({ ...duplicate.body, resolution })
      },
      onCancel: () => setDuplicate(null),
    },
  }
}
