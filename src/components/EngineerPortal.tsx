import React, { useState, useRef, useEffect } from 'react';
import { Smartphone, User, ArrowLeft, CheckCircle, Navigation, Play, FileText, Check, Plus, Minus, AlertTriangle, ShieldCheck } from 'lucide-react';
import { WorkOrder, Engineer, Client, TechnicalReport, MaterialUsed, Specialty } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface EngineerPortalProps {
  engineers: Engineer[];
  clients: Client[];
  workOrders: WorkOrder[];
  reports: TechnicalReport[];
  onUpdateWorkOrderStatus: (woId: string, status: any) => void;
  onSubmitTechnicalReport: (report: TechnicalReport) => void;
  onImportData: (newOrders: WorkOrder[], newReports: TechnicalReport[]) => void;
}

const COMMON_SPARES: Record<string, string[]> = {
  'Aire Acondicionado / HVAC': ['Filtros Acrílicos Lavables 24x24x2', 'Gas Refrigerante R410a (kg)', 'Termostato Inteligente Honeywell', 'Contactor Eléctrico 30A Schneider', 'Cinta Tape Aluminio para Aislamiento'],
  'Electricidad Potencia': ['Fusibles de Fuelle 15KV', 'Conectores Mecánicos Zapata de Cobre', 'Bote spray Limpiador Dieléctrico contactor', 'Cremallera de Terminales Crimpar', 'Multímetro Digital de Gancho Fluke (prestado)'],
  'Redes y Telecomunicaciones': ['Path Cord Categoría 6 LSZH 2M', 'Módulo Transceptor SFP+ 10G LC', 'Organizador de Cable Horizont 1U', 'Bobina Fibra Óptica Monomodo (m)', 'Copo limpiador ferrule óptica'],
  default: ['Arandela y Tornillería de Acoplamiento', 'Trapo microfibra industrial (unidad)', 'Empaque sellador Silicón RTV', 'Cinchos plásticos de amarre (paq x50)', 'WD-40 lubricante penetrante spray']
};

