import { Download, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FolderTree, type FolderTreeNode } from './folder-tree'
import type { ImportTab } from './plan-leaflet-import'
import { downloadSampleZip } from './sample-zip'

const ONE_DRUG = '= 1 thuốc'
const ROOT_NOTE = 'thư mục gốc (có hoặc không đều được)'

const page = (n: number): FolderTreeNode => ({ name: `trang-${n}.jpg`, kind: 'image' })

const TREES: Record<ImportTab, FolderTreeNode[]> = {
  images: [
    {
      name: 'ds-anh', kind: 'folder', note: ROOT_NOTE,
      children: [
        { name: 'Forlax', kind: 'folder', badge: ONE_DRUG, children: [page(1), page(2), page(3)] },
        { name: 'Panadol', kind: 'folder', badge: ONE_DRUG, children: [page(1), page(2)] },
      ],
    },
  ],
  documents: [
    {
      name: 'ds-thuoc', kind: 'folder', note: ROOT_NOTE,
      children: [
        { name: 'hdsd-forlax.pdf', kind: 'pdf', badge: ONE_DRUG },
        { name: 'hdsd-panadol.docx', kind: 'docx', badge: ONE_DRUG },
        { name: 'hdsd-smecta.pdf', kind: 'pdf', badge: ONE_DRUG },
      ],
    },
  ],
}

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
    <div className='space-y-3 rounded-lg border p-3'>
      <div className='flex flex-wrap items-start justify-between gap-2'>
        <p className='text-sm font-medium'>Cấu trúc thư mục trước khi nén ZIP</p>
        <Button type='button' variant='outline' size='sm' onClick={() => downloadSampleZip(tab)}>
          <Download className='size-4' /> Tải ZIP mẫu
        </Button>
      </div>
      <div className='grid gap-3 md:grid-cols-2 md:items-start'>
        <FolderTree nodes={TREES[tab]} />
        <ul className='text-muted-foreground space-y-1.5 text-xs'>
          {HINTS[tab].map((h) => (
            <li key={h} className='flex items-start gap-1.5'>
              <Info className='mt-0.5 size-3.5 shrink-0 text-sky-500 dark:text-sky-400' aria-hidden />
              <span>{h}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
