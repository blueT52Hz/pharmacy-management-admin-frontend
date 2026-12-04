import { useState } from 'react'
import { FileText } from 'lucide-react'
import type { DrugListItem } from '@/api/contract'
import { useLeafletVersions } from '@/api/hooks/use-drug-leaflet-versions'
import { Button } from '@/components/ui/button'
import { InfoCard } from '../../components/drug-detail-info-tab'
import { LeafletImageViewer } from '../leaflet-image-viewer'
import { LeafletVersionDialog } from './leaflet-version-dialog'

/** Thẻ "Tờ HDSD" ở chi tiết hàng hoá: có version đã duyệt thì xem version, không thì ảnh đã lưu trước đây. */
export function DrugLeafletInfoCard({ drug }: { drug: DrugListItem }) {
  const versions = useLeafletVersions(drug.catalogDrugId ?? null)
  const [open, setOpen] = useState(false)
  const latest = versions.data?.[0]
  const images = drug.leafletImageUrls ?? []
  if (!latest && images.length === 0) return null
  return (
    <InfoCard title='Tờ HDSD' className='max-w-md'>
      {latest && drug.catalogDrugId ? (
        <>
          <Button type='button' variant='outline' size='sm' className='mt-1' onClick={() => setOpen(true)}>
            <FileText className='size-4' /> Xem tờ HDSD (phiên bản {latest.version})
          </Button>
          <LeafletVersionDialog open={open} onOpenChange={setOpen} drugId={drug.catalogDrugId} drugName={drug.name} />
        </>
      ) : (
        <LeafletImageViewer source={{ urls: images }} variant='thumbnails' className='pt-1' />
      )}
    </InfoCard>
  )
}
