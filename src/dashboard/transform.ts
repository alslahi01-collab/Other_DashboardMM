import * as XLSX from 'xlsx';
import type { StudioFieldConfig, StudioFieldType } from './config';

export type GenericRow = Record<string, unknown>;
export interface TransformReport { rows: GenericRow[]; warnings: string[]; affectedRecords: number; }

const missing = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && ['','null','n/a','na','-'].includes(v.trim().toLowerCase()));
const text = (v: unknown) => missing(v) ? '' : String(v).trim().replace(/\s+/g, ' ');
const isDate = (v: unknown) => {
  if (v instanceof Date) return !Number.isNaN(v.getTime());
  if (typeof v !== 'string' && typeof v !== 'number') return false;
  const d = typeof v === 'number' ? new Date((v - 25569) * 86400 * 1000) : new Date(v);
  return !Number.isNaN(d.getTime()) && String(v).length >= 4;
};

export function detectType(values: unknown[]): StudioFieldType {
  const nonEmpty = values.filter(v => !missing(v));
  if (!nonEmpty.length) return 'text';
  if (nonEmpty.every(v => typeof v === 'boolean' || ['yes','no','true','false','نعم','لا','0','1'].includes(String(v).trim().toLowerCase()))) return 'boolean';
  if (nonEmpty.every(v => typeof v === 'number' || (String(v).trim() !== '' && Number.isFinite(Number(v))))) return 'number';
  if (nonEmpty.filter(isDate).length / nonEmpty.length > 0.8) return 'date';
  return 'text';
}

export function discoverFields(rows: GenericRow[]): StudioFieldConfig[] {
  const keys = Array.from(new Set(rows.flatMap(row => Object.keys(row))));
  return keys.map(key => {
    const values = rows.map(row => row[key]);
    const detected = detectType(values);
    return { key, labelEn: key, labelAr: key, type: detected, selected: true, sampleValues: values.filter(v => !missing(v)).slice(0, 3).map(text), nonEmptyCount: values.filter(v => !missing(v)).length };
  });
}

export function transformRows(rows: GenericRow[], fields: StudioFieldConfig[]): TransformReport {
  const warnings: string[] = [];
  let affectedRecords = 0;
  const out = rows.map(row => {
    const next: GenericRow = { ...row };
    let changed = false;
    fields.forEach(field => {
      const raw = row[field.key];
      if (missing(raw)) return;
      if (field.type === 'text') {
        const value = text(raw); if (value !== raw) { next[field.key] = value; changed = true; }
      } else if (field.type === 'number') {
        const value = Number(raw); if (Number.isFinite(value) && value !== raw) { next[field.key] = value; changed = true; }
      } else if (field.type === 'boolean') {
        const low = text(raw).toLowerCase();
        if (['yes','true','1','نعم'].includes(low)) { next[field.key] = 1; changed = true; }
        else if (['no','false','0','لا'].includes(low)) { next[field.key] = 0; changed = true; }
        else warnings.push(`Unrecognized boolean value in ${field.key}: ${text(raw)}`);
      } else if (field.type === 'date' && isDate(raw)) {
        const date = raw instanceof Date ? raw : new Date(typeof raw === 'number' ? (raw - 25569) * 86400 * 1000 : String(raw));
        const value = date.toISOString().slice(0, 10); if (value !== raw) { next[field.key] = value; changed = true; }
      }
    });
    if (changed) affectedRecords++;
    return next;
  });
  if (warnings.length) warnings.unshift(`${warnings.length} values need review; original values were retained in the source file.`);
  return { rows: out, warnings: Array.from(new Set(warnings)).slice(0, 8), affectedRecords };
}

export function parseGenericFile(file: File): Promise<{ rows: GenericRow[]; worksheet?: string; worksheets?: string[] }> {
  return file.text().then(async textContent => {
    if (file.name.toLowerCase().endsWith('.json')) {
      const parsed = JSON.parse(textContent);
      const rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.data) ? parsed.data : Array.isArray(parsed?.results) ? parsed.results : [];
      return { rows: rows.filter((r: unknown) => r && typeof r === 'object') as GenericRow[] };
    }
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
    const sheet = wb.SheetNames[0];
    return { rows: XLSX.utils.sheet_to_json<GenericRow>(wb.Sheets[sheet], { defval: '' }), worksheet: sheet, worksheets: wb.SheetNames };
  });
}
