import React, { useState, useEffect } from 'react';
import { ApiService } from '../services/api';
import { Maintenance, MaintenanceStatus, FinancialRecord, Company, EquipmentType, FinancialStatus } from '../types';
import { CheckCircle, XCircle, AlertTriangle, DollarSign, Search, Eye, History, ListFilter, Wrench, Loader2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { useDialog } from '../context/DialogContext';
import { toast } from 'sonner';

const Approvals: React.FC = () => {
  const { confirm } = useDialog();
  const [activeTab, setActiveTab] = useState<'pending' | 'history'>('pending');
  const [list, setList] = useState<Maintenance[]>([]);
  const [financials, setFinancials] = useState<FinancialRecord[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [types, setTypes] = useState<EquipmentType[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  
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
      setList(maintData);
      setFinancials(finData);
      setCompanies(compData);
      setTypes(typeData);
    } catch (error) {
      console.error("Erro ao carregar dados de aprovação", error);
      toast.error("Erro ao carregar dados do servidor.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { 
    loadData(); 
  }, []);

  const getMaintenanceCost = (id: string, isHistory: boolean, status: MaintenanceStatus) => {
      // Se já foi aprovado ou concluído, o custo atual relevante é o REALIZED.
      if (status === MaintenanceStatus.CONCLUDED || status === MaintenanceStatus.IN_PROGRESS) {
          return financials
            .filter(f => (f.maintenanceId || (f as any).maintenance_id) === id && f.status === FinancialStatus.REALIZED)
            .reduce((acc, curr) => acc + Number(curr.totalValue || (curr as any).total_value || 0), 0);
      }
      // Se está aguardando, o custo relevante é o ESTIMATED.
      return financials
        .filter(f => (f.maintenanceId || (f as any).maintenance_id) === id && f.status === FinancialStatus.ESTIMATED)
        .reduce((acc, curr) => acc + Number(curr.totalValue || (curr as any).total_value || 0), 0);
  };

  const handleApprove = async (item: Maintenance) => {
      const itemId = item.id;
      const estimatedRecords = financials.filter(f => (f.maintenanceId || (f as any).maintenance_id) === itemId && f.status === FinancialStatus.ESTIMATED);
      const totalCost = estimatedRecords.reduce((acc, curr) => acc + Number(curr.totalValue || (curr as any).total_value || 0), 0);
      
      const confirmed = await confirm({
          title: "Aprovar Orçamento",
          message: `Deseja aprovar o orçamento de ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalCost)}? O equipamento entrará em atendimento.`,
          type: "success"
      });

      if (confirmed) {
          try {
            setLoading(true);
            
            // 1. Converte todos os registros estimados para realizados para auditoria e fluxo financeiro via API
            await Promise.all(estimatedRecords.map(f => 
                ApiService.saveFinancialRecord({ 
                    ...f, 
                    status: FinancialStatus.REALIZED,
                    // Caso seu backend requeira outros campos
                })
            ));

            // 2. Atualiza a manutenção: Status para atendimento e SALVA o valor aprovado
            const updated: Partial<Maintenance> = { 
                id: itemId,
                status: MaintenanceStatus.IN_PROGRESS, 
                approvedValue: totalCost, // Enviado em camelCase (o axios pode precisar enviar approved_value dependendo de como você montou o Update no backend)
                approved_value: totalCost // Mandando as duas versões por segurança
            } as any;

            await ApiService.saveMaintenance(updated);
            
            toast.success("Orçamento aprovado com sucesso!");
            await loadData();
          } catch (error) {
            console.error("Erro ao aprovar orçamento", error);
            toast.error("Erro ao processar a aprovação.");
            setLoading(false); // Retira o loading caso dê erro
          }
      }
  };

  const handleReject = async (item: Maintenance) => {
      const confirmed = await confirm({
          title: "Rejeitar Orçamento",
          message: "Tem certeza que deseja rejeitar esta aprovação? A manutenção será cancelada definitivamente.",
          type: "danger"
      });

      if (confirmed) {
          try {
            setLoading(true);
            const updated: Partial<Maintenance> = { 
                id: item.id,
                status: MaintenanceStatus.CANCELED, 
                closureNotes: 'CANCELADO: Orçamento Recusado',
                closure_notes: 'CANCELADO: Orçamento Recusado'
            } as any; 

            await ApiService.saveMaintenance(updated);
            toast.success("Orçamento rejeitado e manutenção cancelada.");
            await loadData();
          } catch (error) {
            console.error("Erro ao rejeitar orçamento", error);
            toast.error("Erro ao processar a rejeição.");
            setLoading(false);
          }
      }
  };

  const formatCurrency = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  const getLabel = (list: any[], id: string) => list.find(i => i.id === id)?.name || '-';

  const pendingApprovals = list.filter(m => m.status === MaintenanceStatus.WAITING_APPROVAL);
  
  // Histórico agora inclui In Progress (Aprovados recentemente) e finalizados (Concluídos/Cancelados)
  const historyApprovals = list.filter(m => {
    const appValue = m.approvedValue !== undefined ? m.approvedValue : (m as any).approved_value;
    return (m.status === MaintenanceStatus.CONCLUDED || 
            m.status === MaintenanceStatus.CANCELED || 
            m.status === MaintenanceStatus.IN_PROGRESS) && 
           (appValue !== undefined || m.status === MaintenanceStatus.CANCELED)
  }).sort((a,b) => {
    const dateA = a.returnDate || (a as any).return_date || a.date;
    const dateB = b.returnDate || (b as any).return_date || b.date;
    return String(dateB).localeCompare(String(dateA));
  });

  const renderCard = (item: Maintenance, isHistory: boolean) => {
      const totalCost = getMaintenanceCost(item.id, isHistory, item.status);
      const itemFinancials = financials.filter(f => (f.maintenanceId || (f as any).maintenance_id) === item.id);
      
      const appValue = Number(item.approvedValue !== undefined ? item.approvedValue : ((item as any).approved_value || 0));
      let divergence = 0; 
      let hasDivergence = false;
      
      // Divergência ocorre se o custo realizado atual difere do que foi aprovado lá atrás
      if (appValue > 0 && (item.status === MaintenanceStatus.CONCLUDED || item.status === MaintenanceStatus.IN_PROGRESS)) {
           divergence = totalCost - appValue;
           hasDivergence = Math.abs(divergence) > 0.01;
      }

      const ticketNum = item.ticketNumber || (item as any).ticket_number;
      const equipId = item.equipmentTypeId || (item as any).equipment_type_id;
      const compId = item.companyId || (item as any).company_id;
      const closureNts = item.closureNotes || (item as any).closure_notes;

      return (
        <div key={item.id} className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="p-6">
                <div className="flex flex-col md:flex-row justify-between md:items-start gap-4">
                    <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                            <span className="bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 text-xs px-2.5 py-0.5 rounded-full font-bold">{ticketNum}</span>
                            <span className="text-sm text-gray-500 dark:text-gray-400 flex items-center">{item.date ? format(parseISO(item.date), 'dd/MM/yyyy') : '-'}</span>
                            {isHistory && (
                                <span className={`text-xs px-2 py-0.5 rounded-full font-bold flex items-center
                                    ${item.status === MaintenanceStatus.CONCLUDED ? 'bg-green-100 text-green-800' : 
                                      item.status === MaintenanceStatus.IN_PROGRESS ? 'bg-purple-100 text-purple-800' : 'bg-red-100 text-red-800'}`}>
                                    {item.status === MaintenanceStatus.IN_PROGRESS && <Wrench className="w-3 h-3 mr-1" />}
                                    {item.status}
                                </span>
                            )}
                        </div>
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">{getLabel(types, equipId)} - {item.model}</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">{getLabel(companies, compId)}</p>
                        {(item.status === MaintenanceStatus.CANCELED || item.status === MaintenanceStatus.CONCLUDED) && closureNts && (
                            <p className={`mt-2 text-sm font-medium p-2 rounded ${item.status === MaintenanceStatus.CANCELED ? 'text-red-600 bg-red-50 dark:bg-red-900/10' : 'text-green-600 bg-green-50 dark:bg-green-900/10'}`}>
                                {closureNts}
                            </p>
                        )}
                    </div>
                    <div className="flex flex-col items-end min-w-[150px]">
                        <span className="text-xs text-gray-500 dark:text-gray-400 uppercase font-bold">
                            {(item.status === MaintenanceStatus.CONCLUDED || item.status === MaintenanceStatus.IN_PROGRESS) ? 'Valor Atual' : 'Valor Orçado'}
                        </span>
                        <span className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{formatCurrency(totalCost)}</span>
                        
                        {appValue > 0 && (
                            <div className="text-right mt-1">
                                <span className="text-xs text-gray-400 block">Aprovado: {formatCurrency(appValue)}</span>
                                {hasDivergence && (
                                    <span className={`text-xs font-bold ${divergence > 0 ? 'text-red-500' : 'text-green-500'}`}>
                                        {divergence > 0 ? '+' : ''}{formatCurrency(divergence)}
                                    </span>
                                )}
                            </div>
                        )}
                        <button onClick={() => setExpandedId(expandedId === item.id ? null : item.id)} className="text-sm text-blue-600 dark:text-blue-400 mt-2 hover:underline flex items-center">
                            <Eye className="w-3 h-3 mr-1" />{expandedId === item.id ? 'Ocultar Detalhes' : 'Ver Detalhes'}
                        </button>
                    </div>
                </div>
                {isHistory && hasDivergence && (
                    <div className="mt-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-100 dark:border-yellow-900/50 p-2 rounded flex items-center text-sm text-yellow-800 dark:text-yellow-200">
                        <AlertTriangle className="w-4 h-4 mr-2" />
                        <span>Divergência: O custo atual difere do orçamento aprovado originalmente.</span>
                    </div>
                )}
                {expandedId === item.id && (
                    <div className="mt-6 border-t border-gray-100 dark:border-gray-700 pt-4 animate-fade-in">
                        <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 mb-2">Composição dos Custos</h4>
                        <table className="min-w-full text-sm">
                            <thead className="bg-gray-50 dark:bg-gray-700/50">
                                <tr>
                                    <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400">Descrição</th>
                                    <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 dark:text-gray-400">Status</th>
                                    <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 dark:text-gray-400">Valor</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                                {itemFinancials.map(f => (
                                    <tr key={f.id}>
                                        <td className="px-3 py-2 text-gray-800 dark:text-gray-200">{f.description}</td>
                                        <td className="px-3 py-2 text-center text-xs">
                                            <span className={`px-1.5 py-0.5 rounded-full ${f.status === FinancialStatus.REALIZED ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                                {f.status}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2 text-right text-gray-800 dark:text-gray-200">{formatCurrency(Number(f.totalValue || (f as any).total_value || 0))}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
            {item.status === MaintenanceStatus.WAITING_APPROVAL && (
                <div className="bg-gray-50 dark:bg-gray-700/30 px-6 py-4 border-t border-gray-100 dark:border-gray-700 flex justify-end space-x-3">
                    <button onClick={() => handleReject(item)} className="px-4 py-2 bg-white dark:bg-gray-700 text-red-600 dark:text-red-400 border border-gray-200 dark:border-gray-600 rounded-md text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-600 flex items-center">
                        <XCircle className="w-4 h-4 mr-2" />Rejeitar
                    </button>
                    <button onClick={() => handleApprove(item)} className="px-4 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700 flex items-center shadow-sm">
                        <CheckCircle className="w-4 h-4 mr-2" />Aprovar Orçamento
                    </button>
                </div>
            )}
        </div>
      );
  };

  if (loading && list.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
        <p className="text-gray-500 dark:text-gray-400">Carregando aprovações...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in relative">
        {/* Overlay de carregamento para quando o usuário clicar em aprovar/rejeitar */}
        {loading && list.length > 0 && (
          <div className="absolute inset-0 bg-white/50 dark:bg-gray-900/50 z-10 flex items-center justify-center rounded-lg backdrop-blur-sm">
             <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-center justify-between">
            <div>
                <h2 className="text-2xl font-bold text-gray-800 dark:text-white">Aprovação de Despesas</h2>
                <p className="text-gray-500 dark:text-gray-400 mt-1">Gerencie orçamentos e auditoria de custos.</p>
            </div>
        </div>
        
        <div className="flex space-x-1 bg-gray-100 dark:bg-gray-700/50 p-1 rounded-lg w-fit">
            <button onClick={() => setActiveTab('pending')} className={`flex items-center px-4 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'pending' ? 'bg-white dark:bg-gray-800 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'}`}>
                <AlertTriangle className="w-4 h-4 mr-2" />Pendentes ({pendingApprovals.length})
            </button>
            <button onClick={() => setActiveTab('history')} className={`flex items-center px-4 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'history' ? 'bg-white dark:bg-gray-800 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'}`}>
                <History className="w-4 h-4 mr-2" />Histórico Geral
            </button>
        </div>

        {activeTab === 'pending' ? (
            pendingApprovals.length === 0 ? (
                <div className="bg-white dark:bg-gray-800 rounded-lg p-12 text-center border border-gray-200 dark:border-gray-700">
                    <div className="bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                        <CheckCircle className="w-8 h-8" />
                    </div>
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white">Tudo em dia!</h3>
                    <p className="text-gray-500 dark:text-gray-400 mt-1">Nenhum orçamento aguardando sua análise.</p>
                </div>
            ) : (
                <div className="grid gap-4">{pendingApprovals.map(item => renderCard(item, false))}</div>
            )
        ) : (
            <div className="grid gap-4">
                {historyApprovals.length === 0 ? (
                    <p className="text-gray-500 text-center py-8">Nenhum histórico de aprovação encontrado.</p>
                ) : (
                    historyApprovals.map(item => renderCard(item, true))
                )}
            </div>
        )}
    </div>
  );
};

export default Approvals;