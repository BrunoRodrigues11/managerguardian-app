import React, { useEffect, useState } from 'react';
import { ApiService } from '../services/api'; // Mudamos para o novo ApiService
import { Maintenance, Visit, EquipmentType, FinancialRecord, FinancialStatus, MaintenanceType } from '../types';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area, ComposedChart } from 'recharts';
import { TrendingUp, TrendingDown, Activity, ShieldCheck, AlertTriangle, DollarSign, Loader2 } from 'lucide-react';
import { format, subMonths, startOfMonth, endOfMonth, isWithinInterval, subDays, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const Analysis: React.FC = () => {
  const [maintenances, setMaintenances] = useState<Maintenance[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [equipTypes, setEquipTypes] = useState<EquipmentType[]>([]);
  const [financials, setFinancials] = useState<FinancialRecord[]>([]);
  
  // Novos estados para gerenciar a requisição à API
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        setLoading(true);
        // Usamos Promise.all para disparar as 4 requisições ao mesmo tempo (muito mais rápido!)
        const [maintData, visitData, typeData, finData] = await Promise.all([
          ApiService.getMaintenances(),
          ApiService.getVisits(),
          ApiService.getEquipmentTypes(),
          ApiService.getFinancialRecords()
        ]);

        setMaintenances(maintData);
        setVisits(visitData);
        setEquipTypes(typeData);
        setFinancials(finData);
      } catch (err) {
        console.error('Erro ao carregar dados da análise:', err);
        setError('Não foi possível carregar os dados do painel.');
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, []);

  // --- Data Processing Helpers ---
  // (Nota: Adicionado suporte para snake_case vindo do PostgreSQL)

  // 1. Stability Index Calculation
  const calculateStability = () => {
    const today = new Date();
    const last30DaysStart = subDays(today, 30);
    
    const recentMaintenance = maintenances.filter(m => {
        const dateStr = m.shipmentDate || (m as any).shipment_date;
        const d = dateStr ? parseISO(dateStr) : new Date(); 
        return isWithinInterval(d, { start: last30DaysStart, end: today });
    }).length;
    
    const recentVisits = visits.filter(v => 
        isWithinInterval(parseISO(v.date), { start: last30DaysStart, end: today })
    ).length;

    const totalRecentIncidents = recentMaintenance + recentVisits;
    const stabilityThreshold = 20; 
    let index = 100 - ((totalRecentIncidents / stabilityThreshold) * 50); 
    
    return Math.max(0, Math.min(100, Math.round(index)));
  };

  const stabilityIndex = calculateStability();
  let stabilityLabel = 'Crítico';
  let stabilityColor = 'text-red-600 bg-red-50 dark:bg-red-900/20 dark:text-red-400';
  if (stabilityIndex >= 80) { stabilityLabel = 'Excelente'; stabilityColor = 'text-green-600 bg-green-50 dark:bg-green-900/20 dark:text-green-400'; }
  else if (stabilityIndex >= 50) { stabilityLabel = 'Atenção'; stabilityColor = 'text-yellow-600 bg-yellow-50 dark:bg-yellow-900/20 dark:text-yellow-400'; }

  // 2. Trend Data (Last 6 Months)
  const getTrendData = () => {
    const data = [];
    for (let i = 5; i >= 0; i--) {
      const date = subMonths(new Date(), i);
      const start = startOfMonth(date);
      const end = endOfMonth(date);
      const monthLabel = format(date, 'MMM', { locale: ptBR }).toUpperCase();

      const mExtCount = maintenances.filter(m => {
         const dateStr = m.shipmentDate || (m as any).shipment_date;
         const d = dateStr ? parseISO(dateStr) : null;
         return d && isWithinInterval(d, { start, end }) && (m.type === MaintenanceType.EXTERNAL || !m.type);
      }).length;

      const mGarCount = maintenances.filter(m => {
         const dateStr = m.shipmentDate || (m as any).shipment_date;
         const d = dateStr ? parseISO(dateStr) : null;
         return d && isWithinInterval(d, { start, end }) && m.type === MaintenanceType.WARRANTY;
      }).length;

      const vCount = visits.filter(v => 
         isWithinInterval(parseISO(v.date), { start, end })
      ).length;

      data.push({
        name: monthLabel,
        Externa: mExtCount,
        Garantia: mGarCount,
        Visitas: vCount,
        Total: mExtCount + mGarCount + vCount
      });
    }
    return data;
  };
  const trendData = getTrendData();

  // 3. Fastest Growing Issues
  const getGrowthData = () => {
      const now = new Date();
      const currentStart = startOfMonth(now);
      const currentEnd = endOfMonth(now);
      const lastMonthStart = startOfMonth(subMonths(now, 1));
      const lastMonthEnd = endOfMonth(subMonths(now, 1));

      const countByType = (start: Date, end: Date) => {
          const counts: Record<string, number> = {};
          
          maintenances.forEach(m => {
              const dateStr = m.shipmentDate || (m as any).shipment_date;
              const equipId = m.equipmentTypeId || (m as any).equipment_type_id;
              const d = dateStr ? parseISO(dateStr) : null;
              if (d && isWithinInterval(d, { start, end }) && equipId) {
                  counts[equipId] = (counts[equipId] || 0) + 1;
              }
          });
          
          visits.forEach(v => {
              const equipId = v.equipmentTypeId || (v as any).equipment_type_id;
              if (equipId && isWithinInterval(parseISO(v.date), { start, end })) {
                  counts[equipId] = (counts[equipId] || 0) + 1;
              }
          });
          return counts;
      };

      const currentCounts = countByType(currentStart, currentEnd);
      const lastCounts = countByType(lastMonthStart, lastMonthEnd);

      const growthData = equipTypes.map(type => {
          const curr = currentCounts[type.id] || 0;
          const prev = lastCounts[type.id] || 0;
          const delta = curr - prev;
          return {
              name: type.name,
              current: curr,
              previous: prev,
              delta: delta
          };
      })
      .filter(item => item.current > 0 || item.previous > 0)
      .sort((a, b) => b.delta - a.delta)
      .slice(0, 5);

      return growthData;
  };
  const growthData = getGrowthData();

  // 4. Cost by Equipment Type
  const getCostByEquipType = () => {
      const sixMonthsAgo = startOfMonth(subMonths(new Date(), 5));
      const now = new Date();
      
      const relevantFinancials = financials.filter(f => {
          const dateStr = f.date;
          return f.status === FinancialStatus.REALIZED && 
                 isWithinInterval(parseISO(dateStr), { start: sixMonthsAgo, end: now });
      });

      const costMap: Record<string, number> = {};

      relevantFinancials.forEach(f => {
          const maintId = f.maintenanceId || (f as any).maintenance_id;
          const totalVal = f.totalValue || (f as any).total_value || 0;
          const parentMaintenance = maintenances.find(m => m.id === maintId);
          
          if (parentMaintenance) {
              const equipId = parentMaintenance.equipmentTypeId || (parentMaintenance as any).equipment_type_id;
              const typeName = equipTypes.find(t => t.id === equipId)?.name || 'Outros';
              costMap[typeName] = (costMap[typeName] || 0) + Number(totalVal);
          }
      });

      return Object.entries(costMap)
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value);
  };
  const costData = getCostByEquipType();

  const formatCurrency = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  // --- Renderização de Loading / Erro ---
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
        <p className="text-gray-500 dark:text-gray-400">Calculando indicadores...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <AlertTriangle className="w-12 h-12 text-red-500" />
        <p className="text-gray-800 dark:text-white font-medium">{error}</p>
        <button onClick={() => window.location.reload()} className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700">
          Tentar novamente
        </button>
      </div>
    );
  }

  // --- Render Principal ---
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between">
        <div>
            <h2 className="text-2xl font-bold text-gray-800 dark:text-white">Análise Operacional</h2>
            <p className="text-gray-500 dark:text-gray-400 mt-1">Indicadores de desempenho e tendências do ambiente de TI.</p>
        </div>
        <div className="mt-4 md:mt-0 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-2 text-sm text-gray-500 dark:text-gray-400">
            Base de dados: Últimos 6 meses
        </div>
      </div>

      {/* Top Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Stability Index */}
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 relative overflow-hidden">
            <div className="flex justify-between items-start z-10 relative">
                <div>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Índice de Estabilidade</p>
                    <div className="flex items-baseline mt-2">
                        <span className={`text-4xl font-bold ${stabilityIndex >= 80 ? 'text-green-600 dark:text-green-400' : 'text-gray-900 dark:text-white'}`}>
                            {stabilityIndex}%
                        </span>
                    </div>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium mt-3 ${stabilityColor}`}>
                        <ShieldCheck className="w-3 h-3 mr-1" />
                        {stabilityLabel}
                    </span>
                </div>
                <div className="p-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl">
                    <Activity className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                </div>
            </div>
            {/* Background Decor */}
            <div className="absolute -bottom-4 -right-4 w-24 h-24 bg-gradient-to-br from-indigo-50 to-white dark:from-gray-700 dark:to-gray-800 rounded-full opacity-50 z-0"></div>
        </div>

        {/* Highest Growth */}
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
             <div className="flex justify-between items-start">
                <div>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Maior Ofensor (Mês Atual)</p>
                    {growthData.length > 0 ? (
                        <>
                             <h3 className="text-2xl font-bold text-gray-900 dark:text-white mt-2 truncate">{growthData[0].name}</h3>
                             <p className="text-sm mt-1 flex items-center text-red-600 dark:text-red-400">
                                <TrendingUp className="w-4 h-4 mr-1" />
                                +{growthData[0].delta} ocorrências vs mês anterior
                             </p>
                        </>
                    ) : (
                        <p className="text-lg font-medium text-gray-400 mt-2">Sem dados suficientes</p>
                    )}
                </div>
                <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-xl">
                    <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400" />
                </div>
             </div>
        </div>

        {/* Efficiency Metric (Warranty Economy) */}
         <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
             <div className="flex justify-between items-start">
                <div>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Manutenções em Garantia</p>
                    <h3 className="text-3xl font-bold text-blue-600 dark:text-blue-400 mt-2">
                        {maintenances.filter(m => m.type === MaintenanceType.WARRANTY).length}
                    </h3>
                    <p className="text-xs text-gray-400 mt-2">Custo evitado para a empresa</p>
                </div>
                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
                    <ShieldCheck className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                </div>
             </div>
        </div>

      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Trend Chart */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
            <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-6">Tendência de Incidentes (Visitas + Manutenção)</h3>
            <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trendData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                        <defs>
                            <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#6366F1" stopOpacity={0.3}/>
                                <stop offset="95%" stopColor="#6366F1" stopOpacity={0}/>
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#9CA3AF', fontSize: 12}} />
                        <YAxis axisLine={false} tickLine={false} tick={{fill: '#9CA3AF', fontSize: 12}} />
                        <Tooltip 
                            contentStyle={{ backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #e5e7eb', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                        />
                        <Legend iconType="circle" />
                        <Area type="monotone" dataKey="Total" stroke="#6366F1" fillOpacity={1} fill="url(#colorTotal)" name="Total Incidentes" />
                        <Line type="monotone" dataKey="Visitas" stroke="#10B981" strokeWidth={2} dot={false} name="Visitas" />
                        <Line type="monotone" dataKey="Externa" stroke="#F59E0B" strokeWidth={2} dot={false} name="Manut. Externa" />
                        <Line type="monotone" dataKey="Garantia" stroke="#3B82F6" strokeWidth={2} dot={false} name="Manut. Garantia" />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
          </div>

          {/* Growth Chart */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
            <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-2">Crescimento de Demanda por Equipamento</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-6">Comparativo: Mês Atual vs Mês Anterior (Top 5 Maiores Aumentos)</p>
            
            <div className="h-80 w-full">
                 <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart layout="vertical" data={growthData} margin={{ top: 0, right: 20, bottom: 0, left: 40 }}>
                        <CartesianGrid stroke="#E5E7EB" horizontal={false} strokeDasharray="3 3" />
                        <XAxis type="number" axisLine={false} tickLine={false} tick={{fill: '#9CA3AF', fontSize: 12}} />
                        <YAxis dataKey="name" type="category" width={100} axisLine={false} tickLine={false} tick={{fill: '#9CA3AF', fontSize: 12}} />
                        <Tooltip cursor={{fill: 'transparent'}} />
                        <Legend />
                        <Bar dataKey="current" name="Mês Atual" barSize={20} fill="#3B82F6" radius={[0, 4, 4, 0]} />
                        <Bar dataKey="previous" name="Mês Anterior" barSize={20} fill="#9CA3AF" radius={[0, 4, 4, 0]} />
                    </ComposedChart>
                 </ResponsiveContainer>
            </div>
          </div>
      </div>

      {/* NEW CHART: Cost by Equipment Type */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
            <div className="flex items-center mb-6">
                <div className="p-2 bg-green-50 dark:bg-green-900/20 rounded-lg mr-3">
                    <DollarSign className="w-5 h-5 text-green-600 dark:text-green-400" />
                </div>
                <div>
                    <h3 className="text-lg font-bold text-gray-800 dark:text-white">Custo Total por Equipamento</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Valores realizados acumulados nos últimos 6 meses</p>
                </div>
            </div>
            
            <div className="h-72 w-full">
                {costData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={costData} layout="vertical" margin={{ top: 0, right: 50, left: 40, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E5E7EB" />
                            <XAxis type="number" axisLine={false} tickLine={false} tickFormatter={(val) => `R$${val}`} tick={{fill: '#9CA3AF', fontSize: 12}} />
                            <YAxis dataKey="name" type="category" width={100} axisLine={false} tickLine={false} tick={{fill: '#9CA3AF', fontSize: 12}} />
                            <Tooltip 
                                formatter={(value) => formatCurrency(Number(value))}
                                cursor={{fill: 'transparent'}}
                                contentStyle={{ backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #e5e7eb', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                            />
                            <Bar dataKey="value" name="Custo Total" fill="#10B981" radius={[0, 4, 4, 0]} barSize={24} />
                        </BarChart>
                    </ResponsiveContainer>
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-gray-400">
                        <DollarSign className="w-10 h-10 mb-2 opacity-20" />
                        <p>Sem dados financeiros realizados no período.</p>
                    </div>
                )}
            </div>
      </div>

    </div>
  );
};

export default Analysis;