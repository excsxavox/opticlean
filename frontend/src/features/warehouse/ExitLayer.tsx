import { useMemo, useState } from 'react';
import type { AppState } from '../../shared/types';
import {
  daysUntil,
  exitOrder,
  expiryTone,
  isLotSellable,
  product,
  scopedLots,
  time,
} from '../../shared/lib/inventory';
import { Icon } from '../../shared/components/Icon';
import { Tabs, TabPanel } from '../../shared/components/Tabs';
import { Select } from '../../shared/components/Select';
import { IconButton } from '../../shared/components/IconButton';
import { Btn } from '../../shared/components/ui';

type Cell = {
  loc: string;
  productId: string;
  name: string;
  qty: number;
  expiry: string;
  days: number | null;
  first: boolean;
  blocked: string;
};

const LIMITS = [
  { id: 60, label: 'Hasta 60 días' },
  { id: 120, label: 'Hasta 120 días' },
  { id: 0, label: 'Todo' },
] as const;

const ROWS_PER_PAGE = 3;
const MOVES_PER_PAGE = 6;

const moveTone = (type: string) => {
  const t = type.toLowerCase();
  if (t.includes('recep')) return 'is-in';
  if (t.includes('desp') || t.includes('salida') || t.includes('venta')) return 'is-out';
  if (t.includes('tras') || t.includes('reubic')) return 'is-move';
  return 'is-other';
};

function daysLabel(days: number | null) {
  if (days == null) return 'Sin fecha';
  if (days < 0) return `Vencido hace ${Math.abs(days)} d`;
  if (days === 0) return 'Hoy';
  if (days === 1) return '1 día';
  return `${days} días`;
}

/**
 * Panel unificado de bodega: próximos a salir (FEFO), no vendible y movimientos.
 */
