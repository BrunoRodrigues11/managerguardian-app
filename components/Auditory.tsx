import React, { useState, useEffect } from 'react';
import { ApiService } from '../services/api';
import { Maintenance, FinancialRecord, FinancialStatus, Company, EquipmentType, MaintenanceStatus } from '../types';
import { AlertTriangle, CheckCircle, Search, Eye, Filter, ShieldCheck, ArrowRight, DollarSign, FileWarning, Calendar, Loader2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { useDialog } from '../context/DialogContext';
import { toast } from 'sonner';

const Auditory: React.FC = () => {
  const { confirm } = useDialog();
  const currentUser = ApiService.getCurrentUser();
  const [list, setList] = useState<Maintenance[]>([]);
  const [financials, setFinancials] = useState<FinancialRecord[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [types, setTypes] = useState<EquipmentType[]>([]);
  
  const [filterText, setFilterText] = useState('');
  const [showOnlyDivergent, setShowOnlyDivergent] = useState(false);
  const [auditFilter, setAuditFilter] = useState<'all' | 'pending' | 'reviewed'>('all');
  
  const [selectedMaint, setSelectedMaint] = useState<Maintenance | null>(null);
  const [auditNotes, setAuditNotes] = useState('');

  // Estado de carregamento
  const [loading, setLoading] = useState<boolean>(true);

  const loadData = async () => {
    try {
      setLoading(true);
      const [maintData, finData, compData, typeData] = await Promise.all([
        ApiService.getMaintenances(),
        ApiService.getFinancialRecords(),
        ApiService.getCompanies(),
        ApiService.getEquipmentTypes()
      ]);
      
      // Filtramos apenas manutenções que já passaram pelo fluxo de aprovação ou foram concluídas
      setList(maintData.filter(m => {
        const approvedVal = m.approvedValue !== undefined ? m.approvedValue : (m as any).approved_value;
        return approvedVal !== undefined || m.status === MaintenanceStatus.CONCLUDED;
      }));
      setFinancials(finData);
      setCompanies(compData);
      setTypes(typeData);
    } catch (error) {
      console.error("Erro ao carregar dados de auditoria", error);
      toast.error("Erro ao carregar dados do servidor.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const getRealizedCost = (maintId: string) => {
    return financials
      .filter(f => (f.maintenanceId || (f as any).maintenance_id) === maintId && f.status === FinancialStatus.REALIZED)
      .reduce((acc, curr) => acc + Number(curr.totalValue || (curr as any).total_value || 0), 0);
  };

  const handleAudit = async (maint: Maintenance) => {
    const confirmed = await confirm({
        title: "Finalizar Auditoria",
        message: "Deseja marcar este registro como revisado? Isso confirmará a análise dos custos.",
        type: "success"
    });

    if (confirmed) {
        try {
          setLoading(true);
          const updated: Partial<Maintenance> = {
              id: maint.id,
              isAudited: true,
              auditDate: new Date().toISOString(),
              auditNotes: auditNotes,
              auditUser: currentUser?.name || 'Sistema'
          };
          
          await ApiService.saveMaintenance(updated);
          toast.success("Auditoria finalizada com sucesso!");
          setSelectedMaint(null);
          setAuditNotes('');
          await loadData();
        } catch (error) {
          console.error("Erro ao auditar manutenção", error);
          toast.error("Erro ao registrar a auditoria.");
          setLoading(false);
        }
    }
  };

  const formatCurrency = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  const getLabel = (list: any[], id: string) => list.find(i => i.id === id)?.name || '-';

  const filteredList = list.filter(m => {
    const realized = getRealizedCost(m.id);
    const approved = Number(m.approvedValue !== undefined ? m.approvedValue : ((m as any).approved_value || 0));
    const hasDivergence = Math.abs(realized - approved) > 0.01;
    
    const ticket = String(m.ticketNumber || (m as any).ticket_number || '').toLowerCase();
    const compId = m.companyId || (m as any).company_id;
    const isAuditedStatus = m.isAudited || (m as any).is_audited;
    
    const matchesText = ticket.includes(filterText.toLowerCase()) || 
                        getLabel(companies, compId).toLowerCase().includes(filterText.toLowerCase());
    
    const matchesDivergence = showOnlyDivergent ? hasDivergence : true;
    
    const matchesAuditStatus = auditFilter === 'all' ? true : 
                               auditFilter === 'pending' ? !isAuditedStatus : isAuditedStatus;

    return matchesText && matchesDivergence && matchesAuditStatus;
  });

  // KPIs
  const totalDivergenceValue = list.reduce((acc, m) => {
      const approved = Number(m.approvedValue !== undefined ? m.approvedValue : ((m as any).approved_value || 0));
      const diff = getRealizedCost(m.id) - approved;
      return acc + (diff > 0 ? diff : 0);
  }, 0);

  const pendingAuditCount = list.filter(m => !(m.isAudited || (m as any).is_audited)).length;

  if (loading && list.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
        <p className="text-gray-500 dark:text-gray-400">Carregando dados de auditoria...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in pb-20 relative">
      
      {/* Overlay de carregamento para ações de salvar */}
      {loading && list.length > 0 && (
        <div className="absolute inset-0 bg-white/50 dark:bg-gray-900/50 z-10 flex items-center justify-center rounded-lg backdrop-blur-sm">
           <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
        </div>
      )}

      {/* KPI Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Total em Divergência (Excesso)</p>
              <h3 className="text-3xl font-bold text-red-600 mt-2">{formatCurrency(totalDivergenceValue)}</h3>
              <p className="text-xs text-gray-400 mt-1">Soma de valores cobrados acima do aprovado</p>
          </div>
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Pendências de Auditoria</p>
              <h3 className="text-3xl font-bold text-blue-600 mt-2">{pendingAuditCount}</h3>
              <p className="text-xs text-gray-400 mt-1">Registros aguardando revisão de compliance</p>
          </div>
          <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Taxa de Conformidade</p>
              <h3 className="text-3xl font-bold text-green-600 mt-2">
                  {list.length > 0 ? Math.round(((list.length - list.filter(m => {
                      const approved = Number(m.approvedValue !== undefined ? m.approvedValue : ((m as any).approved_value || 0));
                      return Math.abs(getRealizedCost(m.id) - approved) > 0.01;
                  }).length) / list.length) * 100) : 100}%
              </h3>
              <p className="text-xs text-gray-400 mt-1">Manutenções dentro do orçamento</p>
          </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
              <input 
                type="text" 
                placeholder="Buscar por chamado ou empresa..." 
                className="pl-10 w-full border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm bg-gray-50 dark:bg-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                value={filterText || ''}
                onChange={e => setFilterText(e.target.value)}
              />
          </div>
          <div className="flex items-center gap-4 w-full md:w-auto">
              <select 
                value={auditFilter}
                onChange={e => setAuditFilter(e.target.value as any)}
                className="border-gray-300 dark:border-gray-600 rounded-lg p-2 text-sm bg-gray-50 dark:bg-gray-700 dark:text-white outline-none"
              >
                  <option value="all">Todas as Manutenções</option>
                  <option value="pending">Apenas Pendentes</option>
                  <option value="reviewed">Apenas Revisadas</option>
              </select>
              <label className="flex items-center cursor-pointer bg-gray-50 dark:bg-gray-700 px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600">
                  <input 
                    type="checkbox" 
                    className="mr-2" 
                    checked={showOnlyDivergent} 
                    onChange={e => setShowOnlyDivergent(e.target.checked)}
                  />
                  <span className="text-sm text-gray-700 dark:text-gray-300 flex items-center">
                    <FileWarning className="w-4 h-4 mr-1 text-red-500" /> Somente Divergentes
                  </span>
              </label>
          </div>
      </div>

      {/* Audit List */}
      <div className="grid gap-4">
          {filteredList.map(m => {
              const realized = getRealizedCost(m.id);
              const approved = Number(m.approvedValue !== undefined ? m.approvedValue : ((m as any).approved_value || 0));
              const diff = realized - approved;
              const hasDivergence = Math.abs(diff) > 0.01;
              const isAuditedStatus = m.isAudited || (m as any).is_audited;
              const ticket = m.ticketNumber || (m as any).ticket_number;
              const compId = m.companyId || (m as any).company_id;
              const equipId = m.equipmentTypeId || (m as any).equipment_type_id;
              const aNotes = m.auditNotes || (m as any).audit_notes;
              const aUser = m.auditUser || (m as any).audit_user;
              const aDate = m.auditDate || (m as any).audit_date;

              return (
                <div key={m.id} className={`bg-white dark:bg-gray-800 rounded-xl border-2 transition-all p-5 shadow-sm 
                    ${isAuditedStatus ? 'border-gray-100 dark:border-gray-700' : hasDivergence ? 'border-red-100 dark:border-red-900/30' : 'border-blue-50 dark:border-blue-900/10'}`}>
                    
                    <div className="flex flex-col lg:flex-row justify-between gap-6">
                        <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                                <span className="bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded text-xs font-bold dark:text-gray-300">{ticket}</span>
                                {isAuditedStatus ? (
                                    <span className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 text-[10px] px-2 py-0.5 rounded-full flex items-center font-bold">
                                        <CheckCircle className="w-3 h-3 mr-1" /> AUDITADO
                                    </span>
                                ) : (
                                    <span className="bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400 text-[10px] px-2 py-0.5 rounded-full flex items-center font-bold animate-pulse">
                                        <ShieldCheck className="w-3 h-3 mr-1" /> AGUARDANDO REVISÃO
                                    </span>
                                )}
                                <span className="text-xs text-gray-400 flex items-center ml-auto">
                                    <Calendar className="w-3 h-3 mr-1" /> {m.date ? format(parseISO(m.date), 'dd/MM/yyyy') : '-'}
                                </span>
                            </div>
                            <h4 className="font-bold text-gray-800 dark:text-white text-lg">{getLabel(companies, compId)}</h4>
                            <p className="text-sm text-gray-500 dark:text-gray-400">{getLabel(types, equipId)} - {m.model}</p>
                            
                            {isAuditedStatus && aNotes && (
                                <div className="mt-3 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-100 dark:border-gray-600 italic text-sm text-gray-600 dark:text-gray-300">
                                    " {aNotes} "
                                    <span className="block not-italic font-bold text-[10px] mt-1 text-gray-400">Revisado por {aUser} em {aDate ? format(parseISO(aDate), 'dd/MM/yyyy HH:mm') : ''}</span>
                                </div>
                            )}
                        </div>

                        <div className="flex flex-col lg:flex-row items-center gap-8 lg:bg-gray-50 dark:lg:bg-gray-900/50 lg:p-4 rounded-xl">
                            <div className="text-center">
                                <p className="text-[10px] text-gray-400 uppercase font-bold mb-1">Aprovado</p>
                                <p className="text-lg font-bold text-gray-700 dark:text-gray-300">{formatCurrency(approved)}</p>
                            </div>
                            <ArrowRight className="w-4 h-4 text-gray-300 hidden lg:block" />
                            <div className="text-center">
                                <p className="text-[10px] text-gray-400 uppercase font-bold mb-1">Realizado</p>
                                <p className={`text-lg font-bold ${hasDivergence ? 'text-red-600' : 'text-green-600'}`}>{formatCurrency(realized)}</p>
                            </div>
                            <div className="text-center lg:border-l lg:pl-6 border-gray-200 dark:border-gray-700">
                                <p className="text-[10px] text-gray-400 uppercase font-bold mb-1">Variação</p>
                                <div className={`flex items-center justify-center font-black text-xl ${diff > 0 ? 'text-red-500' : diff < 0 ? 'text-blue-500' : 'text-green-500'}`}>
                                    {diff > 0 && <AlertTriangle className="w-4 h-4 mr-1" />}
                                    {diff === 0 ? '0.00' : (diff > 0 ? '+' : '') + formatCurrency(diff)}
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <button 
                                    onClick={() => setSelectedMaint(m)}
                                    className="p-2 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg hover:shadow-md transition-all group"
                                    title="Detalhar Divergência"
                                >
                                    <Eye className="w-5 h-5 text-gray-400 group-hover:text-blue-500" />
                                </button>
                                {!isAuditedStatus && (
                                    <button 
                                        onClick={() => { setSelectedMaint(m); setAuditNotes(''); }}
                                        className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-blue-700 shadow-sm transition-all"
                                    >
                                        Revisar
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
              );
          })}

          {filteredList.length === 0 && (
              <div className="text-center py-20 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-300 dark:border-gray-700">
                  <ShieldCheck className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">Nenhuma manutenção pendente de auditoria com os filtros atuais.</p>
              </div>
          )}
      </div>

      {/* Audit Detail Modal */}
      {selectedMaint && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 backdrop-blur-sm p-4">
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in duration-200">
                  <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center bg-gray-50/50 dark:bg-gray-900/50">
                      <div>
                          <h2 className="text-xl font-bold text-gray-800 dark:text-white">Auditoria Detalhada</h2>
                          <p className="text-sm text-gray-500">
                             {selectedMaint.ticketNumber || (selectedMaint as any).ticket_number} • {getLabel(companies, selectedMaint.companyId || (selectedMaint as any).company_id)}
                          </p>
                      </div>
                      <button onClick={() => setSelectedMaint(null)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">✕</button>
                  </div>

                  <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
                      <div className="grid grid-cols-2 gap-4">
                          <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-700">
                              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Aprovado Original</span>
                              <p className="text-2xl font-black text-gray-700 dark:text-gray-200 mt-1">
                                {formatCurrency(Number(selectedMaint.approvedValue !== undefined ? selectedMaint.approvedValue : ((selectedMaint as any).approved_value || 0)))}
                              </p>
                          </div>
                          <div className={`p-4 rounded-xl border ${Math.abs(getRealizedCost(selectedMaint.id) - Number(selectedMaint.approvedValue !== undefined ? selectedMaint.approvedValue : ((selectedMaint as any).approved_value || 0))) > 0.01 ? 'bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-900/30' : 'bg-green-50 dark:bg-green-900/20 border-green-100 dark:border-green-900/30'}`}>
                              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Realizado Final</span>
                              <p className={`text-2xl font-black mt-1 ${Math.abs(getRealizedCost(selectedMaint.id) - Number(selectedMaint.approvedValue !== undefined ? selectedMaint.approvedValue : ((selectedMaint as any).approved_value || 0))) > 0.01 ? 'text-red-600' : 'text-green-600'}`}>
                                  {formatCurrency(getRealizedCost(selectedMaint.id))}
                              </p>
                          </div>
                      </div>

                      <div>
                          <h3 className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-3 flex items-center">
                              <DollarSign className="w-4 h-4 mr-1 text-blue-500" /> Itens Cobrados vs Status
                          </h3>
                          <div className="border border-gray-100 dark:border-gray-700 rounded-xl overflow-hidden">
                              <table className="min-w-full text-xs">
                                  <thead className="bg-gray-50 dark:bg-gray-700">
                                      <tr>
                                          <th className="px-4 py-2 text-left text-gray-500 uppercase">Descrição</th>
                                          <th className="px-4 py-2 text-center text-gray-500 uppercase">Status</th>
                                          <th className="px-4 py-2 text-right text-gray-500 uppercase">Valor</th>
                                      </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                                      {financials.filter(f => (f.maintenanceId || (f as any).maintenance_id) === selectedMaint.id).map(f => (
                                          <tr key={f.id} className="dark:text-gray-300">
                                              <td className="px-4 py-3">{f.description}</td>
                                              <td className="px-4 py-3 text-center">
                                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${f.status === FinancialStatus.REALIZED ? 'bg-green-100 text-green-700 dark:bg-green-900/40' : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40'}`}>
                                                      {f.status}
                                                  </span>
                                              </td>
                                              <td className="px-4 py-3 text-right font-medium">{formatCurrency(Number(f.totalValue || (f as any).total_value || 0))}</td>
                                          </tr>
                                      ))}
                                  </tbody>
                              </table>
                          </div>
                      </div>

                      {!(selectedMaint.isAudited || (selectedMaint as any).is_audited) && (
                          <div className="space-y-3">
                              <label className="block text-sm font-bold text-gray-700 dark:text-gray-300">Notas de Auditoria</label>
                              <textarea 
                                value={auditNotes || ''}
                                onChange={e => setAuditNotes(e.target.value)}
                                className="w-full border-gray-200 dark:border-gray-600 rounded-xl p-3 text-sm bg-gray-50 dark:bg-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 min-h-[100px]"
                                placeholder="Registre justificativas para desvios ou observações de compliance..."
                              />
                          </div>
                      )}
                  </div>

                  {!(selectedMaint.isAudited || (selectedMaint as any).is_audited) && (
                    <div className="p-6 border-t border-gray-100 dark:border-gray-700 flex justify-end gap-3 bg-gray-50 dark:bg-gray-800">
                        <button 
                            onClick={() => setSelectedMaint(null)}
                            className="px-6 py-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 font-medium"
                        >
                            Cancelar
                        </button>
                        <button 
                            onClick={() => handleAudit(selectedMaint)}
                            className="bg-blue-600 text-white px-8 py-2 rounded-xl text-sm font-bold hover:bg-blue-700 shadow-lg transition-all"
                        >
                            Confirmar Revisão
                        </button>
                    </div>
                  )}
              </div>
          </div>
      )}
    </div>
  );
};

export default Auditory;