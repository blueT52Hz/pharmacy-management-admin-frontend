import { useState } from 'react'
import { useLeafletVersions } from '@/api/hooks/use-drug-leaflet-versions'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { SCROLL_BODY, SCROLL_DIALOG_CONTENT } from '@/components/ui/scroll-layout'
import { Skeleton } from '@/components/ui/skeleton'
import { LeafletVersionDetailPanel } from './leaflet-version-detail'
import { LeafletVersionList } from './leaflet-version-list'

type Props = { open: boolean; onOpenChange: (open: boolean) => void; drugId: string; drugName: string }

/** Lịch sử tờ HDSD của một thuốc: chọn version bên trái, xem chi tiết bên phải. */
export function LeafletVersionDialog({ open, onOpenChange, drugId, drugName }: Props) {
  const versions = useLeafletVersions(open ? drugId : null)
  const [selected, setSelected] = useState<string | null>(null)
  const list = versions.data ?? []
  const selectedId = list.find((v) => v.id === selected)?.id ?? list[0]?.id

  const body = () => {
    if (versions.isError) return <p role='alert' className='text-destructive text-sm'>Không tải được tờ HDSD.</p>
    if (!versions.data) return <Skeleton className='h-96' />
    if (!selectedId) return <p className='text-muted-foreground text-sm'>Thuốc này chưa có tờ HDSD được duyệt.</p>
    return (
      <div className='grid gap-4 md:grid-cols-[240px_minmax(0,1fr)]'>
        <LeafletVersionList versions={list} selectedId={selectedId} onSelect={setSelected} />
        <LeafletVersionDetailPanel versionId={selectedId} />
      </div>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={`${SCROLL_DIALOG_CONTENT} rounded-xl sm:max-w-[1300px]`}>
        <DialogHeader className='px-6 pt-5 pb-3 text-start'>
          <DialogTitle>Tờ HDSD - {drugName}</DialogTitle>
          <DialogDescription className='sr-only'>Các phiên bản tờ hướng dẫn sử dụng đã duyệt.</DialogDescription>
        </DialogHeader>
        <div className={`${SCROLL_BODY} px-6 pb-5`}>{body()}</div>
      </DialogContent>
    </Dialog>
  )
}
