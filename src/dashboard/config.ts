export type StudioFieldType = 'text' | 'number' | 'date' | 'boolean';
export type StudioChartType = 'bar' | 'donut' | 'line';
export type StudioAggregation = 'count' | 'sum' | 'average' | 'unique' | 'min' | 'max';

export interface StudioFieldConfig {
  key: string;
  labelEn: string;
  labelAr: string;
  type: StudioFieldType;
  selected: boolean;
  sampleValues: string[];
  nonEmptyCount: number;
}

export interface StudioElement {
  id: string;
  kind: 'card' | 'chart';
  field: string;
  titleEn: string;
  titleAr: string;
  aggregation: StudioAggregation;
  chartType?: StudioChartType;
  visible: boolean;
}

export interface DashboardConfig {
  schemaVersion: 1;
  dashboardId: string;
  dashboardName: string;
  source: {
    type: 'local-file' | 'json-url' | 'api';
    fileName?: string;
    endpoint?: string;
    worksheet?: string;
  };
  fields: StudioFieldConfig[];
  elements: StudioElement[];
  dateField?: string;
  timezone: string;
  filters: Record<string, string>;
  layout: { columns: number; order: string[] };
  credentials: { requiresReentry: boolean };
}

export const STUDIO_SCHEMA_VERSION = 1;

export function createDashboardConfig(name = 'Another Dashboard'): DashboardConfig {
  return {
    schemaVersion: STUDIO_SCHEMA_VERSION,
    dashboardId: `dash_${crypto.randomUUID?.() ?? Date.now()}`,
    dashboardName: name,
    source: { type: 'local-file' },
    fields: [],
    elements: [],
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    filters: {},
    layout: { columns: 2, order: [] },
    credentials: { requiresReentry: true },
  };
}

export function validateDashboardConfig(value: unknown): { ok: true; config: DashboardConfig } | { ok: false; error: string } {
  if (!value || typeof value !== 'object') return { ok: false, error: 'Configuration must be a JSON object.' };
  const cfg = value as Partial<DashboardConfig>;
  if (cfg.schemaVersion !== STUDIO_SCHEMA_VERSION) return { ok: false, error: `Unsupported configuration version: ${String(cfg.schemaVersion)}.` };
  if (typeof cfg.dashboardId !== 'string' || typeof cfg.dashboardName !== 'string') return { ok: false, error: 'Missing dashboard identity.' };
  if (!Array.isArray(cfg.fields) || !Array.isArray(cfg.elements)) return { ok: false, error: 'Fields and elements must be arrays.' };
  if (!cfg.source || typeof cfg.source !== 'object') return { ok: false, error: 'Missing data-source metadata.' };
  return { ok: true, config: cfg as DashboardConfig };
}

export function downloadDashboardConfig(config: DashboardConfig) {
  const safe = config.dashboardName.trim().replace(/[^a-z0-9\-_]+/gi, '-').replace(/-+/g, '-').toLowerCase() || 'dashboard';
  const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safe}-configuration.json`;
  a.click();
  URL.revokeObjectURL(url);
}
