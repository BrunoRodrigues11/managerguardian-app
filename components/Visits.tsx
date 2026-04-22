import React, { useState, useEffect } from 'react';
import { ApiService } from '../services/api'; // Mudança para API Real
import { Visit, Company, Technician, EquipmentType, VisitStatus, Maintenance, MaintenanceType, MaintenanceStatus, ManufacturingUnit } from '../types';
import { Plus, Calendar, User, Clock, Search, FileText, Send, CheckCircle, XCircle, AlertCircle, Briefcase, Smartphone, Building2, Loader2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import SearchableSelect from './SearchableSelect';
import { useDialog } from '../context/DialogContext';
import { toast } from 'sonner';

const Visits: React.FC = () => {
  const { confirm, alert } = useDialog();
  const currentUser = ApiService.getCurrentUser();
  const [visits, setVisits] = useState<Visit[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [types, setTypes] = useState<EquipmentType[]>([]);
  const [maintenances, setMaintenances] = useState<Maintenance[]>([]);
  const [units, setUnits] = useState<ManufacturingUnit[]>([]);
  const [loading, setLoading] = useState<boolean>(true); // Estado de carregamento
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBaixaOpen, setIsBaixaOpen] = useState(false);
  const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
  const [selectedVisit, setSelectedVisit] = useState<Visit | null>(null);
  const [filter, setFilter] = useState('');
  const [unitFilter, setUnitFilter] = useState('');
  const [newLogMessage, setNewLogMessage] = useState('');
  const [rescheduleData, setRescheduleData] = useState({ date: '', startTime: '', endTime: '' });

  const [formData, setFormData] = useState<Partial<Visit>>({
    date: format(new Date(), 'yyyy-MM-dd'), startTime: '09:00', endTime: '10:00', ticketNumber: '',
    technicianId: '', companyId: '', equipmentTypeId: '', serialNumber: '', assetTag: '', brand: '', model: '', issueSummary: '', status: VisitStatus.SCHEDULED, maintenanceId: '', unitId: ''
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [visitData, compData, techData, typeData, maintData, unitData] = await Promise.all([
        ApiService.getVisits(),
        ApiService.getCompanies(),
        ApiService.getTechnicians(),
        ApiService.getEquipmentTypes(),
        ApiService.getMaintenances(),
        ApiService.getManufacturingUnits()
      ]);

      const formattedVisits = visitData.map((v: any) => ({
        ...v,
        status: v.status || VisitStatus.SCHEDULED,
        logs: typeof v.logs === 'string' ? JSON.parse(v.logs) : (v.logs || [])
      }));

      setVisits(formattedVisits.sort((a: any, b: any) => String(b.date || '').localeCompare(String(a.date || '')))); 
      setCompanies(compData);
      setTechnicians(techData);
      setTypes(typeData);
      setMaintenances(maintData.filter((m: any) => m.type === MaintenanceType.WARRANTY));
      setUnits(unitData);
      
      // Atualiza a visita selecionada caso a tela de detalhes esteja aberta
      if (selectedVisit) {
         const updatedSelected = formattedVisits.find((v: any) => v.id === selectedVisit.id);
         if (updatedSelected) setSelectedVisit(updatedSelected);
      }
    } catch (error) {
      console.error("Erro ao carregar dados de visitas:", error);
      toast.error("Falha ao carregar as informações do servidor.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  // --- Helpers seguros para snake_case ---
  const getTicket = (v: any) => v.ticketNumber || v.ticket_number || '';
  const getTechId = (v: any) => v.technicianId || v.technician_id || '';
  const getCompId = (v: any) => v.companyId || v.company_id || '';
  const getEquipId = (v: any) => v.equipmentTypeId || v.equipment_type_id || '';
  const getSerial = (v: any) => v.serialNumber || v.serial_number || '';
  const getAsset = (v: any) => v.assetTag || v.asset_tag || '';
  const getIssue = (v: any) => v.issueSummary || v.issue_summary || '';
  const getStart = (v: any) => v.startTime || v.start_time || '';
  const getEnd = (v: any) => v.endTime || v.end_time || '';
  const getMaintId = (v: any) => v.maintenanceId || v.maintenance_id || '';
  const getUnitId = (v: any) => v.unitId || v.unit_id || '';

  // KPI Calculations
  const totalVisits = visits.length;
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const visitsToday = visits.filter(v => v.date === todayStr).length;
  const visitsScheduled = visits.filter(v => v.status === VisitStatus.SCHEDULED).length;
  const visitsCompleted = visits.filter(v => v.status === VisitStatus.COMPLETED).length;

  const handleTechChange = (techId: string) => {
    const tech = technicians.find(t => t.id === techId);
    setFormData(prev => ({
      ...prev,
      technicianId: techId,
      companyId: tech ? (tech.companyId || (tech as any).company_id) : ''
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      const data = { 
        ...formData, 
        logs: [{ id: crypto.randomUUID(), date: new Date().toISOString(), message: 'Visita registrada', user: currentUser?.name || 'Sistema' }]
      } as Visit;
      
      await ApiService.saveVisit(data);
      toast.success("Visita agendada com sucesso!");
      setIsModalOpen(false);
      await loadData();
    } catch (error) {
      console.error("Erro ao salvar visita:", error);
      toast.error("Erro ao registrar a visita.");
      setLoading(false);
    }
  };

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVisit || !newLogMessage.trim()) return;

    try {
      setLoading(true);
      const newLog = { id: crypto.randomUUID(), date: new Date().toISOString(), message: newLogMessage, user: currentUser?.name || 'Sistema' };
      const updatedLogs = [...(selectedVisit.logs || []), newLog];
      
      await ApiService.saveVisit({ id: selectedItem.id, logs: updatedLogs } as any);
      
      toast.success("Observação adicionada!");
      setNewLogMessage('');
      await loadData();
    } catch (error) {
      toast.error("Erro ao adicionar nota.");
      setLoading(false);
    }
  };

  const handleConcludeVisit = async () => {
    if (!selectedVisit) return;
    
    try {
      setLoading(true);
      const logMessage = newLogMessage.trim() ? `Encerramento: ${newLogMessage}` : 'Visita encerrada manualmente';
      const newLog = { id: crypto.randomUUID(), date: new Date().toISOString(), message: logMessage, user: currentUser?.name || 'Sistema' };
      const updatedLogs = [...(selectedVisit.logs || []), newLog];

      const promises: Promise<any>[] = [];
      
      promises.push(ApiService.saveVisit({ 
          id: selectedVisit.id, 
          status: VisitStatus.COMPLETED, 
          logs: updatedLogs 
      } as any));
      
      // Suggest concluding linked maintenance
      const maintId = getMaintId(selectedVisit);
      if (maintId) {
          const linkedMaint = maintenances.find(m => m.id === maintId);
          if (linkedMaint && linkedMaint.status !== MaintenanceStatus.CONCLUDED) {
              const shouldConcludeMaint = await confirm(
                  'Concluir Manutenção?',
                  `Esta visita está vinculada à manutenção ${linkedMaint.ticketNumber || (linkedMaint as any).ticket_number}. Deseja concluir a manutenção também?`
              );
              
              if (shouldConcludeMaint) {
                  promises.push(ApiService.saveMaintenance({
                      id: linkedMaint.id,
                      status: MaintenanceStatus.CONCLUDED,
                      returnDate: format(new Date(), 'yyyy-MM-dd'),
                      closureNotes: `Concluído via visita técnica em ${format(new Date(), 'dd/MM/yyyy')}.`
                  } as any));
              }
          }
      }

      await Promise.all(promises);
      toast.success("Atendimento concluído com sucesso!");
      setNewLogMessage('');
      setIsBaixaOpen(false);
      await loadData();
    } catch (error) {
      toast.error("Erro ao concluir a visita.");
      setLoading(false);
    }
  };

  const handleCancelVisit = async () => {
    if (!selectedVisit) return;

    const confirmed = await confirm(
        'Cancelar Visita?',
        `Deseja realmente cancelar o agendamento ${getTicket(selectedVisit)}? Esta ação não pode ser desfeita.`
    );

    if (confirmed) {
      try {
        setLoading(true);
        const reason = newLogMessage.trim() || 'Visita cancelada pelo usuário';
        const newLog = { id: crypto.randomUUID(), date: new Date().toISOString(), message: `CANCELAMENTO: ${reason}`, user: currentUser?.name || 'Sistema' };
        const updatedLogs = [...(selectedVisit.logs || []), newLog];

        await ApiService.saveVisit({
            id: selectedVisit.id,
            status: VisitStatus.CANCELED,
            logs: updatedLogs
        } as any);

        toast.success("Visita cancelada.");
        setNewLogMessage('');
        setIsBaixaOpen(false);
        await loadData();
      } catch (error) {
        toast.error("Erro ao cancelar visita.");
        setLoading(false);
      }
    }
  };

  const handleReschedule = async () => {
    if (!selectedVisit) return;
    
    try {
      setLoading(true);
      const sStart = getStart(selectedVisit);
      const sEnd = getEnd(selectedVisit);
      const sDate = selectedVisit.date ? format(parseISO(selectedVisit.date), 'dd/MM/yyyy') : '';
      const nDate = rescheduleData.date ? format(parseISO(rescheduleData.date), 'dd/MM/yyyy') : '';

      const logMsg = `REAGENDAMENTO: De ${sDate} (${sStart}-${sEnd}) para ${nDate} (${rescheduleData.startTime}-${rescheduleData.endTime})`;
      const newLog = { id: crypto.randomUUID(), date: new Date().toISOString(), message: logMsg, user: currentUser?.name || 'Sistema' };
      const updatedLogs = [...(selectedVisit.logs || []), newLog];

      await ApiService.saveVisit({
          id: selectedVisit.id,
          date: rescheduleData.date,
          startTime: rescheduleData.startTime,
          endTime: rescheduleData.endTime,
          status: VisitStatus.SCHEDULED,
          logs: updatedLogs
      } as any);

      toast.success("Visita reagendada com sucesso!");
      setIsRescheduleOpen(false);
      setIsBaixaOpen(false);
      await loadData();
    } catch (error) {
      toast.error("Erro ao reagendar visita.");
      setLoading(false);
    }
  };

  const filteredVisits = visits.filter(v => {
    const ticket = getTicket(v).toLowerCase();
    const cId = getCompId(v);
    const compName = (companies.find(c => c.id === cId)?.name || '').toLowerCase();
    const matchesText = ticket.includes(filter.toLowerCase()) || compName.includes(filter.toLowerCase());
    const matchesUnit = unitFilter ? getUnitId(v) === unitFilter : true;
    return matchesText && matchesUnit;
  });

  const getLabel = (list: any[], id: string) => list.find(i => i.id === id)?.name || 'NÃO INFORMADA';

  const getStatusBadge = (status: VisitStatus) => {
      switch(status) {
          case VisitStatus.COMPLETED: return <span className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 text-xs px-2 py-1 rounded-full flex items-center"><CheckCircle className="w-3 h-3 mr-1"/> {status}</span>;
          case VisitStatus.CANCELED: return <span className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200 text-xs px-2 py-1 rounded-full flex items-center"><XCircle className="w-3 h-3 mr-1"/> {status}</span>;
          case VisitStatus.IN_PROGRESS: return <span className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 text-xs px-2 py-1 rounded-full flex items-center"><Clock className="w-3 h-3 mr-1"/> {status}</span>;
          default: return <span className="bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300 text-xs px-2 py-1 rounded-full flex items-center"><Calendar className="w-3 h-3 mr-1"/> {status}</span>;
      }
  };

  const KPICard = ({ title, value, icon: Icon, color }: any) => (
    <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 flex items-center justify-between transition-colors duration-200">
      <div>
        <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{title}</p>
        <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{value}</p>
      </div>
      <div className={`p-3 rounded-full ${color}`}>
        <Icon className="w-6 h-6 text-white" />
      </div>
    </div>
  );

  if (loading && visits.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
        <p className="text-gray-500 dark:text-gray-400">Carregando painel de visitas...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in relative">
      
      {/* Overlay de carregamento para ações */}
      {loading && visits.length > 0 && (
        <div className="absolute inset-0 bg-white/50 dark:bg-gray-900/50 z-10 flex items-center justify-center rounded-lg backdrop-blur-sm">
           <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      )}

      {/* KPI Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <KPICard title="Visitas Hoje" value={visitsToday} icon={AlertCircle} color="bg-red-500" />
        <KPICard title="Agendadas (Pendentes)" value={visitsScheduled} icon={Calendar} color="bg-blue-500" />
        <KPICard title="Visitas Concluídas" value={visitsCompleted} icon={CheckCircle} color="bg-green-500" />
        <KPICard title="Total Visitas" value={totalVisits} icon={Briefcase} color="bg-purple-500" />
      </div>

      <div className="flex justify-between items-center bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm transition-colors duration-200">
        <div className="flex flex-1 gap-4 w-full max-w-2xl">
          <div className="relative flex-1">
             <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
             <input 
               type="text" 
               placeholder="Buscar chamado ou empresa..." 
               value={filter || ''} 
               onChange={e => setFilter(e.target.value)} 
               className="pl-10 w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm bg-gray-50 dark:bg-gray-700 focus:bg-white dark:focus:bg-gray-600 text-gray-900 dark:text-white transition-colors focus:ring-2 focus:ring-blue-500 outline-none placeholder-gray-400"
             />
          </div>
          <div className="relative w-52">
             <Building2 className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
             <select 
                value={unitFilter} 
                onChange={e => setUnitFilter(e.target.value)}
                className="pl-10 w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm bg-gray-50 dark:bg-gray-700 focus:bg-white dark:focus:bg-gray-600 text-gray-900 dark:text-white transition-colors focus:ring-2 focus:ring-blue-500 outline-none appearance-none cursor-pointer"
             >
                <option value="">Todas as Unidades</option>
                {units.filter(u => u.active).map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
             </select>
          </div>
        </div>
        <button onClick={() => { setFormData({ date: format(new Date(), 'yyyy-MM-dd'), startTime: '09:00', endTime: '10:00', ticketNumber: '', technicianId: '', companyId: '', equipmentTypeId: '', serialNumber: '', assetTag: '', brand: '', model: '', issueSummary: '', status: VisitStatus.SCHEDULED, unitId: '' }); setIsModalOpen(true); }} className="ml-4 bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-lg text-sm font-bold flex items-center shadow-lg shadow-blue-500/20 transition-all active:scale-95">
          <Plus className="w-4 h-4 mr-2" /> Nova Visita
        </button>
      </div>

      <div className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
        {filteredVisits.length > 0 ? (
          filteredVisits.map(visit => (
            <div key={visit.id} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-5 hover:shadow-lg transition-all duration-300 group flex flex-col">
              <div className="flex justify-between items-start mb-4">
                <div className="flex flex-col gap-1">
                    <span className="inline-block bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 text-xs px-2.5 py-1 rounded-lg font-black uppercase tracking-widest w-fit">{getTicket(visit)}</span>
                    <div className="flex items-center gap-1.5 text-[10px] font-black text-gray-400 uppercase tracking-widest mt-1">
                        <Building2 size={12} className="text-blue-500" />
                        {getLabel(units, getUnitId(visit))}
                    </div>
                    {getMaintId(visit) && (
                        <span className="text-[9px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest flex items-center gap-1 mt-1">
                            <Briefcase size={10}/> VINCULADO À MANUTENÇÃO
                        </span>
                    )}
                </div>
                <div className="flex flex-col items-end gap-1">
                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider flex items-center"><Calendar className="w-3 h-3 mr-1" /> {visit.date ? format(parseISO(visit.date), 'dd/MM/yyyy') : '-'}</span>
                    {getStatusBadge(visit.status)}
                </div>
              </div>
              <h3 className="text-gray-900 dark:text-white font-bold text-lg truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">{getLabel(companies, getCompId(visit))}</h3>
              <div className="text-sm text-gray-500 dark:text-gray-400 mb-4 flex items-center font-medium">
                <User className="w-3.5 h-3.5 mr-2" /> {getLabel(technicians, getTechId(visit))}
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-300 mb-6 line-clamp-2 bg-gray-50 dark:bg-gray-900/50 p-3 rounded-xl border border-gray-100 dark:border-gray-800 italic font-medium leading-relaxed">
                "{getIssue(visit)}"
              </div>
              <div className="flex justify-between items-center border-t border-gray-50 dark:border-gray-700 pt-4 mt-auto">
                <div className="text-[10px] text-gray-400 font-black uppercase tracking-[0.15em] flex items-center">
                  <Clock className="w-3 h-3 mr-1.5 text-blue-500" /> {getStart(visit)} às {getEnd(visit)}
                </div>
                <button onClick={() => { setSelectedVisit(visit); setNewLogMessage(''); setIsBaixaOpen(true); }} className="text-xs text-blue-600 dark:text-blue-400 font-black uppercase tracking-widest hover:underline flex items-center bg-blue-50 dark:bg-blue-900/20 px-3 py-1.5 rounded-lg transition-all">
                  GERENCIAR <FileText className="w-3 h-3 ml-1.5" />
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full">
             <div className="bg-white dark:bg-gray-800 rounded-3xl border-2 border-dashed border-gray-200 dark:border-gray-700 py-24 px-6 text-center opacity-60">
                <div className="mx-auto w-24 h-24 bg-gray-50 dark:bg-gray-700/50 rounded-full flex items-center justify-center mb-6">
                    <Calendar className="text-gray-400 w-12 h-12" />
                </div>
                <h3 className="text-xl font-black text-gray-900 dark:text-white mb-2 uppercase tracking-tighter">Nenhuma visita encontrada</h3>
                <p className="text-gray-500 dark:text-gray-400 max-w-xs mx-auto text-sm font-medium">Não localizamos visitas técnicas para os filtros aplicados ou ainda não há registros nesta base.</p>
             </div>
          </div>
        )}
      </div>

      {/* CREATE MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 overflow-y-auto backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-2xl p-8 m-4 transition-colors duration-200 animate-in zoom-in duration-200">
            <div className="flex justify-between items-center mb-8 border-b border-gray-100 dark:border-gray-700 pb-4">
                <h2 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">Agendar Visita Técnica</h2>
                <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 p-2 rounded-xl bg-gray-50 dark:bg-gray-700 transition-all">✕</button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Unidade Fabril (Obrigatório)</label>
                   <SearchableSelect 
                        options={units.filter(u => u.active)}
                        value={formData.unitId || ''}
                        onChange={(val) => setFormData({...formData, unitId: val})}
                        required
                    />
                </div>
                 <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Data do Atendimento</label>
                   <input required type="date" value={formData.date || ''} onChange={e => setFormData({...formData, date: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-black bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Número do Chamado (Obrigatório)</label>
                   <input required type="text" value={formData.ticketNumber || ''} onChange={e => setFormData({...formData, ticketNumber: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-black bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" placeholder="Ex: SD-12345" />
                </div>
                 <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Horário de Início</label>
                   <input required type="time" value={formData.startTime || ''} onChange={e => setFormData({...formData, startTime: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-black bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Previsão de Término</label>
                   <input required type="time" value={formData.endTime || ''} onChange={e => setFormData({...formData, endTime: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-black bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" />
                </div>
                 <div>
                    <SearchableSelect 
                        label="Técnico Alocado"
                        options={technicians.filter(t => t.active)}
                        value={formData.technicianId || ''}
                        onChange={handleTechChange}
                        required
                    />
                 </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div>
                    <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Empresa (Automático)</label>
                    <div className="w-full border border-gray-100 dark:border-gray-800 rounded-xl p-3 text-sm font-bold bg-gray-100 dark:bg-gray-800/50 text-gray-500 dark:text-gray-400 truncate">
                        {companies.find(c => c.id === formData.companyId)?.name || 'Selecione o técnico primeiro...'}
                    </div>
                 </div>
                 <div>
                   <SearchableSelect 
                        label="Tipo de Ativo"
                        options={types.filter(t => t.active)}
                        value={formData.equipmentTypeId || ''}
                        onChange={(val) => setFormData({...formData, equipmentTypeId: val})}
                        required
                    />
                 </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Marca</label>
                   <input required type="text" value={formData.brand || ''} onChange={e => setFormData({...formData, brand: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" placeholder="Ex: HP" />
                </div>
                <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Modelo</label>
                   <input required type="text" value={formData.model || ''} onChange={e => setFormData({...formData, model: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" placeholder="Ex: Laserjet 1020" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Número de Série (S/N)</label>
                   <input type="text" value={formData.serialNumber || ''} onChange={e => setFormData({...formData, serialNumber: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" />
                </div>
                <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Patrimônio (RI)</label>
                   <input type="text" value={formData.assetTag || ''} onChange={e => setFormData({...formData, assetTag: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Resumo da Solicitação / Problema</label>
                <textarea required value={formData.issueSummary || ''} onChange={e => setFormData({...formData, issueSummary: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-2xl p-4 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" rows={3} placeholder="Descreva o motivo do chamado técnico..."></textarea>
              </div>

              <div>
                <SearchableSelect 
                    label="Vincular à Manutenção (Opcional)"
                    options={maintenances.map(m => ({ id: m.id, name: `${getTicket(m)} - ${m.brand} ${m.model}` }))}
                    value={formData.maintenanceId || ''}
                    onChange={(val) => {
                        const maint = maintenances.find(m => m.id === val);
                        if (maint) {
                            setFormData({
                                ...formData,
                                maintenanceId: val,
                                ticketNumber: getTicket(maint),
                                equipmentTypeId: getEquipId(maint),
                                brand: maint.brand,
                                model: maint.model,
                                serialNumber: getSerial(maint),
                                assetTag: getAsset(maint),
                                companyId: getCompId(maint),
                                issueSummary: getIssue(maint),
                                unitId: getUnitId(maint)
                            });
                        } else {
                            setFormData({...formData, maintenanceId: val});
                        }
                    }}
                />
              </div>

              <div className="flex justify-end gap-3 pt-6 border-t border-gray-100 dark:border-gray-700">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-3 text-gray-500 font-black text-xs uppercase tracking-widest hover:bg-gray-100 dark:hover:bg-gray-700 rounded-xl transition-all">Cancelar</button>
                <button type="submit" disabled={loading} className="px-8 py-3 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-blue-500/20 transition-all active:scale-95 disabled:opacity-50">Confirmar Agendamento</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BAIXA/DETAILS MODAL */}
      {isBaixaOpen && selectedVisit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 overflow-y-auto backdrop-blur-sm p-4">
           <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-3xl p-8 m-4 flex flex-col max-h-[90vh] transition-colors duration-200 animate-in zoom-in duration-200">
              <div className="flex justify-between items-center mb-6 border-b border-gray-100 dark:border-gray-700 pb-6">
                <div>
                    <h2 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight flex items-center gap-4">
                        Atendimento: {getTicket(selectedVisit)}
                        <span className="scale-110">{getStatusBadge(selectedVisit.status)}</span>
                    </h2>
                    <p className="text-sm font-bold text-gray-500 dark:text-gray-400 mt-2 uppercase tracking-widest">{selectedVisit.date ? format(parseISO(selectedVisit.date), 'dd/MM/yyyy') : '-'} • {getLabel(companies, getCompId(selectedVisit))}</p>
                </div>
                <button onClick={() => setIsBaixaOpen(false)} className="text-gray-400 hover:text-gray-600 bg-gray-50 dark:bg-gray-700 p-3 rounded-2xl transition-all">✕</button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-8 custom-scrollbar pr-2">
                {/* Info Card */}
                <div className="bg-gray-50 dark:bg-gray-900/50 p-6 rounded-2xl grid grid-cols-1 md:grid-cols-2 gap-6 text-sm border border-gray-100 dark:border-gray-800 shadow-inner">
                   <div className="space-y-1">
                     <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Unidade Fabril</span> 
                     <span className="font-bold text-gray-800 dark:text-gray-200 flex items-center gap-2">
                        <Building2 size={14} className="text-blue-500" />
                        {getLabel(units, getUnitId(selectedVisit))}
                     </span>
                   </div>
                   <div className="space-y-1"><span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Técnico Responsável</span> <span className="font-bold text-gray-800 dark:text-gray-200">{getLabel(technicians, getTechId(selectedVisit))}</span></div>
                   <div className="space-y-1"><span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Equipamento / Modelo</span> <span className="font-bold text-gray-800 dark:text-gray-200">{getLabel(types, getEquipId(selectedVisit))} - {selectedVisit.brand} {selectedVisit.model}</span></div>
                   <div className="space-y-1"><span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Identificação</span> <span className="font-bold text-gray-800 dark:text-gray-200">S/N: {getSerial(selectedVisit) || '-'} / RI: {getAsset(selectedVisit) || '-'}</span></div>
                   <div className="space-y-1"><span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block">Horário Previsto</span> <span className="font-bold text-gray-800 dark:text-gray-200">{getStart(selectedVisit)} às {getEnd(selectedVisit)}</span></div>
                   <div className="col-span-1 md:col-span-2 mt-4 pt-4 border-t border-gray-200 dark:border-gray-800">
                     <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2">Relato do Problema</span> 
                     <span className="text-gray-700 dark:text-gray-300 italic bg-white dark:bg-gray-900 p-3 rounded-xl border border-gray-100 dark:border-gray-800 block leading-relaxed font-medium">"{getIssue(selectedVisit)}"</span>
                   </div>
                </div>

                {/* Logs Timeline */}
                <div>
                   <h3 className="text-xs font-black text-gray-400 uppercase tracking-[0.2em] mb-6 flex items-center"><FileText className="w-4 h-4 mr-2 text-blue-500"/> Registro de Atividades</h3>
                   <div className="space-y-6">
                      {(selectedVisit.logs || []).map((log: any) => (
                        <div key={log.id} className="relative pl-8 border-l-2 border-gray-200 dark:border-gray-700 animate-in slide-in-from-left duration-300">
                          <div className={`absolute -left-[9px] top-0 w-4 h-4 rounded-full border-4 border-white dark:border-gray-800 ${(log.message || '').includes('Encerramento') ? 'bg-green-500 shadow-lg shadow-green-500/20' : 'bg-blue-400 shadow-lg shadow-blue-500/20'}`}></div>
                          <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">{log.date ? format(parseISO(log.date), 'dd/MM/yyyy HH:mm') : ''} - <span className="text-blue-600 dark:text-blue-400">{log.user}</span></div>
                          <div className="text-sm text-gray-800 dark:text-gray-200 bg-white dark:bg-gray-800 p-4 border border-gray-100 dark:border-gray-700 rounded-2xl shadow-sm font-medium leading-relaxed">{log.message}</div>
                        </div>
                      ))}
                      {(!selectedVisit.logs || selectedVisit.logs.length === 0) && (
                         <p className="text-gray-400 italic text-sm">Nenhum registro encontrado.</p>
                      )}
                   </div>
                </div>
              </div>

              {/* Action Footer */}
              <div className="mt-8 pt-6 border-t border-gray-100 dark:border-gray-700">
                  {selectedVisit.status !== VisitStatus.COMPLETED && selectedVisit.status !== VisitStatus.CANCELED ? (
                      <div className="space-y-4">
                          <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 uppercase tracking-widest">Adicionar Observação ou Parecer Técnico</label>
                          <textarea 
                            className="w-full border border-gray-200 dark:border-gray-700 rounded-2xl p-4 text-sm font-bold bg-gray-50 dark:bg-gray-900 focus:bg-white dark:focus:bg-gray-800 text-gray-900 dark:text-white transition-all focus:ring-2 focus:ring-blue-500 outline-none placeholder-gray-400"
                            placeholder="Descreva as ações realizadas no local ou observações importantes..."
                            rows={3}
                            value={newLogMessage || ''}
                            onChange={(e) => setNewLogMessage(e.target.value)}
                          />
                          <div className="flex flex-col md:flex-row justify-between items-center gap-4 mt-4">
                              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wide">Gerencie o agendamento: reagende, cancele ou conclua o atendimento.</p>
                              <div className="flex flex-wrap gap-3 w-full md:w-auto justify-end">
                                <button type="button" onClick={() => { setRescheduleData({ date: selectedVisit.date, startTime: getStart(selectedVisit), endTime: getEnd(selectedVisit) }); setIsRescheduleOpen(true); }} className="flex-1 md:flex-none px-4 py-3 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 font-black uppercase text-[10px] tracking-widest rounded-xl hover:bg-amber-200 dark:hover:bg-amber-900/50 transition-all flex items-center justify-center">
                                   <Calendar className="w-4 h-4 mr-2" /> REAGENDAR
                                </button>
                                <button type="button" onClick={handleCancelVisit} disabled={loading} className="flex-1 md:flex-none px-4 py-3 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 font-black uppercase text-[10px] tracking-widest rounded-xl hover:bg-red-200 dark:hover:bg-red-900/50 transition-all flex items-center justify-center disabled:opacity-50">
                                   <XCircle className="w-4 h-4 mr-2" /> CANCELAR
                                </button>
                                <button type="button" onClick={handleAddLog} disabled={!newLogMessage.trim() || loading} className="flex-1 md:flex-none px-4 py-3 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 font-black uppercase text-[10px] tracking-widest rounded-xl hover:bg-gray-200 dark:hover:bg-gray-600 transition-all disabled:opacity-50">
                                   SALVAR NOTA
                                </button>
                                <button type="button" onClick={handleConcludeVisit} disabled={loading} className="flex-1 md:flex-none bg-green-600 text-white px-6 py-3 rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-green-700 shadow-xl shadow-green-500/20 transition-all active:scale-95 flex items-center justify-center disabled:opacity-50">
                                   <CheckCircle className="w-4 h-4 mr-2" /> CONCLUIR
                                </button>
                              </div>
                          </div>
                      </div>
                  ) : (
                      <div className="bg-green-50 dark:bg-green-900/20 p-5 rounded-2xl flex items-center justify-center text-green-800 dark:text-green-300 border border-green-100 dark:border-green-900/40 animate-pulse">
                          <CheckCircle className="w-5 h-5 mr-3" />
                          <span className="font-black uppercase tracking-[0.2em] text-xs">Atendimento Finalizado</span>
                      </div>
                  )}
              </div>
           </div>
        </div>
      )}
      
      {/* RESCHEDULE MODAL */}
      {isRescheduleOpen && selectedVisit && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-md p-8 animate-in zoom-in duration-200">
            <div className="flex justify-between items-center mb-6 border-b border-gray-100 dark:border-gray-700 pb-4">
                <h2 className="text-xl font-black text-gray-900 dark:text-white tracking-tight">Reagendar Visita</h2>
                <button onClick={() => setIsRescheduleOpen(false)} className="text-gray-400 hover:text-gray-600 p-2 rounded-xl bg-gray-50 dark:bg-gray-700 transition-all">✕</button>
            </div>
            <div className="space-y-6">
                <div>
                    <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Nova Data</label>
                    <input type="date" value={rescheduleData.date} onChange={e => setRescheduleData({...rescheduleData, date: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-black bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Início</label>
                        <input type="time" value={rescheduleData.startTime} onChange={e => setRescheduleData({...rescheduleData, startTime: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-black bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" />
                    </div>
                    <div>
                        <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Término</label>
                        <input type="time" value={rescheduleData.endTime} onChange={e => setRescheduleData({...rescheduleData, endTime: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-black bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" />
                    </div>
                </div>
                <div className="flex justify-end gap-3 pt-6 border-t border-gray-100 dark:border-gray-700">
                    <button type="button" onClick={() => setIsRescheduleOpen(false)} className="px-6 py-3 text-gray-500 font-black text-xs uppercase tracking-widest hover:bg-gray-100 dark:hover:bg-gray-700 rounded-xl transition-all">Voltar</button>
                    <button type="button" disabled={loading} onClick={handleReschedule} className="px-8 py-3 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-blue-500/20 transition-all active:scale-95 disabled:opacity-50">Confirmar</button>
                </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Visits;