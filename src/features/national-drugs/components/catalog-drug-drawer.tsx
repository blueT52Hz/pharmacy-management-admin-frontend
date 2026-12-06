import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ClipboardPaste, ImageUp } from 'lucide-react'
import { isLeafletImportEnabled } from '@/api/hooks/use-drug-leaflet-drafts'
import { useCatalogDrugDetail } from '@/api/hooks/use-catalog-drugs-be'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Form } from '@/components/ui/form'
import { SCROLL_BODY, SCROLL_DIALOG_CONTENT } from '@/components/ui/scroll-layout'
import { Skeleton } from '@/components/ui/skeleton'
import { LeafletDraftDrawerBody } from '@/features/drugs/leaflet/leaflet-draft-drawer-body'
import { RegistrationDuplicateDialog } from '@/features/drugs/leaflet/registration-duplicate-dialog'
import { CatalogDrugFormFields } from './catalog-drug-form-fields'
import {
  catalogDrugFormSchema, emptyCatalogDrugForm, fromCatalogDrugDetail, type CatalogDrugFormValues,
} from './catalog-drug-form-schema'
import { LEAFLET_INFO_KEYS, LEAFLET_SECTION_KEYS } from './catalog-drug-field-groups'
import { LeafletAttachDqgPanel } from './leaflet-attach-dqg-panel'
import { LeafletExtractedInfo } from './leaflet-extracted-info'
import { LeafletFormNotice } from './leaflet-form-notice'
import { useCatalogDrugLeafletPrefill } from './use-catalog-drug-leaflet-prefill'
import { useCatalogDrugSave, type CatalogDrugMode } from './use-catalog-drug-save'

const FORM_ID = 'catalog-drug-form'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: CatalogDrugMode
  /** Bản nháp tờ HDSD đã duyệt (chỉ khi `mode` là thêm): form điền từ bản nháp, file gốc hiện bên phải. */
  leafletDraftId?: string | null
  /** Nút "Nhập từ Ảnh/Tài liệu HDSD" (chỉ khi thêm, chưa có bản nháp): caller mở dialog tải file. */
  onImportFromImage?: () => void
  /** Nút "Dán text HDSD" (cùng điều kiện với nút trên): caller mở dialog dán text. */
  onImportFromText?: () => void
}

