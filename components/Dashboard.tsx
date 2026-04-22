import React, { useEffect, useState } from 'react';
import { ApiService } from '../services/api';
import { Maintenance, MaintenanceStatus, EquipmentType, Company, Technician, Visit, MaintenanceType, ManufacturingUnit, User } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area } from 'recharts';
import { CheckCircle, Clock, Package, Activity, TrendingUp, AlertTriangle, Timer, Calendar, User as UserIcon, Briefcase, ChevronRight, Building2, Loader2 } from 'lucide-react';
import { differenceInDays, parseISO, format, subMonths, isWithinInterval, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { toast } from 'sonner';

const COLORS = ['#3B82F6', '#F59E0B', '#10B981', '#6366F1'];

interface DashboardProps {
  isDark: boolean;
  currentUser: User;
}

const Dashboard: React.FC<DashboardProps> = ({ isDark, currentUser }) => {
  const [maintenances, setMaintenances] = useState<Maintenance[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [types, setTypes] = useState<EquipmentType[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [units, setUnits] = useState<ManufacturingUnit[]>([]);
  const [unitFilter, setUnitFilter] = useState('');
  
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        setLoading(true);
        // Busca todos os dados paralelamente para máxima performance
        const [maintData, visitData, compData, typeData, techData, unitData] = await Promise.all([
          ApiService.getMaintenances(),
          ApiService.getVisits(),
          ApiService.getCompanies(),
          ApiService.getEquipmentTypes(),
          ApiService.getTechnicians(),
          ApiService.getManufacturingUnits()
        ]);
        
        setMaintenances(maintData);
        setVisits(visitData);
        setCompanies(compData);
        setTypes(typeData);
        setTechnicians(techData);
        setUnits(unitData);
      } catch (error) {
        console.error("Erro ao carregar dados do dashboard:", error);
        toast.error("Erro ao carregar os indicadores.");
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, []);

  // --- Filtered Data ---
  // Proteção para snake_case do backend
  const filteredMaintenances = maintenances.filter(m => {
      const uId = m.unitId || (m as any).unit_id;
      return !unitFilter || uId === unitFilter;
  });
  
  const filteredVisits = visits.filter(v => {
      const uId = v.unitId || (v as any).unit_id;
      return !unitFilter || uId === unitFilter;
  });

  // --- Calculations ---

  const totalMaintenance = filteredMaintenances.length;
  const activeMaintenances = filteredMaintenances.filter(m => m.status !== MaintenanceStatus.CONCLUDED && m.status !== MaintenanceStatus.CANCELED);
  const externalMaintenances = activeMaintenances.filter(m => m.type === MaintenanceType.EXTERNAL || !m.type);
  const warrantyMaintenances = activeMaintenances.filter(m => m.type === MaintenanceType.WARRANTY);
  const concludedMaintenances = filteredMaintenances.filter(m => m.status === MaintenanceStatus.CONCLUDED);
  const pendingInvoice = filteredMaintenances.filter(m => m.status === MaintenanceStatus.WAITING_INVOICE).length;

  // Average Turnaround
  let avgTurnaround = 0;
  const closedWithDates = concludedMaintenances.filter(m => {
      const sDate = m.shipmentDate || (m as any).shipment_date;
      const rDate = m.returnDate || (m as any).return_date;
      return sDate && rDate;
  });
  
  if (closedWithDates.length > 0) {
    const totalDays = closedWithDates.reduce((acc, m) => {
        const sDate = String(m.shipmentDate || (m as any).shipment_date);
        const rDate = String(m.returnDate || (m as any).return_date);
        return acc + differenceInDays(parseISO(rDate), parseISO(sDate));
    }, 0);
    avgTurnaround = Math.round(totalDays / closedWithDates.length);
  }

  // Chart: Status Distribution
  const statusData = [
    { name: 'Enviado', value: filteredMaintenances.filter(m => m.status === MaintenanceStatus.SENT).length },
    { name: 'Aguardando NF', value: pendingInvoice },
    { name: 'Concluído', value: concludedMaintenances.length },
  ];

  // Chart: Evolution (Last 6 months volume)
  const getEvolutionData = () => {
    const data = [];
    for (let i = 5; i >= 0; i--) {
        const date = subMonths(new Date(), i);
        const start = startOfMonth(date);
        const end = endOfMonth(date);
        const monthLabel = format(date, 'dd/MM');

        const count = filteredMaintenances.filter(m => {
            const d = m.date ? parseISO(m.date) : null;
            return d && isWithinInterval(d, { start, end });
        }).length + filteredVisits.filter(v => {
            return isWithinInterval(parseISO(v.date), { start, end });
        }).length;

        data.push({ name: monthLabel, volume: count });
    }
    return data;
  };
  const evolutionData = getEvolutionData();

  // Chart: Top Companies/Sectors (Volume by Vendor)
  const vendorData = companies.map(c => {
    const manutencoes = filteredMaintenances.filter(m => (m.companyId || (m as any).company_id) === c.id).length;
    return {
      name: c.name.length > 15 ? c.name.substring(0, 15) + '...' : c.name,
      full_name: c.name,
      manutencoes
    };
  }).filter(d => d.manutencoes > 0).sort((a,b) => b.manutencoes - a.manutencoes).slice(0, 5);

  // Widget: Top Technicians
  const topTechnicians = technicians.map(t => {
      const visitCount = filteredVisits.filter(v => (v.technicianId || (v as any).technician_id) === t.id).length;
      return { ...t, count: visitCount };
  }).sort((a, b) => b.count - a.count).slice(0, 3);

  // Greeting
  const currentHour = new Date().getHours();
  const greeting = currentHour < 12 ? 'Bom dia' : currentHour < 18 ? 'Boa tarde' : 'Boa noite';
  const todayFormatted = format(new Date(), "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR });
  const capitalizedDate = todayFormatted.charAt(0).toUpperCase() + todayFormatted.slice(1);

  // --- Helper Components ---

  const KPICard = ({ title, value, subtitle, icon: Icon, colorClass, bgClass, borderColorClass }: any) => (
    <div className={`bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border ${borderColorClass} flex items-center justify-between transition-all duration-200 hover:shadow-md h-full`}>
       <div className="flex items-center space-x-4">
          <div className={`p-4 rounded-xl ${bgClass}`}>
            <Icon className={`w-8 h-8 ${colorClass}`} />
          </div>
          <div>
            <h3 className="text-3xl font-bold text-gray-900 dark:text-white">{value}</h3>
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
            {subtitle && <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{subtitle}</p>}
          </div>
       </div>
    </div>
  );

  const axisColor = isDark ? '#9CA3AF' : '#6B7280';
  const tooltipStyle = {
    backgroundColor: isDark ? '#1F2937' : '#FFFFFF',
    borderColor: isDark ? '#374151' : '#E5E7EB',
    color: isDark ? '#F3F4F6' : '#111827',
    borderRadius: '8px',
    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
  };

  // Renderização de carregamento inicial
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[400px] space-y-4">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
        <p className="text-gray-500 dark:text-gray-400">Montando seu dashboard...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      
      {/* 1. Header Section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
         <div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-1 flex items-center">
                <Calendar className="w-3 h-3 mr-1" />
                {capitalizedDate}
            </p>
            <h2 className="text-3xl font-bold text-gray-800 dark:text-white tracking-tight">
                {greeting}, <span className="text-blue-600 dark:text-blue-400">{currentUser.name}</span>
            </h2>
            <p className="text-gray-500 dark:text-gray-400">Visão geral da operação de TI e manutenção.</p>
         </div>

         {/* Global Unit Filter */}
         <div className="flex items-center gap-3 bg-white dark:bg-gray-800 p-2 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
            <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
                <Building2 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <select 
                value={unitFilter} 
                onChange={(e) => setUnitFilter(e.target.value)}
                className="bg-transparent border-none text-sm font-black text-gray-700 dark:text-gray-200 focus:ring-0 cursor-pointer pr-8 uppercase tracking-widest outline-none"
            >
                <option value="">Todas as Unidades</option>
                {units.filter(u => u.active).map(u => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                ))}
            </select>
         </div>
      </div>

      {/* 2. KPI Grid (Full Width) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KPICard 
            title="Em Manutenção" 
            value={activeMaintenances.length} 
            subtitle={`${externalMaintenances.length} Externas | ${warrantyMaintenances.length} Garantias`}
            icon={Activity} 
            colorClass="text-blue-600 dark:text-blue-400" 
            bgClass="bg-blue-50 dark:bg-blue-900/20"
            borderColorClass="border-gray-100 dark:border-gray-700"
        />
        <KPICard 
            title="Pendência de NF" 
            value={pendingInvoice} 
            subtitle="Aguardando faturamento"
            icon={AlertTriangle} 
            colorClass="text-red-600 dark:text-red-400" 
            bgClass="bg-red-50 dark:bg-red-900/20"
            borderColorClass="border-red-100 dark:border-red-900/30"
        />
        <KPICard 
            title="Tempo Médio" 
            value={`${avgTurnaround} dias`} 
            subtitle="Média por reparo"
            icon={Timer} 
            colorClass="text-green-600 dark:text-green-400" 
            bgClass="bg-green-50 dark:bg-green-900/20"
            borderColorClass="border-gray-100 dark:border-gray-700"
        />
        <KPICard 
            title="Total de Visitas" 
            value={filteredVisits.length} 
            subtitle="Atendimentos realizados"
            icon={Briefcase} 
            colorClass="text-purple-600 dark:text-purple-400" 
            bgClass="bg-purple-50 dark:bg-purple-900/20"
            borderColorClass="border-gray-100 dark:border-gray-700"
        />
      </div>

      {/* 3. Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Evolution Chart (Big) */}
        <div className="lg:col-span-8 bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
           <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-6 flex items-center">
              <TrendingUp className="w-5 h-5 mr-2 text-blue-500" />
              Evolução Semanal de Atendimentos
           </h3>
           <div className="h-80 w-full">
             <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={evolutionData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                        <linearGradient id="colorVol" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#3B82F6" stopOpacity={0}/>
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#374151' : '#F3F4F6'} />
                    <XAxis dataKey="name" stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Area type="monotone" dataKey="volume" stroke="#3B82F6" strokeWidth={3} fillOpacity={1} fill="url(#colorVol)" />
                </AreaChart>
             </ResponsiveContainer>
           </div>
        </div>

        {/* Status Gauge (Side) */}
        <div className="lg:col-span-4 bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col">
            <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-2 flex items-center">
               <Clock className="w-5 h-5 mr-2 text-green-500" />
               Status Geral
            </h3>
            <div className="flex-1 min-h-[300px] relative">
               <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      cx="50%"
                      cy="50%"
                      innerRadius={80}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                      stroke="none"
                    >
                      {statusData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend verticalAlign="bottom" height={36} />
                  </PieChart>
               </ResponsiveContainer>
               {/* Center Text for Donut */}
               <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-8">
                    <span className="text-4xl font-bold text-gray-900 dark:text-white">{totalMaintenance}</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">Total</span>
               </div>
            </div>
        </div>

        {/* Volume by Sector (Bar Chart) */}
        <div className="lg:col-span-4 bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
             <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-6 flex items-center">
                <Package className="w-5 h-5 mr-2 text-purple-500" />
                Volume por Fornecedor
             </h3>
             <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                   <BarChart data={vendorData} layout="vertical" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={isDark ? '#374151' : '#F3F4F6'} />
                      <XAxis type="number" hide />
                      <YAxis dataKey="name" type="category" width={100} stroke={axisColor} fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={tooltipStyle} cursor={{fill: 'transparent'}} />
                      <Bar dataKey="manutencoes" fill="#8B5CF6" radius={[0, 4, 4, 0]} barSize={12} />
                   </BarChart>
                </ResponsiveContainer>
             </div>
        </div>

        {/* Top Technicians (List) */}
        <div className="lg:col-span-4 bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
             <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-bold text-gray-800 dark:text-white flex items-center">
                    <UserIcon className="w-5 h-5 mr-2 text-yellow-500" />
                    Top Técnicos
                </h3>
             </div>
             <div className="space-y-4">
                {topTechnicians.map((tech, idx) => (
                    <div key={tech.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg">
                        <div className="flex items-center space-x-3">
                             <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${idx === 0 ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300'}`}>
                                 {idx + 1}
                             </div>
                             <div>
                                 <p className="text-sm font-semibold text-gray-900 dark:text-white">{tech.name}</p>
                                 <p className="text-xs text-gray-500 dark:text-gray-400">Líder em execuções</p>
                             </div>
                        </div>
                        <div className="flex items-center text-sm font-bold text-blue-600 dark:text-blue-400">
                            <Briefcase className="w-4 h-4 mr-1" />
                            {tech.count}
                        </div>
                    </div>
                ))}
                {topTechnicians.length === 0 && <p className="text-gray-500 text-sm text-center py-4">Sem dados.</p>}
             </div>
        </div>

        {/* Critical Alerts (List) */}
        <div className="lg:col-span-4 bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
             <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-6 flex items-center">
                <AlertTriangle className="w-5 h-5 mr-2 text-red-500" />
                Setores Críticos
             </h3>
             <div className="space-y-4">
                 {pendingInvoice > 0 ? (
                    <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/30">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="font-semibold text-red-700 dark:text-red-400 text-sm">Aguardando Faturamento</p>
                                <p className="text-xs text-red-600/80 dark:text-red-400/70 mt-1">Alta prioridade financeira</p>
                            </div>
                            <span className="text-xl font-bold text-red-700 dark:text-red-400">{pendingInvoice}</span>
                        </div>
                        <div className="w-full bg-red-200 dark:bg-red-900/50 h-1.5 rounded-full mt-3">
                             <div className="bg-red-500 h-1.5 rounded-full" style={{ width: '70%' }}></div>
                        </div>
                    </div>
                 ) : (
                     <div className="p-4 text-center text-sm text-gray-500 dark:text-gray-400">
                         Nenhum alerta crítico no momento.
                     </div>
                 )}

                 {activeMaintenances.length > 5 && (
                     <div className="p-4 rounded-lg bg-orange-50 dark:bg-orange-900/10 border border-orange-100 dark:border-orange-900/30">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="font-semibold text-orange-700 dark:text-orange-400 text-sm">Alta Demanda</p>
                                <p className="text-xs text-orange-600/80 dark:text-orange-400/70 mt-1">Muitos itens em manutenção</p>
                            </div>
                        </div>
                    </div>
                 )}
             </div>
        </div>

      </div>

    </div>
  );
};

export default Dashboard;