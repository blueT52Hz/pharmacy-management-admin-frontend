import { ChevronDown, FileSpreadsheet, FolderUp, Images, Plus } from 'lucide-react'
import { isLeafletImportEnabled } from '@/api/hooks/use-drug-leaflet-drafts'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { LeafletDraftsButton } from '@/features/drugs/leaflet/leaflet-drafts-button'
import { useNationalDrugsContext } from './national-drugs-provider'

/**
 * "Bản nháp HDSD (N)" + menu "Nhập danh sách HDSD" (từ ảnh/PDF/DOCX tạo bản nháp, hoặc từ CSV/TXT gắn thẳng theo số đăng ký) + "Thêm thuốc". Chỉ có ở chế độ BE thật (mock không có API thêm thuốc) và khi có quyền
 * `product:create`.
 */
export function NationalDrugsPrimaryButtons() {
  const {
    setOpen, setCurrentRow, setLeafletDraftId, openLeafletDraft, setImportOpen, setTextImportOpen, draftsOpen,
    setDraftsOpen,
  } = useNationalDrugsContext()
  const canCreate = useCan('product:create')
  if (!canCreate || !isRealDomain('national-drug')) return null
  return (
    <>
      {isLeafletImportEnabled() && (
        <>
          <LeafletDraftsButton onOpenDraft={openLeafletDraft} listOpen={draftsOpen} onListOpenChange={setDraftsOpen} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant='outline' size='sm'>
                <FolderUp className='size-4' /> Nhập danh sách HDSD <ChevronDown className='size-3.5 opacity-60' />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end' className='w-72'>
              <DropdownMenuItem className='items-start gap-3' onClick={() => setImportOpen(true)}>
                <Images className='mt-0.5 size-4 shrink-0' />
                <div className='space-y-0.5'>
                  <div className='text-sm font-medium'>Từ ảnh / PDF / DOCX</div>
                  <div className='text-xs whitespace-normal text-muted-foreground'>
                    Máy đọc tờ, tạo bản nháp để duyệt và gắn thuốc sau.
                  </div>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem className='items-start gap-3' onClick={() => setTextImportOpen(true)}>
                <FileSpreadsheet className='mt-0.5 size-4 shrink-0' />
                <div className='space-y-0.5'>
                  <div className='text-sm font-medium'>Từ file CSV / TXT có số đăng ký</div>
                  <div className='text-xs whitespace-normal text-muted-foreground'>
                    Gắn thẳng vào thuốc theo số đăng ký, không cần duyệt.
                  </div>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      )}
      <Button
        data-tour='national-drugs-add'
        size='sm'
        onClick={() => {
          setCurrentRow(null)
          // Thêm thường: không mang theo bản nháp tờ HDSD còn sót.
          setLeafletDraftId(null)
          setOpen('create')
        }}
      >
        <Plus className='size-4' /> Thêm thuốc
      </Button>
    </>
  )
}
