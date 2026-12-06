import { ClipboardPaste, FileText, MoreHorizontal, Pencil, Trash2, Upload } from 'lucide-react'
import type { NationalDrugRow } from '@/api/contract'
import { isLeafletImportEnabled } from '@/api/hooks/use-drug-leaflet-drafts'
import { isRealDomain } from '@/api/real-domains'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useNationalDrugsContext, type NationalDrugsDialogType } from './national-drugs-provider'

/** Menu dòng thuốc: tờ HDSD (mọi nguồn); Sửa / Xoá chỉ thuốc tự thêm. */
export function NationalDrugRowActions({ row }: { row: NationalDrugRow }) {
  const { setOpen, setCurrentRow, setUploadTargetId, setUploadOpen, setTextOpen } = useNationalDrugsContext()
  const canUpdate = useCan('product:update')
  const canCreate = useCan('product:create')
  const canRead = useCan('product:read')
  const drugId = row.drugId
  if (!drugId || !isRealDomain('national-drug')) return null
  const leaflet = isLeafletImportEnabled()
  const canUpload = leaflet && canCreate
  const canView = leaflet && canRead
  const canEdit = row.source === 'MANUAL' && canUpdate
  if (!canUpload && !canView && !canEdit) return null
  const openDialog = (dialog: NationalDrugsDialogType) => {
    setCurrentRow(row)
    setOpen(dialog)
  }
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' size='icon' className='size-7' aria-label={`Thao tác với ${row.name}`}>
          <MoreHorizontal className='size-4' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        {canView && (
          <DropdownMenuItem onClick={() => openDialog('leaflet')}>
            <FileText className='size-4' /> Tờ HDSD
          </DropdownMenuItem>
        )}
        {canUpload && (
          <DropdownMenuItem
            onClick={() => {
              setUploadTargetId(drugId)
              setUploadOpen(true)
            }}
          >
            <Upload className='size-4' /> Tải tờ HDSD
          </DropdownMenuItem>
        )}
        {canUpload && (
          <DropdownMenuItem
            onClick={() => {
              setUploadTargetId(drugId)
              setTextOpen(true)
            }}
          >
            <ClipboardPaste className='size-4' /> Dán text HDSD
          </DropdownMenuItem>
        )}
        {canEdit && (
          <>
            {(canView || canUpload) && <DropdownMenuSeparator />}
            <DropdownMenuItem onClick={() => openDialog('edit')}>
              <Pencil className='size-4' /> Sửa
            </DropdownMenuItem>
            <DropdownMenuItem variant='destructive' onClick={() => openDialog('delete')}>
              <Trash2 className='size-4' /> Xoá
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
