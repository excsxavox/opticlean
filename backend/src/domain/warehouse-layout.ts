import type {
  AppState,
  ClimateZone,
  ColdChamberLayout,
  Location,
  LocationFace,
  Rack,
  WarehouseLayout,
} from './types.js';
import { activeWarehouse } from './warehouse-admin.service.js';
import { categories } from './warehouse.js';
import { normalizeRackPositions } from './rack-positioning.js';

export const DEFAULT_LAYOUT: WarehouseLayout = {
  rackCount: 6,
  levels: 3,
  positionsPerLevel: 4,
  capacityPerCell: 60,
  depthFaces: 1,
};

export const DEFAULT_COLD: ColdChamberLayout = {
  enabled: false,
  rackCount: 2,
  levels: 3,
  positionsPerLevel: 4,
  capacityPerCell: 40,
  depthFaces: 1,
};

export function layoutFaces(
  depthFaces: 1 | 2 | undefined,
): (LocationFace | undefined)[] {
  return depthFaces === 2 ? ['D', 'T'] : [undefined];
}

export function formatLocationId(rack: string, level: number, pos: number, face?: LocationFace) {
  const base = `${rack}-${String(level).padStart(2, '0')}-${String(pos).padStart(2, '0')}`;
  return face ? `${base}-${face}` : base;
}

const SINGLE_LOC_ID = /^[A-Z]-\d{2}-\d{2}$/;

/** Convierte ubicación simple a cara delantera al activar doble profundidad. */
export function toDelanteraLocId(loc: string): string {
  if (loc.endsWith('-D') || loc.endsWith('-T')) return loc;
  return SINGLE_LOC_ID.test(loc) ? `${loc}-D` : loc;
}

export function isSingleFaceLocId(loc: string): boolean {
  return SINGLE_LOC_ID.test(loc);
}

function clamp(n: number, min: number, max: number) {
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : min;
}

export function normalizeCold(
  input?: Partial<ColdChamberLayout> | null,
): ColdChamberLayout | undefined {
  if (!input?.enabled) return undefined;
  return {
    enabled: true,
    rackCount: clamp(input.rackCount ?? DEFAULT_COLD.rackCount, 1, 8),
    levels: clamp(input.levels ?? DEFAULT_COLD.levels, 1, 5),
    positionsPerLevel: clamp(input.positionsPerLevel ?? DEFAULT_COLD.positionsPerLevel, 1, 8),
    capacityPerCell: clamp(input.capacityPerCell ?? DEFAULT_COLD.capacityPerCell, 10, 200),
    depthFaces: input.depthFaces === 2 ? 2 : 1,
  };
}

export function normalizeLayout(input?: Partial<WarehouseLayout> & { racks?: number }): WarehouseLayout {
  const rackCount = clamp(input?.rackCount ?? input?.racks ?? DEFAULT_LAYOUT.rackCount, 1, 12);
  const cold = normalizeCold(input?.cold);
  return {
    rackCount,
    levels: clamp(input?.levels ?? DEFAULT_LAYOUT.levels, 1, 5),
    positionsPerLevel: clamp(input?.positionsPerLevel ?? DEFAULT_LAYOUT.positionsPerLevel, 1, 8),
    capacityPerCell: clamp(input?.capacityPerCell ?? DEFAULT_LAYOUT.capacityPerCell, 10, 200),
    depthFaces: input?.depthFaces === 2 ? 2 : 1,
    ...(Number(input?.cellVolumeL) > 0 ? { cellVolumeL: Math.min(5000, Math.round(Number(input!.cellVolumeL))) } : {}),
    ...(input?.rackPositions !== undefined
      ? { rackPositions: normalizeRackPositions(rackCount, input.rackPositions) }
      : {}),
    ...(cold ? { cold } : {}),
  };
}

function rackLetter(index: number) {
  return String.fromCharCode(65 + index);
}

