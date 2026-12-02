import type { DrugPairHit } from '@/api/hooks/use-drug-pair-interactions'
import { FIXED_TABLE_FRAME_CLASS, STICKY_TABLE_HEADER_CLASS } from '@/components/data-table'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ClampText } from './clamp-text'
import { LevelBadge } from './level-badge'
import { NoteCell } from './note-cell'

const COLUMN_COUNT = 6

interface Props {
  hits: DrugPairHit[]
  isLoading: boolean
  emptyText: string
}

/**
 * Mỗi cặp hoạt chất là một hàng để cặp, tương tác, xử trí và ghi chú thẳng nhau; hai cột đầu (thuốc, mức cao nhất) gộp
 * hàng theo thuốc.
 */
export function DrugPairsTable({ hits, isLoading, emptyText }: Props) {
  return (
    <div className={FIXED_TABLE_FRAME_CLASS}>
      <Table containerClassName='h-full overflow-auto'>
        <TableHeader className={STICKY_TABLE_HEADER_CLASS}>
          <TableRow>
            <TableHead className='min-w-56'>Thuốc tương tác</TableHead>
            <TableHead>Mức độ</TableHead>
            <TableHead className='min-w-56'>Cặp hoạt chất</TableHead>
            <TableHead className='min-w-64'>Tương tác</TableHead>
            <TableHead className='min-w-64'>Xử trí</TableHead>
            <TableHead className='min-w-56'>Ghi chú</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            Array.from({ length: 5 }, (_, i) => (
              <TableRow key={i}>
                <TableCell colSpan={COLUMN_COUNT}><Skeleton className='h-6 w-full' /></TableCell>
              </TableRow>
            ))
          ) : hits.length === 0 ? (
            <TableRow>
              <TableCell colSpan={COLUMN_COUNT} className='text-muted-foreground h-24 text-center'>{emptyText}</TableCell>
            </TableRow>
          ) : (
            hits.map((hit) =>
              hit.interactions.map((pair, index) => (
                <TableRow key={`${hit.registrationNumber}|${pair.noteKey}`} className='align-top'>
                  {index === 0 && (
                    <>
                      <TableCell rowSpan={hit.interactions.length} className='min-w-56 whitespace-normal'>
                        <p className='font-medium'>{hit.drugName}</p>
                        <p className='text-muted-foreground font-mono text-xs'>{hit.registrationNumber}</p>
                        {hit.products.map((p) => (
                          <p key={p.code} className='text-xs'>
                            <span className='font-mono'>{p.code}</span> - {p.name}
                          </p>
                        ))}
                      </TableCell>
                      <TableCell rowSpan={hit.interactions.length}>
                        <LevelBadge level={hit.level} />
                      </TableCell>
                    </>
                  )}
                  <TableCell className='min-w-56 whitespace-normal'>
                    <p className='mb-1'>{pair.ingredientA} ↔ {pair.ingredientB}</p>
                    <LevelBadge level={pair.level} />
                  </TableCell>
                  <TableCell className='min-w-64'><ClampText text={pair.interaction} /></TableCell>
                  <TableCell className='min-w-64'><ClampText text={pair.management} /></TableCell>
                  <TableCell>
                    <NoteCell
                      kind='PAIR'
                      noteKey={pair.noteKey}
                      note={pair.note}
                      canEdit={false}
                      label={`${pair.ingredientA} + ${pair.ingredientB}`}
                    />
                  </TableCell>
                </TableRow>
              ))
            )
          )}
        </TableBody>
      </Table>
    </div>
  )
}
