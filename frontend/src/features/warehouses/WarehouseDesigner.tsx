import { useEffect, useMemo, useState } from 'react';
import { Select } from '../../shared/components/Select';
import type {
  AppState,
  ClimateZone,
  ColdChamberLayout,
  WarehouseLayout,
  WarehouseSite,
} from '../../shared/types';
import {
  DEFAULT_COLD,
  faceLabel,
  filterByClimate,
  layoutSummary,
  normalizeLayout,
} from '../../shared/lib/warehouseLayout';
import { WarehouseLayoutSchematic } from './WarehouseLayoutSchematic';
import { WarehouseMapIso } from '../warehouse/WarehouseMapIso';
import { Btn } from '../../shared/components/ui';
import { Icon } from '../../shared/components/Icon';
import { YAW_MAX, YAW_MIN } from '../warehouse/iso';
import { WarehouseFloorPlan } from '../warehouse/WarehouseFloorPlan';
import '../../styles/warehouse-designer-controls.css';
import { Switch } from '../../shared/components/Checkbox';
import { Input } from '../../shared/components/Input';
import { SegmentedControl } from '../../shared/components/Tabs';

type Props = {
  draft: Partial<WarehouseSite> & { layout: WarehouseLayout };
  onChange: (next: WarehouseLayout) => void;
};

type AmbientField = 'rackCount' | 'levels' | 'positionsPerLevel' | 'capacityPerCell' | 'cellVolumeL';
type ColdField = 'rackCount' | 'levels' | 'positionsPerLevel' | 'capacityPerCell';

const fields: { key: AmbientField; label: string; hint: string; min: number; max: number }[] = [
  { key: 'rackCount', label: 'Cantidad de racks', hint: 'Estanterías dentro de la bodega.', min: 1, max: 12 },
  { key: 'levels', label: 'Niveles por rack', hint: 'Alturas disponibles en cada estantería.', min: 1, max: 5 },
  { key: 'positionsPerLevel', label: 'Casillas por nivel', hint: 'Espacios a lo ancho de cada nivel.', min: 1, max: 8 },
  { key: 'capacityPerCell', label: 'Unidades por ubicación', hint: 'Capacidad de cada ubicación, incluida cada cara.', min: 10, max: 200 },
  { key: 'cellVolumeL', label: 'Litros por ubicación', hint: 'Volumen útil de cada casilla. 0 = solo se controla por unidades.', min: 0, max: 5000 },
];
const coldFields: { key: ColdField; label: string; hint: string; min: number; max: number }[] = [
  { key: 'rackCount', label: 'Racks de frío', hint: 'Estanterías dentro de la cámara fría.', min: 1, max: 8 },
  { key: 'levels', label: 'Niveles por rack', hint: 'Alturas en la cámara fría.', min: 1, max: 5 },
  { key: 'positionsPerLevel', label: 'Casillas por nivel', hint: 'Espacios a lo ancho en frío.', min: 1, max: 8 },
  { key: 'capacityPerCell', label: 'Unidades por ubicación', hint: 'Capacidad de cada casilla fría.', min: 10, max: 200 },
];
const presetKeys = ['rackCount', 'levels', 'positionsPerLevel', 'capacityPerCell'] as const;

function zoneLayoutOf(layout: WarehouseLayout, climate: ClimateZone): WarehouseLayout {
  if (climate !== 'cold' || !layout.cold?.enabled) return layout;
  const cold = layout.cold;
  return {
    rackCount: cold.rackCount,
    levels: cold.levels,
    positionsPerLevel: cold.positionsPerLevel,
    capacityPerCell: cold.capacityPerCell,
    depthFaces: cold.depthFaces === 2 ? 2 : 1,
    ...(layout.cellVolumeL ? { cellVolumeL: layout.cellVolumeL } : {}),
    cold: layout.cold,
  };
}

