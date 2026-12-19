import { useMemo, useRef, useState } from 'react';
import { Activity, ArrowLeft, BarChart3, CalendarDays, Check, Download, FileJson, Filter, GripVertical, Hash, LayoutGrid, Plus, RefreshCw, Settings2, Trash2, TrendingUp, Upload, X } from 'lucide-react';
import type { DashboardConfig, StudioAggregation, StudioChartType, StudioElement, StudioFieldConfig } from './config';
import { createDashboardConfig, downloadDashboardConfig, validateDashboardConfig } from './config';
import { discoverFields, GenericRow, parseGenericFile, transformRows } from './transform';

const demoRows: GenericRow[] = [
  { governorate: 'Aden', gender: 'Female', service: 'Awareness Session', date: '2026-01-12', households: 24, completed: 'Yes' },
  { governorate: 'Aden', gender: 'Male', service: 'Dignity Kit', date: '2026-02-05', households: 18, completed: 'Yes' },
  { governorate: 'Lahj', gender: 'Female', service: 'Dry Food', date: '2026-02-19', households: 31, completed: 'No' },
  { governorate: 'Taiz', gender: 'Male', service: 'First Aid', date: '2026-03-03', households: 12, completed: 'Yes' },
  { governorate: 'Aden', gender: 'Female', service: 'Meal Voucher', date: '2026-03-18', households: 42, completed: 'Yes' },
];

function label(field: StudioFieldConfig, ar: boolean) { return ar && field.labelAr ? field.labelAr : field.labelEn || field.key; }
function aggregate(rows: GenericRow[], field: StudioFieldConfig, method: StudioAggregation) {
  const values = rows.map(r => r[field.key]).filter(v => v !== '' && v !== null && v !== undefined);
  if (method === 'count') return values.length;
  if (method === 'unique') return new Set(values.map(String)).size;
  const nums = values.map(Number).filter(Number.isFinite);
  if (method === 'sum') return nums.reduce((a,b) => a+b, 0);
  if (method === 'average') return nums.length ? nums.reduce((a,b) => a+b, 0) / nums.length : 0;
  if (method === 'min') return nums.length ? Math.min(...nums) : 0;
  return nums.length ? Math.max(...nums) : 0;
}