function buildZoneRacks(
  startIndex: number,
  count: number,
  climate: ClimateZone,
  positions: Array<{ column: number; row: number }>,
  categoryCycle: string[],
): Rack[] {
  const racks: Rack[] = [];
  for (let i = 0; i < count; i++) {
    const letter = rackLetter(startIndex + i);
    const { column, row } = positions[i] ?? { column: i % 2, row: Math.floor(i / 2) };
    racks.push({
      id: letter,
      name: climate === 'cold' ? `Frío ${letter}` : `Rack ${letter}`,
      category: categoryCycle[(startIndex + i) % categoryCycle.length],
      x: 1 + column * 5,
      y: 1 + row * 2.4,
      climate,
    });
  }
  return racks;
}

function buildZoneLocations(
  racks: Rack[],
  levels: number,
  positionsPerLevel: number,
  capacityPerCell: number,
  depthFaces: 1 | 2,
  cellVolumeL: number | undefined,
  climate: ClimateZone,
): Location[] {
  const faces = layoutFaces(depthFaces);
  return racks.flatMap((r) =>
    Array.from({ length: levels }, (_, li) => li + 1).flatMap((level) =>
      Array.from({ length: positionsPerLevel }, (_, pi) => pi + 1).flatMap((pos) =>
        faces.map((face) => ({
          id: formatLocationId(r.id, level, pos, face),
          rack: r.id,
          level,
          pos,
          capacity: capacityPerCell,
          ...(cellVolumeL ? { volumeL: cellVolumeL } : {}),
          category: r.category,
          climate,
          ...(face ? { face } : {}),
        })),
      ),
    ),
  );
}

export function buildWarehouseGeometry(layout: WarehouseLayout) {
  const ambientPositions = normalizeRackPositions(layout.rackCount, layout.rackPositions);
  const categoryCycle = [...categories];
  const ambientRacks = buildZoneRacks(
    0,
    layout.rackCount,
    'ambient',
    ambientPositions,
    categoryCycle,
  );
  const ambientLocs = buildZoneLocations(
    ambientRacks,
    layout.levels,
    layout.positionsPerLevel,
    layout.capacityPerCell,
    layout.depthFaces,
    layout.cellVolumeL,
    'ambient',
  );

  let coldRacks: Rack[] = [];
  let coldLocs: Location[] = [];
  if (layout.cold?.enabled) {
    const cold = layout.cold;
    const coldPositions = normalizeRackPositions(cold.rackCount, undefined);
    coldRacks = buildZoneRacks(
      layout.rackCount,
      cold.rackCount,
      'cold',
      coldPositions,
      categoryCycle,
    );
    coldLocs = buildZoneLocations(
      coldRacks,
      cold.levels,
      cold.positionsPerLevel,
      cold.capacityPerCell,
      cold.depthFaces === 2 ? 2 : 1,
      layout.cellVolumeL,
      'cold',
    );
  }

  const racks = [...ambientRacks, ...coldRacks];
  const locations = [...ambientLocs, ...coldLocs];
  return {
    racks,
    locations,
    totalCells: locations.length,
    layout,
  };
}

export function getWarehouseGeometry(s: AppState) {
  const w = activeWarehouse(s);
  return buildWarehouseGeometry(normalizeLayout(w?.layout ?? { racks: w?.racks }));
}

export function validateLayoutForWarehouse(s: AppState, warehouseId: string, layout: WarehouseLayout) {
  const geo = buildWarehouseGeometry(layout);
  const validIds = new Set(geo.locations.map((l) => l.id));
  const orphan = s.lots.filter(
    (l) => (l.warehouseId ?? 'WH-QT-01') === warehouseId && !validIds.has(l.loc),
  );
  if (orphan.length) {
    throw new Error(
      `Hay stock en ${orphan.length} ubicación(es) que quedarían fuera del nuevo diseño. Reduce racks/niveles/casillas o mueve el inventario.`,
    );
  }
}