const presets: { name: string; description: string; layout: Omit<WarehouseLayout, 'depthFaces' | 'rackPositions' | 'cellVolumeL'> }[] = [
  { name: 'Compacta', description: 'Para empezar con poco espacio', layout: { rackCount: 2, levels: 2, positionsPerLevel: 4, capacityPerCell: 40 } },
  { name: 'Estándar', description: 'Una base para la operación diaria', layout: { rackCount: 6, levels: 3, positionsPerLevel: 4, capacityPerCell: 60 } },
  { name: 'Amplia', description: 'Más espacio para tu inventario', layout: { rackCount: 8, levels: 4, positionsPerLevel: 6, capacityPerCell: 80 } },
];

const previewState = {
  version: 1,
  products: [], lots: [], warehouses: [], clients: [], orders: [], events: [], purchases: [], receipts: [],
  settings: { company: '', warehouse: '', operator: '' },
} as AppState;
const noPickLocations = new Set<string>();
const initialYaw = 0.35;
const number = (value: number) => value.toLocaleString('es-EC');

function LayoutControl({ field, value, onChange, idPrefix = 'designer' }: {
  field: { key: string; label: string; hint: string; min: number; max: number };
  value: number;
  onChange: (value: number) => void;
  idPrefix?: string;
}) {
  const [input, setInput] = useState(String(value));
  useEffect(() => setInput(String(value)), [value]);
  const id = `${idPrefix}-${field.key}`;
  const commit = () => {
    const parsed = Number(input);
    const next = input.trim() && Number.isFinite(parsed)
      ? Math.min(field.max, Math.max(field.min, Math.round(parsed)))
      : value;
    setInput(String(next));
    onChange(next);
  };

  return (
    <div className="designer-dimension">
      <div className="designer-dimension-head">
        <label htmlFor={id}>{field.label}</label>
        <Input
          id={id}
          type="number"
          min={field.min}
          max={field.max}
          step={1}
          inputMode="numeric"
          value={input}
          aria-describedby={`${id}-hint`}
          onChange={(event) => {
            const raw = event.target.value;
            setInput(raw);
            const parsed = Number(raw);
            if (raw && Number.isInteger(parsed) && parsed >= field.min && parsed <= field.max) onChange(parsed);
          }}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commit();
            }
          }}
        />
      </div>
      <p id={`${id}-hint`}>{field.hint}</p>
      <input
        type="range"
        min={field.min}
        max={field.max}
        step={1}
        value={value}
        aria-label={`${field.label}: ajustar con deslizador`}
        onChange={(event) => {
          setInput(event.target.value);
          onChange(Number(event.target.value));
        }}
      />
      <div className="designer-range-limits" aria-hidden="true"><span>{field.min}</span><span>{field.max}</span></div>
    </div>
  );
}

