import { History, Monitor, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Pagination } from '@/components/ui/pagination'
import { Select } from '@/components/ui/input'
import { LoadingBlock } from '@/components/ui/spinner'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table'
import { formatDateTime } from '@/lib/format'
import { describeUserAgent } from '@/lib/user-agent'
import type { ClosedSession, SessionCloseReason } from '../api'
import { useClosedSessions } from '../queries'

const REASONS: Record<SessionCloseReason, { label: string; tone: 'neutral' | 'info' | 'warning' | 'danger' | 'success' }> = {
  LOGOUT: { label: 'Salió del sistema', tone: 'neutral' },
  ADMIN: { label: 'Cerrada por un administrador', tone: 'warning' },
  INACTIVE: { label: 'Cierre de inactivas', tone: 'info' },
  ACCOUNT: { label: 'Cuenta modificada', tone: 'danger' },
  PASSWORD: { label: 'Cambió su contraseña', tone: 'info' },
  CLEANUP: { label: 'Limpieza automática', tone: 'neutral' },
  ROTATED: { label: 'Renovada', tone: 'neutral' },
}

const PAGE_SIZE = 10

function closedBy(s: ClosedSession) {
  if (!s.closedById) return s.reason === 'CLEANUP' ? 'Sistema' : '—'
  if (s.closedById === s.userId) return 'El mismo usuario'
  return s.closedByName ?? '—'
}

/** Historial reciente: quién cerró cada sesión y por qué (también las que cerró el sistema). */
export function ClosedSessionsCard() {
  const [days, setDays] = useState(7)
  const [reasonFilter, setReasonFilter] = useState('')
  const [pageChoice, setPage] = useState(1)
  const closed = useClosedSessions(days)

  const rows = (closed.data ?? []).filter((s) => !reasonFilter || s.reason === reasonFilter)
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const page = Math.min(pageChoice, totalPages)
  const usedReasons = [...new Set((closed.data ?? []).map((s) => s.reason).filter((r): r is SessionCloseReason => !!r))]

  return (
    <Card className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <History className="size-4 text-slate-400" aria-hidden /> Cerradas recientemente
        </h2>
        <div className="flex flex-wrap gap-2">
          <Select
            value={reasonFilter}
            onChange={(e) => {
              setReasonFilter(e.target.value)
              setPage(1)
            }}
            className="w-auto"
            aria-label="Motivo"
          >
            <option value="">Todos los motivos</option>
            {usedReasons.map((r) => (
              <option key={r} value={r}>
                {REASONS[r].label}
              </option>
            ))}
          </Select>
          <Select
            value={days}
            onChange={(e) => {
              setDays(Number(e.target.value))
              setPage(1)
            }}
            className="w-auto"
            aria-label="Periodo"
          >
            <option value={1}>Últimas 24 horas</option>
            <option value={7}>Últimos 7 días</option>
            <option value={30}>Últimos 30 días</option>
          </Select>
        </div>
      </div>

      {closed.isPending ? (
        <LoadingBlock />
      ) : closed.isError ? (
        <ErrorState error={closed.error} onRetry={() => closed.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No se cerró ninguna sesión en este periodo" />
      ) : (
        <>
          <Table>
            <THead>
              <tr>
                <TH>Usuario</TH>
                <TH className="hidden md:table-cell">Dispositivo</TH>
                <TH>Cerrada</TH>
                <TH>Motivo</TH>
                <TH className="hidden sm:table-cell">Por</TH>
              </tr>
            </THead>
            <TBody>
              {rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((s) => {
                const device = describeUserAgent(s.userAgent)
                const DeviceIcon = device.mobile ? Smartphone : Monitor
                const reason = s.reason ? REASONS[s.reason] : null
                return (
                  <TR key={s.sessionId}>
                    <TD>
                      <div className="font-medium text-slate-900">{s.fullName}</div>
                      <div className="text-xs text-slate-500">@{s.username}</div>
                    </TD>
                    <TD className="hidden md:table-cell">
                      <span className="flex items-center gap-2 text-slate-700">
                        <DeviceIcon className="size-4 shrink-0 text-slate-400" aria-hidden />
                        {device.label}
                      </span>
                    </TD>
                    <TD className="text-slate-600">{formatDateTime(s.closedAt)}</TD>
                    <TD>
                      {reason ? <Badge tone={reason.tone}>{reason.label}</Badge> : <span className="text-xs text-slate-400">Sin registro</span>}
                    </TD>
                    <TD className="hidden text-slate-700 sm:table-cell">{closedBy(s)}</TD>
                  </TR>
                )
              })}
            </TBody>
          </Table>
          {totalPages > 1 && <Pagination page={page} totalPages={totalPages} totalCount={rows.length} onPageChange={setPage} />}
        </>
      )}
    </Card>
  )
}
