import { FileText, FolderUp, Plus } from 'lucide-react'
import { isLeafletImportEnabled } from '@/api/hooks/use-drug-leaflet-drafts'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { LeafletDraftsButton } from '@/features/drugs/leaflet/leaflet-drafts-button'
import { useNationalDrugsContext } from './national-drugs-provider'

/**
 * "Bản nháp HDSD (N)" + "Nhập danh sách HDSD" + "Thêm thuốc". Chỉ có ở chế độ BE thật (mock không có API thêm thuốc) và khi có quyền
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
          <Button variant='outline' size='sm' onClick={() => setImportOpen(true)}>
            <FolderUp className='size-4' /> Nhập danh sách HDSD
          </Button>
          <Button variant='outline' size='sm' onClick={() => setTextImportOpen(true)}>
            <FileText className='size-4' /> Nhập text HDSD hàng loạt
          </Button>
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