/** Drawer (modal giữa màn hình) thêm / sửa thuốc tự thêm ở Danh sách thuốc. Không có giá, đơn vị, tồn kho. */
export function CatalogDrugDrawer({
  open, onOpenChange, mode, leafletDraftId = null, onImportFromImage, onImportFromText,
}: Props) {
  const isEdit = mode.type === 'edit'
  const draftId = !isEdit && open ? leafletDraftId : null
  const form = useForm<CatalogDrugFormValues>({
    resolver: zodResolver(catalogDrugFormSchema),
    defaultValues: emptyCatalogDrugForm(),
  })
  const close = () => onOpenChange(false)

  // Sửa: điền form một lần khi chi tiết thuốc về.
  const detail = useCatalogDrugDetail(isEdit && open ? mode.drugId : null)
  const filledFromDetail = useRef(false)
  useEffect(() => {
    if (!detail.data || filledFromDetail.current) return
    filledFromDetail.current = true
    form.reset(fromCatalogDrugDetail(detail.data))
  }, [detail.data, form])

  const leaflet = useCatalogDrugLeafletPrefill({ draftId, form, onClose: close })
  const target = draftId ? (leaflet.draft?.targetDrug ?? null) : null
  const attachOnly = target !== null && leaflet.mode === 'attach'

  // `attach`: giá trị khối "Thông tin đọc từ tờ HDSD" (chỉ chỗ người dùng sửa; còn lại lấy từ máy đọc). Không ghi vào form thuốc.
  const [infoEdits, setInfoEdits] = useState<Record<string, string>>({})
  const [editsDraftId, setEditsDraftId] = useState(draftId)
  if (editsDraftId !== draftId) {
    setEditsDraftId(draftId)
    setInfoEdits({})
  }
  const extracted = (leaflet.draft?.form?.drug ?? {}) as Record<string, string | null | undefined>
  const infoValues = Object.fromEntries(LEAFLET_INFO_KEYS.map((k) => [k, infoEdits[k] ?? extracted[k] ?? '']))
  const save = useCatalogDrugSave({
    mode,
    draftId,
    updateTargetId: target && leaflet.mode === 'attach-update' ? target.id : null,
    onDone: () => {
      leaflet.finish()
      // Drawer "Thêm thuốc" thường giữ nguyên key giữa các lần mở: lưu xong phải trả form về trống, kẻo lần sau hiện lại
      // thuốc vừa thêm và dễ lưu trùng / ghi đè nhầm.
      form.reset(emptyCatalogDrugForm())
      close()
    },
  })

  // Sửa mà chưa có chi tiết thuốc (đang tải / lỗi): không cho lưu, kẻo form trống ghi đè trường cũ thành rỗng.
  const busy = leaflet.loading || (isEdit && !detail.data) || save.pending
  const title = isEdit ? 'Sửa thuốc' : target ? 'Gắn tờ HDSD vào thuốc' : draftId ? 'Thêm thuốc từ tờ HDSD' : 'Thêm thuốc'

  // Chỉ gắn thì không đòi các trường bắt buộc của thuốc.
  const confirmAttach = () => {
    if (!target || busy) return
    // Thẻ "Thông tin thuốc" là thuốc đích (chỉ đọc): gửi giá trị khối đọc từ tờ (đã sửa). Nội dung tờ HDSD lấy từ form.
    const values = emptyCatalogDrugForm()
    for (const key of LEAFLET_INFO_KEYS) values[key] = infoValues[key] ?? ''
    const edited = form.getValues()
    for (const key of LEAFLET_SECTION_KEYS) values[key] = edited[key]
    void save.attachOnly(target.id, values)
  }
  const onFormSubmit = (event: FormEvent) => {
    if (!attachOnly) return void form.handleSubmit(save.submit)(event)
    event.preventDefault()
    confirmAttach()
  }

  const formNode = (
    <Form {...form}>
      <form id={FORM_ID} onSubmit={onFormSubmit} className={`${SCROLL_BODY} space-y-4 px-6 pb-4`}>
        {draftId && leaflet.draft && <LeafletFormNotice
            draft={leaflet.draft}
            mode={leaflet.mode}
            form={form}
            leafletRegistration={infoValues.registrationNumber}
          />}
        {save.dqgDuplicate && (
          <LeafletAttachDqgPanel
            drugs={save.dqgDuplicate}
            isEdit={isEdit}
            pending={save.pending}
            onAttach={draftId && !target ? (drugId) => void save.attachOnly(drugId, form.getValues()) : undefined}
          />
        )}
        {attachOnly && (
          <LeafletExtractedInfo
            values={infoValues}
            onChange={(key, value) => setInfoEdits((prev) => ({ ...prev, [key]: value }))}
            disabled={save.pending}
          />
        )}
        <CatalogDrugFormFields
          form={form}
          disabled={save.pending}
          infoReadOnly={attachOnly}
          infoNote={
            attachOnly && target
              ? target.source === 'DQG'
                ? 'Thuốc đồng bộ từ CSDL Dược, không sửa ở đây.'
                : 'Bạn không có quyền sửa thông tin thuốc.'
              : undefined
          }
        />
      </form>
    </Form>
  )

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) save.resetErrors()
        onOpenChange(next)
      }}
    >
      <DialogContent
        // Điền từ tờ HDSD: gần kín màn hình như màn đối chiếu (hai khung cao hết modal).
        className={`${SCROLL_DIALOG_CONTENT} rounded-xl ${draftId ? 'h-[96svh] sm:max-w-[98vw]' : 'sm:max-w-[1200px]'}`}
        // Bấm nhầm ra ngoài không được làm mất cả form đang nhập.
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader className='flex-row items-center gap-3 px-6 pt-5 pb-3 text-start'>
          <DialogTitle className='me-auto'>{title}</DialogTitle>
          <DialogDescription className='sr-only'>Nhập thông tin thuốc trong danh mục nhà thuốc được phép bán.</DialogDescription>
          {!isEdit && !draftId && onImportFromText && isLeafletImportEnabled() && (
            <Button type='button' variant='outline' size='sm' onClick={onImportFromText}>
              <ClipboardPaste className='size-4' /> Dán text HDSD
            </Button>
          )}
          {!isEdit && !draftId && onImportFromImage && isLeafletImportEnabled() && (
            <Button type='button' variant='outline' size='sm' className='me-6' onClick={onImportFromImage}>
              <ImageUp className='size-4' /> Nhập từ Ảnh/Tài liệu HDSD
            </Button>
          )}
        </DialogHeader>
        {draftId ? (
          <LeafletDraftDrawerBody draft={leaflet.draft} loading={leaflet.loading}>
            {formNode}
          </LeafletDraftDrawerBody>
        ) : isEdit && detail.isLoading ? (
          <div className='space-y-3 px-6 pb-4' aria-busy='true'>
            <Skeleton className='h-40' />
            <Skeleton className='h-64' />
          </div>
        ) : formNode}
        <DialogFooter className='border-t px-6 py-3 sm:items-center'>
          <DialogClose asChild>
            <Button variant='outline'>Huỷ</Button>
          </DialogClose>
          {attachOnly ? (
            <Button type='button' disabled={busy} onClick={confirmAttach}>Xác nhận gắn</Button>
          ) : (
            <Button form={FORM_ID} type='submit' disabled={busy}>Lưu</Button>
          )}
        </DialogFooter>
        <RegistrationDuplicateDialog {...save.duplicateDialog} />
      </DialogContent>
    </Dialog>
  )
}
