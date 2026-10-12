import { Link } from '@tanstack/react-router'
import {
  DOSAGE_FORM_LABELS, DRUG_TYPE_LABELS, MAX_STOCK_DEFAULT,
  type DrugListItem,
} from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useLocations } from '@/api/hooks/use-locations'
import { useRoutes } from '@/api/hooks/use-routes'
import { useUnits } from '@/api/hooks/use-units'
import { formatDateTime, formatMoney } from '@/lib/format-display'
import { Badge } from '@/components/ui/badge'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

/** Một cặp nhãn – giá trị; rỗng hiện "—". */
function Field({ label, children }: { label: string; children?: React.ReactNode }) {
  const empty = children === undefined || children === null || children === ''
  return (
    <div>
      <dt className='text-muted-foreground text-xs'>{label}</dt>
      <dd className='text-sm'>{empty ? '—' : children}</dd>
    </div>
  )
}

export function DrugDetailInfoTab({ drug }: { drug: DrugListItem }) {
  const { data: categories } = useDrugCategories()
  const { data: units } = useUnits()
  const { data: routes } = useRoutes()
  const { data: locations } = useLocations()
  const categoryName = categories?.find((c) => c.id === drug.categoryId)?.name
  const routeName = routes?.find((r) => r.id === drug.routeId)?.name
  const locationNames = drug.locationIds
    .map((id) => locations?.find((l) => l.id === id)?.name ?? '?')
    .join(', ')
  const unitName = (id: string) => units?.find((u) => u.id === id)?.name ?? '—'
  const isDrug = drug.type === 'drug'

  return (
    <div className='space-y-4'>
      {drug.images.length > 0 && (
        <div className='flex flex-wrap gap-2'>
          {drug.images.map((src, i) => (
            <img key={i} src={src} alt={`${drug.name} ${i + 1}`} className='size-20 rounded-md border object-cover' />
          ))}
        </div>
      )}
      <dl className='grid grid-cols-2 gap-3 md:grid-cols-3'>
        <Field label='Mã hàng'>{drug.code}</Field>
        <Field label='Loại'>{DRUG_TYPE_LABELS[drug.type]}</Field>
        <Field label='Nhóm hàng'>{categoryName}</Field>
        <Field label='Đơn vị gốc'>{unitName(drug.baseUnitId)}</Field>
        <Field label='Quy cách'>{drug.packaging}</Field>
        <Field label='Hãng sản xuất'>{drug.manufacturer}</Field>
        <Field label='Nước sản xuất'>{drug.countryOfOrigin}</Field>
        <Field label='Mã vạch'>{drug.barcode}</Field>
        <Field label='Tên viết tắt'>{drug.shortName}</Field>
        <Field label='Vị trí'>{locationNames}</Field>
        <Field label='Trọng lượng'>
          {drug.weight === undefined ? undefined : `${drug.weight.toLocaleString('vi-VN')} ${drug.weightUnit}`}
        </Field>
        <Field label='Thời gian tạo'>{formatDateTime(drug.createdAt)}</Field>
        <Field label='Định mức tồn'>
          {drug.minStock.toLocaleString('vi-VN')} –{' '}
          {drug.maxStock >= MAX_STOCK_DEFAULT
            ? 'Không giới hạn'
            : drug.maxStock.toLocaleString('vi-VN')}
        </Field>
        {isDrug && (
          <>
            <Field label='Số đăng ký'>{drug.registrationNumber}</Field>
            <Field label='Hoạt chất'>{drug.genericName}</Field>
            <Field label='Hàm lượng'>{drug.strength}</Field>
            <Field label='Dạng bào chế'>
              {drug.dosageForm && DOSAGE_FORM_LABELS[drug.dosageForm]}
            </Field>
            <Field label='Đường dùng'>{routeName}</Field>
            <Field label='Kê đơn / Kiểm soát'>
              {[drug.isPrescriptionOnly && 'Kê đơn', drug.isControlled && 'Kiểm soát đặc biệt']
                .filter(Boolean)
                .join(', ')}
            </Field>
            <Field label='Mã DQG'>
              {drug.nationalDrugId ? (
                <Badge variant='outline' className='border-emerald-600 text-emerald-600'>
                  Đã liên thông
                </Badge>
              ) : (
                <span className='inline-flex items-center gap-2'>
                  <Badge variant='outline' className='border-amber-600 text-amber-600'>
                    Chưa ghép mã
                  </Badge>
                  <Link to='/dqg-mapping' className='text-xs underline'>Ghép mã</Link>
                </span>
              )}
            </Field>
          </>
        )}
      </dl>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Đơn vị</TableHead>
            <TableHead className='text-end'>Hệ số</TableHead>
            <TableHead className='text-end'>Giá bán</TableHead>
            <TableHead>Mã vạch</TableHead>
            <TableHead>Bán lẻ</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {drug.conversions.map((c) => (
            <TableRow key={c.id}>
              <TableCell>{unitName(c.unitId)}</TableCell>
              <TableCell className='text-end tabular-nums'>{c.factor.toLocaleString('vi-VN')}</TableCell>
              <TableCell className='text-end tabular-nums'>{formatMoney(c.sellPrice)}</TableCell>
              <TableCell className='font-mono text-xs'>{c.barcode || '—'}</TableCell>
              <TableCell>{c.allowLooseSale ? 'Có' : 'Không'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
