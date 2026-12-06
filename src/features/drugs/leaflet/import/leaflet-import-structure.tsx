import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { ImportTab } from './plan-leaflet-import'
import { downloadSampleZip } from './sample-zip'

const IMAGES_TREE = `ds-anh
|-- ten-folder-1
|   |-- trang-1.jpg
|   |-- trang-2.jpg
|   |-- ...
|-- ten-folder-2
|   |-- trang-1.jpg
|   |-- ...`

const DOCUMENTS_TREE = `ds-thuoc
|-- hdsd-1.pdf
|-- hdsd-2.docx
|-- hdsd-3.pdf
|-- ...`

const HINTS: Record<ImportTab, string[]> = {
  images: ['Mỗi thư mục là ảnh của 1 thuốc.', 'Nén thư mục thành 1 file ZIP rồi chọn file đó.'],
  documents: [
    'Mỗi file PDF/DOCX là 1 thuốc.',
    'Chọn 1 file ZIP, hoặc chọn nhiều file PDF/DOCX cùng lúc.',
    'DOCX chỉ đọc chữ, không đọc ảnh bên trong - tài liệu scan hãy dùng PDF.',
  ],
}

/** Sơ đồ cấu trúc thư mục + câu hướng dẫn ngắn + nút tải ZIP mẫu, để người mới biết chuẩn bị file thế nào. */
export function LeafletImportStructure({ tab }: { tab: ImportTab }) {
  return (
    <div className='bg-muted/40 space-y-2 rounded-lg border p-3'>
      <div className='flex flex-wrap items-start justify-between gap-2'>
        <p className='text-sm font-medium'>Cấu trúc thư mục trước khi nén ZIP</p>
        <Button type='button' variant='outline' size='sm' onClick={() => downloadSampleZip(tab)}>
          <Download className='size-4' /> Tải ZIP mẫu
        </Button>
      </div>
      <pre className='bg-background overflow-x-auto rounded-md border p-2 font-mono text-xs leading-5'>
        {tab === 'images' ? IMAGES_TREE : DOCUMENTS_TREE}
      </pre>
      <ul className='text-muted-foreground list-disc space-y-0.5 ps-5 text-xs'>
        {HINTS[tab].map((h) => <li key={h}>{h}</li>)}
      </ul>
    </div>
  )
}
