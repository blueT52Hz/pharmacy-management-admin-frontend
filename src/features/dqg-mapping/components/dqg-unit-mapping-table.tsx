import type { DqgMappingRow } from '@/api/contract'
import { useDqgNationalUnits } from '@/api/hooks/use-dqg'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

type Props = {
  units: DqgMappingRow['units']
  /** unitId -> nationalUnitId đang chọn. */
  value: Record<string, string>
  onChange: (unitId: string, nationalUnitId: string) => void
  disabled?: boolean
}

/** Mỗi cấp đơn vị của thuốc (Hộp/Vỉ/Viên) chọn một đơn vị quốc gia. */
export function DqgUnitMappingTable({ units, value, onChange, disabled }: Props) {
  const { data: nationalUnits = [] } = useDqgNationalUnits()

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Đơn vị của ta</TableHead>
          <TableHead>Đơn vị quốc gia</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {units.map((u) => (
          <TableRow key={u.unitId}>
            <TableCell>
              {u.unitName}
              <span className='text-muted-foreground text-xs'> (×{u.factor})</span>
            </TableCell>
            <TableCell>
              <Select
                value={value[u.unitId] ?? ''}
                onValueChange={(v) => onChange(u.unitId, v)}
                disabled={disabled}
              >
                <SelectTrigger className='w-full'>
                  <SelectValue placeholder='Chọn đơn vị quốc gia' />
                </SelectTrigger>
                <SelectContent>
                  {nationalUnits.map((n) => (
                    <SelectItem key={n.nationalUnitId} value={n.nationalUnitId}>
                      {n.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {u.inherited && value[u.unitId] === u.nationalUnitId && (
                <p className='text-muted-foreground mt-1 text-xs'>theo danh mục Đơn vị tính</p>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
