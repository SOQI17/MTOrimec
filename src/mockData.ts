import { Engineer, Client, WorkOrder, TechnicalReport } from './types';

export const mockEngineers: Engineer[] = [
  {
    id: 'ENG-001',
    name: 'Ing. Eduardo Rivas',
    specialty: 'Aire Acondicionado / HVAC',
    email: 'eduardo.rivas@soporte.com',
    phone: '+52 55 4123 4567',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80',
    availability: 'Disponible',
    skills: ['Sistemas Chiller VRF', 'Compresores de Tornillo', 'Termografía Infrarroja']
  },
  {
    id: 'ENG-002',
    name: 'Ing. Sixto Ortega',
    specialty: 'Electricidad Potencia',
    email: 'sixto.ortega@soporte.com',
    phone: '+52 55 4123 8899',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80',
    availability: 'En Campo',
    skills: ['Subestaciones de Media Tensión', 'Generadores Diésel Caterpillar', 'PLC Siemens']
  },
  {
    id: 'ENG-003',
    name: 'Ing. Andrés Castro',
    specialty: 'Redes y Telecomunicaciones',
    email: 'andres.castro@soporte.com',
    phone: '+52 55 9876 5432',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    availability: 'Disponible',
    skills: ['Fibra Óptica Monomodo/Multimodo', 'Switching & Routing Cisco', 'Sistemas de Respaldo UPS']
  },
  {
    id: 'ENG-004',
    name: 'Ing. Francisco López',
    specialty: 'Sistemas Hidráulicos',
    email: 'francisco.lopez@soporte.com',
    phone: '+52 55 1122 3344',
    avatar: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?w=150&auto=format&fit=crop&q=80',
    availability: 'Disponible',
    skills: ['Sistemas Contra Incendios NFPA', 'Bombas de Presión Variable', 'Sistemas de Filtración de Agua']
  },
  {
    id: 'ENG-005',
    name: 'Ing. Daniel Ortiz',
    specialty: 'Seguridad y Control de Acceso',
    email: 'daniel.ortiz@soporte.com',
    phone: '+52 55 5566 7788',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    availability: 'Inactivo',
    skills: ['CCTV Hikvision Enterprise', 'Biometría Suprema Access', 'Alarmas Contra Incendio Bosch']
  }
];

export const mockClients: Client[] = [
  {
    id: 'CLI-101',
    name: 'Corporativo Arcos',
    address: 'Av. Paseo de la Reforma 2600, Lomas de Chapultepec, CDMX',
    industry: 'Sector Inmobiliario / Oficinas',
    contactName: 'Lic. Gerardo Alcocer',
    contactPhone: '+52 55 9011 2233',
    installedEquipments: ['Sistema Chiller Trane de 150 TR', 'Subestación Eléctrica 450 KVA', 'Servidor Central Rack Cisco'],
    coordinates: { lat: 19.4265, lng: -99.2081 }
  },
  {
    id: 'CLI-102',
    name: 'Hospital General Ángeles',
    address: 'Camino a Santa Teresa 1055, Héroes de Padierna, CDMX',
    industry: 'Salud / Clínicas',
    contactName: 'Dra. Elena Ramos (Gerente Médica)',
    contactPhone: '+52 55 7766 5544',
    installedEquipments: ['Generador Diésel Caterpillar de Emergencia 1200KW', 'Sistema de Aire Filtrado Quirófano HEPA', 'Bomba Hidráulica de Osmosis Inversa'],
    coordinates: { lat: 19.3090, lng: -99.2312 }
  },
  {
    id: 'CLI-103',
    name: 'Fábrica Indumetal S.A.',
    address: 'Calle Metalurgia 412, Zona Industrial Vallejo, CDMX',
    industry: 'Manufactura Pesada',
    contactName: 'Ing. Rafael Gómez',
    contactPhone: '+52 55 8899 0011',
    installedEquipments: ['Prensa Hidráulica de 500 Toneladas', 'Subestación Eléctrica Industrial 1.2 MVA', 'Sistema CCTV Bosch con 48 Cámaras de Monitoreo'],
    coordinates: { lat: 19.4891, lng: -99.1622 }
  },
  {
    id: 'CLI-104',
    name: 'Torre Titanium',
    address: 'Prol. Paseo de la Reforma 1230, Santa Fe, CDMX',
    industry: 'Corporativa',
    contactName: 'Ing. Laura Valdés (Mantenimiento)',
    contactPhone: '+52 55 1234 5678',
    installedEquipments: ['Elevadores Otis de Alta Velocidad (x6)', 'Sistema VRF York para Confort Climático', 'Bucle de Red de Datos Fibra Óptica FibraLink'],
    coordinates: { lat: 19.3621, lng: -99.2705 }
  },
  {
    id: 'CLI-105',
    name: 'Centro Logístico DHL Express',
    address: 'Av. de las Industrias 50, Naucalpan, EdoMex',
    industry: 'Logística',
    contactName: 'Lic. Roberto Palazuelos',
    contactPhone: '+52 55 3344 5566',
    installedEquipments: ['Banda Clasificadora Eléctrica Sorcon', 'Puertas de Acceso Vehicular Automatizadas (x12)', 'UPS Emerson de 80KVA Crítico'],
    coordinates: { lat: 19.4795, lng: -99.2291 }
  }
];

