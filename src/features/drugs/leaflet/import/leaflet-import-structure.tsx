import { Download, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { FolderTree, type FolderTreeNode } from './folder-tree'
import { downloadSampleZip } from './sample-zip'

const ONE_DRUG = '= 1 thuốc'
const ROOT_NOTE = 'thư mục gốc (có hoặc không đều được)'

const page = (n: number): FolderTreeNode => ({ name: `trang-${n}.jpg`, kind: 'image' })

const TREE: FolderTreeNode[] = [
  {
    name: 'ds-hdsd', kind: 'folder', note: ROOT_NOTE,
    children: [
      { name: 'Forlax', kind: 'folder', badge: ONE_DRUG, children: [page(1), page(2), page(3)] },
      { name: 'Panadol', kind: 'folder', badge: ONE_DRUG, children: [page(1), page(2)] },
      { name: 'hdsd-smecta.pdf', kind: 'pdf', badge: ONE_DRUG },
      { name: 'hdsd-hapacol.docx', kind: 'docx', badge: ONE_DRUG },
    ],
  },
]

const HINTS = [
  'Chọn nhiều file ZIP/PDF/DOCX, chọn nhiều lần từ nhiều thư mục đều được.',
  'Ảnh phải nén trong file ZIP, mỗi thư mục là ảnh của 1 thuốc.',
  'Mỗi file PDF/DOCX (chọn lẻ hoặc nằm trong ZIP) là 1 thuốc.',
  'DOCX chỉ đọc chữ, không đọc ảnh bên trong - tài liệu scan hãy dùng PDF.',
]

/** Sơ đồ cấu trúc thư mục + câu hướng dẫn ngắn + nút tải ZIP mẫu, để người mới biết chuẩn bị file thế nào. */
export function LeafletImportStructure() {
  return (
    <div className='space-y-3 rounded-lg border p-3'>
      <div className='flex flex-wrap items-start justify-between gap-2'>
        <p className='text-sm font-medium'>Cấu trúc thư mục trước khi nén ZIP</p>
        <Button type='button' variant='outline' size='sm' onClick={downloadSampleZip}>
          <Download className='size-4' /> Tải ZIP mẫu
        </Button>
      </div>
      <div className='grid gap-3 sm:grid-cols-2 sm:items-start lg:grid-cols-1 xl:grid-cols-2'>
        <FolderTree nodes={TREE} />
        <ul className='text-muted-foreground space-y-1.5 text-xs'>
          {HINTS.map((h) => (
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