export default function EngineerPortal({
  engineers,
  clients,
  workOrders,
  reports,
  onUpdateWorkOrderStatus,
  onSubmitTechnicalReport,
  onImportData
}: EngineerPortalProps) {
  // Simulator configuration
  const [activeEngineerId, setActiveEngineerId] = useState<string>(engineers[0]?.id || '');
  const [selectedWOId, setSelectedWOId] = useState<string | null>(null);
  const [isCompilingReport, setIsCompilingReport] = useState(false);
  const [selectedDay, setSelectedDay] = useState<number>(12); // Default to March 12th, 2026

  // CSV Importer States for Engineer
  const [showImporter, setShowImporter] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [csvFileName, setCsvFileName] = useState('');
  const [parsedOrders, setParsedOrders] = useState<WorkOrder[]>([]);
  const [parsedReports, setParsedReports] = useState<TechnicalReport[]>([]);
  const [importFeedback, setImportFeedback] = useState<{
    ordersCount: number;
    reportsCount: number;
    duplicateCount: number;
    engineerMatched: string;
  } | null>(null);

  // Form states
  const [findings, setFindings] = useState('');
  const [actions, setActions] = useState('');
  const [hours, setHours] = useState<number>(2);
  const [clientSignee, setClientSignee] = useState('');
  const [selectedMaterials, setSelectedMaterials] = useState<MaterialUsed[]>([]);

  // Canvas signature ref
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSigned, setHasSigned] = useState(false);

  // Helpers
  const normalizeDate = (rawDate: string): string => {
    if (!rawDate) return '2026-03-12';
    const cleaned = rawDate.replace(/['"]/g, '').trim();
    const parts = cleaned.split(/[\/\-]/);
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
      }
      if (parts[2].length === 4) {
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
      }
    }
    return cleaned.includes('2026') ? cleaned : '2026-03-12';
  };

  const parseCSV = (text: string) => {
    const lines = text.split(/\r?\n/);
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map(h => h.trim().replace(/^["']|["']$/g, ''));
    const results: any[] = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const row: string[] = [];
      let inQuotes = false;
      let currentVal = '';
      for (let cIdx = 0; cIdx < line.length; cIdx++) {
        const char = line[cIdx];
        if (char === '"' || char === "'") {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          row.push(currentVal.trim().replace(/^["']|["']$/g, ''));
          currentVal = '';
        } else {
          currentVal += char;
        }
      }
      row.push(currentVal.trim().replace(/^["']|["']$/g, ''));
      const obj: Record<string, string> = {};
      headers.forEach((header, index) => {
        obj[header] = row[index] || '';
      });
      results.push(obj);
    }
    return results;
  };

  const handleParseCSV = (fileContent: string, fileName: string) => {
    try {
      const rows = parseCSV(fileContent);
      if (rows.length === 0) {
        alert("El archivo CSV o Excel parece estar vacío o con formato incorrecto.");
        return;
      }
      const newOrders: WorkOrder[] = [];
      const newReports: TechnicalReport[] = [];
      const eng = engineers.find(e => e.id === activeEngineerId) || engineers[0];

      rows.forEach((row, idx) => {
        const clientName = row['Cliente'] || row['cliente'] || '';
        const reportNo = row['Reportes'] || row['reportes'] || `REP-CSV-${idx + 1}`;
        const equipName = row['Equipo/Tarea'] || row['equipo_tarea'] || row['Equipo'] || 'Equipo Soporte';
        const rawDate = row['Fecha'] || row['fecha'] || '';
        const comments = row['Comentarios'] || row['comentarios'] || 'Mantenimiento preventivo efectuado.';
        const deliveredStr = (row['Reporte Entregado'] || row['reporte_entregado'] || 'SI').trim().toUpperCase();

        if (!clientName) return;

        let cId = 'C01';
        const matchedC = clients.find(c => c.name.toLowerCase().includes(clientName.toLowerCase()));
        if (matchedC) {
          cId = matchedC.id;
        } else {
          cId = clients[idx % clients.length]?.id || 'C01';
        }

        const plannedDateStr = normalizeDate(rawDate);
        const woId = `OT-CSV-${eng.name.substring(0,3).toUpperCase()}-${idx + 401}`;
        const isDelivered = deliveredStr === 'SI' || deliveredStr === 'YES' || deliveredStr === 'SÍ';

        const wo: WorkOrder = {
          id: woId,
          clientId: cId,
          engineerId: eng.id,
          equipmentName: equipName,
          plannedDate: plannedDateStr,
          status: isDelivered ? 'Conciliado' : 'Pendiente',
          type: 'Preventivo',
          notes: comments
        };
        newOrders.push(wo);

        if (isDelivered) {
          const rep: TechnicalReport = {
            id: `REP-[CSV]${woId.split('-').pop()}`,
            workOrderId: woId,
            executionDate: plannedDateStr,
            hoursSpent: 2,
            technicalFindings: `Carga automática de mantenimiento preventivo. Notas de Ingeniero: ${comments}`,
            actionsTaken: 'Acondicionamiento básico, soplado de filtros y verificación estática.',
            materialsUsed: [{ item: 'Insumos de calibración y limpieza', qty: 1 }],
            nextRecommendations: 'Monitoreo preventivo periódico.',
            technicianSignature: eng.name,
            clientSignatureName: 'Firmado en Excel de Conciliación',
            clientSignatureData: '',
            validationState: 'aprobado',
            validatedAt: plannedDateStr,
            validationNotes: 'Cargado mediante reporte histórico CSV'
          };
          newReports.push(rep);
        }
      });

      setParsedOrders(newOrders);
      setParsedReports(newReports);
      setCsvFileName(fileName);
      setImportFeedback({
        ordersCount: newOrders.length,
        reportsCount: newReports.length,
        duplicateCount: 0,
        engineerMatched: eng.name
      });
    } catch (e: any) {
      console.error(e);
      alert("Error al analizar el CSV: " + e.message);
    }
  };

  const loadDemoCSVforEngineer = () => {
    const csvContent = `Cliente,Reportes,Equipo/Tarea,Fecha,Mes,Semana,Reporte Entregado,Comentarios
HOSPITAL DE JALAPA,REP-992,RX Fijo,2026-03-12,Marzo,Semana 11,SI,Calibración de cabezal satisfactoria y filtros sanitizados.
CLÍNICA AMIGOS DEL REY,REP-129,FDR Smart,2026-03-12,Marzo,Semana 11,NO,Demorado por rotura de engranaje exterior.
IMSS CENTRO MEDICO,REP-404,MR355,2026-03-12,Marzo,Semana 11,SI,Aislantes térmicos ajustados, helio estable al 84%.`;
    handleParseCSV(csvContent, 'reportes_historicos_demo_ingeniero.csv');
  };

  const handleCommitImport = () => {
    if (parsedOrders.length === 0) return;
    onImportData(parsedOrders, parsedReports);
    setParsedOrders([]);
    setParsedReports([]);
    setImportFeedback(null);
    setCsvFileName('');
    setSelectedDay(12); // Move list focus to day 12 so they see the fresh items!
  };

  // Retrieve current active entities
  const activeEngineer = engineers.find(e => e.id === activeEngineerId);
  const targetDateStr = `2026-03-${selectedDay.toString().padStart(2, '0')}`;
  const assignedOrders = workOrders.filter(wo => wo.engineerId === activeEngineerId && wo.plannedDate === targetDateStr);

  const handleQuickConciliation = (woId: string) => {
    const targetWo = workOrders.find(wo => wo.id === woId);
    if (!targetWo) return;
    
    // Auto-create a high-quality fast Technical Report for this Work Order
    const rep: TechnicalReport = {
      id: `REP-[CSV]${targetWo.id.split('-').pop()}`,
      workOrderId: targetWo.id,
      executionDate: targetWo.plannedDate,
      hoursSpent: 2.5,
      technicalFindings: `Mantenimiento preventivo rápido completado para el equipo ${targetWo.equipmentName}.`,
      actionsTaken: 'Inspección de calibración básica, soplado de filtros e inspección de presiones de línea nominales.',
      materialsUsed: [{ item: 'Insumos de calibración y limpieza', qty: 1 }],
      nextRecommendations: 'Monitoreo periódico conforme al plan semestral.',
      technicianSignature: activeEngineer?.name || 'Ingeniero de Campo',
      clientSignatureName: 'Firmado digitalmente rápida en campo',
      clientSignatureData: '',
      validationState: 'aprobado',
      validatedAt: targetWo.plannedDate,
      validationNotes: 'Auto-Conciliado y aprobado vía sincronización.'
    };
    
    onSubmitTechnicalReport(rep);
    onUpdateWorkOrderStatus(targetWo.id, 'Conciliado');
  };

  // Initialize report defaults on open
  useEffect(() => {
    if (selectedWOId) {
      const existingReport = reports.find(r => r.workOrderId === selectedWOId);
      if (existingReport) {
        setFindings(existingReport.technicalFindings);
        setActions(existingReport.actionsTaken);
        setHours(existingReport.hoursSpent);
        setClientSignee(existingReport.clientSignatureName);
        setSelectedMaterials(existingReport.materialsUsed);
        setHasSigned(true);
      } else {
        // Clear for brand new report
        setFindings('');
        setActions('');
        setHours(2);
        setClientSignee('');
        setSelectedMaterials([]);
        setHasSigned(false);
        // Clear canvas if open
        if (canvasRef.current) {
          const ctx = canvasRef.current.getContext('2d');
          if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        }
      }
    }
  }, [selectedWOId, isCompilingReport]);

  // Handle signature drawing pathing
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.strokeStyle = '#312e81'; // Deep Indigo
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';

    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;

    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const x = clientX - rect.left;
    const y = clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasSigned(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;

    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const x = clientX - rect.left;
    const y = clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearSignature = () => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setHasSigned(false);
    }
  };

  const handleAddMaterial = (item: string) => {
    const existing = selectedMaterials.find(m => m.item === item);
    if (existing) {
      setSelectedMaterials(selectedMaterials.map(m => m.item === item ? { ...m, qty: m.qty + 1 } : m));
    } else {
      setSelectedMaterials([...selectedMaterials, { item, qty: 1 }]);
    }
  };

  const handleRemoveMaterial = (item: string) => {
    const existing = selectedMaterials.find(m => m.item === item);
    if (existing) {
      if (existing.qty === 1) {
        setSelectedMaterials(selectedMaterials.filter(m => m.item !== item));
      } else {
        setSelectedMaterials(selectedMaterials.map(m => m.item === item ? { ...m, qty: m.qty - 1 } : m));
      }
    }
  };

  const getSparesForEngineer = (): string[] => {
    if (!activeEngineer) return COMMON_SPARES.default;
    return COMMON_SPARES[activeEngineer.specialty] || COMMON_SPARES.default;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWOId || !findings || !actions || !clientSignee) return;

    // Convert signature canvas to mockup dataUrl if needed
    let signatureUrl = activeEngineer?.name || 'Firma Digital';
    if (canvasRef.current) {
      signatureUrl = canvasRef.current.toDataURL();
    }

    const report: TechnicalReport = {
      id: `REP-${selectedWOId}`,
      workOrderId: selectedWOId,
      executionDate: new Date().toISOString().split('T')[0],
      hoursSpent: hours,
      technicalFindings: findings,
      actionsTaken: actions,
      materialsUsed: selectedMaterials,
      nextRecommendations: 'Mantenimiento preventivo completado con éxito. Recomiendo revisar en próximo ciclo programado.',
      technicianSignature: activeEngineer?.name || 'Ingeniero Soporte',
      clientSignatureName: clientSignee,
      clientSignatureData: signatureUrl,
      validationState: 'pendiente'
    };

    onSubmitTechnicalReport(report);
    onUpdateWorkOrderStatus(selectedWOId, 'Reportado');
    setIsCompilingReport(false);
    setSelectedWOId(null);
  };

  return (
    <div className="space-y-6" id="engineer-portal-root">
      {/* Simulation Header controls */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row gap-4 items-center justify-between font-sans">
        <div>
          <h2 className="text-md font-bold text-slate-800 tracking-tight flex items-center gap-1.5 font-sans">
            <Smartphone className="w-5 h-5 text-indigo-600 animate-pulse" />
            Entorno de Simulación Móvil (Ingeniero en Sitio)
          </h2>
          <p className="text-3xs text-slate-500 mt-0.5">Simula cómo interactúa el operador en campo con su teléfono táctil en salas de máquinas.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto shrink-0 justify-end">
          <button
            type="button"
            id="btn-toggle-engineer-csv"
            onClick={() => setShowImporter(!showImporter)}
            className="text-xs bg-slate-900 border border-slate-950 hover:bg-slate-800 text-white font-extrabold px-3 py-2.5 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer shadow-3xs"
          >
            <FileText className="w-4 h-4 text-emerald-400" />
            <span>Sincronizar CSV de Reportes</span>
          </button>

          <div className="flex items-center gap-2">
            <label className="text-3xs font-bold uppercase text-slate-400">Técnico Logueado:</label>
            <select
              id="eng-login-select"
              value={activeEngineerId}
              onChange={e => {
                setActiveEngineerId(e.target.value);
                setSelectedWOId(null);
                setIsCompilingReport(false);
              }}
              className="text-xs p-2.5 rounded-xl border border-slate-200 bg-white shadow-xs font-bold text-slate-700"
            >
              {engineers.map(e => (
                <option key={e.id} value={e.id}>{e.name} ({e.specialty})</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Collapsible CSV Importer Panel for Engineer */}
      {showImporter && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4 font-sans text-xs"
        >
          <div className="flex justify-between items-start border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-indigo-600" />
                Sincronizador de Reportes Históricos (Formato Ingeniero)
              </h3>
              <p className="text-3xs text-slate-500 mt-0.5">
                Carga el archivo Excel/CSV con el histórico de visitas para validar y conciliar automáticamente los reportes entregados.
              </p>
            </div>
            <button
              type="button"
              onClick={loadDemoCSVforEngineer}
              className="text-3xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1.5 rounded-lg transition-colors border border-indigo-100 cursor-pointer"
            >
              ⚡ Cargar Ejemplo de Historial
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* File Drag zone */}
            <div
              onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const file = e.dataTransfer.files?.[0];
                if (file) {
                  const reader = new FileReader();
                  reader.onload = (evt) => handleParseCSV(evt.target?.result as string, file.name);
                  reader.readAsText(file);
                }
              }}
              className={`border-2 border-dashed rounded-xl p-6 text-center flex flex-col justify-center items-center cursor-pointer transition-colors ${
                dragActive ? 'border-indigo-600 bg-indigo-50/20' : 'border-slate-205 hover:bg-slate-50'
              }`}
            >
              <FileText className="w-8 h-8 text-indigo-500 mb-2 animate-bounce" />
              <p className="font-bold text-slate-700">Arrastra aquí tu CSV de Reportes</p>
              <p className="text-3xs text-slate-400 mt-1">O selecciona un archivo de tu computadora</p>
              
              <label className="mt-3 block">
                <span className="bg-slate-900 text-white font-bold text-3xs px-3 py-1.5 rounded-lg hover:bg-slate-800 transition cursor-pointer">
                  Examinar Archivos
                </span>
                <input
                  type="file"
                  id="inp-engineer-csv-file"
                  accept=".csv,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = (evt) => handleParseCSV(evt.target?.result as string, file.name);
                      reader.readAsText(file);
                    }
                  }}
                />
              </label>
            </div>

            {/* Instruction specs */}
            <div className="bg-slate-50 border border-slate-150 rounded-xl p-4.5 space-y-2">
              <h4 className="font-extrabold text-slate-750 text-2xs uppercase tracking-wider">Estructura esperada por pestaña de Ingeniero:</h4>
              <p className="text-[10px] text-slate-500 leading-normal">
                El analizador asume un Excel exportado en formato CSV con las siguientes cabeceras literales:
              </p>
              <div className="font-mono text-[9px] bg-slate-900 text-slate-300 p-2.5 rounded-lg overflow-x-auto text-white leading-tight">
                ['Cliente', 'Reportes', 'Equipo/Tarea', 'Fecha', 'Mes', 'Semana', 'Reporte Entregado', 'Comentarios']
              </div>
              <div className="text-[10px] text-indigo-700 font-bold bg-indigo-50/60 p-2 rounded-lg border border-indigo-100 tracking-tight flex items-start gap-1">
                <span className="shrink-0 text-indigo-500">ℹ️</span>
                <span>Al importar, se crearán las órdenes de trabajo automáticas y los reportes técnicos para los registros con "Reporte Entregado: SI".</span>
              </div>
            </div>
          </div>

          {/* Import analytical results feedback */}
          {importFeedback && (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="border border-emerald-250 bg-emerald-50/15 p-4.5 rounded-xl flex flex-col md:flex-row items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                <div className="bg-emerald-100 p-2 rounded-lg text-emerald-700">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-800">Carga lista para conciliación: "{csvFileName}"</h4>
                  <div className="flex flex-wrap gap-2.5 text-3xs text-slate-500 mt-1">
                    <span>Técnico asignado: <strong className="text-slate-700">{importFeedback.engineerMatched}</strong></span>
                    <span>•</span>
                    <span>Órdenes encontradas: <strong className="text-slate-750">{importFeedback.ordersCount}</strong></span>
                    <span>•</span>
                    <span>Con Reporte en Excel (SI): <strong className="text-emerald-700">{importFeedback.reportsCount}</strong></span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setParsedOrders([]);
                    setParsedReports([]);
                    setImportFeedback(null);
                    setCsvFileName('');
                  }}
                  className="w-full md:w-auto border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 font-bold py-2 p-3.5 rounded-lg text-3xs transition cursor-pointer"
                >
                  Descartar
                </button>
                <button
                  type="button"
                  id="btn-engineer-commit-import"
                  onClick={handleCommitImport}
                  className="w-full md:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-2 px-4 rounded-lg text-3xs transition shadow-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 font-bold" />
                  <span>Sincronizar e Importar Reportes</span>
                </button>
              </div>
            </motion.div>
          )}
        </motion.div>
      )}

      {/* simulated Phone layout structure container */}
      <div className="flex justify-center">
        <div className="w-full max-w-sm rounded-[3rem] border-[10px] border-slate-800 shadow-2xl overflow-hidden bg-slate-100 flex flex-col aspect-[9/19] relative ring-4 ring-indigo-500/10">
          
          {/* Simulated phone speaker notch */}
          <div className="absolute top-0 inset-x-0 h-5 bg-slate-800 z-50 flex justify-center items-center">
            <div className="w-16 h-3 bg-slate-900 rounded-b-md flex justify-center items-center gap-1.5">
              <div className="w-8 h-1 bg-slate-700 rounded-full"></div>
              <div className="w-1.5 h-1.5 bg-slate-700 rounded-full"></div>
            </div>
          </div>

          {/* Core app body */}
          <div className="flex-1 overflow-y-auto pt-6 flex flex-col justify-between text-xs leading-normal">
            
            {/* Top view manager */}
            <div className="flex-1 flex flex-col justify-between p-4 pb-12">
              <AnimatePresence mode="wait">
                
                {/* 1. Main schedule list view */}
                {!selectedWOId && (
                  <motion.div
                    key="task-list"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="space-y-4"
                  >
                    {/* App Bar inside phone */}
                    <div className="flex items-center justify-between border-b border-slate-200 pb-3 mt-2">
                      <div className="flex items-center gap-2">
                        <img src={activeEngineer?.avatar} className="w-7 h-7 rounded-full object-cover border border-slate-300" alt={activeEngineer?.name} />
                        <div>
                          <p className="font-bold text-slate-800 leading-tight truncate max-w-[140px]">{activeEngineer?.name}</p>
                          <span className="text-4xs text-emerald-600 font-bold uppercase tracking-wider">● En Línea</span>
                        </div>
                      </div>
                      <span className="bg-indigo-100 text-indigo-700 font-bold text-4xs px-2 py-0.5 rounded-full uppercase truncate max-w-[120px]">
                        {activeEngineer?.specialty?.split(' ')[0] || 'Soporte'}
                      </span>
                    </div>

                    {/* Horizontal Day Selector Carousel inside Phone */}
                    <div className="space-y-1.5 bg-slate-50 border border-slate-205 rounded-xl p-2.5 mx-0.5 shadow-3xs">
                      <div className="flex justify-between items-center px-0.5">
                        <span className="text-[9px] font-extrabold text-indigo-950 uppercase tracking-wide">Marzo 2026</span>
                        <span className="text-[8px] font-mono font-bold text-slate-400">📅 Selector Agenda</span>
                      </div>
                      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none snap-x" style={{ scrollbarWidth: 'none' }}>
                        {Array.from({ length: 31 }, (_, i) => i + 1).map(dayNum => {
                          const isSel = selectedDay === dayNum;
                          const dStr = `2026-03-${dayNum.toString().padStart(2, '0')}`;
                          const hasTasks = workOrders.some(
                            wo => wo.engineerId === activeEngineerId && wo.plannedDate === dStr
                          );
                          return (
                            <button
                              key={dayNum}
                              type="button"
                              onClick={() => {
                                setSelectedDay(dayNum);
                                setSelectedWOId(null);
                                setIsCompilingReport(false);
                              }}
                              className={`flex-none w-8 h-8 rounded-lg flex flex-col justify-center items-center font-bold tracking-tight text-3xs transition-all relative snap-start cursor-pointer border ${
                                isSel 
                                  ? 'bg-slate-900 border-slate-950 text-white shadow-xs scale-102' 
                                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <span className="text-[9px]">{dayNum}</span>
                              {hasTasks && (
                                <span className={`absolute bottom-0.5 w-1.5 h-1.5 rounded-full ${isSel ? 'bg-amber-400' : 'bg-indigo-600'}`}></span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <h3 className="font-extrabold text-slate-750 text-[10px] uppercase tracking-wider pl-1 mt-2">
                      📋 Agenda: {targetDateStr.split('-').reverse().join('/')}
                    </h3>

                    {assignedOrders.length === 0 ? (
                      <div className="bg-white rounded-2xl border border-slate-150 p-7 text-center space-y-2">
                        <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto" />
                        <h4 className="font-extrabold text-slate-700 text-xs">Día Despejado</h4>
                        <p className="text-[10px] text-slate-400 font-medium leading-normal">
                          No tienes servicios programados para esta fecha. Selecciona otro día en el carrusel de arriba.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {assignedOrders.map(wo => {
                          const client = clients.find(c => c.id === wo.clientId);
                          
                          let cardStatusColor = 'border-l-yellow-400 bg-white';
                          let badgeStyle = 'bg-yellow-50 text-yellow-700';
                          if (wo.status === 'En Proceso') {
                            cardStatusColor = 'border-l-sky-505 bg-sky-50/20';
                            badgeStyle = 'bg-sky-500 text-white';
                          }
                          if (wo.status === 'Realizado') {
                            cardStatusColor = 'border-l-blue-550 bg-blue-50/10';
                            badgeStyle = 'bg-blue-100 text-blue-700';
                          }
                          if (wo.status === 'Reportado') {
                            cardStatusColor = 'border-l-indigo-605 bg-indigo-50/10';
                            badgeStyle = 'bg-indigo-100 text-indigo-700';
                          }
                          if (wo.status === 'Conciliado') {
                            cardStatusColor = 'border-l-emerald-500 bg-emerald-50/10';
                            badgeStyle = 'bg-emerald-100 text-emerald-700';
                          }

                          return (
                            <button
                              key={wo.id}
                              id={`mobile-task-card-${wo.id}`}
                              onClick={() => {
                                setSelectedWOId(wo.id);
                                setIsCompilingReport(false);
                              }}
                              className={`w-full text-left p-3.5 rounded-xl border border-slate-200 border-l-4 shadow-2xs transition-all hover:scale-[1.01] ${cardStatusColor} cursor-pointer`}
                            >
                              <div className="flex justify-between items-center mb-1.5">
                                <span className="font-mono font-bold text-slate-400 text-3xs">{wo.id}</span>
                                <span className={`text-4xs font-bold uppercase rounded px-1.5 py-0.5 ${badgeStyle}`}>
                                  {wo.status}
                                </span>
                              </div>
                              <h4 className="font-bold text-slate-800 text-[11px] leading-snug">{client?.name}</h4>
                              <p className="text-slate-600 text-3xs mt-1 truncate font-medium">{wo.equipmentName}</p>
                              
                              <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-slate-100 text-4xs text-slate-405 justify-between">
                                <div className="flex items-center gap-1 truncate max-w-[140px]">
                                  <Navigation className="w-3 h-3 text-indigo-500 shrink-0" />
                                  <span className="truncate">{client?.address}</span>
                                </div>
                                {(wo.status === 'Pendiente' || wo.status === 'En Proceso') && (
                                  <button
                                    type="button"
                                    id={`btn-express-sync-${wo.id}`}
                                    onClick={(e) => {
                                      e.stopPropagation(); // Prevents loading card details
                                      handleQuickConciliation(wo.id);
                                    }}
                                    className="bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-extrabold px-2 py-1 rounded-[4px] uppercase text-[7.5px] tracking-wide flex items-center gap-0.5 cursor-pointer shadow-3xs shrink-0"
                                    title="Auto-Conciliar con Reporte Técnico Express"
                                  >
                                    <Check className="w-2 h-2 text-white" />
                                    <span>Entrega Rápida</span>
                                  </button>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                )}

                {/* 2. Task Details view inside phone */}
                {selectedWOId && !isCompilingReport && (
                  (() => {
                    const task = workOrders.find(w => w.id === selectedWOId);
                    const client = clients.find(c => c.id === task?.clientId);
                    if (!task) return null;

                    return (
                      <motion.div
                        key="task-detail"
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        className="space-y-4"
                      >
                        <button
                          id="btn-back-phone-list"
                          onClick={() => setSelectedWOId(null)}
                          className="flex items-center gap-1 text-indigo-700 font-bold text-2xs mt-2"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Volver a la Agenda</span>
                        </button>

                        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4 shadow-sm text-3xs">
                          {/* Banner */}
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                            <span className="font-mono text-slate-400 font-bold">{task.id}</span>
                            <span className="bg-indigo-150 text-indigo-700 font-bold uppercase py-0.5 px-2 rounded-sm text-4xs">{task.status}</span>
                          </div>

                          <div className="space-y-1">
                            <p className="text-slate-400 font-bold uppercase 4xs">Cliente / Locación</p>
                            <h4 className="font-bold text-[11px] text-slate-800 leading-tight">{client?.name}</h4>
                            <p className="text-slate-500 leading-normal">{client?.address}</p>
                          </div>

                          <div className="space-y-1">
                            <p className="text-slate-400 font-bold uppercase 4xs">Equipo a Intervenir</p>
                            <p className="font-bold text-indigo-950 font-mono text-2xs">{task.equipmentName}</p>
                            <span className="inline-block bg-slate-100 text-slate-700 font-bold rounded px-1.5 py-0.5 text-4xs uppercase mt-0.5 border border-slate-200">
                              Mantenimiento {task.type}
                            </span>
                          </div>

                          <div className="space-y-1.5 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                            <p className="text-slate-400 font-bold uppercase 4xs">Notas Administrativas</p>
                            <p className="text-slate-600 font-medium italic">"{task.notes}"</p>
                          </div>

                          {/* Contact */}
                          <div className="border-t border-slate-100 pt-3 flex justify-between items-center">
                            <div>
                              <p className="text-slate-400">Contacto local:</p>
                              <p className="font-bold text-slate-700">{client?.contactName}</p>
                            </div>
                            <span className="font-mono text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md">{client?.contactPhone.split(' ')[2]}</span>
                          </div>
                        </div>

                        {/* Interactive flow buttons */}
                        <div className="space-y-2 pt-2">
                          {task.status === 'Pendiente' && (
                            <button
                              id="btn-phone-start"
                              onClick={() => onUpdateWorkOrderStatus(task.id, 'En Proceso')}
                              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition shadow-xs cursor-pointer"
                            >
                              <Play className="w-4 h-4 fill-current" />
                              <span>Iniciar Mantenimiento</span>
                            </button>
                          )}

                          {task.status === 'En Proceso' && (
                            <button
                              id="btn-phone-compile"
                              onClick={() => setIsCompilingReport(true)}
                              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition shadow-xs cursor-pointer"
                            >
                              <FileText className="w-4 h-4" />
                              <span>Levantar Reporte Técnico</span>
                            </button>
                          )}

                          {(task.status === 'Reportado' || task.status === 'Conciliado') && (
                            <div className="bg-emerald-50 border border-emerald-150 p-3.5 rounded-xl text-center space-y-1">
                              <CheckCircle className="w-6 h-6 text-emerald-600 mx-auto" />
                              <h5 className="font-bold text-emerald-800 text-2xs">Reporte Enviada con Éxito</h5>
                              <p className="text-[10px] text-emerald-600">Este folio ya se encuentra en fase de validación administrativa. No requiere más acciones técnicos.</p>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    );
                  })()
                )}

                {/* 3. Compilation Form inside phone */}
                {selectedWOId && isCompilingReport && (
                  (() => {
                    const task = workOrders.find(w => w.id === selectedWOId);
                    if (!task) return null;

                    return (
                      <motion.div
                        key="compile-form"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="space-y-4 text-3xs"
                      >
                        <button
                          id="btn-phone-back-to-details"
                          onClick={() => setIsCompilingReport(false)}
                          className="flex items-center gap-1 text-slate-500 font-bold text-2xs mt-2"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Volver a Detalles</span>
                        </button>

                        <div className="bg-slate-900 text-white p-3.5 rounded-xl flex items-center gap-2 border border-slate-800">
                          <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                          <div>
                            <p className="font-bold text-[10px]">REPORTE DE CIERRE: {task.id}</p>
                            <p className="text-slate-400 text-4xs uppercase">Ficha técnica electrónica</p>
                          </div>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4 text-[10px]">
                          {/* 1. Findings */}
                          <div className="space-y-1">
                            <label className="block font-bold text-slate-500 uppercase tracking-wide">Hallazgos Técnicos Iniciales</label>
                            <textarea
                              id="phone-findings-input"
                              required
                              rows={2}
                              value={findings}
                              onChange={e => setFindings(e.target.value)}
                              placeholder="Ej: Se observa polea desgastada, presión de succión por debajo del rango nominal..."
                              className="w-full text-3xs p-2 rounded-lg border border-slate-200 bg-white"
                            />
                          </div>

                          {/* 2. Actions */}
                          <div className="space-y-1">
                            <label className="block font-bold text-slate-500 uppercase tracking-wide">Acciones / Tareas Ejecutadas</label>
                            <textarea
                              id="phone-actions-input"
                              required
                              rows={2}
                              value={actions}
                              onChange={e => setActions(e.target.value)}
                              placeholder="Ej: Se reapretaron bornes, limpieza de condensadoras y recarga de 1.5kg de Gas R410a"
                              className="w-full text-3xs p-2 rounded-lg border border-slate-200 bg-white"
                            />
                          </div>

                          {/* 3. Core Materials list */}
                          <div className="space-y-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                            <label className="block font-bold text-slate-500 uppercase tracking-wide">Refacciones y Componentes</label>
                            <p className="text-slate-400 text-4xs mb-2">Haz clic para agregar consumibles del kit:</p>
                            
                            <div className="flex flex-wrap gap-1 mb-2">
                              {getSparesForEngineer().map(sp => {
                                const isAdded = selectedMaterials.some(m => m.item === sp);
                                return (
                                  <button
                                    key={sp}
                                    type="button"
                                    id={`spare-pill-${sp}`}
                                    onClick={() => handleAddMaterial(sp)}
                                    className={`py-1 px-2 rounded-md font-medium text-4xs transition-colors cursor-pointer border ${
                                      isAdded 
                                        ? 'bg-indigo-650 text-white border-indigo-700' 
                                        : 'bg-white hover:bg-slate-150 text-slate-700 border-slate-200'
                                    }`}
                                  >
                                    + {sp.length > 25 ? sp.slice(0, 25) + '...' : sp}
                                  </button>
                                );
                              })}
                            </div>

                            {selectedMaterials.length > 0 && (
                              <div className="space-y-1 border-t border-slate-200 pt-2">
                                <p className="font-bold text-slate-400 text-4xs">Repuestos Declarados Hoy:</p>
                                {selectedMaterials.map(m => (
                                  <div key={m.item} className="flex items-center justify-between bg-white px-2.5 py-1 rounded-md border border-slate-200">
                                    <span className="truncate text-slate-700 text-4xs font-medium">{m.item}</span>
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        id={`btn-dec-mat-${m.item}`}
                                        onClick={() => handleRemoveMaterial(m.item)}
                                        className="p-0.5 rounded hover:bg-slate-150 text-slate-500"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="font-bold text-slate-800 font-mono text-3xs">{m.qty}</span>
                                      <button
                                        type="button"
                                        id={`btn-inc-mat-${m.item}`}
                                        onClick={() => handleAddMaterial(m.item)}
                                        className="p-0.5 rounded hover:bg-slate-150 text-indigo-600"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Hours Spent */}
                          <div className="flex items-center justify-between border-t border-b border-slate-200 py-2.5">
                            <span className="font-bold text-slate-500 uppercase">Horas totales invertidas:</span>
                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                id="btn-dec-hours"
                                onClick={() => setHours(Math.max(1, hours - 1))}
                                className="p-1 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-700"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="font-bold font-mono text-sm">{hours} hrs</span>
                              <button
                                type="button"
                                id="btn-inc-hours"
                                onClick={() => setHours(hours + 1)}
                                className="p-1 rounded-full bg-slate-200 hover:bg-slate-300 text-indigo-650"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Client conformety representative info */}
                          <div className="space-y-1">
                            <label className="block font-bold text-slate-500 uppercase tracking-wide">Firma de conformidad (Nombre Cliente)</label>
                            <input
                              id="phone-client-representative"
                              required
                              type="text"
                              value={clientSignee}
                              onChange={e => setClientSignee(e.target.value)}
                              placeholder="Ej: Lic. Gerardo Alcocer"
                              className="w-full text-3xs p-2 rounded-lg border border-slate-200 bg-white"
                            />
                          </div>

                          {/* Interactive touch signature canvas */}
                          <div className="space-y-1">
                            <div className="flex justify-between items-center">
                              <label className="block font-bold text-slate-500 uppercase tracking-wide">Panel de firma manuscrita digital</label>
                              {hasSigned && (
                                <button
                                  type="button"
                                  id="btn-clear-sig"
                                  onClick={clearSignature}
                                  className="text-4xs text-red-500 font-bold hover:underline"
                                >
                                  Borrar Firma
                                </button>
                              )}
                            </div>
                            
                            <div className="bg-slate-100 border border-slate-200 rounded-lg overflow-hidden flex flex-col items-center">
                              <canvas
                                id="signature-pad"
                                ref={canvasRef}
                                width={320}
                                height={100}
                                onMouseDown={startDrawing}
                                onMouseMove={draw}
                                onMouseUp={stopDrawing}
                                onMouseLeave={stopDrawing}
                                onTouchStart={startDrawing}
                                onTouchMove={draw}
                                onTouchEnd={stopDrawing}
                                className="bg-white block w-full touch-none"
                                style={{ pointerEvents: 'auto' }}
                              />
                            </div>
                            <p className="text-4xs text-center text-slate-400 italic">Desliza el puntero o dedo dentro del cuadro blanco superior para firmar.</p>
                          </div>

                          <button
                            type="submit"
                            id="btn-phone-submit-report"
                            disabled={!hasSigned}
                            className={`w-full py-3.5 rounded-xl font-bold text-white transition shadow-sm cursor-pointer ${
                              hasSigned 
                                ? 'bg-emerald-600 hover:bg-emerald-700' 
                                : 'bg-slate-300 cursor-not-allowed'
                            }`}
                          >
                            Enviar Reporte al Administrador
                          </button>
                        </form>
                      </motion.div>
                    );
                  })()
                )}

              </AnimatePresence>
            </div>

            {/* Simulated smartphone bottom bar handle */}
            <div className="absolute bottom-1 inset-x-0 h-4 flex justify-center items-center z-50">
              <div className="w-28 h-1 bg-slate-800 rounded-full"></div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