export const mockWorkOrders: WorkOrder[] = [
  {
    id: 'WO-2026-001',
    clientId: 'CLI-101',
    engineerId: 'ENG-001',
    plannedDate: '2026-03-02',
    type: 'Preventivo',
    status: 'Realizado', // Technically done but needs report submission or reconciliation
    equipmentName: 'Sistema Chiller Trane de 150 TR',
    notes: 'Mantenimiento semestral programado. Cambio de filtros del evaporador y limpieza química general de serpentines.'
  },
  {
    id: 'WO-2026-002',
    clientId: 'CLI-102',
    engineerId: 'ENG-002',
    plannedDate: '2026-03-02',
    type: 'Preventivo',
    status: 'En Proceso', // Sixtos' active job
    equipmentName: 'Generador Diésel Caterpillar de Emergencia 1200KW',
    notes: 'Prueba de arranque por falla de voltaje y verificación de niveles de diésel, refrigerante y baterías.'
  },
  {
    id: 'WO-2026-003',
    clientId: 'CLI-103',
    engineerId: 'ENG-004',
    plannedDate: '2026-03-03',
    type: 'Correctivo',
    status: 'Pendiente', // Scheduled tomorrow
    equipmentName: 'Prensa Hidráulica de 500 Toneladas',
    notes: 'Se reporta una fuga de fluido hidráulico en el pistón principal izquierdo. El equipo presenta pérdida de fuerza de presión.'
  },
  {
    id: 'WO-2026-004',
    clientId: 'CLI-105',
    engineerId: 'ENG-003',
    plannedDate: '2026-03-02',
    type: 'Instalación',
    status: 'Reportado', // Finished and engineer submitted their report, pending admin approval
    equipmentName: 'UPS Emerson de 80KVA Crítico',
    notes: 'Configuración y puesta en marcha del nuevo bloque de baterías auxiliares de respaldo para la sala de servidores principal.'
  },
  {
    id: 'WO-2026-005',
    clientId: 'CLI-104',
    engineerId: 'ENG-001',
    plannedDate: '2026-02-28',
    type: 'Preventivo',
    status: 'Conciliado', // Approved and settled historically
    equipmentName: 'Sistema VRF York para Confort Climático',
    notes: 'Revisión mensual de presiones de gas r410a, limpieza de condensadoras en terraza de piso 24.'
  },
  {
    id: 'WO-2026-006',
    clientId: 'CLI-101',
    engineerId: 'ENG-005',
    plannedDate: '2026-03-05',
    type: 'Calibración',
    status: 'Pendiente',
    equipmentName: 'Servidor Central Rack Cisco',
    notes: 'Prueba general de redundancia, monitoreo de temperatura de gabinete y calibración de supresor de picos térmico.'
  }
];

export const mockReports: TechnicalReport[] = [
  {
    id: 'REP-001',
    workOrderId: 'WO-2026-004',
    executionDate: '2026-03-02',
    hoursSpent: 4.5,
    technicalFindings: 'Se inspeccionó el rack de baterías anterior. Estaban sulfatadas y no retenían la carga (caída a 9V en simulación de descarga). El banco UPS Emerson funcionaba en modo ByPass automático. Se desinstalaron con seguridad.',
    actionsTaken: 'Desconexión del bus DC. Retiro físico de 16 baterías monoblock usadas. Limpieza interna del gabinete de racks con limpiador dieléctrico. Instalación de las nuevas 16 baterías Emerson Lead-Acid. Conexión en serie-paralelo, configuración de parámetros flotación en display UPS a 13.6V/celda. Arranque exitoso de UPS en modo normal sin alertas.',
    materialsUsed: [
      { item: 'Baterías Estacionarias Emerson 12V 100AH', qty: 16 },
      { item: 'Terminales de cobre y cable calibre 4 AWG', qty: 4 },
      { item: 'Bote Spray de Limpiador Dieléctrico contactor', qty: 1 }
    ],
    nextRecommendations: 'Programar revisión preventiva de tensiones de celda en 6 meses. No exceder 25 grados centígrados en la sala técnica (aire de confort de la sala de servidores está actualmente configurado correcto a 19°C).',
    technicianSignature: 'Ing. Andrés Castro',
    clientSignatureName: 'Lic. Roberto Palazuelos',
    validationState: 'pendiente' // Starts as pending admin validation
  },
  {
    id: 'REP-005',
    workOrderId: 'WO-2026-005',
    executionDate: '2026-02-28',
    hoursSpent: 3.0,
    technicalFindings: 'Presión de succión en línea 1: 115 psi. Línea 2: 110 psi (valores correctos para gas R410a a temp ambiente de 22°C). Ventilador soplador de condensador acumulaba polvo industrial. Consumo eléctrico en operación estable dentro de rango nominal (12.4 Amperios por línea).',
    actionsTaken: 'Soplado con nitrógeno seco, lavado a presión suave de láminas de serpentines condensadores mecánicos York. Reapriete de tornillería en bornera eléctrica principal e inspección visual de capacitores de arranque (sin abombamiento).',
    materialsUsed: [
      { item: 'Limpiador Espumoso Serpentín Quimco', qty: 2 },
      { item: 'Trapo microfibra industrial', qty: 3 }
    ],
    nextRecommendations: 'Monitorear posible desgaste en chumaceras del motor extractor en la próxima visita mensual, se detectó una pequeña vibración audible.',
    technicianSignature: 'Ing. Eduardo Rivas',
    clientSignatureName: 'Ing. Laura Valdés',
    validationState: 'aprobado',
    validationNotes: 'Conciliado en conciliador del Excel el día 29 de Febrero. Todo coincide perfectamente con lo solicitado en la cotización.',
    validatedAt: '2026-02-29'
  }
];