export function WarehouseDesigner({ draft, onChange }: Props) {
  const layout = useMemo(() => normalizeLayout(draft.layout), [draft.layout]);
  const summary = useMemo(() => layoutSummary(layout), [layout]);
  const [yaw, setYaw] = useState(initialYaw);
  const [selectedId, setSelectedId] = useState('');
  const [previewClimate, setPreviewClimate] = useState<ClimateZone>('ambient');
  const coldEnabled = !!layout.cold?.enabled;
  const activeClimate: ClimateZone = coldEnabled && previewClimate === 'cold' ? 'cold' : 'ambient';
  const coldDraft: ColdChamberLayout = layout.cold ?? { ...DEFAULT_COLD, enabled: false };
  const zoneLayout = zoneLayoutOf(layout, activeClimate);
  const zoneRacks = filterByClimate(summary.racks, activeClimate);
  const zoneLocations = filterByClimate(summary.locations, activeClimate);
  const selected =
    zoneLocations.find((location) => location.id === selectedId) ??
    zoneLocations[0] ??
    summary.locations[0];
  const selectedPreset = presets.find((preset) => presetKeys.every((key) => preset.layout[key] === layout[key]));
  const ambientCells = filterByClimate(summary.locations, 'ambient').length;
  const coldCells = filterByClimate(summary.locations, 'cold').length;

  useEffect(() => {
    if (!coldEnabled && previewClimate === 'cold') setPreviewClimate('ambient');
  }, [coldEnabled, previewClimate]);

  useEffect(() => {
    if (zoneLocations.length && !zoneLocations.some((l) => l.id === selectedId)) {
      setSelectedId(zoneLocations[0]?.id ?? '');
    }
  }, [zoneLocations, selectedId]);

  const setCold = (next: ColdChamberLayout | undefined) => {
    onChange(normalizeLayout({ ...layout, cold: next }));
  };

  const updateCold = (patch: Partial<ColdChamberLayout>) => {
    setCold({
      ...DEFAULT_COLD,
      ...coldDraft,
      enabled: true,
      ...patch,
    });
  };

  return (
    <div className="warehouse-designer designer-workspace">
      <section className="panel designer-controls">
        <div className="panel-head">
          <div>
            <span className="panel-title"><Icon name="grid" />Distribución de la bodega</span>
            <div className="panel-subtitle">Elige una base y ajústala a tu espacio.</div>
          </div>
        </div>
        <div className="panel-body">
          <div className="designer-presets" role="group" aria-label="Plantillas de distribución">
            {presets.map((preset) => (
              <button
                key={preset.name}
                type="button"
                className={`designer-preset ${selectedPreset === preset ? 'selected' : ''}`}
                aria-pressed={selectedPreset === preset}
                onClick={() => onChange(normalizeLayout({ ...layout, ...preset.layout }))}
              >
                <span className="designer-preset-mark"><Icon name={selectedPreset === preset ? 'check' : 'warehouse'} /></span>
                <span><strong>{preset.name}</strong><small>{preset.description}</small></span>
                <span className="designer-preset-size">{preset.layout.rackCount} racks</span>
              </button>
            ))}
          </div>
          <div className="designer-custom-heading">
            <strong>Zona ambiente</strong>
            <span>{selectedPreset?.name ?? 'Personalizada'}</span>
          </div>
          <div className="designer-dimensions">
            {fields.map((field) => (
              <LayoutControl
                key={field.key}
                field={field}
                value={layout[field.key] ?? 0}
                onChange={(value) => onChange(normalizeLayout({ ...layout, [field.key]: value }))}
              />
            ))}
          </div>
          <label className="designer-depth-toggle">
            <Switch checked={layout.depthFaces === 2} onCheckedChange={(checked) => onChange({ ...layout, depthFaces: checked ? 2 : 1 })} />
            <span>
              <strong>Doble profundidad</strong>
              <small>Crea una ubicación delantera y otra trasera por casilla. Duplica las ubicaciones disponibles.</small>
            </span>
          </label>

          <div className="designer-cold-block">
            <label className="designer-depth-toggle designer-cold-toggle">
              <Switch
                checked={coldEnabled}
                onCheckedChange={(checked) => {
                  if (checked) {
                    setCold({ ...DEFAULT_COLD, ...layout.cold, enabled: true });
                    setPreviewClimate('cold');
                  } else {
                    setCold(undefined);
                    setPreviewClimate('ambient');
                  }
                }}
              />
              <span>
                <strong>Cámara fría</strong>
                <small>Agrega una zona refrigerada en la misma bodega, con racks y reglas propias.</small>
              </span>
            </label>
            {coldEnabled ? (
              <>
                <div className="designer-dimensions">
                  {coldFields.map((field) => (
                    <LayoutControl
                      key={`cold-${field.key}`}
                      idPrefix="designer-cold"
                      field={field}
                      value={coldDraft[field.key]}
                      onChange={(value) => updateCold({ [field.key]: value })}
                    />
                  ))}
                </div>
                <label className="designer-depth-toggle">
                  <Switch
                    checked={coldDraft.depthFaces === 2}
                    onCheckedChange={(checked) => updateCold({ depthFaces: checked ? 2 : 1 })}
                  />
                  <span>
                    <strong>Doble profundidad en frío</strong>
                    <small>Delantera y trasera también en la cámara fría.</small>
                  </span>
                </label>
              </>
            ) : null}
          </div>

          <div className="designer-capacity" aria-live="polite" aria-atomic="true">
            <div><span>Ubicaciones totales</span><strong>{number(summary.totalCells)}</strong></div>
            <div><span>Capacidad máxima</span><strong>{number(summary.capacityUnits)} <small>u.</small></strong></div>
            <p>
              Ambiente: {layout.rackCount} racks × {layout.levels} × {layout.positionsPerLevel}
              {layout.depthFaces === 2 ? ' × 2 caras' : ''} ({number(ambientCells)} ub.)
              {coldEnabled && layout.cold
                ? ` · Frío: ${layout.cold.rackCount} racks × ${layout.cold.levels} × ${layout.cold.positionsPerLevel}${layout.cold.depthFaces === 2 ? ' × 2 caras' : ''} (${number(coldCells)} ub.)`
                : ''}
            </p>
          </div>
        </div>
      </section>

      <section className="panel designer-floor">
        <div className="panel-head">
          <div><span className="panel-title"><Icon name="map" />Posiciona los racks</span><div className="panel-subtitle">Organiza la distribución física de la zona ambiente.</div></div>
          <Btn variant="small" icon="refresh" onClick={() => onChange({ ...layout, rackPositions: undefined })}>Restablecer distribución</Btn>
        </div>
        <WarehouseFloorPlan layout={layout} selectedRack={selected.rack} onSelectRack={(id) => setSelectedId(summary.locations.find((location) => location.rack === id)?.id ?? selected.id)} onChange={onChange} />
      </section>

      <section className="panel designer-preview">
        <div className="panel-head">
          <div>
            <span className="panel-title"><Icon name="cube" />Vista previa 3D</span>
            <div className="panel-subtitle">Explora tu distribución antes de guardarla.</div>
          </div>
          <Btn variant="small" icon="refresh" onClick={() => setYaw(initialYaw)}>Restablecer vista</Btn>
        </div>
        {coldEnabled ? (
          <div className="designer-climate-tabs">
            <SegmentedControl
              label="Zona climática"
              value={activeClimate}
              onValueChange={(value) => setPreviewClimate(value as ClimateZone)}
              items={[
                { value: 'ambient', label: 'Ambiente', icon: 'warehouse' },
                { value: 'cold', label: 'Cámara fría', icon: 'box' },
              ]}
            />
          </div>
        ) : null}
        <div className="designer-rotation">
          <label htmlFor="designer-rotation">Girar vista</label>
          <input id="designer-rotation" type="range" min={YAW_MIN} max={YAW_MAX} step={0.01} value={yaw} onChange={(event) => setYaw(Number(event.target.value))} />
          <output htmlFor="designer-rotation">{Math.round(yaw * 180 / Math.PI)}°</output>
        </div>
        <div className={`designer-canvas warehouse-canvas${activeClimate === 'cold' ? ' is-cold' : ''}`}>
          <WarehouseMapIso
            state={previewState}
            racks={zoneRacks}
            layout={zoneLayout}
            locations={zoneLocations}
            climate={activeClimate}
            selectedLoc={selected.id}
            level="all"
            warehouseSearch=""
            pickLocs={noPickLocations}
            zoom={0.92}
            yaw={yaw}
            onSelect={setSelectedId}
            onSelectRack={(rack) => setSelectedId(zoneLocations.find((location) => location.rack === rack)?.id ?? selected.id)}
          />
          <div className="map-hint"><Icon name="cursor" />Selecciona una casilla para ver su ubicación</div>
        </div>
        <div className="designer-location-detail">
          <div className="designer-location-picker">
            <label htmlFor="designer-location">Ubicación de ejemplo</label>
            <Select id="designer-location" value={selected.id} onChange={(event) => setSelectedId(event.target.value)}>
              {zoneLocations.map((location) => <option key={location.id} value={location.id}>{location.id}</option>)}
            </Select>
          </div>
          <p>
            Rack {selected.rack} · Nivel {selected.level} · Casilla {selected.pos}
            {selected.face ? ` · ${faceLabel(selected.face)}` : ''}
            {(selected.climate ?? 'ambient') === 'cold' ? ' · Frío' : ''}
            <strong>{zoneLayout.capacityPerCell} unidades de capacidad</strong>
          </p>
        </div>
      </section>

      <section className="panel designer-schematic">
        <div className="panel-head">
          <div>
            <span className="panel-title"><Icon name="layers" />Detalle por rack</span>
            <div className="panel-subtitle">Ambiente y cámara fría por separado.</div>
          </div>
        </div>
        <div className="panel-body"><WarehouseLayoutSchematic layout={layout} /></div>
      </section>
    </div>
  );
}
