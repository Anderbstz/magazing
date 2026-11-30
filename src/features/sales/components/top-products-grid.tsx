import { Flame, PackageSearch } from 'lucide-react'
import { useRef, useState, type KeyboardEvent } from 'react'
import type { Product } from '@/features/catalog/api'
import { formatMoney, formatQuantity } from '@/lib/format'
import { cn } from '@/lib/utils'
import { usePosCategories, usePosTopProducts } from '../queries'

const TOP = 'top'

/**
 * Accesos rápidos del punto de venta: pestaña "Más vendidos" (últimos 30 días) y una por categoría,
 * con el stock del almacén elegido. Un clic agrega una unidad; el resto de productos se busca o se escanea.
 */
export function TopProductsGrid({ warehouseId, inCart, onSelect }: { warehouseId: string; inCart: Map<string, number>; onSelect: (p: Product) => void }) {
  const [tab, setTab] = useState(TOP)
  const categories = usePosCategories()
  const categoryId = tab === TOP ? null : tab
  const products = usePosTopProducts(warehouseId, categoryId)

  const tabs = [{ id: TOP, label: 'Más vendidos' }, ...(categories.data ?? []).map((c) => ({ id: c.categoryId, label: c.name }))]
  const tabRefs = useRef(new Map<string, HTMLButtonElement>())

  function onTabKey(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next =
      e.key === 'ArrowRight' ? (index + 1) % tabs.length
      : e.key === 'ArrowLeft' ? (index - 1 + tabs.length) % tabs.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? tabs.length - 1
      : null
    if (next === null) return
    e.preventDefault()
    setTab(tabs[next].id)
    tabRefs.current.get(tabs[next].id)?.focus()
  }

  const hasSales = products.data?.some((p) => p.quantitySold > 0)
  const activeLabel = tabs.find((t) => t.id === tab)?.label ?? 'Más vendidos'

  return (
    <section aria-label="Accesos rápidos">
      <div className="mb-2 flex items-center gap-3">
        <div
          role="tablist"
          aria-label="Categorías"
          className="-mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1 py-0.5 [scrollbar-width:thin]"
        >
          {tabs.map((t, i) => {
            const selected = t.id === tab
            return (
              <button
                key={t.id}
                ref={(el) => {
                  if (el) tabRefs.current.set(t.id, el)
                  else tabRefs.current.delete(t.id)
                }}
                type="button"
                role="tab"
                id={`pos-tab-${t.id}`}
                aria-selected={selected}
                aria-controls="pos-tabpanel"
                tabIndex={selected ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => onTabKey(e, i)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap ring-1 transition-colors',
                  selected
                    ? 'bg-brand-700 text-white ring-brand-700'
                    : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50 hover:text-slate-900',
                )}
              >
                {t.id === TOP && <Flame className={cn('size-3.5', selected ? 'text-amber-300' : 'text-amber-500')} aria-hidden />}
                {t.label}
              </button>
            )
          })}
        </div>
      </div>

      <div id="pos-tabpanel" role="tabpanel" aria-labelledby={`pos-tab-${tab}`}>
        {tab === TOP && hasSales === false && <p className="mb-2 text-xs text-slate-500">Aún no hay ventas en los últimos 30 días: estos son accesos rápidos.</p>}

        {products.isPending ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4" aria-hidden>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="h-[76px] animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : products.isError ? null : !products.data.length ? (
          <p className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-4 text-sm text-slate-500 ring-1 ring-slate-200">
            <PackageSearch className="size-4 shrink-0 text-slate-400" aria-hidden />
            {categoryId ? `No hay productos con precio en ${activeLabel}.` : 'No hay productos para mostrar.'}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {products.data.map(({ product, stock }) => {
              const qty = inCart.get(product.productId) ?? 0
              const out = stock <= 0
              return (
                <button
                  key={product.productId}
                  type="button"
                  disabled={out}
                  onClick={() => onSelect(product)}
                  title={out ? 'Sin stock en este almacén' : `Agregar ${product.name}`}
                  className={cn(
                    'pressable relative flex min-h-[76px] flex-col justify-between rounded-lg bg-white p-2.5 text-left ring-1 transition-colors',
                    out ? 'cursor-not-allowed opacity-50 ring-slate-200' : 'ring-slate-200 hover:bg-brand-50/60 hover:ring-brand-300',
                    qty > 0 && 'ring-2 ring-brand-500',
                  )}
                >
                  <span className="line-clamp-2 pr-5 text-sm leading-snug font-medium text-slate-900">{product.name}</span>
                  <span className="mt-1 flex flex-wrap items-end justify-between gap-x-2 text-xs">
                    <span className="tabular font-semibold text-slate-800">{formatMoney(product.currentPrice)}</span>
                    <span className={cn('tabular whitespace-nowrap', out ? 'text-red-600' : stock <= product.minStock ? 'text-amber-700' : 'text-slate-500')}>
                      {out ? 'Sin stock' : `Stock ${formatQuantity(stock)}`}
                    </span>
                  </span>
                  {qty > 0 && (
                    <span className="tabular absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-brand-700 text-[11px] font-semibold text-white">
                      {formatQuantity(qty)}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