export function DashboardStudio({ lang, onBack }: { lang: 'en' | 'ar'; onBack: () => void }) {
  const [config, setConfig] = useState<DashboardConfig>(() => createDashboardConfig());
  const [rows, setRows] = useState<GenericRow[]>(demoRows);
  const [fields, setFields] = useState<StudioFieldConfig[]>(() => discoverFields(demoRows));
  const [status, setStatus] = useState('Demo data loaded. Upload Excel or JSON to start a new configuration.');
  const [showSetup, setShowSetup] = useState(false);
  const [query, setQuery] = useState('');
  const [insightFieldKey, setInsightFieldKey] = useState('');
  const importRef = useRef<HTMLInputElement>(null);
  const dataRef = useRef<HTMLInputElement>(null);
  const ar = lang === 'ar';
  const t = (en: string, arText: string) => ar ? arText : en;
  const visibleFields = fields.filter(f => f.key.toLowerCase().includes(query.toLowerCase()));
  const transformed = useMemo(() => transformRows(rows, fields), [rows, fields]);
  const activeRows = useMemo(() => rows.filter(row => Object.entries(config.filters).every(([key, value]) => !value || String(row[key]) === value)), [rows, config.filters]);

  const update = (patch: Partial<DashboardConfig>) => setConfig(prev => ({ ...prev, ...patch }));
  const addElement = (kind: StudioElement['kind'], field: StudioFieldConfig) => {
    const id = `${kind}_${field.key}_${Date.now()}`;
    const element: StudioElement = { id, kind, field: field.key, titleEn: field.labelEn || field.key, titleAr: field.labelAr || field.key, aggregation: kind === 'card' ? 'count' : 'count', chartType: 'bar', visible: true };
    update({ elements: [...config.elements, element], layout: { ...config.layout, order: [...config.layout.order, id] } });
  };
  const loadData = async (file: File) => {
    try { const parsed = await parseGenericFile(file); setRows(parsed.rows); const nextFields = discoverFields(parsed.rows); setFields(nextFields); update({ source: { type: 'local-file', fileName: file.name, worksheet: parsed.worksheet }, fields: nextFields, elements: [], layout: { columns: 2, order: [] }, filters: {} }); setStatus(`${file.name}: ${parsed.rows.length} records loaded. Credentials are not stored.`); }
    catch { setStatus('Could not read this file. Use a valid .json, .xlsx, .xls, or .csv file.'); }
  };
  const importConfig = async (file: File) => {
    try { const parsed = JSON.parse(await file.text()); const result = validateDashboardConfig(parsed); if (!result.ok) throw new Error(result.error); if (!window.confirm(`Import “${result.config.dashboardName}” with ${result.config.elements.length} elements?`)) return; setConfig(result.config); setFields(result.config.fields); setStatus(`Imported ${result.config.dashboardName}. Reconnect the local source if it is not available.`); }
    catch (e) { setStatus(e instanceof Error ? e.message : 'Invalid configuration file.'); }
  };
  const fieldMap = new Map(fields.map(f => [f.key, f]));
  const fieldValues = (key: string) => Array.from(new Set(activeRows.map(r => String(r[key] ?? '')).filter(Boolean))).slice(0, 20);
  const insightFields = fields.filter(f => f.type === 'text' || f.type === 'boolean');
  const selectedInsightField = fieldMap.get(insightFieldKey) || insightFields[0];
  const selectedInsightKey = selectedInsightField?.key || '';
  const insightBreakdown = useMemo(() => {
    if (!selectedInsightKey) return [];
    const counts = new Map<string, number>();
    activeRows.forEach(row => { const value = String(row[selectedInsightKey] ?? '').trim() || 'Unknown'; counts.set(value, (counts.get(value) || 0) + 1); });
    return Array.from(counts, ([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count).slice(0, 7);
  }, [activeRows, selectedInsightKey]);
  const insightDateField = config.dateField || fields.find(f => f.type === 'date')?.key;
  const insightTrend = useMemo(() => {
    if (!insightDateField) return [];
    const counts = new Map<string, number>();
    activeRows.forEach(row => { const raw = String(row[insightDateField] ?? ''); const key = raw.slice(0, 7) || 'Unknown'; counts.set(key, (counts.get(key) || 0) + 1); });
    return Array.from(counts, ([value, count]) => ({ value, count })).sort((a, b) => a.value.localeCompare(b.value)).slice(-8);
  }, [activeRows, insightDateField]);
  const numericInsightField = fields.find(f => f.type === 'number');
  const numericTotal = numericInsightField ? aggregate(activeRows, numericInsightField, 'sum') : 0;
  const booleanInsightField = fields.find(f => f.type === 'boolean');
  const completedCount = booleanInsightField ? activeRows.filter(row => ['1', 'true', 'yes', 'نعم'].includes(String(row[booleanInsightField.key]).trim().toLowerCase())).length : 0;
  const completionRate = booleanInsightField && activeRows.length ? Math.round((completedCount / activeRows.length) * 100) : null;

  return <div className="min-h-screen bg-[#F6F7F8] text-[#25252A]" dir={ar ? 'rtl' : 'ltr'}>
    <header className="sticky top-0 z-30 border-b border-[#eadde0] bg-white/95 backdrop-blur px-4 sm:px-7 py-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0"><button onClick={onBack} className="rounded-xl p-2 hover:bg-[#f7eef0] text-[#7D1828]" title={t('Back to main dashboard','العودة للوحة الرئيسية')}><ArrowLeft className="w-5 h-5" /></button><div><div className="flex items-center gap-2"><LayoutGrid className="w-5 h-5 text-[#7D1828]" /><h1 className="font-extrabold text-lg truncate">{t('Another Dashboard','لوحة معلومات أخرى')}</h1></div><p className="text-xs text-[#777]">{t('Independent workspace · portable JSON configuration','مساحة مستقلة · إعداد JSON قابل للنقل')}</p></div></div>
      <div className="flex items-center gap-2 flex-wrap justify-end"><button className="studio-btn" onClick={() => dataRef.current?.click()}><Upload className="w-4 h-4" />{t('Load data','رفع بيانات')}</button><button className="studio-btn" onClick={() => importRef.current?.click()}><FileJson className="w-4 h-4" />{t('Import config','استيراد إعداد')}</button><button className="studio-btn primary" onClick={() => downloadDashboardConfig(config)}><Download className="w-4 h-4" />{t('Export config','تصدير إعداد')}</button><input ref={dataRef} type="file" accept=".json,.xlsx,.xls,.csv" hidden onChange={e => e.target.files?.[0] && void loadData(e.target.files[0])} /><input ref={importRef} type="file" accept=".json" hidden onChange={e => e.target.files?.[0] && void importConfig(e.target.files[0])} /></div>
    </header>
    <main className="p-4 sm:p-7 max-w-[1600px] mx-auto space-y-5">
      <section className="studio-hero"><div><p className="eyebrow">{t('CONFIGURATION ENGINE / SCHEMA V1','محرك الإعداد / الإصدار 1')}</p><input value={config.dashboardName} onChange={e => update({ dashboardName: e.target.value })} className="hero-title" aria-label="Dashboard name" /><p className="text-sm text-white/75 max-w-2xl">{t('Build a reusable dashboard from Excel, JSON, or API-ready metadata. Connection secrets are never included in exported files.','أنشئ لوحة قابلة لإعادة الاستخدام من Excel أو JSON أو بيانات مصدر API. لا يتم تضمين أسرار الاتصال في ملفات التصدير.')}</p></div><div className="hero-stat"><span>{activeRows.length}</span><small>{t('records','سجل')}</small></div></section>
      <div className="text-sm rounded-xl bg-white border border-[#eadde0] px-4 py-3 flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" />{status}</div>
      <section className="insight-grid" aria-label={t('Interactive insights','المؤشرات التفاعلية')}>
        <article className="insight-kpi"><span className="insight-icon maroon"><Hash className="w-4 h-4" /></span><div><small>{t('Filtered records','السجلات بعد الفلترة')}</small><strong>{activeRows.length.toLocaleString()}</strong><em>{rows.length ? `${Math.round((activeRows.length / rows.length) * 100)}% ${t('of source','من المصدر')}` : '—'}</em></div></article>
        <article className="insight-kpi"><span className="insight-icon teal"><Activity className="w-4 h-4" /></span><div><small>{t('Completion rate','نسبة الاكتمال')}</small><strong>{completionRate === null ? '—' : `${completionRate}%`}</strong><em>{booleanInsightField ? label(booleanInsightField, ar) : t('No boolean field','لا يوجد حقل ثنائي')}</em></div></article>
        <article className="insight-kpi"><span className="insight-icon gold"><TrendingUp className="w-4 h-4" /></span><div><small>{numericInsightField ? label(numericInsightField, ar) : t('Numeric total','الإجمالي الرقمي')}</small><strong>{numericInsightField ? numericTotal.toLocaleString() : '—'}</strong><em>{numericInsightField ? t('Sum under active filters','المجموع وفق الفلاتر') : t('Add numeric data to calculate','أضف بيانات رقمية للحساب')}</em></div></article>
        <article className="insight-kpi"><span className="insight-icon blue"><CalendarDays className="w-4 h-4" /></span><div><small>{t('Date coverage','التغطية الزمنية')}</small><strong>{insightTrend.length || '—'}</strong><em>{insightDateField ? label(fieldMap.get(insightDateField)!, ar) : t('No valid date field','لا يوجد تاريخ صالح')}</em></div></article>
      </section>
      <section className="insight-charts">
        <article className="insight-chart"><div className="insight-chart-head"><div><h2>{t('Interactive breakdown','التوزيع التفاعلي')}</h2><p>{t('Change the field to explore the current filtered dataset.','غيّر الحقل لاستكشاف البيانات المفلترة حاليًا.')}</p></div><select className="studio-input insight-select" value={selectedInsightKey} onChange={e => setInsightFieldKey(e.target.value)}>{insightFields.map(f => <option key={f.key} value={f.key}>{label(f, ar)}</option>)}</select></div>{insightBreakdown.length ? <div className="insight-bars">{insightBreakdown.map(item => <button className="insight-bar" key={item.value} onClick={() => update({ filters: { ...config.filters, [selectedInsightKey]: config.filters[selectedInsightKey] === item.value ? '' : item.value } })}><span title={item.value}>{item.value}</span><div><i style={{ width: `${Math.max(5, (item.count / Math.max(1, insightBreakdown[0].count)) * 100)}%` }} /></div><b>{item.count}</b></button>)}</div> : <div className="insight-empty">{t('No categorical values available.','لا توجد قيم تصنيفية متاحة.')}</div>}</article>
        <article className="insight-chart"><div className="insight-chart-head"><div><h2>{t('Activity trend','اتجاه النشاط')}</h2><p>{t('Monthly record volume responds to the active filters.','حجم السجلات الشهري يتأثر بالفلاتر النشطة.')}</p></div><TrendingUp className="w-5 h-5 text-[#7D1828]" /></div>{insightTrend.length ? <div className="trend-bars">{insightTrend.map(item => <div className="trend-column" key={item.value}><b style={{ height: `${Math.max(8, (item.count / Math.max(1, Math.max(...insightTrend.map(x => x.count))) * 100))}%` }} title={`${item.value}: ${item.count}`} /><span>{item.value}</span></div>)}</div> : <div className="insight-empty">{t('Select a valid date field to show the trend.','اختر حقل تاريخ صالحًا لعرض الاتجاه.')}</div>}</article>
      </section>
      <div className="grid xl:grid-cols-[310px_1fr] gap-5 items-start">
        <aside className="studio-panel space-y-4"><div className="flex items-center justify-between"><h2 className="font-bold flex items-center gap-2"><Settings2 className="w-4 h-4 text-[#7D1828]" />{t('Data setup','إعداد البيانات')}</h2><button className="icon-btn" onClick={() => setShowSetup(v => !v)}><Filter className="w-4 h-4" /></button></div><div className="rounded-xl bg-[#fff8f9] border border-[#f0dfe2] p-3 text-xs leading-5"><b>{t('Source','المصدر')}:</b> {config.source.fileName || t('Demo dataset','بيانات تجريبية')}<br /><b>{t('Worksheet','ورقة العمل')}:</b> {config.source.worksheet || '—'}<br /><b>{t('Audit','التدقيق')}:</b> {transformed.affectedRecords} {t('normalized records','سجلات معالجة')}</div><input placeholder={t('Search fields…','بحث في الحقول…')} value={query} onChange={e => setQuery(e.target.value)} className="studio-input" />
          <div className="space-y-2 max-h-[480px] overflow-auto">{visibleFields.map(field => <div key={field.key} className="field-row"><div className="min-w-0"><div className="font-semibold text-sm truncate">{label(field, ar)}</div><div className="text-[11px] text-[#888] truncate">{field.key} · {field.type} · {field.nonEmptyCount}/{rows.length}</div><div className="text-[11px] text-[#999] truncate">{field.sampleValues.join(' · ') || 'No samples'}</div></div><div className="flex gap-1"><button className="mini-btn" onClick={() => addElement('card', field)} title={t('Add card','إضافة بطاقة')}><Plus className="w-3.5 h-3.5" /></button><button className="mini-btn" onClick={() => addElement('chart', field)} title={t('Add chart','إضافة رسم')}><BarChart3 className="w-3.5 h-3.5" /></button></div></div>)}</div>
          <button className="text-xs text-[#7D1828] font-bold" onClick={() => setFields(fields.map(f => ({ ...f, selected: !f.selected })))}>{t('Toggle field selection','تبديل تحديد الحقول')}</button>
        </aside>
        <section className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="section-title">{t('Dashboard canvas','مساحة اللوحة')}</h2><p className="section-sub">{config.elements.length} {t('configured elements · drag order is saved in JSON','عنصر مهيأ · ترتيب العناصر محفوظ في JSON')}</p></div><div className="flex gap-2"><button className="studio-btn" onClick={() => update({ elements: [], layout: { ...config.layout, order: [] } })}><Trash2 className="w-4 h-4" />{t('Reset canvas','إفراغ اللوحة')}</button><button className="studio-btn" onClick={() => update({ layout: { ...config.layout, columns: config.layout.columns === 2 ? 3 : 2 } })}><LayoutGrid className="w-4 h-4" />{config.layout.columns} cols</button></div></div>
          {showSetup && <div className="studio-panel grid sm:grid-cols-2 gap-3"><label className="text-sm font-semibold">{t('Primary date field','حقل التاريخ الرئيسي')}<select className="studio-input mt-1" value={config.dateField || ''} onChange={e => update({ dateField: e.target.value || undefined })}><option value="">{t('No date filter','بدون فلتر تاريخ')}</option>{fields.filter(f => f.type === 'date').map(f => <option key={f.key} value={f.key}>{label(f, ar)}</option>)}</select></label><label className="text-sm font-semibold">{t('Timezone','المنطقة الزمنية')}<input className="studio-input mt-1" value={config.timezone} onChange={e => update({ timezone: e.target.value })} /></label></div>}
          {config.elements.length === 0 ? <div className="empty-state"><LayoutGrid className="w-10 h-10 text-[#c77b89]" /><h3>{t('Your canvas is ready','مساحة اللوحة جاهزة')}</h3><p>{t('Add cards and charts from the field list. The same field can be reused in multiple elements.','أضف البطاقات والرسوم من قائمة الحقول. يمكن إعادة استخدام الحقل نفسه في عناصر متعددة.')}</p></div> : <div className={`grid gap-4 ${config.layout.columns === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>{config.layout.order.map(id => config.elements.find(e => e.id === id)).filter(Boolean).map(element => { const e = element as StudioElement; const f = fieldMap.get(e.field); if (!f || !e.visible) return null; const vals = e.kind === 'chart' ? fieldValues(e.field) : []; const counts = vals.map(v => ({ v, n: activeRows.filter(r => String(r[e.field] ?? '') === v).length })); return <article key={e.id} className={`canvas-card ${e.kind === 'chart' ? 'min-h-[280px]' : ''}`}><div className="flex items-start justify-between gap-2"><div className="flex items-center gap-2"><GripVertical className="w-4 h-4 text-[#c7aeb3]" /><div><h3 className="font-bold">{ar ? e.titleAr : e.titleEn}</h3><p className="text-[11px] text-[#888]">{e.kind === 'card' ? e.aggregation : `${e.chartType} · ${f.type}`}</p></div></div><button className="icon-btn" onClick={() => update({ elements: config.elements.filter(x => x.id !== e.id), layout: { ...config.layout, order: config.layout.order.filter(x => x !== e.id) } })}><X className="w-4 h-4" /></button></div>{e.kind === 'card' ? <div className="metric">{aggregate(activeRows, f, e.aggregation).toLocaleString()}</div> : <div className="chart-preview">{counts.slice(0, 8).map(c => <div className="bar-line" key={c.v}><span title={c.v}>{c.v}</span><div><i style={{ width: `${Math.max(4, (c.n / Math.max(1, activeRows.length)) * 100)}%` }} /></div><b>{c.n}</b></div>)}</div>}<div className="element-controls"><select value={e.aggregation} onChange={ev => update({ elements: config.elements.map(x => x.id === e.id ? { ...x, aggregation: ev.target.value as StudioAggregation } : x) })}><option value="count">Count</option><option value="unique">Unique count</option><option value="sum">Sum</option><option value="average">Average</option><option value="min">Minimum</option><option value="max">Maximum</option></select>{e.kind === 'chart' && <select value={e.chartType} onChange={ev => update({ elements: config.elements.map(x => x.id === e.id ? { ...x, chartType: ev.target.value as StudioChartType } : x) })}><option value="bar">Bar</option><option value="donut">Donut</option><option value="line">Line</option></select>}</div></article>; })}</div>}
          <div className="studio-panel"><div className="flex items-center gap-2 mb-3"><Filter className="w-4 h-4 text-[#7D1828]" /><h3 className="font-bold">{t('Cross-filters','الفلاتر التفاعلية')}</h3><button className="text-xs text-[#7D1828] ms-auto" onClick={() => update({ filters: {} })}>{t('Clear all','مسح الكل')}</button></div><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{fields.filter(f => f.type === 'text' || f.type === 'boolean').slice(0, 6).map(f => <label key={f.key} className="text-xs font-semibold">{label(f, ar)}<select className="studio-input mt-1" value={config.filters[f.key] || ''} onChange={e => update({ filters: { ...config.filters, [f.key]: e.target.value } })}><option value="">{t('All values','كل القيم')}</option>{fieldValues(f.key).map(v => <option value={v} key={v}>{v}</option>)}</select></label>)}</div></div>
        </section>
      </div>
    </main>
  </div>;
}