export function ExitLayer({ state, onLocate }: { state: AppState; onLocate: (loc: string) => void }) {
  const [tab, setTab] = useState<'exit' | 'blocked' | 'moves'>('exit');
  const [limit, setLimit] = useState<(typeof LIMITS)[number]['id']>(120);
  const [exitPage, setExitPage] = useState(0);
  const [blockedPage, setBlockedPage] = useState(0);
  const [movesPage, setMovesPage] = useState(0);

  const cells = useMemo(() => {
    const firstLot = new Map<string, string>();
    for (const id of new Set(scopedLots(state).map((l) => l.productId))) {
      const first = exitOrder(state, id)[0];
      if (first) firstLot.set(id, first.id);
    }
    const list: Cell[] = scopedLots(state)
      .filter((lot) => lot.qty > 0 && lot.loc !== 'TRANSITO')
      .map((lot) => {
        const days = daysUntil(lot.expiry);
        const sellable = isLotSellable(state, lot);
        return {
          loc: lot.loc,
          productId: lot.productId,
          name: product(state, lot.productId)?.name ?? lot.productId,
          qty: lot.qty,
          expiry: lot.expiry,
          days,
          first: firstLot.get(lot.productId) === lot.id,
          blocked: sellable
            ? ''
            : lot.onHold
              ? 'En inspección'
              : lot.loc === 'CUARENTENA'
                ? 'Cuarentena'
                : days != null && days < 0
                  ? 'Vencido'
                  : 'Poca vida útil',
        };
      });
    return list.sort((a, b) => (a.days ?? 99999) - (b.days ?? 99999) || a.loc.localeCompare(b.loc));
  }, [state]);

  const ready = useMemo(
    () =>
      cells.filter(
        (c) => !c.blocked && (!limit || (c.days != null && c.days <= limit)),
      ),
    [cells, limit],
  );
  const blocked = useMemo(() => cells.filter((c) => c.blocked), [cells]);

  const exitPages = Math.max(1, Math.ceil(ready.length / ROWS_PER_PAGE));
  const blockedPages = Math.max(1, Math.ceil(blocked.length / ROWS_PER_PAGE));
  const movePages = Math.max(1, Math.ceil(state.events.length / MOVES_PER_PAGE));
  const safeExitPage = Math.min(exitPage, exitPages - 1);
  const safeBlockedPage = Math.min(blockedPage, blockedPages - 1);
  const safeMovesPage = Math.min(movesPage, movePages - 1);
  const pageReady = ready.slice(safeExitPage * ROWS_PER_PAGE, (safeExitPage + 1) * ROWS_PER_PAGE);
  const pageBlocked = blocked.slice(
    safeBlockedPage * ROWS_PER_PAGE,
    (safeBlockedPage + 1) * ROWS_PER_PAGE,
  );
  const pageEvents = state.events.slice(
    safeMovesPage * MOVES_PER_PAGE,
    (safeMovesPage + 1) * MOVES_PER_PAGE,
  );

  const renderExpiryRows = (rows: Cell[], empty: string) => (
    <div className="table-scroll">
      <table className="wh-ops-table">
        <thead>
          <tr>
            <th>Producto</th>
            <th>Ubicación</th>
            <th className="num">Unidades</th>
            <th>Vence en</th>
            <th>Salida FEFO</th>
            <th className="wh-ops-actions" />
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((c) => (
              <tr key={`${c.loc}-${c.productId}-${c.expiry}`}>
                <td>
                  <strong>{c.name}</strong>
                </td>
                <td>
                  <code className="wh-ops-loc">{c.loc}</code>
                </td>
                <td className="num">{c.qty}</td>
                <td>
                  <span className={`wh-ops-expiry is-${expiryTone(c.days) || 'muted'}`}>
                    <span className="wh-ops-dot" aria-hidden />
                    {c.blocked || daysLabel(c.days)}
                  </span>
                </td>
                <td>
                  {c.first ? (
                    <span className="wh-ops-fefo">Primero</span>
                  ) : (
                    <span className="wh-ops-fefo is-later">Después</span>
                  )}
                </td>
                <td className="wh-ops-actions">
                  <Btn variant="ghost" icon="pin" onClick={() => onLocate(c.loc)}>
                    Ubicar
                  </Btn>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={6} className="wh-moves-empty">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  const pager = (
    total: number,
    page: number,
    pages: number,
    onPrev: () => void,
    onNext: () => void,
    unit: string,
  ) =>
    total > 0 ? (
      <nav className="wh-pager" aria-label="Paginación">
        <span>
          {page * (unit === 'registros' ? MOVES_PER_PAGE : ROWS_PER_PAGE) + 1}–
          {Math.min(total, (page + 1) * (unit === 'registros' ? MOVES_PER_PAGE : ROWS_PER_PAGE))} de{' '}
          {total} {unit}
        </span>
        {pages > 1 ? (
          <div>
            <IconButton
              icon="chevron-left"
              label="Página anterior"
              disabled={page === 0}
              onClick={onPrev}
            />
            <span className="wh-pager-current">
              {page + 1} / {pages}
            </span>
            <IconButton
              icon="chevron"
              label="Página siguiente"
              disabled={page >= pages - 1}
              onClick={onNext}
            />
          </div>
        ) : null}
      </nav>
    ) : null;

  return (
    <section className="panel wh-ops-panel" aria-label="Operación de bodega">
      {tab === 'exit' ? (
        <div className="wh-ops-toolbar">
          <Select
            aria-label="Horizonte de vencimiento"
            value={String(limit)}
            onChange={(e) => {
              const next = LIMITS.find((item) => String(item.id) === e.target.value)?.id ?? limit;
              setLimit(next);
              setExitPage(0);
            }}
          >
            {LIMITS.map((item) => (
              <option key={item.id} value={String(item.id)}>
                {item.label}
              </option>
            ))}
          </Select>
        </div>
      ) : null}
      <Tabs
        className="wh-ops-tabs"
        label="Paneles de bodega"
        value={tab}
        onValueChange={(value) => setTab(value as typeof tab)}
        items={[
          { value: 'exit', label: 'Próximos a salir' },
          {
            value: 'blocked',
            label: 'No vendible',
            count: blocked.length || undefined,
            ariaLabel: blocked.length
              ? `No vendible, ${blocked.length}`
              : 'No vendible',
          },
          { value: 'moves', label: 'Movimientos' },
        ]}
      >
        <TabPanel value="exit" className="wh-ops-panel-body">
          {renderExpiryRows(pageReady, 'Nada vence en ese horizonte.')}
          {pager(
            ready.length,
            safeExitPage,
            exitPages,
            () => setExitPage(safeExitPage - 1),
            () => setExitPage(safeExitPage + 1),
            'ubicaciones',
          )}
        </TabPanel>

        <TabPanel value="blocked" className="wh-ops-panel-body">
          {renderExpiryRows(pageBlocked, 'No hay lotes no vendibles.')}
          {pager(
            blocked.length,
            safeBlockedPage,
            blockedPages,
            () => setBlockedPage(safeBlockedPage - 1),
            () => setBlockedPage(safeBlockedPage + 1),
            'ubicaciones',
          )}
        </TabPanel>

        <TabPanel value="moves" className="wh-ops-panel-body">
          <div className="table-scroll">
            <table className="wh-moves-table">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Producto</th>
                  <th className="num">Cant.</th>
                  <th>Origen → Destino</th>
                  <th>Hora</th>
                </tr>
              </thead>
              <tbody>
                {pageEvents.length ? (
                  pageEvents.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <span className={`wh-move-tag ${moveTone(e.type)}`}>{e.type}</span>
                      </td>
                      <td>
                        <strong>{product(state, e.productId)?.name ?? e.productId}</strong>
                        {e.batch ? <span className="sub">Lote {e.batch}</span> : null}
                      </td>
                      <td className="num">{e.qty}</td>
                      <td className="wh-move-route">
                        {e.from || '—'} <Icon name="arrow" /> {e.to || '—'}
                      </td>
                      <td className="wh-move-time">{time(e.at)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="wh-moves-empty">
                      Aún no hay movimientos.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {pager(
            state.events.length,
            safeMovesPage,
            movePages,
            () => setMovesPage(safeMovesPage - 1),
            () => setMovesPage(safeMovesPage + 1),
            'registros',
          )}
        </TabPanel>
      </Tabs>
    </section>
  );
}
