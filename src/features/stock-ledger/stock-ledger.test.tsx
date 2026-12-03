import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { worker } from '@/mocks/browser'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { LedgerDocumentsList } from '@/components/stock-ledger/ledger-documents-list'
import { LedgerDqgBadge } from '@/components/stock-ledger/ledger-dqg-badge'
import { StockLedgerTable } from './stock-ledger-table'

vi.mock('@/api/hooks/use-branches', () => ({
  useBranches: () => ({ data: [] }),
}))
const perm = vi.hoisted(() => ({ seeCost: true }))
vi.mock('@/hooks/use-can', () => ({
  useCan: () => true,
  useCanSeeCost: () => perm.seeCost,
}))
vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<object>()),
  useNavigate: () => vi.fn(),
}))

const B1 = { id: 'b1', code: 'CN01', name: 'Nhà thuốc Trung tâm' }

function doc(over: Record<string, unknown> = {}) {
  return {
    key: 'b1|GOODS_RECEIPT|r1|IMPORT',
    at: '2026-12-03T03:15:22.000Z',
    type: 'IMPORT',
    typeLabel: 'Nhập hàng',
    document: {
      refType: 'GOODS_RECEIPT',
      refId: 'r1',
      code: 'PN000005',
      label: 'Phiếu nhập PN000005',
      screen: 'goods_receipt',
      date: '2026-12-03',
    },
    branch: B1,
    itemCount: 3,
    totalQuantity: 120,
    totalValue: 1560000,
    createdBy: { id: 'u1', fullName: 'Nguyễn Văn A' },
    dqg: { status: 'SENT', sent: 1, total: 1 },
    ...over,
  }
}

function line(over: Record<string, unknown> = {}) {
  return {
    id: 'l1',
    at: '2026-12-03T03:15:22.000Z',
    product: {
      id: 'p1',
      code: 'SP0001',
      name: 'Paracetamol 500mg',
      type: 'DRUG',
    },
    batch: { id: 'bt1', batchNumber: 'LO-01', expiryDate: '2027-06-30' },
    quantity: 100,
    balanceAfter: 140,
    unitCost: 500,
    systemQuantity: null,
    actualQuantity: null,
    dqgLine: { sent: true, reason: null, reasonText: null },
    ...over,
  }
}

type Call = [string, { params: Record<string, string> }]
let calls: Call[] = []

/** Gán trả lời cho 3 API sổ kho bằng MSW (ghi lại tham số); `docs` là danh sách trang (nối bằng cursor "p2"). */
function mockApi(
  opts: {
    docs?: unknown[][]
    detail?: unknown
    detailError?: boolean
    /** Trang kế (cursor) trả lỗi 500 thay vì dữ liệu. */
    failNextPage?: boolean
    movements?: unknown[]
  } = {}
) {
  const pages = opts.docs ?? [[doc()]]
  const rec = (path: string, request: Request) => {
    calls.push([
      path,
      { params: Object.fromEntries(new URL(request.url).searchParams) },
    ])
  }
  worker.use(
    http.get('/api/stock/movements/documents/detail', ({ request }) => {
      rec('/stock/movements/documents/detail', request)
      if (opts.detailError)
        return HttpResponse.json(
          { message: 'không có', errorCode: 1600 },
          { status: 404 }
        )
      return HttpResponse.json(opts.detail as never)
    }),
    http.get('/api/stock/movements/documents', ({ request }) => {
      rec('/stock/movements/documents', request)
      const i = new URL(request.url).searchParams.get('cursor') ? 1 : 0
      if (i === 1 && opts.failNextPage)
        return HttpResponse.json({ message: 'lỗi' }, { status: 500 })
      return HttpResponse.json({
        items: pages[i] ?? [],
        nextCursor: i + 1 < pages.length ? 'p2' : null,
      })
    }),
    http.get('/api/stock/movements', ({ request }) => {
      rec('/stock/movements', request)
      return HttpResponse.json({
        items: opts.movements ?? [],
        nextCursor: null,
      })
    })
  )
}

