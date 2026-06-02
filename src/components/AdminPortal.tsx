import React, { useState } from 'react';
import { Calendar as CalendarIcon, ClipboardList, CheckCircle2, RotateCcw, UserCheck, AlertCircle, Plus, FileText, Check, X, ShieldAlert, Filter, Send, CircleAlert, Database } from 'lucide-react';
import { WorkOrder, Engineer, Client, TechnicalReport, MaintenanceType } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface AdminPortalProps {
  engineers: Engineer[];
  clients: Client[];
  workOrders: WorkOrder[];
  reports: TechnicalReport[];
  onAddWorkOrder: (wo: WorkOrder) => void;
  onUpdateWorkOrderStatus: (woId: string, status: any) => void;
  onSubmitTechnicalReport: (report: TechnicalReport) => void;
  onValidateReport: (woId: string, state: 'aprobado' | 'rechazado', notes: string) => void;
  onImportData: (newOrders: WorkOrder[], newReports: TechnicalReport[]) => void;
}

export default function AdminPortal({
  engineers,
  clients,
  workOrders,
  reports,
  onAddWorkOrder,
  onUpdateWorkOrderStatus,
  onValidateReport,
  onImportData
}: AdminPortalProps) {
  const [activeSubTab, setActiveSubTab] = useState<'scheduler' | 'auditor' | 'ordersList'>('scheduler');
  const [selectedDay, setSelectedDay] = useState<number>(2); // Default to March 2nd, 2026
  
  // Create New WO States
  const [isCreatingWO, setIsCreatingWO] = useState(false);
  const [newWOClient, setNewWOClient] = useState(clients[0]?.id || '');
  const [newWOEngineer, setNewWOEngineer] = useState(engineers[0]?.id || '');
  const [newWOType, setNewWOType] = useState<MaintenanceType>('Preventivo');
  const [newWOEquipment, setNewWOEquipment] = useState('');
  const [newWONotes, setNewWONotes] = useState('');
  const [newWODate, setNewWODate] = useState('2026-03-02');

  // CSV Import states
  const [isImporterOpen, setIsImporterOpen] = useState(false);
  const [csvFileName, setCsvFileName] = useState('');
  const [parsedOrders, setParsedOrders] = useState<WorkOrder[]>([]);
  const [parsedReports, setParsedReports] = useState<TechnicalReport[]>([]);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [detectedFormatType, setDetectedFormatType] = useState<'planificacion' | 'reportes' | null>(null);
  const [dragActive, setDragActive] = useState(false);

  // Reconciliation States
  const [selectedAuditWOId, setSelectedAuditWOId] = useState<string | null>(null);
  const [validationNotes, setValidationNotes] = useState('');
  const [isRechazando, setIsRechazando] = useState(false);
  const [auditorStyle, setAuditorStyle] = useState<'excelTabs' | 'auditDesk'>('excelTabs');
  const [selectedEngTab, setSelectedEngTab] = useState<string>('ENG-001');

  // Search/Filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('todos');

  // Dynamic helper matching logic for engineers
  const matchEngineer = (nameStr: string): string => {
    if (!nameStr) return 'ENG-001';
    const lower = nameStr.toLowerCase();
    
    if (lower.includes('eduardo') || lower.includes('rivas')) return 'ENG-001';
    if (lower.includes('sixto') || lower.includes('ortega')) return 'ENG-002';
    if (lower.includes('andrés') || lower.includes('andres') || lower.includes('castro')) return 'ENG-003';
    if (lower.includes('francisco') || lower.includes('lopez') || lower.includes('lópez')) return 'ENG-004';
    if (lower.includes('daniel') || lower.includes('ortiz')) return 'ENG-005';
    
    // Attempt approximate matching
    const matched = engineers.find(e => {
      const eName = e.name.toLowerCase();
      return eName.includes(lower) || lower.includes(eName);
    });
    if (matched) return matched.id;
    return 'ENG-001'; // Default
  };

  // Dynamic helper matching logic for clients
  const matchClient = (nameStr: string): string => {
    if (!nameStr) return 'CLI-101';
    const lower = nameStr.toLowerCase();
    
    const matched = clients.find(c => {
      const cName = c.name.toLowerCase();
      return cName.includes(lower) || lower.includes(cName);
    });
    if (matched) return matched.id;
    
    if (lower.includes('arcos')) return 'CLI-101';
    if (lower.includes('ángeles') || lower.includes('angeles')) return 'CLI-102';
    if (lower.includes('indumetal') || lower.includes('vallejo')) return 'CLI-103';
    if (lower.includes('titanium') || lower.includes('santa fe')) return 'CLI-104';
    if (lower.includes('dhl') || lower.includes('naucalpan')) return 'CLI-105';
    
    return 'CLI-101'; // Fallback
  };

  // Date normalizer
  const normalizeDate = (dateStr: string): string => {
    if (!dateStr) return '2026-03-02';
    const trimmed = dateStr.trim();
    
    // Strict ISO check YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    
    // Slash formatted DD/MM/YYYY
    if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}$/.test(trimmed)) {
      const parts = trimmed.split(/[\/\-]/);
      const d = parts[0].padStart(2, '0');
      const m = parts[1].padStart(2, '0');
      const y = parts[2];
      return `${y}-${m}-${d}`;
    }

    // Only Day Number Check
    if (/^\d{1,2}$/.test(trimmed)) {
      return `2026-03-${trimmed.padStart(2, '0')}`;
    }
    
    return trimmed;
  };

  // Light standard CSV Parser supporting commas, semicolons and Quotes
  const parseCSV = (text: string) => {
    const lines = text.split(/\r?\n/);
    if (lines.length === 0) return [];
    
    // Analyze headers (row 0)
    const headers = lines[0].split(/[,;\t]/).map(h => h.trim().replace(/^["']|["']$/g, ''));
    
    const result: Record<string, string>[] = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      const values: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let c = 0; c < line.length; c++) {
        const char = line[c];
        if (char === '"' || char === "'") {
          inQuotes = !inQuotes;
        } else if ((char === ',' || char === ';' || char === '\t') && !inQuotes) {
          values.push(current.trim().replace(/^["']|["']$/g, ''));
          current = '';
        } else {
          current += char;
        }
      }
      values.push(current.trim().replace(/^["']|["']$/g, ''));
      
      if (values.length > 0 && values.some(v => v !== '')) {
        const row: Record<string, string> = {};
        headers.forEach((header, index) => {
          row[header] = values[index] || '';
        });
        result.push(row);
      }
    }
    return result;
  };

  const handleParseAndAnalyze = (text: string, filename: string) => {
    try {
      const rows = parseCSV(text);
      if (rows.length === 0) {
        setImportFeedback('El archivo CSV está vacío o sus cabeceras no se pudieron procesar.');
        return;
      }
      
      const referenceKeys = Object.keys(rows[0]).map(k => k.toLowerCase());
      
      // Mapeado a los dos esquemas
      const isReportesFormat = referenceKeys.includes('reportes') || referenceKeys.includes('reporte entregado') || referenceKeys.includes('comentarios') || referenceKeys.includes('semana') || referenceKeys.includes('equipo/tarea');
      
      const newOrders: WorkOrder[] = [];
      const newReports: TechnicalReport[] = [];
      
      if (isReportesFormat) {
        setDetectedFormatType('reportes');
        
        rows.forEach((row, idx) => {
          const rawCliente = row['Cliente'] || row['cliente'] || row['Hospital'] || '';
          const rawReporteCode = row['Reportes'] || row['reportes'] || row['Reporte'] || row['Folio'] || `REP-CSV-${idx + 301}`;
          const rawEquipo = row['Equipo/Tarea'] || row['equipo/tarea'] || row['Equipo'] || row['equipo'] || row['Tarea'] || 'FDR Smart';
          const rawFecha = row['Fecha'] || row['fecha'] || row['Date'] || '2026-03-02';
          const rawEntregado = (row['Reporte Entregado'] || row['reporte entregado'] || row['Entregado'] || 'NO').trim().toUpperCase();
          const rawComentarios = row['Comentarios'] || row['comentarios'] || row['Comentario'] || row['Observaciones'] || '';
          const rawTecnico = row['Técnico asignado'] || row['tecnico'] || row['Ingeniero'] || '';

          const isSI = rawEntregado === 'SI' || rawEntregado === 'SÍ' || rawEntregado === 'YES' || rawEntregado === 'TRUE' || rawEntregado === 'COMPLETADO';
          
          const woId = `WO-2026-C${210 + idx}`;
          const engId = matchEngineer(rawTecnico || rawComentarios || rawEquipo);
          const clientId = matchClient(rawCliente);
          const formattedDate = normalizeDate(rawFecha);

          const wo: WorkOrder = {
            id: woId,
            clientId,
            engineerId: engId,
            plannedDate: formattedDate,
            type: rawEquipo.toLowerCase().includes('instalaci') ? 'Instalación' : rawEquipo.toLowerCase().includes('calibr') ? 'Calibración' : rawEquipo.toLowerCase().includes('corr') ? 'Correctivo' : 'Preventivo',
            status: isSI ? 'Conciliado' : 'Pendiente',
            equipmentName: rawEquipo,
            notes: `Mantenimiento histórico importado. Comentarios cargados: ${rawComentarios}`
          };
          newOrders.push(wo);

          if (isSI) {
            const eng = engineers.find(e => e.id === engId);
            const rep: TechnicalReport = {
              id: rawReporteCode,
              workOrderId: woId,
              executionDate: formattedDate,
              hoursSpent: 3.5,
              technicalFindings: `Mantenimiento preventivo de equipo ${rawEquipo} concluido para ${rawCliente}. Estabilidad de presiones nominales del sistema constatado.`,
              actionsTaken: rawComentarios || 'Acondicionamiento de filtros de polímero y soplado del tablero de control.',
              materialsUsed: [
                { item: 'Insumos de calibración y limpieza', qty: 1 }
              ],
              nextRecommendations: 'Siguiente monitoreo rutinario recomendado para el siguiente semestre.',
              technicianSignature: eng?.name || 'Ingeniero de Soporte',
              clientSignatureName: 'Firma y Sello Autorizado',
              validationState: 'aprobado',
              validationNotes: 'Importación de CSV por lotes.',
              validatedAt: formattedDate
            };
            newReports.push(rep);
          }
        });
        
        setParsedOrders(newOrders);
        setParsedReports(newReports);
        setImportFeedback(`Análisis exitoso: Formato "Reportes Ingenieros (Historial)" reconocido. Encontramos ${newOrders.length} registros y ${newReports.length} reportes cerrados ("SI") listos para mapear.`);
      } else {
        setDetectedFormatType('planificacion');
        
        rows.forEach((row, idx) => {
          const rawCliente = row['Cliente'] || row['cliente'] || row['Hospital'] || '';
          const rawEquipo = row['Equipo'] || row['equipo'] || row['Activo'] || 'Equipo Clínico';
          const rawTecnico = row['Técnico asignado'] || row['tecnico asignado'] || row['Tecnico'] || row['técnico'] || '';
          const rawFecha = row['Fecha'] || row['fecha'] || row['Día'] || row['dia'] || '2026-03-02';
          const rawHora = row['Hora de entrada'] || row['hora de entrada'] || row['Hora'] || '09:00 AM';

          const woId = `WO-2026-P${110 + idx}`;
          const engId = matchEngineer(rawTecnico);
          const clientId = matchClient(rawCliente);
          const formattedDate = normalizeDate(rawFecha);

          const wo: WorkOrder = {
            id: woId,
            clientId,
            engineerId: engId,
            plannedDate: formattedDate,
            type: rawEquipo.toLowerCase().includes('instalaci') ? 'Instalación' : rawEquipo.toLowerCase().includes('calibr') ? 'Calibración' : rawEquipo.toLowerCase().includes('corr') ? 'Correctivo' : 'Preventivo',
            status: 'Pendiente',
            equipmentName: rawEquipo,
            notes: `Mantenimiento programado en horario ${rawHora}.`
          };
          newOrders.push(wo);
        });

        setParsedOrders(newOrders);
        setParsedReports([]);
        setImportFeedback(`Análisis exitoso: Formato "Planificación (Calendario)" reconocido. Encontramos ${newOrders.length} agendas planificadas listas para registrar.`);
      }
      setCsvFileName(filename);
    } catch (error: any) {
      setImportFeedback(`Error al procesar el archivo CSV: ${error?.message || error}`);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        handleParseAndAnalyze(text, file.name);
      };
      reader.readAsText(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        handleParseAndAnalyze(text, file.name);
      };
      reader.readAsText(file);
    }
  };

  const handleLoadSamplePlanificacion = () => {
    const csv = `Cliente,Hora de entrada,Equipo,Técnico asignado,Fecha
Hospital General Ángeles,09:00 AM,FDR Smart RX,Sixto Ortega,2026-03-12
Corporativo Arcos,11:30 AM,Chiller York 355,Andrés Castro,2026-03-12
Fábrica Indumetal S.A.,02:15 PM,Prensa Hidráulica 500,Francisco López,2026-03-15
Torre Titanium,08:45 AM,VRF Confort York,Eduardo Rivas,2026-03-18
Centro Logístico DHL Express,10:30 AM,UPS Emerson 80KVA,Andrés Castro,2026-03-24`;
    handleParseAndAnalyze(csv, 'planificacion_marzo_demo.csv');
  };

  const handleLoadSampleReportes = () => {
    const csv = `Cliente,Reportes,Equipo/Tarea,Fecha,Mes,Semana,Reporte Entregado,Comentarios,Técnico asignado
Corporativo Arcos,REP-CSV-050,Chiller York 355,2026-03-05,Marzo,Semana 10,SI,Control de presiones r410a estable. Limpieza completada.,Eduardo Rivas
Hospital General Ángeles,REP-CSV-051,FDR Smart RX,2026-03-08,Marzo,Semana 10,NO,Cancelado a medio diagnóstico por cirugía urgente.,Sixto Ortega
Fábrica Indumetal S.A.,REP-CSV-052,Prensa Hidráulica 500,2026-03-10,Marzo,Semana 10,SI,Fuga reparada. Empaques ajustados y sellado RTV aplicado.,Francisco López
Torre Titanium,REP-CSV-053,CCTV Bosch 48 Cams,2026-03-15,Marzo,Semana 11,SI,Limpieza óptica de domos exteriores y calibración de feeds.,Andrés Castro`;
    handleParseAndAnalyze(csv, 'reportes_historicos_demo.csv');
  };

  const handleCommitImport = () => {
    if (parsedOrders.length === 0) return;
    onImportData(parsedOrders, parsedReports);
    // Reset Importer
    setParsedOrders([]);
    setParsedReports([]);
    setImportFeedback(null);
    setCsvFileName('');
    setIsImporterOpen(false);
  };

  // Metrics computing
  const totalPlanned = workOrders.length;
  const pendingValidation = workOrders.filter(wo => wo.status === 'Reportado').length;
  const completedConciliado = workOrders.filter(wo => wo.status === 'Conciliado').length;
  const activeFieldCount = engineers.filter(e => e.availability === 'En Campo').length;

  const handleCreateWO = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWOEquipment) return;

    const newWO: WorkOrder = {
      id: `WO-2026-0${workOrders.length + 100}`,
      clientId: newWOClient,
      engineerId: newWOEngineer,
      plannedDate: newWODate,
      type: newWOType,
      status: 'Pendiente',
      equipmentName: newWOEquipment,
      notes: newWONotes
    };

    onAddWorkOrder(newWO);
    setIsCreatingWO(false);
    // Reset form
    setNewWOEquipment('');
    setNewWONotes('');
  };

  // Marzo 2026 starts on a Sunday. With standard columns: Lunes, Martes... Domingo:
  // We insert 6 blank placeholders to slide day 1 into Sunday (column 7).
  const daysInMarch = 31;
  const renderCalendarDays = () => {
    const calendarDays = [];
    
    // Add 6 placeholders for previous month's days of week (Lunes through Sábado)
    for (let p = 1; p <= 6; p++) {
      calendarDays.push(
        <div
          key={`blank-${p}`}
          className="min-h-[100px] p-2 border border-slate-100 rounded-lg bg-slate-50/50 flex flex-col justify-between opacity-40 text-slate-300"
        >
          <span className="font-mono text-2xs font-semibold">{22 + p}</span>
          <span className="text-4xs text-center font-mono select-none">Feb</span>
        </div>
      );
    }

    for (let day = 1; day <= daysInMarch; day++) {
      const dateStr = `2026-03-${day.toString().padStart(2, '0')}`;
      const dayOrders = workOrders.filter(wo => wo.plannedDate === dateStr);
      const isSelected = selectedDay === day;

      calendarDays.push(
        <button
          key={day}
          id={`cal-day-${day}`}
          onClick={() => {
            setSelectedDay(day);
            setNewWODate(dateStr);
            setIsCreatingWO(true); // Fluid UX: open assignment drawer instantly on day click
          }}
          className={`min-h-[105px] p-2 border rounded-lg text-left transition-all flex flex-col justify-between cursor-pointer ${
            isSelected 
              ? 'bg-slate-900 border-slate-950 ring-2 ring-indigo-500 shadow-md text-white' 
              : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
          }`}
        >
          <div className="flex justify-between items-center w-full">
            <span className="font-mono text-xs font-black">{day}</span>
            {dayOrders.length > 0 && (
              <span className="bg-indigo-100 text-indigo-805 font-bold text-[8px] px-1 rounded-full">
                {dayOrders.length}
              </span>
            )}
          </div>
          <div className="space-y-1 w-full mt-1.5 flex-1 overflow-y-auto">
            {dayOrders.map(wo => {
              const eng = engineers.find(e => e.id === wo.engineerId);
              const client = clients.find(c => c.id === wo.clientId);
              const isConciliated = wo.status === 'Conciliado';
              
              const badgeBg = isSelected
                ? 'bg-white/10 text-slate-100 border border-white/20'
                : isConciliated
                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-150'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-150';

              return (
                <div 
                  key={wo.id} 
                  className={`text-[9.5px] leading-tight p-1.5 rounded border mb-1 truncate text-left transition-colors font-medium leading-normal ${badgeBg}`}
                  title={`${client?.name || ''} - ${wo.equipmentName} (${eng?.name || ''})`}
                >
                  <p className="font-black truncate text-slate-900 leading-none mb-0.5">{client?.name.split(' ')[0]}</p>
                  <p className="truncate text-slate-700 text-[8.5px] font-normal">{wo.equipmentName}</p>
                  <p className="truncate text-indigo-900 text-[7.5px] font-bold mt-0.5 flex items-center gap-0.5">
                    👤 {eng?.name.replace('Ing. ', '').split(' ')[0]}
                  </p>
                </div>
              );
            })}
          </div>
        </button>
      );
    }
    return calendarDays;
  };

  // Filtered orders for the lists
  const filteredOrders = workOrders.filter(wo => {
    const client = clients.find(c => c.id === wo.clientId);
    const eng = engineers.find(e => e.id === wo.engineerId);
    
    const matchesSearch = 
      wo.equipmentName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      eng?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      wo.id.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'todos' || wo.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-8" id="admin-portal-root">
      {/* KPI Overview Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1 */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-2xs font-bold text-slate-400 uppercase tracking-wider">Total Agendados</span>
            <h3 className="text-2xl font-bold text-slate-800 mt-1">{totalPlanned}</h3>
            <p className="text-3xs text-slate-500 mt-1">Órdenes planificadas totales</p>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-lg">
            <CalendarIcon className="w-5 h-5" />
          </div>
        </div>
        
        {/* Metric 2 */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-2xs font-bold text-slate-400 uppercase tracking-wider">Por Conciliar</span>
            <h3 className="text-2xl font-bold text-amber-600 mt-1">{pendingValidation}</h3>
            <p className="text-3xs text-amber-600 font-semibold mt-1 animate-pulse">Reportes subidos esperando auditoría</p>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-lg">
            <ClipboardList className="w-5 h-5" />
          </div>
        </div>

        {/* Metric 3 */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-2xs font-bold text-slate-400 uppercase tracking-wider">Conciliados (Saldados)</span>
            <h3 className="text-2xl font-bold text-emerald-600 mt-1">{completedConciliado}</h3>
            <p className="text-3xs text-emerald-600 font-semibold mt-1">Verificados al 100% vs Excel</p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Metric 4 */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-2xs font-bold text-slate-400 uppercase tracking-wider">Ingenieros Activos</span>
            <h3 className="text-2xl font-bold text-sky-600 mt-1">{activeFieldCount}/{engineers.length}</h3>
            <p className="text-3xs text-slate-500 mt-1">Efectivo técnico operando en campo</p>
          </div>
          <div className="p-3 bg-sky-50 text-sky-600 rounded-lg">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Sub Navigation */}
      <div className="flex border-b border-slate-200 items-center justify-between">
        <div className="flex gap-4">
          {[
            { id: 'scheduler', label: 'Calendario y Planificador', icon: CalendarIcon },
            { id: 'auditor', label: 'Conciliación de Reportes', count: pendingValidation, icon: ClipboardList },
            { id: 'ordersList', label: 'Bitácora General', icon: ClipboardList }
          ].map(sb => {
            const Icon = sb.icon;
            const isActive = activeSubTab === sb.id;
            return (
              <button
                key={sb.id}
                id={`btn-admin-subtab-${sb.id}`}
                onClick={() => setActiveSubTab(sb.id as any)}
                className={`flex items-center gap-2 pb-3 text-xs font-bold relative transition-colors ${
                  isActive ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{sb.label}</span>
                {sb.count !== undefined && sb.count > 0 && (
                  <span className="bg-amber-500 text-white font-bold text-4xs leading-none px-1.5 py-0.5 rounded-full">
                    {sb.count}
                  </span>
                )}
                {isActive && (
                  <motion.div 
                    layoutId="adminSubTabBorder"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600"
                  />
                )}
              </button>
            );
          })}
        </div>

        {activeSubTab === 'scheduler' && (
          <div className="flex gap-2 mb-2">
            <button
              type="button"
              id="btn-toggle-importer"
              onClick={() => setIsImporterOpen(!isImporterOpen)}
              className={`font-semibold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all shadow-xs cursor-pointer ${
                isImporterOpen 
                  ? 'bg-amber-600 hover:bg-amber-700 text-white' 
                  : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>{isImporterOpen ? 'Ocultar Ingestor CSV' : '📥 Alimentar Historial (CSV)'}</span>
            </button>
            <button
              id="btn-create-order"
              onClick={() => setIsCreatingWO(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Asignar Mantenimiento</span>
            </button>
          </div>
        )}
      </div>

      {/* Content Rendering Block */}
      <div className="min-h-[400px]">
        {/* Tab A: Scheduler */}
        {activeSubTab === 'scheduler' && (
          <div className="space-y-4">
            {/* Collapsible Importer Panel */}
            {isImporterOpen && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4" id="csv-import-panel">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h5 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                      📥 Ingestor de Histórico y Planificación CSV
                    </h5>
                    <p className="text-3xs text-slate-500 mt-0.5 font-medium">Sube tus archivos CSV de origen para alimentar el sistema. Soporta formato Planificación y Reportes Cruzados.</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      id="btn-demo-planificacion"
                      onClick={handleLoadSamplePlanificacion}
                      className="bg-indigo-50 hover:bg-indigo-150 text-indigo-700 text-[10px] font-bold px-2.5 py-1.5 rounded-lg border border-indigo-200 transition-colors cursor-pointer"
                    >
                      🧪 Demo Planificación
                    </button>
                    <button
                      type="button"
                      id="btn-demo-reportes"
                      onClick={handleLoadSampleReportes}
                      className="bg-emerald-50 hover:bg-emerald-150 text-emerald-700 text-[10px] font-bold px-2.5 py-1.5 rounded-lg border border-emerald-250 transition-colors cursor-pointer"
                    >
                      🧪 Demo Reportes
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  {/* Dropzone field (Col-5) */}
                  <div className="md:col-span-5 space-y-2">
                    <div
                      onDragEnter={handleDrag}
                      onDragLeave={handleDrag}
                      onDragOver={handleDrag}
                      onDrop={handleDrop}
                      className={`h-40 border-2 border-dashed rounded-xl flex flex-col items-center justify-center p-4 transition-all text-center relative ${
                        dragActive 
                          ? 'border-indigo-500 bg-indigo-50/50 scale-[1.01]' 
                          : 'border-slate-200 bg-slate-50 hover:bg-slate-100/50'
                      }`}
                    >
                      <input 
                        type="file" 
                        id="csv-file-input"
                        accept=".csv"
                        onChange={handleFileChange}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                      <div className="space-y-2 pointer-events-none">
                        <div className="mx-auto w-10 h-10 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center">
                          <Database className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-2xs font-extrabold text-slate-700">Arrastra tu archivo CSV aquí</p>
                          <p className="text-3xs text-slate-400 mt-1">O haz clic para seleccionar desde tu disco duro</p>
                        </div>
                        <span className="inline-block bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[8px] font-mono font-bold text-slate-500">
                          Soporta: UTF-8, Comas, Semicolones
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Parse Results Preview & Summary (Col-7) */}
                  <div className="md:col-span-7 bg-slate-50/60 rounded-xl border border-slate-150 p-4 space-y-3 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
                        <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                        <h6 className="font-bold text-2xs text-slate-700 uppercase tracking-wide">Estado de Interpretación</h6>
                      </div>

                      <div className="mt-2.5 text-3xs space-y-2.5 leading-normal">
                        {csvFileName ? (
                          <div>
                            <p className="font-bold text-indigo-950 flex items-center gap-1.5">
                              📄 Archivo: <span className="bg-white border border-slate-200 px-2 py-0.5 rounded text-xs font-serif font-semibold">{csvFileName}</span>
                            </p>
                            {detectedFormatType && (
                              <p className="mt-1.5 font-semibold">
                                Esquema Identificado: {' '}
                                <span className={`px-2 py-0.5 rounded font-extrabold text-[9px] uppercase ${
                                  detectedFormatType === 'reportes' ? 'bg-emerald-100 text-emerald-800 border border-emerald-250' : 'bg-indigo-100 text-indigo-800 border border-indigo-250'
                                }`}>
                                  {detectedFormatType === 'reportes' ? 'Reportes Históricos por Ingeniero' : 'Planificación Mensual (Calendario)'}
                                </span>
                              </p>
                            )}
                            <p className="text-slate-600 mt-1 italic font-semibold">"{importFeedback}"</p>
                          </div>
                        ) : (
                          <div className="text-slate-400 py-6 text-center italic font-semibold">
                            Sin datos cargados. Carga un archivo CSV o selecciona cualquiera de nuestros dos accesos demo rápidos para simular la importación en tiempo real.
                          </div>
                        )}
                      </div>
                    </div>

                    {parsedOrders.length > 0 && (
                      <div className="border-t border-slate-150 pt-3 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="text-2xs font-bold text-slate-650">
                            Previsualizar: <strong className="text-slate-900 bg-white px-2 py-0.5 rounded border font-mono">{parsedOrders.length} registros</strong>
                          </span>
                        </div>
                        <button
                          type="button"
                          id="btn-commit-csv"
                          onClick={handleCommitImport}
                          className="bg-slate-950 hover:bg-slate-900 text-white font-extrabold text-2xs px-4 py-2 rounded-lg transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer shadow-xs flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Confirmar e Integrar en Sistema</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Previsualización en mini-tabla opcional si hay datos parsedOrders */}
                {parsedOrders.length > 0 && (
                  <div className="border border-slate-150 rounded-xl overflow-hidden text-3xs max-h-48 overflow-y-auto">
                    <table className="w-full text-left font-sans">
                      <thead className="bg-slate-100 border-b border-slate-200 text-slate-500 font-extrabold sticky top-0 uppercase">
                        <tr>
                          <th className="p-2">Ubicación Cliente</th>
                          <th className="p-2">Equipo / Activo</th>
                          <th className="p-2">Técnico Mapeado</th>
                          <th className="p-2">Fecha Normalizada</th>
                          {detectedFormatType === 'reportes' && <th className="p-2">Reporte Entregado (Estado)</th>}
                          <th className="p-2">Observaciones / Tipo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-semibold text-slate-650 bg-white">
                        {parsedOrders.map((wo, i) => {
                          const cli = clients.find(c => c.id === wo.clientId);
                          const eng = engineers.find(e => e.id === wo.engineerId);
                          const repMatched = parsedReports.find(r => r.workOrderId === wo.id);
                          
                          return (
                            <tr key={i} className="hover:bg-slate-50/50">
                              <td className="p-2 font-bold text-slate-800">{cli?.name || 'Cliente Nuevo'}</td>
                              <td className="p-2 font-mono text-slate-900">{wo.equipmentName}</td>
                              <td className="p-2 text-indigo-900 font-bold">👤 {eng?.name.replace('Ing. ', '') || 'Por Asignar'}</td>
                              <td className="p-2 font-mono">{wo.plannedDate}</td>
                              {detectedFormatType === 'reportes' && (
                                <td className="p-2">
                                  <span className={`px-1.5 py-0.2 rounded font-extrabold uppercase text-[8px] ${
                                    repMatched ? 'bg-emerald-50 text-emerald-800 border border-emerald-150' : 'bg-amber-50 text-amber-800 border border-amber-150'
                                  }`}>
                                    {repMatched ? 'SÍ (Entregado)' : 'NO (Pendiente)'}
                                  </span>
                                </td>
                              )}
                              <td className="p-2 truncate max-w-[150px] font-sans font-medium text-slate-500">{wo.notes}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between bg-indigo-50 border border-indigo-100 p-4 rounded-xl">
              <div className="flex items-center gap-2">
                <CalendarIcon className="w-5 h-5 text-indigo-600" />
                <div>
                  <h4 className="font-bold text-sm text-slate-800">Cronograma Mensual - Marzo 2026</h4>
                  <p className="text-3xs text-slate-500 mt-0.5">Haz clic sobre un día del calendario para seleccionarlo y programar agendas directas.</p>
                </div>
              </div>
              <p className="text-xs font-mono font-bold text-indigo-700 bg-white border border-indigo-200 px-3 py-1 rounded-md">
                Día seleccionado para el formulario: Marzo {selectedDay}, 2026
              </p>
            </div>

            {/* Calendar grid */}
            <div className="grid grid-cols-1 sm:grid-cols-4 md:grid-cols-7 gap-2">
              {['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map(dayName => (
                <div key={dayName} className="text-center font-bold text-3xs text-slate-400 uppercase py-1 border-b border-slate-100">
                  {dayName}
                </div>
              ))}
              {renderCalendarDays()}
            </div>
          </div>
        )}

        {/* Tab B: Auditor Room (Multi-view spreadsheet reconciliation and core audit) */}
        {activeSubTab === 'auditor' && (
          <div className="space-y-6" id="auditor-reconciliation-room">
            
            {/* View Selector & Header */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-2xs">
              <div>
                <h4 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-emerald-600" />
                  Módulo de Conciliación y Auditoría Cruzada
                </h4>
                <p className="text-3xs text-slate-500 mt-0.5">Concilia los informes recibidos desde campo con el libro maestro "REPORTES INGENIEROS 2626.xlsm".</p>
              </div>

              {/* Toggle layout styles */}
              <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
                <button
                  id="btn-auditor-style-excel"
                  onClick={() => setAuditorStyle('excelTabs')}
                  className={`px-3 py-1.5 text-3xs font-bold rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                    auditorStyle === 'excelTabs'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>Festañas de Ingenieros (Excel)</span>
                </button>
                <button
                  id="btn-auditor-style-desk"
                  onClick={() => {
                    setAuditorStyle('auditDesk');
                    // Pick the first reported order to review if none selected
                    const firstReported = workOrders.find(wo => wo.status === 'Reportado');
                    if (firstReported) setSelectedAuditWOId(firstReported.id);
                  }}
                  className={`px-3 py-1.5 text-3xs font-bold rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
                    auditorStyle === 'auditDesk'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Mesa de Auditoría Lado-a-Lado</span>
                </button>
              </div>
            </div>

            {/* Sub-view A: EXCEL SPREADSHEET EMULATOR */}
            {auditorStyle === 'excelTabs' && (
              <div className="space-y-4" id="excel-tabs-view">
                
                {/* Excel Workbook Header simulation */}
                <div className="bg-emerald-800 text-white px-4 py-2.5 rounded-t-xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="bg-white/10 p-1.5 rounded text-emerald-300">
                      <Database className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-2xs font-extrabold tracking-tight">REPORTES INGENIEROS 2626.xlsm</p>
                      <p className="text-4xs text-emerald-250 font-medium">Libro de Hojas Conciliadas de Mantenimiento Preventivo / Correctivo 2026</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-4xs font-mono text-emerald-200">
                    <span className="bg-emerald-900 px-2 py-1 rounded">Macros: Habilitados</span>
                    <span className="bg-emerald-950 px-2 py-1 rounded font-bold text-white">Auto-calcular: Activo</span>
                  </div>
                </div>

                {/* Simulated Sheet tabs bar */}
                <div className="bg-slate-150 border-x border-b border-slate-200 flex items-end px-2 overflow-x-auto gap-0.5 pt-1">
                  {engineers.map(e => {
                    const isSelected = selectedEngTab === e.id;
                    const engOrders = workOrders.filter(wo => wo.engineerId === e.id);
                    const engPendingReports = engOrders.filter(wo => wo.status === 'Reportado').length;

                    return (
                      <button
                        key={e.id}
                        id={`excel-sheet-tab-${e.id}`}
                        onClick={() => setSelectedEngTab(e.id)}
                        className={`px-4 py-2 text-3xs font-bold relative shrink-0 transition-all flex items-center gap-1.5 rounded-t border-t border-x cursor-pointer ${
                          isSelected
                            ? 'bg-white border-slate-300 text-emerald-700 font-extrabold shadow-xs -mb-[1px] z-10'
                            : 'bg-slate-200/80 hover:bg-slate-100 border-transparent text-slate-600'
                        }`}
                      >
                        <span className="truncate">📋 {e.name.replace('Ing. ', '')}</span>
                        {engPendingReports > 0 && (
                          <span className="bg-amber-500 text-white text-5xs leading-none h-4 min-w-4 px-1 rounded-full flex items-center justify-center animate-bounce">
                            {engPendingReports}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  <div className="ml-auto px-4 py-1.5 text-4xs text-slate-400 font-semibold font-mono self-center">
                    Marzo 2026
                  </div>
                </div>

                {/* Table Sheet body */}
                <div className="bg-white border-x border-b border-slate-200 rounded-b-xl overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-3xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wide">
                          <th className="p-3 border-r border-slate-200 text-center w-12 text-slate-300 font-mono">Fila</th>
                          <th className="p-3 border-r border-slate-200">Cliente / Hospital</th>
                          <th className="p-3 border-r border-slate-200">Reporte Técnico</th>
                          <th className="p-3 border-r border-slate-200">Equipo / Tarea Asignada</th>
                          <th className="p-3 border-r border-slate-200">Fecha</th>
                          <th className="p-3 border-r border-slate-200 text-center w-40">Reporte Entregado (SI/NO)</th>
                          <th className="p-3">Comentarios / Observaciones de Conciliación</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-150 font-medium font-sans text-slate-700">
                        {(() => {
                          const engOrders = workOrders.filter(wo => wo.engineerId === selectedEngTab);
                          if (engOrders.length === 0) {
                            return (
                              <tr>
                                <td colSpan={7} className="p-8 text-center text-slate-400 italic">
                                  No hay órdenes de servicio agendadas para este ingeniero en las pestañas de Marzo 2026.
                                </td>
                              </tr>
                            );
                          }

                          return engOrders.map((wo, index) => {
                            const client = clients.find(c => c.id === wo.clientId);
                            const matchedReport = reports.find(rep => rep.workOrderId === wo.id);
                            const isDelivered = wo.status === 'Conciliado';
                            const isPendingApproval = wo.status === 'Reportado';

                            return (
                              <tr key={wo.id} className="hover:bg-slate-50/75 transition-colors">
                                <td className="p-2.5 border-r border-slate-150 text-center font-mono text-slate-400 bg-slate-50/50">{index + 2}</td>
                                
                                {/* Cliente */}
                                <td className="p-2.5 border-r border-slate-150">
                                  <p className="font-bold text-slate-900">{client?.name}</p>
                                  <p className="text-[9px] text-slate-400 mt-0.5 truncate max-w-[180px]">{client?.address}</p>
                                </td>

                                {/* Reportes Code */}
                                <td className="p-2.5 border-r border-slate-150 font-mono font-bold">
                                  {matchedReport ? (
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-emerald-700 font-extrabold bg-emerald-50 border border-emerald-100 px-1.5 py-0.5 rounded text-[10px]">
                                        {matchedReport.id}
                                      </span>
                                    </div>
                                  ) : (
                                    <span className="text-slate-400 text-4xs italic">Falta Enviar (Técnico)</span>
                                  )}
                                </td>

                                {/* Equipo/Tarea */}
                                <td className="p-2.5 border-r border-slate-150">
                                  <p className="font-bold text-slate-800">{wo.equipmentName}</p>
                                  <span className={`text-[8.5px] mt-1 font-bold inline-block px-1.5 py-0.2 rounded uppercase ${
                                    wo.type === 'Correctivo' ? 'bg-red-50 text-red-650' : 'bg-slate-100 text-slate-600'
                                  }`}>
                                    {wo.type}
                                  </span>
                                </td>

                                {/* Fecha */}
                                <td className="p-2.5 border-r border-slate-150 font-mono font-bold text-slate-600">{wo.plannedDate}</td>

                                {/* Reporte Entregado (SI / NO Switch Toggle) */}
                                <td className="p-2.5 border-r border-slate-150 text-center">
                                  <div className="flex flex-col items-center justify-center gap-1">
                                    <div className="flex items-center gap-2">
                                      <span className={`text-[9px] font-bold ${isDelivered ? 'text-emerald-600' : 'text-slate-400'}`}>NO</span>
                                      
                                      {/* Custom Toggle switch */}
                                      <button
                                        type="button"
                                        id={`toggle-deliver-state-${wo.id}`}
                                        disabled={!matchedReport && !isDelivered}
                                        onClick={() => {
                                          if (isDelivered) {
                                            onValidateReport(wo.id, 'rechazado', 'Se cambia estatus manualmente a Reportado desde tabla.');
                                          } else {
                                            onValidateReport(wo.id, 'aprobado', 'Mapeo y flujo reportado desde Excel 2626 conciliador.');
                                          }
                                        }}
                                        className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-205 focus:outline-hidden ${
                                          isDelivered ? 'bg-emerald-600' : 'bg-slate-200'
                                        } ${!matchedReport && !isDelivered ? 'opacity-40 cursor-not-allowed' : ''}`}
                                        title={!matchedReport ? "El ingeniero de soporte debe subir el reporte primero para habilitar conciliación" : "Cambiar estatus de conciliación"}
                                      >
                                        <span
                                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-205 ${
                                            isDelivered ? 'translate-x-5' : 'translate-x-0'
                                          }`}
                                        />
                                      </button>
                                      
                                      <span className={`text-[9px] font-bold ${isDelivered ? 'text-emerald-600 font-extrabold' : 'text-slate-400'}`}>SI</span>
                                    </div>

                                    {/* Status Helper */}
                                    {isDelivered && (
                                      <span className="bg-emerald-50 text-emerald-700 text-[8px] px-1.5 py-0.2 rounded font-bold uppercase border border-emerald-150">
                                        CONCILIADO OK
                                      </span>
                                    )}
                                    {isPendingApproval && (
                                      <span className="bg-amber-50 text-amber-600 text-[8px] px-1.5 py-0.2 rounded font-bold uppercase border border-amber-100 animate-pulse">
                                        PND AUDITORÍA
                                      </span>
                                    )}
                                    {!matchedReport && (
                                      <span className="text-[8px] text-slate-400 font-semibold italic">
                                        Falta Informe Campo
                                      </span>
                                    )}
                                  </div>
                                </td>

                                {/* Comentarios */}
                                <td className="p-2.5">
                                  {matchedReport ? (
                                    <div className="space-y-1">
                                      <input
                                        id={`excel-comment-input-${wo.id}`}
                                        type="text"
                                        placeholder="Agregar nota administrativa..."
                                        defaultValue={matchedReport.validationNotes || "Revisado contra bitácora Excel."}
                                        onBlur={(e) => {
                                          // Silently update notes
                                          matchedReport.validationNotes = e.target.value;
                                        }}
                                        className="w-full text-3xs p-1.5 rounded border border-slate-200 bg-white font-serif italic text-slate-600 focus:ring-1 focus:ring-emerald-500"
                                      />
                                      <p className="text-[8px] text-slate-400">Presiona fuera o pulsa Enter para guardar observaciones directas en celda.</p>
                                    </div>
                                  ) : (
                                    <p className="text-slate-400 text-4xs italic">Fila bloqueada, esperando firma de técnico...</p>
                                  )}
                                </td>
                              </tr>
                            );
                          });
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Help tip card */}
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex gap-3 text-3xs text-slate-700">
                  <span className="text-amber-600 font-bold text-xs shrink-0 font-mono">📢 TIP DE MIGRACIÓN EXCEL:</span>
                  <div className="leading-relaxed">
                    <p className="font-bold">¿Cómo conciliar reportes técnicos al Excel en un toque?</p>
                    <p className="mt-0.5">En la tabla superior, cada fila representa un reporte de mantenimiento planeado en Marzo 2026. Al recibir el reporte electrónico desde el campo por parte de <strong>Eduardo, Sixto, Andrés o Francisco</strong>, se activará el interruptor para cambiar el estado a <strong>SI</strong> (Conciliado). Esto introduce la fila automáticamente en el sistema del libro mayor oficial.</p>
                  </div>
                </div>
              </div>
            )}

            {/* Sub-view B: HIGH VISUAL SYSTEM SPLIT AUDITOR DECK */}
            {auditorStyle === 'auditDesk' && (
              <div id="split-auditor-deck-view">
                {pendingValidation === 0 ? (
                  <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-12 text-center max-w-lg mx-auto space-y-3">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto animate-bounce" />
                    <h4 className="font-bold text-slate-800">¡Bandeja de Conciliación Limpia!</h4>
                    <p className="text-xs text-slate-500">
                      Todos los reportes cargados por los ingenieros desde campo han sido conciliados exitosamente contra la agenda física del Excel. No hay auditorías pendientes.
                    </p>
                    <p className="text-3xs font-semibold text-indigo-600 bg-white border border-slate-200 mx-auto w-fit px-3 py-1 rounded-full">
                      Tip: Ve a la pestaña de "App del Ingeniero" para enviar un reporte nuevo y auditarlo aquí.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Left side list of orders pending report review */}
                    <div className="lg:col-span-4 space-y-3">
                      <h4 className="font-bold text-xs text-slate-400 uppercase tracking-tight">Reportes por Validar</h4>
                      {workOrders
                        .filter(wo => wo.status === 'Reportado')
                        .map(wo => {
                          const client = clients.find(c => c.id === wo.clientId);
                          const eng = engineers.find(e => e.id === wo.engineerId);
                          const isSelected = selectedAuditWOId === wo.id;

                          return (
                            <button
                              key={wo.id}
                              id={`audit-row-${wo.id}`}
                              onClick={() => {
                                setSelectedAuditWOId(wo.id);
                                setIsRechazando(false);
                                setValidationNotes('');
                              }}
                              className={`w-full text-left p-3.5 rounded-xl border transition-all text-xs flex gap-3 cursor-pointer ${
                                isSelected 
                                  ? 'bg-indigo-650 border-indigo-700 text-white shadow-md scale-[1.02]' 
                                  : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
                              }`}
                            >
                              <div className={`p-2 rounded-lg shrink-0 w-fit ${isSelected ? 'bg-indigo-800 text-indigo-200' : 'bg-indigo-50 text-indigo-600'}`}>
                                <FileText className="w-4 h-4" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <span className="font-mono text-3xs font-bold tracking-tight opacity-80">{wo.id}</span>
                                <p className="font-bold truncate mt-1 text-slate-900 leading-tight">{wo.equipmentName}</p>
                                <p className="text-3xs truncate mt-1 opacity-70">{client?.name}</p>
                                <div className="flex items-center gap-1.5 mt-2">
                                  <span className="text-[8px] font-bold uppercase rounded px-1.5 py-0.5 bg-red-50 text-red-600 border border-red-100 animate-pulse">
                                    PENDIENTE FIRMA ADMIN
                                  </span>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                    </div>

                    {/* Right side detailed comparison view */}
                    <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs flex flex-col justify-between">
                      {selectedAuditWOId ? (
                        (() => {
                          const selectedWO = workOrders.find(w => w.id === selectedAuditWOId);
                          const client = clients.find(c => c.id === selectedWO?.clientId);
                          const eng = engineers.find(e => e.id === selectedWO?.engineerId);
                          const matchedReport = reports.find(rep => rep.workOrderId === selectedAuditWOId);

                          if (!selectedWO || !matchedReport) return <p className="p-6 text-xs text-slate-400">Cargando reporte correspondiente...</p>;

                          return (
                            <div className="flex flex-col h-full justify-between">
                              {/* Split comparisons */}
                              <div className="p-6 space-y-6">
                                <div className="border-b border-slate-150 pb-3 flex items-center justify-between">
                                  <div>
                                    <h3 className="font-extrabold text-sm text-slate-900">Mesa de Auditoría y Conciliación Directa</h3>
                                    <p className="text-3xs text-slate-550 mt-0.5">Control cruzado de la Orden Planificada v.s. Reporte de Trabajo Entregado en Campo.</p>
                                  </div>
                                  <span className="font-mono font-bold text-xs bg-slate-100 px-3 py-1 rounded-md text-slate-700 border border-slate-200">{selectedWO.id}</span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 relative">
                                  {/* Divider vertical line to highlight side-by-side verification */}
                                  <div className="hidden sm:block absolute left-1/2 top-0 bottom-0 border-l border-dashed border-slate-200"></div>

                                  {/* Target planned WO (EXCEL SKELETON) */}
                                  <div className="space-y-4">
                                    <h4 className="text-2xs font-bold uppercase text-slate-400 tracking-wider flex items-center gap-1">
                                      <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                      1. Bloque de Planificación (Excel Master)
                                    </h4>
                                    
                                    <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs">
                                      <div>
                                        <p className="text-2xs text-slate-400">Cliente / Entidad del Lugar</p>
                                        <p className="font-bold text-slate-800 mt-0.5">{client?.name}</p>
                                        <p className="text-3xs text-slate-500 mt-0.5">{client?.address}</p>
                                      </div>
                                      <div>
                                        <p className="text-2xs text-slate-400">Ingeniero Técnico Asignado</p>
                                        <p className="font-bold text-slate-800 mt-0.5">{eng?.name}</p>
                                        <p className="text-3xs text-slate-500 mt-0.5">{eng?.specialty}</p>
                                      </div>
                                      <div>
                                        <p className="text-2xs text-slate-400">Equipo a Intervenir</p>
                                        <p className="font-semibold text-slate-700 font-mono">{selectedWO.equipmentName}</p>
                                      </div>
                                      <div>
                                        <p className="text-2xs text-slate-400">Tipo de Mantenimiento programado</p>
                                        <span className="bg-indigo-100 text-indigo-700 text-4xs font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">{selectedWO.type}</span>
                                      </div>
                                      <div>
                                        <p className="text-2xs text-slate-400">Notas de Agenda</p>
                                        <p className="text-slate-600 mt-0.5 italic text-2xs leading-relaxed font-serif">"{selectedWO.notes}"</p>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Report uploaded from field (FIELD CAPTURED) */}
                                  <div className="space-y-4">
                                    <h4 className="text-2xs font-bold uppercase text-slate-400 tracking-wider flex items-center gap-1">
                                      <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                                      2. Reporte capturado por Ingeniero
                                    </h4>

                                    <div className="space-y-3 bg-indigo-50/45 p-4 rounded-xl border border-indigo-100/50 text-xs">
                                      <div>
                                        <p className="text-2xs text-indigo-600 font-bold">Técnico que firma el cierre</p>
                                        <p className="font-bold text-slate-850 mt-0.5">{matchedReport.technicianSignature}</p>
                                      </div>
                                      <div>
                                        <p className="text-2xs text-slate-400 font-semibold">Hallazgos y Diagnóstico Técnico en Sitio</p>
                                        <p className="text-slate-700 mt-0.5 font-sans leading-relaxed text-2xs">{matchedReport.technicalFindings}</p>
                                      </div>
                                      <div>
                                        <p className="text-2xs text-slate-400 font-semibold">Acciones Ejecutadas por Soporte</p>
                                        <p className="text-slate-700 mt-0.5 font-sans leading-relaxed text-2xs">{matchedReport.actionsTaken}</p>
                                      </div>
                                      
                                      {matchedReport.materialsUsed.length > 0 && (
                                        <div>
                                          <p className="text-2xs text-slate-400 mb-1">Repuestos y Consumibles Utilizados</p>
                                          <div className="space-y-1">
                                            {matchedReport.materialsUsed.map((m, i) => (
                                              <div key={i} className="flex justify-between items-center text-3xs font-mono bg-white/70 px-2 py-0.5 rounded border border-slate-200">
                                                <span className="truncate text-slate-600 font-semibold">{m.item}</span>
                                                <span className="font-bold text-slate-800 shrink-0">x{m.qty}</span>
                                              </div>
                                            ))}
                                          </div>
                                        </div>
                                      )}

                                      <div className="pt-2 border-t border-slate-200/50 flex justify-between text-3xs text-slate-500 font-medium">
                                        <span>Horas invertidas: <span className="font-mono font-bold text-slate-850 bg-white/80 px-1.5 py-0.5 rounded border border-slate-100">{matchedReport.hoursSpent} hrs</span></span>
                                        <span>Firma de Cliente: <span className="font-bold text-emerald-600 bg-emerald-50 px-1.5 py-1 rounded inline-block">{matchedReport.clientSignatureName}</span></span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Action footer */}
                              <div className="bg-slate-50 border-t border-slate-200 p-4 md:p-6 space-y-4">
                                {isRechazando ? (
                                  <div className="space-y-3">
                                    <label className="block text-2xs font-bold text-red-650 uppercase">Motivo del rechazo técnico</label>
                                    <textarea
                                      id="report-rejection-notes"
                                      rows={2}
                                      value={validationNotes}
                                      onChange={e => setValidationNotes(e.target.value)}
                                      placeholder="Ej: El técnico no reportó las refacciones completas o falta firma del cliente Gerardo..."
                                      className="w-full text-xs p-2.5 rounded-lg border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-red-500 focus:border-red-500 bg-white"
                                    />
                                    <div className="flex gap-2 justify-end">
                                      <button
                                        type="button"
                                        id="btn-cancel-revert"
                                        onClick={() => {
                                          setIsRechazando(false);
                                          setValidationNotes('');
                                        }}
                                        className="bg-slate-200 hover:bg-slate-350 text-slate-700 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                                      >
                                        Cancelar
                                      </button>
                                      <button
                                        type="button"
                                        id="btn-confirm-revert"
                                        onClick={() => {
                                          if (!validationNotes) return;
                                          onValidateReport(selectedAuditWOId, 'rechazado', validationNotes);
                                          setSelectedAuditWOId(null);
                                          setIsRechazando(false);
                                        }}
                                        className="bg-red-600 hover:bg-red-750 text-white text-xs font-semibold px-4 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                                      >
                                        <Send className="w-3.5 h-3.5" />
                                        <span>Enviar Observaciones al Técnico</span>
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex gap-3 justify-end items-center">
                                    <button
                                      type="button"
                                      id="btn-auditor-reject"
                                      onClick={() => setIsRechazando(true)}
                                      className="bg-red-50 text-red-655 hover:bg-red-100 border border-red-200 text-xs font-bold px-4 py-2 rounded-xl transition-colors shrink-0 cursor-pointer"
                                    >
                                      Rechazar Reporte
                                    </button>
                                    <button
                                      type="button"
                                      id="btn-auditor-approve"
                                      onClick={() => {
                                        onValidateReport(selectedAuditWOId, 'aprobado', 'Mantenimiento conciliado exitosamente. Todo correcto.');
                                        setSelectedAuditWOId(null);
                                      }}
                                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-5 py-2 rounded-xl transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
                                    >
                                      <Check className="w-4 h-4" />
                                      <span>Aprobar y Conciliar Orden</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })()
                      ) : (
                        <div className="p-12 text-center text-slate-400 space-y-2 flex-1 flex flex-col justify-center items-center h-80">
                          <ShieldAlert className="w-8 h-8 text-indigo-200 animate-pulse" />
                          <p className="text-xs font-bold text-slate-700">Sin elementos seleccionados para verificar</p>
                          <p className="text-3xs text-slate-500 max-w-xs">Selecciona un folio de la barra lateral para iniciar la conciliación interactiva.</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

          </div>
        )}

        {/* Tab C: Full Workorders Log */}
        {activeSubTab === 'ordersList' && (
          <div className="space-y-4">
            {/* Filters panel */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row gap-3 items-center justify-between">
              <div className="relative w-full md:w-72">
                <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  id="search-orders"
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Buscar equipo, cliente o técnico..."
                  className="w-full text-xs pl-9 pr-4 py-2 rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="flex gap-2 w-full md:w-auto">
                {['todos', 'Pendiente', 'En Proceso', 'Realizado', 'Reportado', 'Conciliado'].map(st => (
                  <button
                    key={st}
                    id={`btn-order-filter-${st}`}
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1 rounded-full text-2xs font-semibold border transition-all ${
                      statusFilter === st 
                        ? 'bg-indigo-600 text-white border-indigo-600' 
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {st === 'todos' ? 'Mostrar Todos' : st}
                  </button>
                ))}
              </div>
            </div>

            {/* List Table */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-500 text-2xs uppercase">
                    <th className="p-3">Folio</th>
                    <th className="p-3">Cliente</th>
                    <th className="p-3">Equipo / Ubicación</th>
                    <th className="p-3">Ingeniero Asignado</th>
                    <th className="p-3">Fecha Planificada</th>
                    <th className="p-3">Estatus de Conciliación</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-slate-400">No se encontraron órdenes de trabajo para los criterios seleccionados.</td>
                    </tr>
                  ) : (
                    filteredOrders.map(wo => {
                      const client = clients.find(c => c.id === wo.clientId);
                      const eng = engineers.find(e => e.id === wo.engineerId);
                      
                      let badgeColor = 'bg-slate-100 text-slate-700';
                      if (wo.status === 'Pendiente') badgeColor = 'bg-yellow-50 text-yellow-700 border border-yellow-100';
                      if (wo.status === 'En Proceso') badgeColor = 'bg-sky-50 text-sky-700 border border-sky-100';
                      if (wo.status === 'Realizado') badgeColor = 'bg-blue-50 text-blue-700 border border-blue-100';
                      if (wo.status === 'Reportado') badgeColor = 'bg-red-50 text-red-700 border border-red-100 animate-pulse';
                      if (wo.status === 'Conciliado') badgeColor = 'bg-emerald-50 text-emerald-700 border border-emerald-100';

                      return (
                        <tr key={wo.id} className="hover:bg-slate-50/50">
                          <td className="p-3 font-mono font-bold text-slate-800">{wo.id}</td>
                          <td className="p-3">
                            <p className="font-bold text-slate-800">{client?.name}</p>
                            <p className="text-4xs text-slate-400 font-mono mt-0.5">{client?.industry}</p>
                          </td>
                          <td className="p-3 text-slate-600">
                            <span className="font-bold">{wo.equipmentName}</span>
                            <p className="text-4xs text-slate-400 mt-0.5">{wo.type}</p>
                          </td>
                          <td className="p-3 flex items-center gap-2">
                            <img src={eng?.avatar} className="w-6 h-6 rounded-full object-cover border border-slate-200" alt={eng?.name} />
                            <div>
                              <p className="text-slate-800 font-bold">{eng?.name}</p>
                              <p className="text-4xs text-slate-400 mt-0.5">{eng?.specialty}</p>
                            </div>
                          </td>
                          <td className="p-3 font-mono font-semibold text-slate-600">{wo.plannedDate}</td>
                          <td className="p-3">
                            <span className={`text-[10px] font-bold uppercase rounded-md px-2 py-0.5 ${badgeColor}`}>
                              {wo.status === 'Reportado' ? 'Pendiente Validar' : wo.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Slide-over Overlay for creating / assigning new workorder */}
      <AnimatePresence>
        {isCreatingWO && (
          <div className="fixed inset-0 bg-black/40 h-full w-full z-50 flex justify-end" id="overlay-creation-container">
            {/* Backdrop close */}
            <div className="absolute inset-0 cursor-crosshair" onClick={() => setIsCreatingWO(false)} />

            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-full max-w-md bg-white h-full z-50 shadow-2xl p-6 flex flex-col justify-between overflow-y-auto"
            >
              <div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
                  <div>
                    <h3 className="font-bold text-md text-slate-900">Programar Mantenimiento</h3>
                    <p className="text-3xs text-slate-500 mt-0.5">Crear una agenda relacional para Ingenieros y Clientes.</p>
                  </div>
                  <button
                    id="btn-close-wo-slide"
                    onClick={() => setIsCreatingWO(false)}
                    className="p-1 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleCreateWO} className="space-y-4 text-xs">
                  {/* Client Select */}
                  <div className="space-y-1.5">
                    <label className="block text-2xs font-bold text-slate-500 uppercase">1. Ubicación / Sede de Cliente</label>
                    <select
                      id="wo-client-select"
                      value={newWOClient}
                      onChange={e => {
                        setNewWOClient(e.target.value);
                        // Default equipment to the first of selected client
                        const client = clients.find(c => c.id === e.target.value);
                        if (client && client.installedEquipments.length > 0) {
                          setNewWOEquipment(client.installedEquipments[0]);
                        }
                      }}
                      className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                    >
                      {clients.map(c => (
                        <option key={c.id} value={c.id}>{c.name} ({c.address})</option>
                      ))}
                    </select>
                  </div>

                  {/* Engineer Select */}
                  <div className="space-y-1.5">
                    <label className="block text-2xs font-bold text-slate-500 uppercase">2. Ingeniero especialista asignado</label>
                    <select
                      id="wo-engineer-select"
                      value={newWOEngineer}
                      onChange={e => setNewWOEngineer(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                    >
                      {engineers.map(e => (
                        <option key={e.id} value={e.id}>{e.name} — {e.specialty}</option>
                      ))}
                    </select>
                  </div>

                  {/* Date Input */}
                  <div className="space-y-1.5">
                    <label className="block text-2xs font-bold text-slate-500 uppercase">3. Fecha del mantenimiento (Marzo 2026)</label>
                    <input
                      id="wo-date-input"
                      type="date"
                      min="2026-03-01"
                      max="2026-03-31"
                      value={newWODate}
                      onChange={e => setNewWODate(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>

                  {/* Maintenance Type */}
                  <div className="space-y-1.5">
                    <label className="block text-2xs font-bold text-slate-500 uppercase">4. Tipo de Servicio</label>
                    <div className="grid grid-cols-4 gap-2">
                      {(['Preventivo', 'Correctivo', 'Instalación', 'Calibración'] as MaintenanceType[]).map(t => (
                        <button
                          key={t}
                          type="button"
                          id={`btn-new-wo-type-${t}`}
                          onClick={() => setNewWOType(t)}
                          className={`py-1.5 rounded font-bold text-3xs border text-center transition-all ${
                            newWOType === t 
                              ? 'bg-slate-900 text-white border-slate-900' 
                              : 'bg-white hover:bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Equipment Name */}
                  <div className="space-y-1.5">
                    <label className="block text-2xs font-bold text-slate-500 uppercase">5. Nombre / Detalle del Equipo u Activo</label>
                    <input
                      id="wo-equipment-input"
                      type="text"
                      required
                      value={newWOEquipment}
                      onChange={e => setNewWOEquipment(e.target.value)}
                      placeholder="Ej: Subestación Eléctrica York..."
                      className="w-full p-2.5 rounded-lg border border-slate-200 bg-white focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>

                  {/* Notes / Action instructions */}
                  <div className="space-y-1.5">
                    <label className="block text-2xs font-bold text-slate-500 uppercase">6. Instrucciones o Notas técnicas</label>
                    <textarea
                      id="wo-notes-input"
                      rows={3}
                      value={newWONotes}
                      onChange={e => setNewWONotes(e.target.value)}
                      placeholder="Instrucciones específicas de seguridad, herramientas a llevar..."
                      className="w-full p-2.5 rounded-lg border border-slate-200 bg-white focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex gap-3">
                    <button
                      type="button"
                      id="btn-new-wo-cancel"
                      onClick={() => setIsCreatingWO(false)}
                      className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2.5 rounded-lg transition-colors"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      id="btn-new-wo-submit"
                      className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 rounded-lg transition-colors shadow-xs"
                    >
                      Asignar Orden
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
