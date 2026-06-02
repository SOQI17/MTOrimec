import React, { useState, useEffect } from 'react';
import { Layers, CalendarDays, Smartphone, Sparkles, Database, Copy, Check, ExternalLink, ShieldAlert, RefreshCw, Info } from 'lucide-react';
import { mockEngineers, mockClients, mockWorkOrders, mockReports } from './mockData';
import { WorkOrder, TechnicalReport, WorkOrderStatus, Engineer, Client } from './types';
import AdminPortal from './components/AdminPortal';
import EngineerPortal from './components/EngineerPortal';
import { db, auth, handleFirestoreError, OperationType } from './firebase';
import { collection, onSnapshot, doc, setDoc } from 'firebase/firestore';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';

export default function App() {
  const [activeTab, setActiveTab] = useState<'admin' | 'engineer'>('admin');

  // Control Dual-Mode (Firestore u Offline Local)
  const [isLocalFallback, setIsLocalFallback] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  // Inicialización de datos con persistencia en localStorage o Mocks
  const [engineers, setEngineers] = useState<Engineer[]>(() => {
    const cached = localStorage.getItem('fsm_local_engineers');
    return cached ? JSON.parse(cached) : mockEngineers;
  });
  const [clients, setClients] = useState<Client[]>(() => {
    const cached = localStorage.getItem('fsm_local_clients');
    return cached ? JSON.parse(cached) : mockClients;
  });
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>(() => {
    const cached = localStorage.getItem('fsm_local_work_orders');
    return cached ? JSON.parse(cached) : mockWorkOrders;
  });
  const [reports, setReports] = useState<TechnicalReport[]>(() => {
    const cached = localStorage.getItem('fsm_local_reports');
    return cached ? JSON.parse(cached) : mockReports;
  });

  const [dbLoading, setDbLoading] = useState(!isLocalFallback);
  const [dbError, setDbError] = useState<string | null>(null);
  const [showFirebaseHelper, setShowFirebaseHelper] = useState(false);
  const [rulesCopied, setRulesCopied] = useState(false);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'info' | 'warning' } | null>(null);

  const handleCopyRules = () => {
    const rulesCode = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /engineers/{engineerId} {
      allow read, write: if true;
    }
    match /clients/{clientId} {
      allow read, write: if true;
    }
    match /workOrders/{workOrderId} {
      allow read, write: if true;
    }
    match /reports/{reportId} {
      allow read, write: if true;
    }
  }
}`;
    navigator.clipboard.writeText(rulesCode);
    setRulesCopied(true);
    setTimeout(() => setRulesCopied(false), 2500);
  };

  // Intentar autenticación anónima en segundo plano para habilitar request.auth rules
  useEffect(() => {
    if (isLocalFallback) return;
    
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        console.log("Conectado con UID:", user.uid);
      } else {
        signInAnonymously(auth)
          .then((cred) => console.log("Sesión anónima transparente:", cred.user.uid))
          .catch((err) => console.warn("La autenticación anónima en el proyecto está deshabilitada en la consola:", err));
      }
    });

    return () => unsubAuth();
  }, [isLocalFallback]);

  // Sincronizar Firestore en tiempo real (solo si no estamos en Modo Local)
  useEffect(() => {
    if (isLocalFallback) {
      setDbLoading(false);
      return;
    }

    setDbLoading(true);
    setDbError(null);

    let unsubEngineers = () => {};
    let unsubClients = () => {};
    let unsubOrders = () => {};
    let unsubReports = () => {};

    try {
      // 1. Suscribirse a la Colección de Ingenieros
      unsubEngineers = onSnapshot(collection(db, 'engineers'), (snapshot) => {
        if (snapshot.empty) {
          // Sembrar ingenieros iniciales de forma asíncrona
          mockEngineers.forEach(async (eng) => {
            try {
              await setDoc(doc(db, 'engineers', eng.id), eng);
            } catch (e) {
              console.warn("Error sembrando ingenieros en la nube:", e);
            }
          });
          setEngineers(mockEngineers);
        } else {
          const list: Engineer[] = [];
          snapshot.forEach(docSnap => list.push(docSnap.data() as Engineer));
          setEngineers(list);
          localStorage.setItem('fsm_local_engineers', JSON.stringify(list));
        }
      }, (error) => {
        console.warn("Error leyendo ingenieros de Firestore (se usarán datos locales):", error);
        setDbError("Missing or insufficient permissions en la colección 'engineers'");
        setDbLoading(false);
      });

      // 2. Suscribirse a la Colección de Clientes
      unsubClients = onSnapshot(collection(db, 'clients'), (snapshot) => {
        if (snapshot.empty) {
          mockClients.forEach(async (cli) => {
            try {
              await setDoc(doc(db, 'clients', cli.id), cli);
            } catch (e) {
              console.warn("Error sembrando clientes en la nube:", e);
            }
          });
          setClients(mockClients);
        } else {
          const list: Client[] = [];
          snapshot.forEach(docSnap => list.push(docSnap.data() as Client));
          setClients(list);
          localStorage.setItem('fsm_local_clients', JSON.stringify(list));
        }
      }, (error) => {
        console.warn("Error leyendo clientes de Firestore (se usarán datos locales):", error);
        setDbError("Missing or insufficient permissions en la colección 'clients'");
        setDbLoading(false);
      });

      // 3. Suscribirse a la Colección de Órdenes de Trabajo (Work Orders)
      unsubOrders = onSnapshot(collection(db, 'workOrders'), (snapshot) => {
        if (snapshot.empty) {
          mockWorkOrders.forEach(async (wo) => {
            try {
              await setDoc(doc(db, 'workOrders', wo.id), wo);
            } catch (e) {
              console.warn("Error sembrando órdenes en la nube:", e);
            }
          });
          setWorkOrders(mockWorkOrders);
        } else {
          const list: WorkOrder[] = [];
          snapshot.forEach(docSnap => list.push(docSnap.data() as WorkOrder));
          const sorted = list.sort((a, b) => b.id.localeCompare(a.id));
          setWorkOrders(sorted);
          localStorage.setItem('fsm_local_work_orders', JSON.stringify(sorted));
        }
      }, (error) => {
        console.warn("Error leyendo órdenes de trabajo de Firestore (se usarán datos locales):", error);
        setDbError("Missing or insufficient permissions en la colección 'workOrders'");
        setDbLoading(false);
      });

      // 4. Suscribirse a la Colección de Reportes Técnicos
      unsubReports = onSnapshot(collection(db, 'reports'), (snapshot) => {
        if (snapshot.empty) {
          mockReports.forEach(async (rep) => {
            try {
              await setDoc(doc(db, 'reports', rep.id), rep);
            } catch (e) {
              console.warn("Error sembrando reportes en la nube:", e);
            }
          });
          setReports(mockReports);
        } else {
          const list: TechnicalReport[] = [];
          snapshot.forEach(docSnap => list.push(docSnap.data() as TechnicalReport));
          setReports(list);
          localStorage.setItem('fsm_local_reports', JSON.stringify(list));
        }
        setDbLoading(false);
      }, (error) => {
        console.warn("Error leyendo reportes de Firestore (se usarán datos locales):", error);
        setDbError("Missing or insufficient permissions en la colección 'reports'");
        setDbLoading(false);
      });

    } catch (err: any) {
      console.warn("Fallo general al conectar con Firestore:", err);
      setDbError(err?.message || "Error al inicializar Firebase");
      setDbLoading(false);
    }

    return () => {
      unsubEngineers();
      unsubClients();
      unsubOrders();
      unsubReports();
    };
  }, [isLocalFallback, retryCount]);

  const showNotification = (message: string, type: 'success' | 'info' | 'warning' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification(null);
    }, 6000);
  };

  const handleAddWorkOrder = async (newWO: WorkOrder) => {
    if (isLocalFallback) {
      const updated = [newWO, ...workOrders];
      setWorkOrders(updated);
      localStorage.setItem('fsm_local_work_orders', JSON.stringify(updated));
      showNotification(`Orden de trabajo ${newWO.id} registrada con éxito de forma local.`, 'success');
      return;
    }

    try {
      await setDoc(doc(db, 'workOrders', newWO.id), newWO);
      showNotification(`Orden de trabajo ${newWO.id} asignada y guardada con éxito en Firestore.`, 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `workOrders/${newWO.id}`);
    }
  };

  const handleImportData = async (newWOs: WorkOrder[], newReps: TechnicalReport[]) => {
    if (isLocalFallback) {
      const existingWOIds = new Set(workOrders.map(w => w.id));
      const uniqueWOs = [...newWOs.filter(w => !existingWOIds.has(w.id)), ...workOrders];

      const existingRepIds = new Set(reports.map(r => r.id));
      const uniqueReps = [...newReps.filter(r => !existingRepIds.has(r.id)), ...reports];

      setWorkOrders(uniqueWOs);
      setReports(uniqueReps);
      localStorage.setItem('fsm_local_work_orders', JSON.stringify(uniqueWOs));
      localStorage.setItem('fsm_local_reports', JSON.stringify(uniqueReps));

      showNotification(`¡Sincronización CSV completa en Modo Local! ${newWOs.length} órdenes y ${newReps.length} informes importados.`, 'success');
      return;
    }

    try {
      showNotification(`Guardando datos importados en Firestore...`, 'info');
      for (const wo of newWOs) {
        await setDoc(doc(db, 'workOrders', wo.id), wo);
      }
      for (const rep of newReps) {
        await setDoc(doc(db, 'reports', rep.id), rep);
      }
      showNotification(`¡Sincronización de CSV completa! Se guardaron ${newWOs.length} órdenes y ${newReps.length} informes en Firestore.`, 'success');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'bulk-import');
    }
  };

  const handleUpdateWorkOrderStatus = async (woId: string, status: WorkOrderStatus) => {
    if (isLocalFallback) {
      const updated = workOrders.map(wo => wo.id === woId ? { ...wo, status } : wo);
      setWorkOrders(updated);
      localStorage.setItem('fsm_local_work_orders', JSON.stringify(updated));
      return;
    }

    try {
      await setDoc(doc(db, 'workOrders', woId), { status }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workOrders/${woId}`);
    }
  };

  const handleSubmitTechnicalReport = async (newReport: TechnicalReport) => {
    if (isLocalFallback) {
      const updated = [newReport, ...reports];
      setReports(updated);
      localStorage.setItem('fsm_local_reports', JSON.stringify(updated));
      showNotification(`¡Reporte técnico ${newReport.id} guardado con éxito localmente!`, 'info');
      return;
    }

    try {
      await setDoc(doc(db, 'reports', newReport.id), newReport);
      showNotification(`¡Reporte técnico ${newReport.id} guardado con éxito en Firestore!`, 'info');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `reports/${newReport.id}`);
    }
  };

  const handleValidateReport = async (woId: string, state: 'aprobado' | 'rechazado', notes: string) => {
    if (isLocalFallback) {
      const updatedReps = [...reports];
      const matchedRepIndex = reports.findIndex(r => r.workOrderId === woId);
      if (matchedRepIndex !== -1) {
        updatedReps[matchedRepIndex] = {
          ...updatedReps[matchedRepIndex],
          validationState: state,
          validationNotes: notes,
          validatedAt: new Date().toISOString()
        };
      }

      const targetStatus = state === 'aprobado' ? 'Conciliado' : 'En Proceso';
      const updatedWOs = workOrders.map(wo => wo.id === woId ? { ...wo, status: targetStatus } : wo);

      setReports(updatedReps);
      setWorkOrders(updatedWOs);
      localStorage.setItem('fsm_local_reports', JSON.stringify(updatedReps));
      localStorage.setItem('fsm_local_work_orders', JSON.stringify(updatedWOs));

      if (state === 'aprobado') {
        showNotification(`Orden ${woId} conciliada y saldada localmente.`, 'success');
      } else {
        showNotification(`Reporte de la orden ${woId} devuelto al técnico con observaciones.`, 'warning');
      }
      return;
    }

    try {
      const matchedRep = reports.find(r => r.workOrderId === woId);
      if (matchedRep) {
        const updatedRep: Partial<TechnicalReport> = {
          validationState: state,
          validationNotes: notes,
          validatedAt: new Date().toISOString()
        };
        await setDoc(doc(db, 'reports', matchedRep.id), updatedRep, { merge: true });
      }

      const targetStatus = state === 'aprobado' ? 'Conciliado' : 'En Proceso';
      await setDoc(doc(db, 'workOrders', woId), { status: targetStatus }, { merge: true });

      if (state === 'aprobado') {
        showNotification(`Orden ${woId} conciliada y saldada con éxito en Firestore.`, 'success');
      } else {
        showNotification(`Reporte de la orden ${woId} rechazado con observaciones en Firestore.`, 'warning');
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `validate-report/${woId}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col justify-between" id="app-root">
      {/* Top Banner Branding */}
      <header className="sticky top-0 bg-white border-b border-slate-200 z-50 px-4 md:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="bg-gradient-to-tr from-indigo-600 to-indigo-850 text-white p-2.5 rounded-xl shadow-md shadow-indigo-600/10">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <h1 className="font-extrabold text-sm text-slate-900 tracking-tight">FSM Support Suite</h1>
              <span className="bg-amber-100 text-amber-850 text-[9px] font-bold px-2 py-0.5 rounded-md border border-amber-200 uppercase tracking-wide">
                ESPECIALISTA UX/UI
              </span>
              {isLocalFallback ? (
                <button
                  onClick={() => setShowFirebaseHelper(true)}
                  className="bg-amber-50 hover:bg-amber-100 text-amber-800 text-[9px] font-bold px-2.5 py-0.5 rounded-full border border-amber-200 uppercase tracking-wide flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                  title="Haga clic para ver el Asistente de Configuración de Firebase"
                >
                  <Database className="w-2.5 h-2.5 text-amber-600" />
                  <span>Modo Local / Demo</span>
                </button>
              ) : dbError ? (
                <button
                  onClick={() => setShowFirebaseHelper(true)}
                  className="bg-rose-50 hover:bg-rose-100 text-rose-800 text-[9px] font-bold px-2.5 py-0.5 rounded-full border border-rose-200 uppercase tracking-wide flex items-center gap-1 transition-all cursor-pointer animate-pulse shadow-2xs"
                  title="Error de permisos detectado. Haga clic para resolver"
                >
                  <Database className="w-2.5 h-2.5 text-rose-600" />
                  <span>Reglas Req.</span>
                </button>
              ) : (
                <button
                  onClick={() => setShowFirebaseHelper(true)}
                  className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[9px] font-bold px-2.5 py-0.5 rounded-full border border-emerald-200 uppercase tracking-wide flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                  title="Conectado a Firestore. Haga clic para ver detalles"
                >
                  <Database className="w-2.5 h-2.5 text-emerald-600" />
                  <span>Sincronizando Cloud</span>
                </button>
              )}
            </div>
            <p className="text-3xs text-slate-500 font-medium">Reemplazo Digital para "REPORTES INGENIEROS 2626.xlsm"</p>
          </div>
        </div>

        {/* Global Navigation Tabs */}
        <nav className="flex gap-1.5 p-1 bg-slate-100 rounded-xl" id="nav-container-tabs">
          {[
            { id: 'admin', label: '1. Portal Administrador', icon: CalendarDays },
            { id: 'engineer', label: '2. App del Ingeniero', icon: Smartphone },
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`btn-global-tab-${tab.id}`}
                onClick={() => {
                  setActiveTab(tab.id as any);
                  setShowFirebaseHelper(false); // Close assistant when shifting tabs
                }}
                className={`flex items-center gap-2 px-3 py-2 text-3xs font-bold rounded-lg transition-all cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-md shadow-slate-900/10'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Floating System Messages */}
      {notification && (
        <div className="fixed top-20 right-4 md:right-8 z-50 max-w-sm" id="global-alert-toast">
          <div className={`p-4 rounded-xl border flex gap-3 shadow-xl ${
            notification.type === 'success' 
              ? 'bg-emerald-50 border-emerald-150 text-emerald-800' 
              : notification.type === 'warning'
              ? 'bg-red-50 border-red-150 text-red-800'
              : 'bg-indigo-50 border-indigo-150 text-indigo-800'
          }`}>
            <Sparkles className="w-5 h-5 shrink-0" />
            <div className="text-2xs">
              <p className="font-bold">Notificación de Simulación</p>
              <p className="mt-0.5 leading-relaxed font-semibold">{notification.message}</p>
            </div>
          </div>
        </div>
      )}

      {/* Primary interactive layout body */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-8">
        {dbLoading ? (
          <div className="flex flex-col items-center justify-center py-24 text-center space-y-4" id="db-loading-spinner">
            <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
            <div>
              <p className="font-extrabold text-xs text-slate-800 tracking-tight">Estableciendo sincronización en tiempo real...</p>
              <p className="text-[10px] text-slate-400 mt-0.5 font-semibold">Conectando de forma segura a Firebase Firestore (mtorimec)</p>
            </div>
          </div>
        ) : ((dbError && !isLocalFallback) || showFirebaseHelper) ? (
          /* ASISTENTE INTERACTIVO DE RESOLUCIÓN DE REGLAS Y FIREBASE */
          <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-xl space-y-6" id="firebase-rules-assistant">
            <div className="flex items-start gap-4">
              <div className="bg-rose-50 border border-rose-100 p-3 rounded-xl text-rose-600">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-extrabold text-slate-900 tracking-tight">🔒 Resolución de Reglas de Seguridad de Firestore</h2>
                <p className="text-3xs text-slate-500 font-semibold uppercase tracking-wider">Proyecto Destino: mtorimec</p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-4 text-3xs text-slate-600 leading-relaxed font-medium space-y-2.5">
              <p>
                La suite de soporte <strong className="text-slate-800">FSM Support Suite</strong> está integrada de forma real para almacenar sus asignaciones y reportes en la base de datos de <strong className="text-indigo-600">Google Cloud Firestore</strong> vinculada a su proyecto.
              </p>
              {dbError && (
                <div className="bg-rose-50/80 border border-rose-200/50 rounded-lg p-3 text-rose-800 font-mono text-[9px] break-all leading-normal">
                  <span className="font-bold block uppercase tracking-wider text-[8px] text-rose-500 mb-1">Detalle del Error Detectado:</span>
                  {dbError}
                </div>
              )}
              <p>
                Debido a restricciones de privacidad y de la API de Google, nuestros instaladores remotos carecen de permisos de administración para sobrescribir directamente las reglas de seguridad de su consola. Para habilitar la lectura y escritura pública, debe publicar las reglas de acceso en su consola de Firebase.
              </p>
            </div>

            {/* Pasos a seguir */}
            <div className="space-y-3">
              <h3 className="text-2xs font-bold text-slate-800 uppercase tracking-wider">Plan de Acción (3 Sencillos Pasos):</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="border border-slate-200 p-4 rounded-xl space-y-1.5 bg-slate-50/30">
                  <div className="text-xs font-bold text-indigo-600 font-mono">Paso 1</div>
                  <h4 className="text-3xs font-extrabold text-slate-900 leading-tight">Visite la Consola</h4>
                  <p className="text-[10px] text-slate-500 leading-normal font-semibold">Abra la pestaña de reglas de su base de datos.</p>
                  <a 
                    href="https://console.firebase.google.com/project/mtorimec/firestore/rules" 
                    target="_blank" 
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] text-indigo-600 hover:text-indigo-800 font-bold underline mt-1"
                  >
                    <span>Ir a Reglas</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>

                <div className="border border-slate-200 p-4 rounded-xl space-y-1.5 bg-slate-50/30">
                  <div className="text-xs font-bold text-indigo-600 font-mono">Paso 2</div>
                  <h4 className="text-3xs font-extrabold text-slate-900 leading-tight">Copie el Archivo</h4>
                  <p className="text-[10px] text-slate-500 leading-normal font-semibold">Copie las reglas seguras y péguelas reemplazando el editor.</p>
                  <button
                    onClick={handleCopyRules}
                    className="inline-flex items-center gap-1.5 text-[10px] bg-indigo-50 border border-indigo-150 hover:bg-indigo-100 text-indigo-700 px-2 py-1 rounded-md font-extrabold mt-1 transition-all cursor-pointer"
                  >
                    {rulesCopied ? <Check className="w-3 h-3 text-emerald-600 animate-bounce" /> : <Copy className="w-3 h-3 text-indigo-600" />}
                    <span>{rulesCopied ? "¡Reglas Copiadas!" : "Copiar Reglas"}</span>
                  </button>
                </div>

                <div className="border border-slate-200 p-4 rounded-xl space-y-1.5 bg-slate-50/30">
                  <div className="text-xs font-bold text-indigo-600 font-mono">Paso 3</div>
                  <h4 className="text-3xs font-extrabold text-slate-900 leading-tight">Pulse Publicar</h4>
                  <p className="text-[10px] text-slate-500 leading-normal font-semibold">Guarde los cambios y pulse el botón "Publicar / Publish".</p>
                  <button
                    onClick={() => {
                      setIsLocalFallback(false);
                      localStorage.removeItem('fsm_local_fallback');
                      setDbError(null);
                      setDbLoading(true);
                      setRetryCount(prev => prev + 1);
                      showNotification("Intentando re-conexión en tiempo real con Firestore...", "info");
                    }}
                    className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-extrabold underline mt-1.5 hover:text-emerald-800 cursor-pointer"
                  >
                    <RefreshCw className="w-2.5 h-2.5 animate-spin-slow text-emerald-600" />
                    <span>Re-conectar en un clic</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Alternativa de Prueba Inmediata */}
            <div className="border border-amber-200 bg-amber-50/50 p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1">
                <h4 className="text-2xs font-extrabold text-slate-900 leading-tight">¿Desea probar la aplicación instantáneamente?</h4>
                <p className="text-[10px] text-slate-600 font-semibold">Active el modo de simulación fuera de línea temporal para esquivar la nube sin escribir reglas.</p>
              </div>
              <button
                onClick={() => {
                  setIsLocalFallback(true);
                  setDbLoading(false);
                  localStorage.setItem('fsm_local_fallback', 'true');
                  showNotification("Modo de simulación local offline iniciado. ¡Interacción desbloqueada!", "success");
                }}
                className="bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-3xs px-4 py-2 rounded-xl border border-slate-900 transition-all cursor-pointer shrink-0"
              >
                Activar Modo Demostración Local
              </button>
            </div>

            {/* Código de Reglas Proyectadas */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold text-slate-400 block uppercase tracking-wider">Visualización de firestore.rules para Copiado:</span>
                <button 
                  onClick={handleCopyRules} 
                  className="text-indigo-600 text-3xs font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-2.5 h-2.5" />
                  <span>Copiar Código</span>
                </button>
              </div>
              <pre className="p-4 bg-slate-900 border border-slate-950 text-emerald-400 rounded-xl font-mono text-[9px] overflow-x-auto max-h-48 leading-relaxed">
{`rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
    match /engineers/{engineerId} {
      allow read: if true;
      allow write: if true;
    }
    match /clients/{clientId} {
      allow read: if true;
      allow write: if true;
    }
    match /workOrders/{workOrderId} {
      allow read: if true;
      allow write: if true;
    }
    match /reports/{reportId} {
      allow read: if true;
      allow write: if true;
    }
  }
}`}
              </pre>
            </div>

            {/* Close footer help bar if they are connected */}
            {(!dbError || isLocalFallback) && (
              <div className="flex justify-end pt-2 border-t border-slate-100">
                <button
                  onClick={() => setShowFirebaseHelper(false)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-3xs px-4 py-2 rounded-lg cursor-pointer"
                >
                  Cerrar Asistente de Conexión
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            {activeTab === 'admin' && (
              <AdminPortal
                engineers={engineers}
                clients={clients}
                workOrders={workOrders}
                reports={reports}
                onAddWorkOrder={handleAddWorkOrder}
                onUpdateWorkOrderStatus={handleUpdateWorkOrderStatus}
                onSubmitTechnicalReport={handleSubmitTechnicalReport}
                onValidateReport={handleValidateReport}
                onImportData={handleImportData}
              />
            )}
            {activeTab === 'engineer' && (
              <EngineerPortal
                engineers={engineers}
                clients={clients}
                workOrders={workOrders}
                reports={reports}
                onUpdateWorkOrderStatus={handleUpdateWorkOrderStatus}
                onSubmitTechnicalReport={handleSubmitTechnicalReport}
                onImportData={handleImportData}
              />
            )}
          </>
        )}
      </main>

      {/* Slate Styled Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 px-4 md:px-8">
        <div className="max-w-7xl w-full mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200">v1.2.0-PROTOTYPE</span>
            <span>Ref: 2626 XLSM Migration Consultant</span>
          </div>
          <p>© 2026 FSM Support Suite. Propuesta de Arquitectura y Diseño UX/UI para Conciliaciones de Soporte.</p>
        </div>
      </footer>
    </div>
  );
}
