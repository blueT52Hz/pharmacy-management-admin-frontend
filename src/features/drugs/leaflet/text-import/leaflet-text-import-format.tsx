import { Download, FileArchive, FileSpreadsheet, Info } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FolderTree, type FolderTreeNode } from '../import/folder-tree'
import {
  buildSampleTextImportZip, downloadBlob, SAMPLE_TEXT_IMPORT_CSV,
} from './leaflet-text-import-csv-files'

const COLUMNS = [
  { name: 'Số đăng ký', required: true },
  { name: 'Tên thuốc', required: false },
  { name: 'rawText', required: true },
  { name: 'machineText', required: false },
]

const ROWS = [
  ['300100126124', 'Forlax 4g', 'TỜ HƯỚNG DẪN SỬ DỤNG...', ''],
  ['VD-12345-19', 'Thuốc ví dụ', 'Nội dung tờ hướng dẫn...', ''],
]

const ONE_DRUG = '= 1 thuốc'
const TREE: FolderTreeNode[] = [
  {
    name: 'ds-hdsd.zip/', kind: 'folder',
    children: [
      { name: '300100126124.txt', kind: 'txt', badge: ONE_DRUG },
      { name: '893110372725.txt', kind: 'txt', badge: ONE_DRUG },
    ],
  },
]

function CardHead({ icon, title, action }: { icon: React.ReactNode; title: string; action: React.ReactNode }) {
  return (
    <div className='flex flex-wrap items-center justify-between gap-2'>
      <p className='flex items-center gap-2 text-sm font-medium'>{icon}{title}</p>
      {action}
    </div>
  )
}

/** Khối hướng dẫn định dạng file: thẻ CSV (bảng xem trước) và thẻ ZIP chứa .txt, mỗi thẻ có nút tải mẫu. */
export function LeafletTextImportFormat() {
  return (
    <div className='space-y-2'>
      <div className='grid gap-3 sm:grid-cols-2 sm:items-start lg:grid-cols-1'>
        <div className='min-w-0 space-y-3 rounded-lg border p-3'>
          <CardHead
            icon={<FileSpreadsheet className='size-4 text-emerald-600 dark:text-emerald-400' aria-hidden />}
            title='File CSV'
            action={
              <Button
                type='button' variant='outline' size='sm'
                onClick={() => downloadBlob(new Blob([SAMPLE_TEXT_IMPORT_CSV], { type: 'text/csv;charset=utf-8' }), 'hdsd-mau.csv')}
              >
                <Download className='size-4' /> Tải CSV mẫu
              </Button>
            }
          />
          <div className='overflow-x-auto rounded-md border'>
            <table className='w-full border-collapse text-[11px]'>
              <thead>
                <tr className='bg-muted'>
                  {COLUMNS.map((c) => (
                    <th key={c.name} className='border-b border-e px-2 py-1 text-start align-top font-medium last:border-e-0'>
                      <div className='whitespace-nowrap'>{c.name}</div>
                      <Badge
                        variant={c.required ? 'default' : 'outline'}
                        className='mt-0.5 px-1 py-0 text-[10px] font-normal'
                      >
                        {c.required ? 'Bắt buộc' : 'Tùy chọn'}
                      </Badge>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row[0]} className='border-b last:border-b-0'>
                    {row.map((cell, i) => (
                      <td key={COLUMNS[i].name} className='text-muted-foreground border-e px-2 py-1 whitespace-nowrap last:border-e-0'>
                        {cell || ' '}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className='text-muted-foreground list-disc space-y-1 ps-4 text-xs'>
            <li>Lưu với mã hoá UTF-8, dòng đầu là tên cột.</li>
            <li>
              Số đăng ký có ký tự <code className='bg-muted rounded px-1'>/</code> hoặc{' '}
              <code className='bg-muted rounded px-1'>:</code> (ví dụ VN-0599/12607050/1118) thì phải dùng CSV, vì không
              đặt được làm tên file .txt.
            </li>
          </ul>
        </div>

        <div className='min-w-0 space-y-3 rounded-lg border p-3'>
          <CardHead
            icon={<FileArchive className='size-4 text-amber-500 dark:text-amber-400' aria-hidden />}
            title='File ZIP chứa .txt'
            action={
              <Button
                type='button' variant='outline' size='sm'
                onClick={() => downloadBlob(new Blob([buildSampleTextImportZip() as BlobPart], { type: 'application/zip' }), 'hdsd-mau-txt.zip')}
              >
                <Download className='size-4' /> Tải ZIP mẫu
              </Button>
            }
          />
          <FolderTree nodes={TREE} />
          <p className='text-muted-foreground text-xs'>Tên file là số đăng ký, nội dung là text tờ HDSD.</p>
        </div>
      </div>
      <p className='text-muted-foreground flex items-start gap-1.5 text-xs'>
        <Info className='mt-0.5 size-3.5 shrink-0 text-sky-500 dark:text-sky-400' aria-hidden />
        <span>
          Tối đa 1000 dòng, 50 MiB mỗi file. Thuốc khớp theo đúng số đăng ký; không khớp, khớp nhiều thuốc hoặc nội dung không đổi thì bỏ qua và báo lại.
        </span>
      </p>
    </div>
  )
}