const callsTo = (url: string) => calls.filter(([u]) => u === url)

async function show(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

beforeEach(() => {
  perm.seeCost = true
  calls = []
})

describe('Sổ kho gom theo phiếu', () => {
  it('mỗi phiếu một dòng với đủ cột; toàn chuỗi có cột Chi nhánh', async () => {
    mockApi({
      docs: [
        [
          doc(),
          doc({
            key: 'b1|ORDER|o1|SALE',
            type: 'SALE',
            typeLabel: 'Bán hàng',
            itemCount: 1,
            totalQuantity: -2,
            totalValue: null,
            document: {
              refType: 'ORDER',
              refId: 'o1',
              code: 'HD000009',
              label: 'Hoá đơn HD000009',
              screen: 'sales_order',
              date: '2026-12-03',
            },
          }),
        ],
      ],
    })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    for (const h of [
      'Thời gian',
      'Loại',
      'Chứng từ',
      'Chi nhánh',
      'Số mặt hàng',
      'Tổng SL',
      'Tổng giá trị',
      'Người thực hiện',
      'Liên thông CSDL',
    ]) {
      await expect.element(s.getByText(h, { exact: true })).toBeInTheDocument()
    }
    const r1 = s.getByRole('row', { name: /Phiếu nhập PN000005/ })
    await expect.element(r1).toHaveTextContent('Nhập hàng')
    await expect.element(r1).toHaveTextContent('Nhà thuốc Trung tâm')
    await expect.element(r1).toHaveTextContent('+120')
    await expect.element(r1).toHaveTextContent('1.560.000')
    await expect.element(r1).toHaveTextContent('Nguyễn Văn A')
    await expect.element(r1).toHaveTextContent('Đã gửi')
    const r2 = s.getByRole('row', { name: /Hoá đơn HD000009/ })
    await expect.element(r2).toHaveTextContent('-2')
    // Mã chứng từ là link mở chứng từ gốc.
    await expect
      .element(
        s.getByRole('button', { name: 'Phiếu nhập PN000005', exact: true })
      )
      .toBeInTheDocument()
  })

  it('lọc một chi nhánh → ẩn cột Chi nhánh; không có quyền giá vốn → ẩn cột Tổng giá trị', async () => {
    perm.seeCost = false
    mockApi({ docs: [[doc({ totalValue: null })]] })
    const s = await show(<LedgerDocumentsList filter={{ branchId: 'b1' }} />)
    await expect
      .element(s.getByRole('row', { name: /PN000005/ }).first())
      .toBeInTheDocument()
    expect(s.getByText('Chi nhánh', { exact: true }).elements()).toHaveLength(0)
    expect(
      s.getByText('Tổng giá trị', { exact: true }).elements()
    ).toHaveLength(0)
    expect(callsTo('/stock/movements/documents')[0][1].params).toMatchObject({
      branchId: 'b1',
      limit: '20',
    })
  })

  it('phiếu không có màn/mã (tồn đầu hàng) → chữ thường, không có link', async () => {
    mockApi({
      docs: [
        [
          doc({
            document: {
              refType: 'OPENING_STOCK',
              refId: 'p1',
              code: null,
              label: 'Tồn đầu hàng',
              screen: null,
              date: null,
            },
          }),
        ],
      ],
    })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    await expect
      .element(s.getByRole('row', { name: /Tồn đầu hàng/ }))
      .toBeInTheDocument()
    expect(
      s.getByRole('button', { name: 'Tồn đầu hàng', exact: true }).elements()
    ).toHaveLength(0)
  })

  it('"Xem thêm" nối trang kế bằng nextCursor rồi ẩn nút khi hết', async () => {
    mockApi({
      docs: [
        [doc()],
        [
          doc({
            key: 'k2',
            document: {
              refType: 'GOODS_RECEIPT',
              refId: 'r2',
              code: 'PN000006',
              label: 'Phiếu nhập PN000006',
              screen: 'goods_receipt',
              date: '2026-12-02',
            },
          }),
        ],
      ],
    })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    await expect
      .element(s.getByRole('row', { name: /PN000005/ }).first())
      .toBeInTheDocument()
    await s.getByRole('button', { name: 'Xem thêm' }).click()
    await expect
      .element(s.getByRole('row', { name: /PN000006/ }))
      .toBeInTheDocument()
    await expect
      .element(s.getByRole('row', { name: /PN000005/ }).first())
      .toBeInTheDocument()
    expect(callsTo('/stock/movements/documents')[1][1].params).toMatchObject({
      cursor: 'p2',
    })
    expect(s.getByRole('button', { name: 'Xem thêm' }).elements()).toHaveLength(
      0
    )
  })

  it('lỗi khi "Xem thêm" giữ nguyên bảng, báo nhỏ + Thử lại (không mất dữ liệu đã tải)', async () => {
    mockApi({ docs: [[doc()], [doc({ key: 'k2' })]], failNextPage: true })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    await expect
      .element(s.getByRole('row', { name: /PN000005/ }).first())
      .toBeInTheDocument()
    await s.getByRole('button', { name: 'Xem thêm' }).click()
    await expect.element(s.getByText('Không tải thêm được')).toBeInTheDocument()
    await expect
      .element(s.getByRole('row', { name: /PN000005/ }).first())
      .toBeInTheDocument()
    await expect
      .element(s.getByRole('button', { name: 'Thử lại' }))
      .toBeInTheDocument()
    expect(s.getByText('Không tải được sổ kho').elements()).toHaveLength(0)
  })

  it('rỗng → thông báo', async () => {
    mockApi({ docs: [[]] })
    const s = await show(
      <LedgerDocumentsList
        filter={{}}
        emptyText='Không có phiếu nào khớp bộ lọc'
      />
    )
    await expect
      .element(s.getByText('Không có phiếu nào khớp bộ lọc'))
      .toBeInTheDocument()
  })

  it('lỗi tải → báo lỗi + Thử lại', async () => {
    worker.use(
      http.get('/api/stock/movements/documents', () =>
        HttpResponse.json({ message: 'lỗi' }, { status: 500 })
      )
    )
    const s = await show(<LedgerDocumentsList filter={{}} />)
    await expect
      .element(s.getByText('Không tải được sổ kho'))
      .toBeInTheDocument()
    await expect
      .element(s.getByRole('button', { name: 'Thử lại' }))
      .toBeInTheDocument()
  })
})

describe('Cột Liên thông', () => {
  it('đủ 5 trạng thái, "x/y lượt đã gửi" khi total > 1, null → "—"', async () => {
    const s = await show(
      <div>
        <div data-testid='sent'>
          <LedgerDqgBadge dqg={{ status: 'SENT', sent: 1, total: 1 }} />
        </div>
        <div data-testid='sending'>
          <LedgerDqgBadge dqg={{ status: 'SENDING', sent: 0, total: 1 }} />
        </div>
        <div data-testid='pending'>
          <LedgerDqgBadge dqg={{ status: 'PENDING', sent: 0, total: 1 }} />
        </div>
        <div data-testid='error'>
          <LedgerDqgBadge dqg={{ status: 'ERROR', sent: 1, total: 2 }} />
        </div>
        <div data-testid='oos'>
          <LedgerDqgBadge dqg={{ status: 'OUT_OF_SCOPE', sent: 0, total: 0 }} />
        </div>
        <div data-testid='before'>
          <LedgerDqgBadge
            dqg={{ status: 'BEFORE_CONNECTION', sent: 0, total: 0 }}
          />
        </div>
        <div data-testid='disc'>
          <LedgerDqgBadge dqg={{ status: 'DISCONNECTED', sent: 0, total: 1 }} />
        </div>
        <div data-testid='none'>
          <LedgerDqgBadge dqg={null} />
        </div>
      </div>
    )
    await expect.element(s.getByTestId('sent')).toHaveTextContent('Đã gửi')
    await expect.element(s.getByTestId('sending')).toHaveTextContent('Đang gửi')
    await expect.element(s.getByTestId('pending')).toHaveTextContent('Chưa gửi')
    await expect.element(s.getByTestId('error')).toHaveTextContent('Lỗi')
    await expect
      .element(s.getByTestId('error'))
      .toHaveTextContent('1/2 lượt đã gửi')
    await expect
      .element(s.getByTestId('sent'))
      .not.toHaveTextContent('lượt đã gửi')
    await expect
      .element(s.getByTestId('oos'))
      .toHaveTextContent('Ngoài phạm vi')
    // Giải thích hiện bằng tooltip, focus bàn phím cũng mở được.
    ;(
      s.getByTestId('oos').getByText('Ngoài phạm vi').element() as HTMLElement
    ).focus()
    await expect
      .element(
        s
          .getByRole('tooltip')
          .getByText(
            'Phiếu toàn hàng hoá/không có dòng hợp lệ để gửi CSDL Dược'
          )
      )
      .toBeInTheDocument()
    await expect
      .element(s.getByTestId('before'))
      .toHaveTextContent('Trước kết nối')
    await expect
      .element(s.getByTestId('disc'))
      .toHaveTextContent('Đã ngắt kết nối')
    await expect.element(s.getByTestId('none')).toHaveTextContent('—')
  })
})

describe('Chi tiết phiếu', () => {
  const detail = (lines: unknown[], d = doc()) => ({ document: d, lines })

  it('chỉ gọi API chi tiết khi mở dòng, đúng 4 tham số; hiện lý do không gửi', async () => {
    mockApi({
      detail: detail([
        line(),
        line({
          id: 'l2',
          product: {
            id: 'p2',
            code: 'HH01',
            name: 'Khẩu trang',
            type: 'GOODS',
          },
          unitCost: null,
          dqgLine: {
            sent: false,
            reason: 'NOT_DRUG',
            reasonText: 'Hàng hoá, không phải thuốc',
          },
        }),
        line({
          id: 'l3',
          dqgLine: { sent: false, reason: 'CODE_TOO_LONG', reasonText: null },
        }),
      ]),
    })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    const row = s.getByRole('row', { name: /PN000005/ }).first()
    await expect.element(row).toBeInTheDocument()
    expect(callsTo('/stock/movements/documents/detail')).toHaveLength(0)

    await row.click()
    await expect
      .element(s.getByText('Paracetamol 500mg').first())
      .toBeInTheDocument()
    expect(callsTo('/stock/movements/documents/detail')).toHaveLength(1)
    expect(callsTo('/stock/movements/documents/detail')[0][1].params).toEqual({
      branchId: 'b1',
      refType: 'GOODS_RECEIPT',
      refId: 'r1',
      group: 'IMPORT',
    })
    for (const c of [
      'Hàng',
      'Lô',
      'HSD',
      'SL',
      'Tồn lô sau',
      'Giá vốn/đv',
      'Gửi CSDL',
    ]) {
      await expect.element(s.getByText(c, { exact: true })).toBeInTheDocument()
    }
    await expect.element(s.getByText('Gửi lên')).toBeInTheDocument()
    await expect
      .element(s.getByText('Hàng hoá, không phải thuốc'))
      .toBeInTheDocument()
    // BE không kèm reasonText → câu dự phòng theo mã.
    await expect
      .element(s.getByText('Mã thuốc dài quá 20 ký tự'))
      .toBeInTheDocument()
    await expect
      .element(s.getByText('Hàng hoá', { exact: true }))
      .toBeInTheDocument()
    await expect.element(s.getByText('30/06/2027').first()).toBeInTheDocument()

    // Bấm lại → đóng.
    await row.click()
    expect(s.getByText('Paracetamol 500mg').elements()).toHaveLength(0)
  })

  it('bàn phím: Enter / Space mở dòng', async () => {
    mockApi({ detail: detail([line()]) })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    const row = s.getByRole('row', { name: /PN000005/ }).first()
    await expect.element(row).toBeInTheDocument()
    ;(row.element() as HTMLElement).focus()
    await userEvent.keyboard('{Enter}')
    await expect
      .element(s.getByText('Paracetamol 500mg').first())
      .toBeInTheDocument()
    await userEvent.keyboard(' ')
    expect(s.getByText('Paracetamol 500mg').elements()).toHaveLength(0)
  })

  it('đang bôi đen chữ trong dòng → không mở', async () => {
    mockApi({ detail: detail([line()]) })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    const row = s.getByRole('row', { name: /PN000005/ }).first()
    await expect.element(row).toBeInTheDocument()
    const cell = (row.element() as HTMLElement).querySelectorAll('td')[1]
    const range = document.createRange()
    range.selectNodeContents(cell)
    const sel = window.getSelection()!
    sel.removeAllRanges()
    sel.addRange(range)
    ;(row.element() as HTMLElement).click()
    await new Promise((r) => setTimeout(r, 50))
    expect(callsTo('/stock/movements/documents/detail')).toHaveLength(0)
    sel.removeAllRanges()
  })

  it('phiếu không có dqg (chưa kết nối) → ẩn cột Gửi CSDL; có dqg mà dòng null → "—"', async () => {
    mockApi({
      docs: [[doc({ dqg: null })]],
      detail: detail([line({ dqgLine: null })], doc({ dqg: null })),
    })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    await s
      .getByRole('row', { name: /PN000005/ })
      .first()
      .click()
    await expect
      .element(s.getByText('Paracetamol 500mg').first())
      .toBeInTheDocument()
    expect(s.getByText('Gửi CSDL', { exact: true }).elements()).toHaveLength(0)
  })

  it('dqg có nhưng dòng dqgLine null → cột Gửi CSDL hiện "—"', async () => {
    mockApi({ detail: detail([line({ dqgLine: null })]) })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    await s
      .getByRole('row', { name: /PN000005/ })
      .first()
      .click()
    await expect
      .element(s.getByText('Gửi CSDL', { exact: true }))
      .toBeInTheDocument()
    await expect
      .element(s.getByRole('row', { name: /^Paracetamol/ }))
      .toHaveTextContent('—')
  })

  it('có quyền giá vốn mà BE trả null → vẫn hiện cột, ô là "—"', async () => {
    mockApi({
      docs: [[doc({ totalValue: null })]],
      detail: detail([line({ unitCost: null })], doc({ totalValue: null })),
    })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    await expect
      .element(s.getByText('Tổng giá trị', { exact: true }))
      .toBeInTheDocument()
    await s
      .getByRole('row', { name: /PN000005/ })
      .first()
      .click()
    await expect
      .element(s.getByText('Giá vốn/đv', { exact: true }))
      .toBeInTheDocument()
  })

  it('không có quyền giá vốn → ẩn cột Tổng giá trị và Giá vốn/đv', async () => {
    perm.seeCost = false
    mockApi({ docs: [[doc()]], detail: detail([line()]) })
    const s2 = await show(<LedgerDocumentsList filter={{}} />)
    await expect
      .element(s2.getByRole('row', { name: /PN000005/ }).first())
      .toBeInTheDocument()
    expect(
      s2.getByText('Tổng giá trị', { exact: true }).elements()
    ).toHaveLength(0)
    await s2
      .getByRole('button', { name: /Chi tiết Phiếu nhập PN000005/ })
      .click()
    await expect
      .element(s2.getByText('Paracetamol 500mg').first())
      .toBeInTheDocument()
    expect(s2.getByText('Giá vốn/đv', { exact: true }).elements()).toHaveLength(
      0
    )
  })

  it('nút mũi tên có aria-expanded/aria-controls, bấm mở rồi đóng đúng một lần', async () => {
    mockApi({ detail: detail([line()]) })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    const btn = s.getByRole('button', { name: /Chi tiết Phiếu nhập PN000005/ })
    await expect.element(btn).toHaveAttribute('aria-expanded', 'false')
    await btn.click()
    await expect.element(btn).toHaveAttribute('aria-expanded', 'true')
    const controls = (btn.element() as HTMLElement).getAttribute(
      'aria-controls'
    )
    expect(controls).toBeTruthy()
    expect(document.getElementById(controls!)).not.toBeNull()
    expect(callsTo('/stock/movements/documents/detail')).toHaveLength(1)
    await btn.click()
    await expect.element(btn).toHaveAttribute('aria-expanded', 'false')
  })

  it('ghi chú phạm vi lọc chỉ hiện khi đang lọc ngày', async () => {
    mockApi({ detail: detail([line({ quantity: 10 })]) })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    await s
      .getByRole('row', { name: /PN000005/ })
      .first()
      .click()
    await expect
      .element(s.getByText('Paracetamol 500mg').first())
      .toBeInTheDocument()
    expect(s.getByText(/Đang lọc/).elements()).toHaveLength(0)
    await s.unmount()

    const s2 = await show(
      <LedgerDocumentsList filter={{ fromDate: '2026-12-01' }} />
    )
    await s2
      .getByRole('row', { name: /PN000005/ })
      .first()
      .click()
    await expect.element(s2.getByText(/Đang lọc/)).toBeInTheDocument()
  })

  it('kiểm kho: có Tồn hệ thống / Thực đếm / Chênh lệch, dòng khớp chênh lệch 0', async () => {
    const stockTake = doc({
      key: 'b1|STOCK_ADJUSTMENT|k1|STOCK_TAKE',
      type: 'STOCK_TAKE',
      typeLabel: 'Kiểm kho',
      document: {
        refType: 'STOCK_ADJUSTMENT',
        refId: 'k1',
        code: 'KK000001',
        label: 'Phiếu kiểm kho KK000001',
        screen: 'stock_count',
        date: '2026-12-03',
      },
    })
    mockApi({
      docs: [[stockTake]],
      detail: detail(
        [
          line({
            id: 'a',
            quantity: -3,
            balanceAfter: 7,
            systemQuantity: 10,
            actualQuantity: 7,
            dqgLine: null,
            unitCost: null,
          }),
          line({
            id: 'b',
            at: null,
            product: {
              id: 'p2',
              code: 'SP0002',
              name: 'Vitamin C',
              type: 'DRUG',
            },
            quantity: 0,
            balanceAfter: 5,
            systemQuantity: 5,
            actualQuantity: 5,
            dqgLine: null,
            unitCost: null,
          }),
        ],
        stockTake
      ),
    })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    await s
      .getByRole('row', { name: /KK000001/ })
      .first()
      .click()
    await expect.element(s.getByText('Vitamin C')).toBeInTheDocument()
    for (const c of ['Tồn hệ thống', 'Thực đếm', 'Chênh lệch']) {
      await expect.element(s.getByText(c, { exact: true })).toBeInTheDocument()
    }
    expect(s.getByText('Tồn lô sau', { exact: true }).elements()).toHaveLength(
      0
    )
    expect(
      callsTo('/stock/movements/documents/detail')[0][1].params.group
    ).toBe('STOCK_TAKE')
    await expect
      .element(s.getByRole('row', { name: /^Paracetamol/ }))
      .toHaveTextContent('-3')
    const matched = s.getByRole('row', { name: /^Vitamin C/ })
    await expect.element(matched).toHaveTextContent('5')
    await expect
      .element(matched.getByRole('cell').nth(5))
      .toHaveTextContent('0')
  })

  it('chi tiết lỗi 1600 → báo phiếu không còn trong sổ kho', async () => {
    mockApi({ detailError: true })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    await s
      .getByRole('row', { name: /PN000005/ })
      .first()
      .click()
    await expect
      .element(s.getByText('Phiếu này không còn trong sổ kho'))
      .toBeInTheDocument()
  })
})

describe('Chế độ theo bộ lọc hàng', () => {
  it('không lọc hàng → gọi API gom theo phiếu, KHÔNG gọi thẻ kho', async () => {
    mockApi()
    const s = await show(
      <StockLedgerTable product={null} type='STOCK_TAKE' filtered />
    )
    await expect
      .element(s.getByTestId('stock-ledger-mode'))
      .toHaveTextContent('Đang xem theo phiếu')
    await expect
      .element(s.getByRole('row', { name: /PN000005/ }).first())
      .toBeInTheDocument()
    expect(callsTo('/stock/movements')).toHaveLength(0)
    expect(callsTo('/stock/movements/documents')[0][1].params).toMatchObject({
      type: 'STOCK_TAKE',
    })
  })

  it('lọc một hàng → thẻ kho từng giao dịch (Tồn lô sau / Tồn thuốc sau), nhãn theo ledgerType', async () => {
    mockApi({
      movements: [
        {
          id: 'm1',
          createdAt: '2026-12-03T03:15:22.000Z',
          type: 'ADJUST',
          ledgerType: 'INTERNAL_USE',
          quantity: -2,
          balanceAfter: 8,
          productBalanceAfter: 18,
          unitCost: 500,
          refType: 'STOCK_ADJUSTMENT',
          refId: 'x1',
          refCode: 'XD000001',
          note: null,
          branch: B1,
          product: { id: 'p1', code: 'SP0001', name: 'Paracetamol 500mg' },
          batch: { id: 'bt1', batchNumber: 'LO-01', expiryDate: '2027-06-30' },
          createdByUser: null,
        },
      ],
    })
    const s = await show(
      <StockLedgerTable
        product={{ id: 'p1', code: 'SP0001', name: 'Paracetamol 500mg' }}
        branchId='b1'
        filtered
      />
    )
    await expect
      .element(s.getByTestId('stock-ledger-mode'))
      .toHaveTextContent('thẻ kho của SP0001')
    await expect
      .element(s.getByText('Tồn lô sau', { exact: true }))
      .toBeInTheDocument()
    await expect
      .element(s.getByText('Tồn thuốc sau', { exact: true }))
      .toBeInTheDocument()
    await expect
      .element(s.getByRole('cell', { name: 'Xuất dùng nội bộ' }))
      .toBeInTheDocument()
    expect(callsTo('/stock/movements/documents')).toHaveLength(0)
    expect(callsTo('/stock/movements')[0][1].params).toMatchObject({
      productId: 'p1',
      branchId: 'b1',
    })
  })
})

describe('Phiếu đã huỷ', () => {
  const cancelledDoc = (over: Record<string, unknown> = {}) =>
    doc({
      document: {
        ...doc().document,
        cancelled: true,
        cancelledAt: '2026-12-03T05:00:00.000Z',
      },
      totalQuantity: 0,
      ...over,
    })

  it('dòng phiếu đã huỷ có badge "Đã huỷ"; phiếu thường thì không', async () => {
    mockApi({
      docs: [
        [
          cancelledDoc(),
          doc({
            key: 'k2',
            document: {
              ...doc().document,
              refId: 'r2',
              code: 'PN000006',
              label: 'Phiếu nhập PN000006',
            },
          }),
        ],
      ],
    })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    await expect
      .element(s.getByRole('row', { name: /PN000005/ }))
      .toHaveTextContent('Đã huỷ')
    await expect
      .element(s.getByRole('row', { name: /PN000006/ }))
      .not.toHaveTextContent('Đã huỷ')
  })

  it('chi tiết: ghi chú bù trừ về 0 và nhãn "Bút toán huỷ" ở dòng đảo', async () => {
    mockApi({
      docs: [[cancelledDoc()]],
      detail: {
        document: cancelledDoc(),
        lines: [
          line({ id: 'in', quantity: 10 }),
          line({ id: 'out', quantity: -10, isReversal: true }),
        ],
      },
    })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    await s
      .getByRole('row', { name: /PN000005/ })
      .first()
      .click()
    await expect
      .element(s.getByText(/Phiếu đã huỷ ngày .*: tổng SL đã bù trừ về 0/))
      .toBeInTheDocument()
    expect(s.getByText('Bút toán huỷ').elements()).toHaveLength(1)
  })
})

describe('Nhãn cột Gửi CSDL ở chi tiết phiếu', () => {
  async function openWith(dqgStatus: string, dqgLine: Record<string, unknown>) {
    const d = doc({ dqg: { status: dqgStatus, sent: 0, total: 1 } })
    mockApi({
      docs: [[d]],
      detail: { document: d, lines: [line({ dqgLine })] },
    })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    await s
      .getByRole('row', { name: /PN000005/ })
      .first()
      .click()
    return s
  }
  const base = { reason: null, reasonText: null }

  it('SENT → "Đã gửi lên"', async () => {
    const s = await openWith('SENT', { ...base, sent: true, basis: 'SENT' })
    await expect
      .element(s.getByText('Đã gửi lên', { exact: true }))
      .toBeInTheDocument()
  })

  it('ERROR + dòng có trong phiếu → "Có trong phiếu gửi (phiếu đang lỗi)"', async () => {
    const s = await openWith('ERROR', { ...base, sent: true, basis: 'SENT' })
    await expect
      .element(s.getByText('Có trong phiếu gửi (phiếu đang lỗi)'))
      .toBeInTheDocument()
    expect(s.getByText('Đã gửi lên', { exact: true }).elements()).toHaveLength(
      0
    )
  })

  it('SENDING → "Có trong phiếu đang gửi"', async () => {
    const s = await openWith('SENDING', { ...base, sent: true, basis: 'SENT' })
    await expect
      .element(s.getByText('Có trong phiếu đang gửi'))
      .toBeInTheDocument()
  })

  it('PENDING + CURRENT → "Sẽ gửi"', async () => {
    const s = await openWith('PENDING', {
      ...base,
      sent: true,
      basis: 'CURRENT',
    })
    await expect.element(s.getByText('Sẽ gửi')).toBeInTheDocument()
  })

  it('SKIPPED → ghi chú ngoài phạm vi liên thông, dòng hiện lý do', async () => {
    const s = await openWith('OUT_OF_SCOPE', {
      sent: false,
      reason: 'NOT_DRUG',
      reasonText: 'Hàng hoá, không phải thuốc',
      basis: 'SKIPPED',
    })
    await expect
      .element(
        s.getByText(
          /Phiếu không có dòng nào thuộc phạm vi liên thông nên không gửi lên CSDL Dược/
        )
      )
      .toBeInTheDocument()
    await expect
      .element(s.getByText('Hàng hoá, không phải thuốc'))
      .toBeInTheDocument()
  })

  it('phiếu 2 lượt gửi (1 SENT, 1 ERROR) → hai nhãn khác nhau + ghi chú trung tính', async () => {
    const d = doc({ dqg: { status: 'ERROR', sent: 1, total: 2 } })
    mockApi({
      docs: [[d]],
      detail: {
        document: d,
        lines: [
          line({
            id: 'a',
            dqgLine: { ...base, sent: true, basis: 'SENT', slotStatus: 'SENT' },
          }),
          line({
            id: 'b',
            dqgLine: {
              ...base,
              sent: true,
              basis: 'SENT',
              slotStatus: 'ERROR',
            },
          }),
        ],
      },
    })
    const s = await show(<LedgerDocumentsList filter={{}} />)
    await s
      .getByRole('row', { name: /PN000005/ })
      .first()
      .click()
    await expect
      .element(s.getByText('Đã gửi lên', { exact: true }))
      .toBeInTheDocument()
    await expect
      .element(s.getByText('Có trong phiếu gửi (phiếu đang lỗi)'))
      .toBeInTheDocument()
    await expect
      .element(s.getByText('Trạng thái gửi theo từng lượt gửi của phiếu'))
      .toBeInTheDocument()
  })

  it('DISCONNECTED → nhãn chưa xác nhận, không dùng câu "đã gửi lên CSDL Dược"', async () => {
    const s = await openWith('DISCONNECTED', {
      ...base,
      sent: true,
      basis: 'SENT',
      slotStatus: 'DISCONNECTED',
    })
    await expect
      .element(
        s.getByText('Có trong phiếu gửi (chưa xác nhận — đã ngắt kết nối)')
      )
      .toBeInTheDocument()
    expect(
      s.getByText(/theo phiếu đã gửi lên CSDL Dược/).elements()
    ).toHaveLength(0)
  })
})
