import { File, FileImage, FileText, FileType, Folder, FolderOpen, type LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export type FolderTreeKind = 'folder' | 'image' | 'pdf' | 'docx' | 'txt' | 'file'

export type FolderTreeNode = {
  name: string
  kind: FolderTreeKind
  children?: FolderTreeNode[]
  /** Nhãn nhỏ cạnh tên, vd "= 1 thuốc". */
  badge?: string
  /** Ghi chú mờ cạnh tên. */
  note?: string
}

const ICONS: Record<FolderTreeKind, { icon: LucideIcon; color: string }> = {
  folder: { icon: Folder, color: 'text-amber-500 dark:text-amber-400' },
  image: { icon: FileImage, color: 'text-sky-500 dark:text-sky-400' },
  pdf: { icon: FileText, color: 'text-red-500 dark:text-red-400' },
  docx: { icon: FileType, color: 'text-blue-500 dark:text-blue-400' },
  txt: { icon: FileText, color: 'text-emerald-600 dark:text-emerald-400' },
  file: { icon: File, color: 'text-muted-foreground' },
}

function TreeRow({ node }: { node: FolderTreeNode }) {
  const isOpenFolder = node.kind === 'folder' && !!node.children?.length
  const { icon, color } = ICONS[node.kind]
  const Icon = isOpenFolder ? FolderOpen : icon
  return (
    <li>
      <div className='flex min-w-0 items-center gap-1.5 py-0.5'>
        <Icon className={cn('size-4 shrink-0', color)} aria-hidden />
        <span className='min-w-0 truncate font-medium' title={node.name}>{node.name}</span>
        {node.badge && <Badge variant='secondary' className='shrink-0 px-1.5 py-0 text-[11px] font-normal whitespace-nowrap'>{node.badge}</Badge>}
        {node.note && <span className='text-muted-foreground min-w-0 truncate text-xs italic' title={node.note}>{node.note}</span>}
      </div>
      {node.children && node.children.length > 0 && <TreeList nodes={node.children} nested />}
    </li>
  )
}

function TreeList({ nodes, nested }: { nodes: FolderTreeNode[]; nested?: boolean }) {
  return (
    <ul className={cn(nested && 'border-border ms-2 border-s ps-4')}>
      {nodes.map((n) => <TreeRow key={n.name} node={n} />)}
    </ul>
  )
}

/** Cây thư mục trực quan (icon + đường kẻ dọc nhạt nối các cấp). */
export function FolderTree({ nodes, className }: { nodes: FolderTreeNode[]; className?: string }) {
  return (
    <div className={cn('bg-muted/50 overflow-x-auto rounded-lg border p-3 text-sm', className)}>
      <TreeList nodes={nodes} />
    </div>
  )
}
