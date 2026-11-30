import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import {
  getCoreRowModel,
  getPaginationRowModel,
  useReactTable,
} from '@tanstack/react-table'
import {
  DQG_CONNECTION_STATUS_LABELS,
  type DqgBranchConnection,
  type DqgConnectionList,
  type DqgConnectionStatus,
  type DqgConnectResult,
} from '@/api/contract'
import { useCan, useCanAccessAllBranches } from '@/hooks/use-can'
import { SimpleDataTable } from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DqgConnectDialog } from './dqg-connect-dialog'
import { DqgConnectSuccessDialog } from './dqg-connect-success-dialog'
import { dqgConnectionsColumns } from './dqg-connections-columns'
import { DqgDisconnectDialog } from './dqg-disconnect-dialog'

type Tab = 'all' | DqgConnectionStatus
const TABS: Tab[] = ['all', 'not_connected', 'needs_mapping', 'sync_error', 'connected']
const EMPTY: DqgBranchConnection[] = []

type Props = { data: DqgConnectionList | undefined; isLoading: boolean }

/** Tabs lọc theo trạng thái (client) + bảng chi nhánh + điều phối các dialog. */
export function DqgConnectionsTable({ data, isLoading }: Props) {
  const canConnect = useCan('dqg:connect')
  const canCreateBranch = useCan('branch:create')
  const canAccessAll = useCanAccessAllBranches()
  const [tab, setTab] = useState<Tab>('all')
  const [editing, setEditing] = useState<DqgBranchConnection>()
  const [disconnecting, setDisconnecting] = useState<DqgBranchConnection>()
  const [success, setSuccess] = useState<DqgConnectResult>()

  const items = data?.items ?? EMPTY
  const rows = useMemo(
    () => (tab === 'all' ? items : items.filter((r) => r.status === tab)),
    [items, tab]
  )
  const countOf = (t: Tab) =>
    t === 'all' ? items.length : items.filter((r) => r.status === t).length

  const columns = useMemo(
    () =>
      dqgConnectionsColumns({
        canConnect,
        onConnect: setEditing,
        onEdit: setEditing,
        onDisconnect: setDisconnecting,
      }),
    [canConnect]
  )

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  return (
    <>
      <SimpleDataTable
        table={table}
        columnCount={columns.length}
        isLoading={isLoading}
        emptyText='Không có chi nhánh nào ở trạng thái này'
        toolbar={
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <Tabs data-tour='dqg-connections-status-tabs' value={tab} onValueChange={(v) => setTab(v as Tab)}>
              <TabsList className='h-auto flex-wrap'>
                {TABS.map((t) => (
                  <TabsTrigger key={t} value={t}>
                    {t === 'all' ? 'Tất cả' : DQG_CONNECTION_STATUS_LABELS[t]} ({countOf(t)})
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            {canCreateBranch && (
              <Button asChild size='sm' className='space-x-1'>
                <Link to='/branches'>
                  <span>Thêm chi nhánh</span> <Plus size={16} />
                </Link>
              </Button>
            )}
          </div>
        }
      />
      {editing && (
        <DqgConnectDialog
          key={editing.branchId}
          row={editing}
          chainAccount={data?.chainAccount ?? undefined}
          canChangeChainAccount={canConnect && canAccessAll}
          onOpenChange={(open) => !open && setEditing(undefined)}
          onConnected={(r) => {
            setEditing(undefined)
            setSuccess(r)
          }}
        />
      )}
      <DqgConnectSuccessDialog
        result={success}
        onOpenChange={(open) => !open && setSuccess(undefined)}
      />
      <DqgDisconnectDialog
        row={disconnecting}
        onOpenChange={(open) => !open && setDisconnecting(undefined)}
      />
    </>
  )
}
