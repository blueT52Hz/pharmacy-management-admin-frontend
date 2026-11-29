import { useState } from 'react'
import { FileDown, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { fetchAllNationalDrugRows, type NationalDrugsQuery } from '@/api/hooks/use-national-drugs'
import { downloadCsv } from '@/lib/download-csv'
import { Button } from '@/components/ui/button'

/** Cột theo thứ tự "Ẩn hiện cột" của KiotViet + cột "Trong cửa hàng" riêng của mình. */
const HEADER = [
  'Mã thuốc', 'Tên thuốc', 'Số đăng ký', 'Hoạt chất chính', 'Hàm lượng',
  'Quy cách đóng gói', 'Hãng sản xuất', 'Nước sản xuất', 'ĐVT', 'Trong cửa hàng',
]

/** "Xuất file": xuất toàn bộ kết quả đang tìm (mọi trang), đủ mọi cột kể cả cột đang ẩn. */
export function NationalDrugsExportButton({ query }: { query: NationalDrugsQuery }) {
  const [busy, setBusy] = useState(false)
  const run = async () => {
    setBusy(true)
    try {
      const items = await fetchAllNationalDrugRows(query)
      if (items.length === 0) {
        toast.info('Không có thuốc nào để xuất')
        return
      }
      downloadCsv('DanhSachThuocQuocGia', HEADER, items.map((n) => [
        n.nationalDrugId, n.name, n.registrationNumber, n.activeIngredient, n.strength,
        n.packaging, n.manufacturerName, n.countryOfOrigin, n.unitName, n.linkedDrugId ? 'Đã có' : '',
      ]))
    } catch {
      toast.error('Xuất file thất bại, vui lòng thử lại')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button data-tour='national-drugs-export' variant='outline' size='sm' onClick={run} disabled={busy}>
      {busy ? <Loader2 className='size-4 animate-spin' /> : <FileDown className='size-4' />} Xuất file
    </Button>
  )
}
