import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useCanSeeCost } from '@/hooks/use-can'
import { DOSAGE_FORM_LABELS, MAX_STOCK_DEFAULT, type DrugListItem } from '@/api/contract'
import { useDrugCategories } from '@/api/hooks/use-drug-categories'
import { useLocations } from '@/api/hooks/use-locations'
import { useRoutes } from '@/api/hooks/use-routes'
import { useUnits } from '@/api/hooks/use-units'
import { formatDateTime, formatMoney } from '@/lib/format-display'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { LeafletImageViewer } from '../leaflet/leaflet-image-viewer'
import { BeMissingIf } from './be-missing-if'
import { DrugImageGallery, DrugTitleBlock } from './drug-detail-info-header'

const isEmpty = (v: ReactNode) => v === undefined || v === null || v === ''

/** Giá trị minh hoạ (BE chưa có) hiện đỏ gạch ngang; ô trống vẫn là '—' thường. */
const shown = (v: ReactNode, beField?: string) =>
  isEmpty(v) ? '—' : beField ? <BeMissingIf field={beField}>{v}</BeMissingIf> : v

/** Ô số liệu chính: nhãn trên, giá trị đậm dưới. Dùng chung cho chi tiết NCC. `beField` = tên trường có thể là minh hoạ. */
export function Stat({ label, children, beField }: { label: string; children?: ReactNode; beField?: string }) {
  return (
    <div className='min-w-0'>
      <dt className='text-muted-foreground text-xs'>{label}</dt>
      <dd className='truncate text-sm font-medium' title={typeof children === 'string' || typeof children === 'number' ? String(children) : undefined}>
        {shown(children, beField)}
      </dd>
    </div>
  )
}

/** Dòng nhãn – giá trị nằm ngang trong thẻ phụ (gọn chiều cao). */
export function Row({ label, children, beField }: { label: string; children?: ReactNode; beField?: string }) {
  return (
    <div className='flex items-baseline justify-between gap-3 py-1 text-sm'>
      <dt className='text-muted-foreground shrink-0'>{label}</dt>
      <dd className='min-w-0 text-end break-words'>{shown(children, beField)}</dd>
    </div>
  )
}

/** Thẻ phụ có tiêu đề. */
export function InfoCard({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn('bg-background rounded-lg border p-3', className)}>
      <h4 className='mb-1 text-sm font-semibold'>{title}</h4>
      {children}
    </section>
  )
}

