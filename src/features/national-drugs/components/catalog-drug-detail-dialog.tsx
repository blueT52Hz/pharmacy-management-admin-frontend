import type { ReactNode } from 'react'
import { specialControlTypeName } from '@/api/contract'
import {
  useCatalogDrugDetail,
  type BeCatalogDrugDetail,
} from '@/api/hooks/use-catalog-drugs-be'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { SCROLL_BODY, SCROLL_DIALOG_CONTENT } from '@/components/ui/scroll-layout'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { TableLoadError } from '@/components/table-load-error'
import {
  formatCatalogDate,
  formatCatalogDateTime,
  leafletSection,
} from '../catalog-drug-detail-view'
import {
  LEAFLET_LEVEL_BADGE_CLASS,
  LEAFLET_LEVEL_LABELS,
} from '../leaflet-filter'

const dash = <span className='text-muted-foreground/60'>-</span>
const orDash = (v?: string | null) => (v?.trim() ? v : dash)

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className='space-y-3'>
      <h3 className='text-sm font-semibold'>{title}</h3>
      {children}
    </section>
  )
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='min-w-0'>
      <dt className='text-xs text-muted-foreground'>{label}</dt>
      <dd className='text-sm break-words'>{children}</dd>
    </div>
  )
}

/** Nội dung chi tiết thuốc (chỉ đọc); tách khỏi hook để test không cần mạng. */
export function CatalogDrugDetailBody({ drug }: { drug: BeCatalogDrugDetail }) {
  const section = leafletSection(drug.leafletLevel, drug.leaflet)
  const control = specialControlTypeName(drug.specialControlType)
  const units = [...drug.units].sort((a, b) => a.position - b.position)
  return (
    <div className='space-y-6'>
      <Section title='Thông tin chung'>
        <dl className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'>
          <Info label='Mã DQG'>{orDash(drug.code)}</Info>
          <Info label='Tên thuốc'>{orDash(drug.name)}</Info>
          <Info label='Số đăng ký'>{orDash(drug.registrationNumber)}</Info>
          <Info label='Ngày đăng ký'>
            {formatCatalogDate(drug.registeredAt)}
          </Info>
          <Info label='Ngày hết hạn đăng ký'>
            {formatCatalogDate(drug.registrationExpiresAt)}
          </Info>
          {drug.oldRegistrationNumber?.trim() && (
            <Info label='Số đăng ký cũ'>{drug.oldRegistrationNumber}</Info>
          )}
          <Info label='Nhóm thuốc'>{orDash(drug.drugGroup)}</Info>
          <Info label='Hoạt chất'>{orDash(drug.ingredients)}</Info>
          <Info label='Hàm lượng'>{orDash(drug.strength)}</Info>
          <Info label='Đường dùng'>{orDash(drug.route)}</Info>
          <Info label='Hãng sản xuất'>{orDash(drug.manufacturerName)}</Info>
          <Info label='Nước sản xuất'>{orDash(drug.countryOfOrigin)}</Info>
          <Info label='Kê đơn'>{drug.isPrescription ? 'Có' : 'Không'}</Info>
          <Info label='Kiểm soát đặc biệt'>{control ?? dash}</Info>
          <Info label='Nguồn'>
            {drug.source === 'MANUAL' ? 'Thủ công' : 'CSDL Dược'}
          </Info>
          <Info label='Trạng thái'>
            {drug.status === 'INACTIVE'
              ? 'Ngừng hoạt động'
              : drug.status === 'ACTIVE'
                ? 'Hoạt động'
                : dash}
          </Info>
          <Info label='Đồng bộ lúc'>
            {formatCatalogDateTime(drug.syncedAt)}
          </Info>
        </dl>
      </Section>

      <Section title='Đơn vị tính'>
        {units.length === 0 ? (
          <p className='text-sm text-muted-foreground'>Chưa có đơn vị tính</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='w-16'>Thứ tự</TableHead>
                <TableHead>Đơn vị</TableHead>
                <TableHead>GTIN</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {units.map((u) => (
                <TableRow key={`${u.position}-${u.code}`}>
                  <TableCell>{u.position}</TableCell>
                  <TableCell>{u.name || u.code}</TableCell>
                  <TableCell className='font-mono text-xs'>
                    {orDash(u.gtin)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Section>

      <Section title='Thông tin từ tờ HDSD'>
        <div className='flex flex-wrap items-center gap-2'>
          <Badge
            variant='outline'
            className={LEAFLET_LEVEL_BADGE_CLASS[drug.leafletLevel]}
          >
            {LEAFLET_LEVEL_LABELS[drug.leafletLevel]}
          </Badge>
          {section.kind === 'fields' && section.heading && (
            <span className='text-xs text-muted-foreground'>
              {section.heading}
            </span>
          )}
        </div>
        {section.kind === 'none' && (
          <p className='text-sm text-muted-foreground'>
            Thuốc này chưa có tờ HDSD được gắn
          </p>
        )}
        {section.kind === 'attached-no-fields' && (
          <p className='text-sm text-muted-foreground'>
            Đã gắn HDSD nhưng chưa trích trường
          </p>
        )}
        {section.kind === 'fields' && (
          <dl className='space-y-3'>
            {section.fields.map((f) => (
              <div key={f.key}>
                <dt className='text-xs text-muted-foreground'>{f.label}</dt>
                <dd className='max-h-40 overflow-y-auto text-sm break-words whitespace-pre-line'>
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </Section>

      <Section title='Hàng hoá đang dùng thuốc'>
        {drug.products.length === 0 ? (
          <p className='text-sm text-muted-foreground'>Chưa có hàng hoá</p>
        ) : (
          <ul className='divide-y rounded-md border'>
            {drug.products.map((p) => (
              <li
                key={p.id}
                className='flex items-center gap-3 px-3 py-2 text-sm'
              >
                <span className='font-mono text-xs text-muted-foreground'>
                  {p.code}
                </span>
                <span className='min-w-0 flex-1 truncate'>
                  {p.name}
                  {p.packagingSpec ? (
                    <span className='text-muted-foreground'>
                      {' '}
                      · {p.packagingSpec}
                    </span>
                  ) : null}
                </span>
                {p.status && (
                  <Badge variant='outline'>
                    {p.status === 'INACTIVE' ? 'Ngừng bán' : 'Đang bán'}
                  </Badge>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}

type Props = {
  /** null = đóng (và không gọi API). */
  drugId: string | null
  onClose: () => void
}

/** Hộp thoại xem chi tiết thuốc danh mục (chỉ đọc). Chỉ tải `GET /drug/:id` khi mở. */
export function CatalogDrugDetailDialog({ drugId, onClose }: Props) {
  const detail = useCatalogDrugDetail(drugId)
  return (
    <Dialog open={drugId !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={`${SCROLL_DIALOG_CONTENT} h-[92svh] rounded-xl sm:max-w-[min(72rem,calc(100vw-2rem))]`}>
        <DialogHeader className='border-b px-6 pt-5 pb-3 text-start'>
          <DialogTitle className='pe-6'>{detail.data?.name ?? 'Chi tiết thuốc'}</DialogTitle>
          <DialogDescription>
            Thông tin thuốc trong danh mục (chỉ xem).
          </DialogDescription>
        </DialogHeader>
        <div className={`${SCROLL_BODY} px-6 py-4`}>
          {detail.isLoading ? (
            <div role='status' aria-label='Đang tải' className='space-y-3'>
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className='h-6 w-full' />
              ))}
            </div>
          ) : detail.isError ? (
            <TableLoadError
              what='chi tiết thuốc'
              error={detail.error}
              onRetry={() => void detail.refetch()}
            />
          ) : detail.data ? (
            <CatalogDrugDetailBody drug={detail.data} />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}
