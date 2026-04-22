import React, { useEffect, useState } from 'react';
import { ApiService } from '../services/api'; // Mudamos para a API real
import { Maintenance, FinancialRecord, FinancialStatus, CostCategory, Company, EquipmentType, MaintenanceStatus } from '../types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { DollarSign, TrendingUp, AlertTriangle, Layers, Settings, FileText, Loader2 } from 'lucide-react';
import CostCategories from './CostCategories';
import { format, parseISO } from 'date-fns';
import { toast } from 'sonner';

const COLORS = ['#10B981', '#F59E0B', '#3B82F6', '#EF4444', '#8B5CF6'];

const FinancialDashboard: React.FC = () => {
  const [showConfig, setShowConfig] = useState(false);
  const [financials, setFinancials] = useState<FinancialRecord[]>([]);
  const [categories, setCategories] = useState<CostCategory[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [types, setTypes] = useState<EquipmentType[]>([]);
  const [maintenance, setMaintenance] = useState<Maintenance[]>([]);
  const [loading, setLoading] = useState<boolean>(true); // Estado de carregamento

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        setLoading(true);
        // Busca todos os dados simultaneamente para máxima performance
        const [finData, catData, compData, typeData, maintData] = await Promise.all([
          ApiService.getFinancialRecords(),
          ApiService.getCostCategories(),
          ApiService.getCompanies(),
          ApiService.getEquipmentTypes(),
          ApiService.getMaintenances()
        ]);
        
        setFinancials(finData);
        setCategories(catData);
        setCompanies(compData);
        setTypes(typeData);
        setMaintenance(maintData);
      } catch (error) {
        console.error("Erro ao carregar dados financeiros:", error);
        toast.error("Erro ao carregar os indicadores financeiros.");
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, [showConfig]); // Recarrega se voltar da tela de categorias (para atualizar caso algo mude)

  if (showConfig) {
      return (
          <div className="animate-fade-in">
              <button onClick={() => setShowConfig(false)} className="mb-4 text-sm text-blue-600 hover:underline">← Voltar para Dashboard</button>
              <h2 className="text-2xl font-bold text-gray-800 dark:text-white mb-4">Configuração Financeira</h2>
              <CostCategories />
          </div>
      );
  }

  // --- Helpers para converter snake_case ---
  const getVal = (f: FinancialRecord) => Number(f.totalValue || (f as any).total_value || 0);
  const getMaintId = (f: FinancialRecord) => f.maintenanceId || (f as any).maintenance_id;
  const getCatId = (f: FinancialRecord) => f.categoryId || (f as any).category_id;
  const getCompId = (m: Maintenance) => m.companyId || (m as any).company_id;

  // --- KPIs ---
  const totalRealized = financials
    .filter(f => f.status === FinancialStatus.REALIZED)
    .reduce((acc, curr) => acc + getVal(curr), 0);

  const totalEstimated = financials
    .filter(f => f.status === FinancialStatus.ESTIMATED)
    .reduce((acc, curr) => acc + getVal(curr), 0);
  
  // Pendências de Validação (Manutenção concluída, mas com custos ainda "Estimados")
  const pendingValidation = financials.filter(f => {
      const parent = maintenance.find(m => m.id === getMaintId(f));
      return f.status === FinancialStatus.ESTIMATED && parent?.status === MaintenanceStatus.CONCLUDED; 
  }).length;

  const realizedSet = new Set(financials.filter(f => f.status === FinancialStatus.REALIZED).map(f => getMaintId(f)));
  const avgCostPerTicket = realizedSet.size > 0 ? (totalRealized / realizedSet.size) : 0;

  // --- Charts Data ---
  
  // Cost by Category
  const costByCategory = categories.map(cat => ({
      name: cat.name,
      value: financials
        .filter(f => getCatId(f) === cat.id && f.status === FinancialStatus.REALIZED)
        .reduce((acc, c) => acc + getVal(c), 0)
  })).filter(i => i.value > 0);

  // Cost by Vendor (Top 5)
  const costByVendor = companies.map(comp => {
      // Encontra as manutenções da empresa
      const companyMaintIds = maintenance.filter(m => getCompId(m) === comp.id).map(m => m.id);
      const total = financials
        .filter(f => companyMaintIds.includes(getMaintId(f)) && f.status === FinancialStatus.REALIZED)
        .reduce((acc, c) => acc + getVal(c), 0);
      return { name: comp.name, value: total };
  }).sort((a,b) => b.value - a.value).slice(0, 5);

  const formatCurrency = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  if (loading && financials.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[400px] space-y-4">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
        <p className="text-gray-500 dark:text-gray-400">Calculando indicadores financeiros...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in relative">
      {/* Overlay de recarregamento (se já tiver dados na tela) */}
      {loading && financials.length > 0 && (
        <div className="absolute inset-0 bg-white/50 dark:bg-gray-900/50 z-10 flex items-center justify-center rounded-lg backdrop-blur-sm">
           <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between">
        <div>
            <h2 className="text-2xl font-bold text-gray-800 dark:text-white">Gestão Financeira</h2>
            <p className="text-gray-500 dark:text-gray-400 mt-1">Controle de custos de manutenção e reparos.</p>
        </div>
        <div className="flex gap-2 mt-4 md:mt-0">
             <button onClick={() => setShowConfig(true)} className="flex items-center bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 px-4 py-2 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 text-sm font-bold shadow-sm transition-all">
                <Settings className="w-4 h-4 mr-2" /> Config. Categorias
            </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex items-center justify-between transition-colors">
             <div>
                 <p className="text-xs font-black text-gray-400 uppercase tracking-widest">Total Realizado</p>
                 <h3 className="text-2xl font-black text-gray-900 dark:text-white mt-1">{formatCurrency(totalRealized)}</h3>
                 <p className="text-[10px] font-bold text-green-600 uppercase tracking-wider mt-1">Custo efetivado</p>
             </div>
             <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-xl text-green-600">
                 <DollarSign className="w-6 h-6" />
             </div>
          </div>

          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex items-center justify-between transition-colors">
             <div>
                 <p className="text-xs font-black text-gray-400 uppercase tracking-widest">Previsão em Aberto</p>
                 <h3 className="text-2xl font-black text-gray-900 dark:text-white mt-1">{formatCurrency(totalEstimated)}</h3>
                 <p className="text-[10px] font-bold text-yellow-600 uppercase tracking-wider mt-1">Custos estimados pendentes</p>
             </div>
             <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-xl text-yellow-600">
                 <TrendingUp className="w-6 h-6" />
             </div>
          </div>

          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex items-center justify-between transition-colors">
             <div>
                 <p className="text-xs font-black text-gray-400 uppercase tracking-widest">Ticket Médio</p>
                 <h3 className="text-2xl font-black text-gray-900 dark:text-white mt-1">{formatCurrency(avgCostPerTicket)}</h3>
                 <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider mt-1">Por manutenção realizada</p>
             </div>
             <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-xl text-blue-600">
                 <Layers className="w-6 h-6" />
             </div>
          </div>

           <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex items-center justify-between transition-colors">
             <div>
                 <p className="text-xs font-black text-gray-400 uppercase tracking-widest">Auditoria Pendente</p>
                 <h3 className="text-2xl font-black text-gray-900 dark:text-white mt-1">{pendingValidation}</h3>
                 <p className="text-[10px] font-bold text-red-600 uppercase tracking-wider mt-1">Estimados em tickets concluídos</p>
             </div>
             <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-600">
                 <AlertTriangle className="w-6 h-6" />
             </div>
          </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* By Category */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 transition-colors">
              <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-6 flex items-center gap-2">
                 <Layers size={18} className="text-blue-500" /> Custo por Natureza (Realizado)
              </h3>
              <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                          <Pie
                            data={costByCategory}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                            stroke="none"
                          >
                            {costByCategory.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip 
                            formatter={(value) => formatCurrency(Number(value))}
                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                          />
                          <Legend iconType="circle" />
                      </PieChart>
                  </ResponsiveContainer>
              </div>
          </div>

          {/* By Vendor */}
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 transition-colors">
              <h3 className="text-lg font-bold text-gray-800 dark:text-white mb-6 flex items-center gap-2">
                 <DollarSign size={18} className="text-green-500" /> Top 5 Fornecedores (Custo)
              </h3>
              <div className="h-64 w-full">
                   <ResponsiveContainer width="100%" height="100%">
                       <BarChart data={costByVendor} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                           <CartesianGrid strokeDasharray="3 3" horizontal={false} strokeOpacity={0.1} />
                           <XAxis type="number" hide />
                           <YAxis dataKey="name" type="category" width={100} tick={{fontSize: 10, fontWeight: 'bold'}} axisLine={false} tickLine={false} />
                           <Tooltip 
                             formatter={(value) => formatCurrency(Number(value))}
                             cursor={{fill: 'transparent'}}
                             contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                           />
                           <Bar dataKey="value" fill="#3B82F6" radius={[0, 4, 4, 0]} barSize={16} />
                       </BarChart>
                   </ResponsiveContainer>
              </div>
          </div>
      </div>

       {/* Latest Transactions Table */}
       <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden transition-colors">
            <div className="px-6 py-4 border-b border-gray-50 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-900/50">
                <h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.2em]">Últimos Lançamentos Financeiros</h3>
            </div>
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-700">
                     <thead className="bg-gray-50 dark:bg-gray-800/80">
                        <tr>
                            <th className="px-6 py-3 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">Data</th>
                            <th className="px-6 py-3 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">Natureza</th>
                            <th className="px-6 py-3 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">Descrição / Ticket</th>
                            <th className="px-6 py-3 text-center text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">Status</th>
                            <th className="px-6 py-3 text-right text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">Valor Total</th>
                        </tr>
                     </thead>
                     <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-50 dark:divide-gray-700">
                        {[...financials].sort((a,b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 10).map(f => {
                            const parent = maintenance.find(m => m.id === getMaintId(f));
                            const ticketNum = parent?.ticketNumber || (parent as any)?.ticket_number;

                            return (
                                <tr key={f.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                                    <td className="px-6 py-4 whitespace-nowrap text-xs font-bold text-gray-500 dark:text-gray-400">
                                        {f.date ? format(parseISO(String(f.date)), 'dd/MM/yyyy') : '-'}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <span className="text-[10px] font-black uppercase text-blue-600 dark:text-blue-400">
                                            {categories.find(c => c.id === getCatId(f))?.name || '-'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="text-sm font-bold text-gray-900 dark:text-white truncate max-w-xs">{f.description}</div>
                                        <div className="text-[10px] font-bold text-gray-400 uppercase">{ticketNum || 'N/A'}</div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-center">
                                        <span className={`px-2 py-0.5 text-[9px] font-black uppercase rounded-full ${f.status === FinancialStatus.REALIZED ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300'}`}>
                                            {f.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-black text-gray-900 dark:text-white">
                                        {formatCurrency(getVal(f))}
                                    </td>
                                </tr>
                            );
                        })}
                        {financials.length === 0 && (
                            <tr>
                                <td colSpan={5} className="px-6 py-16 text-center">
                                    <div className="flex flex-col items-center justify-center opacity-30">
                                        <FileText size={48} className="text-gray-400 mb-4" />
                                        <p className="text-sm font-bold text-gray-500 uppercase tracking-widest">Nenhum lançamento registrado</p>
                                    </div>
                                </td>
                            </tr>
                        )}
                     </tbody>
                </table>
            </div>
       </div>

    </div>
  );
};

export default FinancialDashboard;