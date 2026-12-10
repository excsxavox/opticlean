import type { ClimateZone, WarehouseLayout } from '../../shared/types';
import {
  buildWarehouseGeometry,
  filterByClimate,
  formatLocationId,
  layoutFaces,
} from '../../shared/lib/warehouseLayout';
import { Tooltip } from '../../shared/components/Tooltip';

function ZoneSchematic({
  layout,
  climate,
  title,
}: {
  layout: WarehouseLayout;
  climate: ClimateZone;
  title: string;
}) {
  const { racks } = buildWarehouseGeometry(layout);
  const zoneRacks = filterByClimate(racks, climate);
  if (!zoneRacks.length) return null;

  const zone =
    climate === 'cold' && layout.cold?.enabled
      ? {
          levels: layout.cold.levels,
          positionsPerLevel: layout.cold.positionsPerLevel,
          depthFaces: (layout.cold.depthFaces === 2 ? 2 : 1) as 1 | 2,
        }
      : {
          levels: layout.levels,
          positionsPerLevel: layout.positionsPerLevel,
          depthFaces: layout.depthFaces,
        };
  const faces = layoutFaces(zone.depthFaces);

  return (
    <div className={`layout-zone${climate === 'cold' ? ' is-cold' : ''}`}>
      <div className="layout-zone-title">{title}</div>
      <div className="layout-schematic">
        {zoneRacks.map((r) => (
          <div key={r.id} className="layout-rack-card">
            <div className="layout-rack-head">
              <strong>{climate === 'cold' ? `Frío ${r.id}` : `Rack ${r.id}`}</strong>
              <span className="subtle">
                {zone.depthFaces === 2 ? 'Doble profundidad' : r.category}
              </span>
            </div>
            <div className="layout-levels">
              {Array.from({ length: zone.levels }, (_, li) => zone.levels - li).map((level) => (
                <div key={level} className="layout-level-block">
                  <span className="layout-level-label">N{level}</span>
                  <div className="layout-level-faces">
                    {faces.map((face) => (
                      <div key={face ?? 'single'} className="layout-face-row">
                        {zone.depthFaces === 2 ? (
                          <span className="layout-face-tag">{face === 'D' ? 'Del' : 'Tras'}</span>
                        ) : null}
                        <div className="layout-cells">
                          {Array.from({ length: zone.positionsPerLevel }, (_, pi) => {
                            const pos = pi + 1;
                            const id = formatLocationId(r.id, level, pos, face);
                            return (
                              <Tooltip key={id} content={id}>
                                <span className="layout-cell" />
                              </Tooltip>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function WarehouseLayoutSchematic({ layout }: { layout: WarehouseLayout }) {
  return (
    <div className="layout-schematic-stack">
      <ZoneSchematic layout={layout} climate="ambient" title="Ambiente" />
      {layout.cold?.enabled ? (
        <ZoneSchematic layout={layout} climate="cold" title="Cámara fría" />
      ) : null}
    </div>
  );
}
