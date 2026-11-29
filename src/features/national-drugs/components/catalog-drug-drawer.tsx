import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertTriangle, ImageUp } from 'lucide-react'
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
import { DrugBriefText, RegistrationDuplicateDialog } from '@/features/drugs/leaflet/registration-duplicate-dialog'
import { StarRatingInput } from '@/features/drugs/leaflet/star-rating-input'
import { CatalogDrugFormFields } from './catalog-drug-form-fields'
import {
  catalogDrugFormSchema, emptyCatalogDrugForm, fromCatalogDrugDetail, type CatalogDrugFormValues,
} from './catalog-drug-form-schema'
import { useCatalogDrugLeafletPrefill } from './use-catalog-drug-leaflet-prefill'
import { useCatalogDrugSave, type CatalogDrugMode } from './use-catalog-drug-save'

const FORM_ID = 'catalog-drug-form'
const RATING_REQUIRED = 'Chọn số sao trước khi lưu'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: CatalogDrugMode
  /** Bản nháp tờ HDSD (chỉ khi thêm): form điền từ bản nháp, ảnh hiện bên phải, chấm sao bắt buộc khi lưu. */
  leafletDraftId?: string | null
  /** Nút "Nhập từ ảnh" (chỉ khi thêm, chưa có bản nháp): caller đóng drawer và mở dialog tải ảnh. */
  onImportFromImage?: () => void
}

/** Drawer (modal giữa màn hình) thêm / sửa thuốc tự thêm ở Danh sách thuốc. Không có giá, đơn vị, tồn kho. */
export function CatalogDrugDrawer({ open, onOpenChange, mode, leafletDraftId = null, onImportFromImage }: Props) {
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
  const [rating, setRating] = useState(0)
  const [ratingError, setRatingError] = useState<string>()
  const save = useCatalogDrugSave({
    mode,
    draftId,
    onDone: () => {
      leaflet.finish()
      // Drawer "Thêm thuốc" thường giữ nguyên key giữa các lần mở: lưu xong phải trả form về trống, kẻo lần sau hiện lại
      // thuốc vừa thêm và dễ lưu trùng / ghi đè nhầm.
      form.reset(emptyCatalogDrugForm())
      setRating(0)
      setRatingError(undefined)
      close()
    },
  })

  const onSubmit = (values: CatalogDrugFormValues) => {
    if (draftId && !rating) return setRatingError(RATING_REQUIRED)
    return save.submit(values, draftId ? rating : undefined)
  }

  // Sửa mà chưa có chi tiết thuốc (đang tải / lỗi): không cho lưu, kẻo form trống ghi đè trường cũ thành rỗng.
  const busy = leaflet.loading || (isEdit && !detail.data) || save.pending
  const title = isEdit ? 'Sửa thuốc' : draftId ? 'Thêm thuốc từ ảnh tờ HDSD' : 'Thêm thuốc'

  const formNode = (
    <Form {...form}>
      <form
        id={FORM_ID}
        onSubmit={form.handleSubmit(onSubmit, () => { if (draftId && !rating) setRatingError(RATING_REQUIRED) })}
        className={`${SCROLL_BODY} space-y-4 px-6 pb-4`}
      >
        {save.dqgDuplicate && (
          <div className='space-y-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3'>
            <p className='flex items-center gap-1.5 text-sm font-medium text-amber-700 dark:text-amber-400'>
              <AlertTriangle className='size-4' />
              {isEdit
                ? 'Số đăng ký đã có trong danh mục CSDL Dược quốc gia - không đổi sang số này được:'
                : 'Số đăng ký đã có trong danh mục CSDL Dược quốc gia - không cần thêm, dùng thuốc này để tạo hàng hóa:'}
            </p>
            {save.dqgDuplicate.map((drug) => <DrugBriefText key={drug.id} drug={drug} />)}
          </div>
        )}
        <CatalogDrugFormFields form={form} disabled={save.pending} />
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
        className={`${SCROLL_DIALOG_CONTENT} rounded-xl ${draftId ? 'sm:max-w-[1560px]' : 'sm:max-w-[1200px]'}`}
        // Bấm nhầm ra ngoài không được làm mất cả form đang nhập.
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader className='flex-row items-center gap-3 px-6 pt-5 pb-3 text-start'>
          <DialogTitle className='me-auto'>{title}</DialogTitle>
          <DialogDescription className='sr-only'>Nhập thông tin thuốc trong danh mục nhà thuốc được phép bán.</DialogDescription>
          {!isEdit && !draftId && onImportFromImage && isLeafletImportEnabled() && (
            <Button type='button' variant='outline' size='sm' className='me-6' onClick={onImportFromImage}>
              <ImageUp className='size-4' /> Nhập từ ảnh
            </Button>
          )}
        </DialogHeader>
        {draftId ? (
          <LeafletDraftDrawerBody draftId={draftId} imageCount={leaflet.imageCount} loading={leaflet.loading}>
            {formNode}
          </LeafletDraftDrawerBody>
        ) : isEdit && detail.isLoading ? (
          <div className='space-y-3 px-6 pb-4' aria-busy='true'>
            <Skeleton className='h-40' />
            <Skeleton className='h-64' />
          </div>
        ) : formNode}
        <DialogFooter className='border-t px-6 py-3 sm:items-center'>
          {draftId && (
            <div className='sm:me-auto'>
              <StarRatingInput
                value={rating}
                onChange={(v) => { setRating(v); setRatingError(undefined) }}
                error={ratingError}
                required
              />
            </div>
          )}
          <DialogClose asChild>
            <Button variant='outline'>Huỷ</Button>
          </DialogClose>
          <Button form={FORM_ID} type='submit' disabled={busy}>Lưu</Button>
        </DialogFooter>
        <RegistrationDuplicateDialog {...save.duplicateDialog} />
      </DialogContent>
    </Dialog>
  )
}