export function DrugDetailInfoTab({ drug }: { drug: DrugListItem }) {
  const { data: categories } = useDrugCategories()
  const { data: units } = useUnits()
  const { data: routes } = useRoutes()
  const { data: locations } = useLocations()
  // Giá vốn từ giá nhập lô — ẩn với người không có quyền xem giá nhập (K8).
  const seeCost = useCanSeeCost()
  const routeName = routes?.find((r) => r.id === drug.routeId)?.name
  const locationNames = drug.locationIds
    .map((id) => locations?.find((l) => l.id === id)?.name ?? '?')
    .join(', ')
  const unitName = (id: string) => units?.find((u) => u.id === id)?.name ?? '—'
  const basePrice = drug.conversions.find((c) => c.unitId === drug.baseUnitId)?.sellPrice
  const isDrug = drug.type === 'drug'

  // Trên: ảnh nhỏ + tên/nhóm/chip + dải 8 số liệu chính. Dưới: các thẻ phụ xếp ngang.
  // beField: tên trường BE chưa có — chế độ BE hiện giá trị minh hoạ đỏ gạch ngang.
  return (
    <div className='space-y-4'>
      <div className='flex gap-4'>
        <div className='w-24 shrink-0'><DrugImageGallery drug={drug} /></div>
        <div className='min-w-0 flex-1 space-y-3'>
          <DrugTitleBlock drug={drug} categories={categories} />
          <dl className='bg-background grid grid-cols-2 gap-x-6 gap-y-2 rounded-lg border p-3 sm:grid-cols-4'>
            <Stat label='Mã hàng'><span className='font-mono'>{drug.code}</span></Stat>
            <Stat label='Mã vạch'>{drug.barcode}</Stat>
            <Stat label='Tồn kho' beField='qtyOnHand'>{drug.qtyOnHand.toLocaleString('vi-VN')} {unitName(drug.baseUnitId)}</Stat>
            <Stat label='Định mức tồn'>
              {drug.minStock.toLocaleString('vi-VN')} –{' '}
              <BeMissingIf field='maxStock'>
                {drug.maxStock >= MAX_STOCK_DEFAULT ? 'Không giới hạn' : drug.maxStock.toLocaleString('vi-VN')}
              </BeMissingIf>
            </Stat>
            {seeCost && <Stat label='Giá vốn' beField='avgCost'>{formatMoney(drug.avgCost)}</Stat>}
            <Stat label='Giá bán'>{basePrice === undefined ? undefined : formatMoney(basePrice)}</Stat>
            <Stat label='Vị trí' beField='locationIds'>{locationNames}</Stat>
            <Stat label='Trọng lượng' beField='weight'>
              {drug.weight === undefined ? undefined : `${drug.weight.toLocaleString('vi-VN')} ${drug.weightUnit}`}
            </Stat>
          </dl>
        </div>
      </div>

      <div className={cn('grid gap-3 md:grid-cols-2', isDrug && 'xl:grid-cols-3')}>
        <InfoCard title='Thông tin khác'>
          <dl>
            <Row label='Đơn vị cơ bản'>{unitName(drug.baseUnitId)}</Row>
            <Row label='Quy cách'>{drug.packaging}</Row>
            <Row label='Hãng sản xuất'>{drug.manufacturer}</Row>
            <Row label='Nước sản xuất' beField='countryOfOrigin'>{drug.countryOfOrigin}</Row>
            <Row label='Tên viết tắt' beField='shortName'>{drug.shortName}</Row>
            <Row label='Thời gian tạo'>{formatDateTime(drug.createdAt)}</Row>
          </dl>
        </InfoCard>
        {isDrug && (
          <InfoCard title='Thông tin dược'>
            <dl>
              <Row label='Số đăng ký' beField='registrationNumber'>{drug.registrationNumber}</Row>
              <Row label='Hoạt chất'>{drug.genericName}</Row>
              <Row label='Hàm lượng'>{drug.strength}</Row>
              <Row label='Dạng bào chế'>{drug.dosageForm && DOSAGE_FORM_LABELS[drug.dosageForm]}</Row>
              <Row label='Đường dùng' beField='routeId'>{routeName}</Row>
              <Row label='Mã DQG'>
                {drug.drugSource === 'MANUAL' ? (
                  // Thuốc nhập tay từ tờ HDSD: mã MANUAL-xxxxxx không phải mã liên thông quốc gia.
                  <Badge variant='secondary'>Nhập tay</Badge>
                ) : drug.nationalDrugId ? (
                  <BeMissingIf field='nationalDrugId'>
                    <Badge variant='outline' className='border-emerald-600 text-emerald-600'>Đã liên thông</Badge>
                  </BeMissingIf>
                ) : (
                  <span className='inline-flex items-center gap-2'>
                    <BeMissingIf field='nationalDrugId'>
                      <Badge variant='outline' className='border-amber-600 text-amber-600'>Chưa ghép mã</Badge>
                    </BeMissingIf>
                    <Link to='/dqg-mapping' className='text-xs underline'>Ghép mã</Link>
                  </span>
                )}
              </Row>
            </dl>
          </InfoCard>
        )}
        <InfoCard title='Đơn vị tính' className={cn(isDrug && 'md:col-span-2 xl:col-span-1')}>
          <table className='w-full text-sm'>
            <thead className='text-muted-foreground text-xs'>
              <tr>
                <th className='py-1 text-start font-normal'>Đơn vị</th>
                <th className='py-1 text-end font-normal'>Quy đổi</th>
                <th className='py-1 text-end font-normal'>Giá bán</th>
                <th className='py-1 text-end font-normal'>Bán trực tiếp</th>
              </tr>
            </thead>
            <tbody>
              {drug.conversions.map((c) => (
                <tr key={c.id} className='border-t'>
                  <td className='py-1.5'>
                    {unitName(c.unitId)}
                    {c.barcode && <span className='text-muted-foreground block font-mono text-xs'>{c.barcode}</span>}
                  </td>
                  <td className='py-1.5 text-end tabular-nums'>{c.factor.toLocaleString('vi-VN')}</td>
                  <td className='py-1.5 text-end tabular-nums'>{formatMoney(c.sellPrice)}</td>
                  <td className='py-1.5 text-end'>
                    <BeMissingIf field='allowLooseSale'>{c.allowLooseSale ? 'Có' : 'Không'}</BeMissingIf>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </InfoCard>
      </div>
      {/* Ảnh tờ HDSD của thuốc nhập tay: ảnh nhỏ, bấm phóng to. */}
      {isDrug && drug.leafletImageUrls && drug.leafletImageUrls.length > 0 && (
        <InfoCard title='Tờ HDSD' className='max-w-md'>
          <LeafletImageViewer source={{ urls: drug.leafletImageUrls }} variant='thumbnails' className='pt-1' />
        </InfoCard>
      )}
    </div>
  )
}
