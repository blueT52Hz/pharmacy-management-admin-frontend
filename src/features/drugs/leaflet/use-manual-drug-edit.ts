import { useRef, useState } from 'react'
import type { DrugListItem, DuplicateResolution, UpdateDrugInput } from '@/api/contract'
import { toManualDrugFullBlock, withResolution } from '@/api/adapters/be-manual-drug-payload'
import type { BeProductPayload } from '@/api/adapters/be-product-payload'
import { toRegistrationDuplicateError, type RegistrationDuplicateError } from './registration-duplicate-error'

type Options = {
  /** Sản phẩm đang sửa; chỉ dùng khi gắn thuốc nhập tay (`drugSource === 'MANUAL'`), còn lại hook không làm gì. */
  currentRow?: DrugListItem
  /** Tải ảnh mới + dựng PATCH (kèm khối `drug` khi trường thuốc đổi) - `useDrugFormPersist().buildUpdatePatch`. */
  buildPatch: (data: UpdateDrugInput, row: DrugListItem) => Promise<BeProductPayload>
  /** Gửi `PATCH /product/:id` - `useDrugFormPersist().savePatch` (`drugId` = thuốc đang gắn, để nạp lại sản phẩm cùng thuốc). */
  savePatch: (id: string, patch: BeProductPayload, drugId?: string) => Promise<unknown>
  /** Lưu xong (`saved=false`: không có gì đổi, không gọi API). */
  onSaved: (saved: boolean) => void
  /** Lỗi khác lỗi trùng số đăng ký (PRODUCT_HAS_STOCK, trùng mã vạch...): drawer gắn vào ô hoặc toast message của BE. */
  onSaveError: (error: unknown) => void
}

type Pending = { error: RegistrationDuplicateError; patch: BeProductPayload; data: UpdateDrugInput }

/**
 * Sửa sản phẩm gắn thuốc nhập tay (design §5.7): PATCH kèm khối `drug`; lỗi trùng số đăng ký (1616/1617) mở modal và
 * gửi lại body cũ kèm `resolution`. Chuyển thuốc khi sản phẩm đã có kho -> BE trả PRODUCT_HAS_STOCK, đóng modal
 * và báo lỗi qua `onSaveError`.
 */
export function useManualDrugEdit({ currentRow, buildPatch, savePatch, onSaved, onSaveError }: Options) {
  const sending = useRef(false)
  const [pending, setPending] = useState(false)
  const [duplicate, setDuplicate] = useState<Pending | null>(null)

  /** Dựng body rồi gửi; chặn bấm đúp. Giữ body đã dựng để gửi lại sau lỗi trùng mà không tải ảnh lần nữa. */
  const send = async (data: UpdateDrugInput, makePatch: () => Promise<BeProductPayload>) => {
    if (!currentRow || sending.current) return
    sending.current = true
    setPending(true)
    let patch: BeProductPayload | undefined
    try {
      patch = await makePatch()
      const saved = Object.keys(patch).length > 0
      if (saved) await savePatch(currentRow.id, patch, currentRow.catalogDrugId)
      setDuplicate(null)
      onSaved(saved)
    } catch (error) {
      const dup = toRegistrationDuplicateError(error)
      if (dup && patch) setDuplicate({ error: dup, patch, data })
      else {
        setDuplicate(null)
        onSaveError(error)
      }
    } finally {
      sending.current = false
      setPending(false)
    }
  }

  const resolve = (resolution: DuplicateResolution) => {
    if (!duplicate || !currentRow) return
    const { patch, data } = duplicate
    // Ghi đè thuốc nhập tay khác: gửi ĐỦ trường thuốc theo form (khối `drug` lần đầu chỉ có trường đã đổi).
    const body = resolution.type === 'OVERWRITE_MANUAL'
      ? { ...patch, drug: toManualDrugFullBlock(data, currentRow.drugName ?? currentRow.name) }
      : patch
    void send(data, async () => withResolution(body, resolution))
  }

  return {
    pending,
    submit: (data: UpdateDrugInput) =>
      currentRow ? send(data, () => buildPatch(data, currentRow)) : Promise.resolve(),
    duplicateDialog: {
      error: duplicate?.error ?? null,
      pending,
      onResolve: resolve,
      onCancel: () => setDuplicate(null),
    },
  }
}
