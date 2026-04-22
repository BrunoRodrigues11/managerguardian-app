import React, { useState, useEffect } from 'react';
import { ApiService } from '../services/api'; // Atualizado para a API Real
import { Maintenance, Company, EquipmentType, MaintenanceStatus, FinancialRecord, CostCategory, FinancialStatus, MaintenanceType, Visit, Technician, VisitStatus, ManufacturingUnit } from '../types';
import { Plus, Search, CheckCircle, Clock, Truck, Send, Calendar, Edit, XCircle, Filter, AlertCircle, DollarSign, Trash2, LayoutList, PieChart, Lock, Wrench, AlertTriangle, RefreshCw, ArrowRight, Eye, Tag, Hash, Building2, FileText, ClipboardCheck, Smartphone, ShieldCheck, Loader2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import SearchableSelect from './SearchableSelect';
import { useDialog } from '../context/DialogContext';
import { toast } from 'sonner';

const MaintenanceList: React.FC = () => {
  const { confirm, alert } = useDialog();
  const currentUser = ApiService.getCurrentUser();
  const [list, setList] = useState<Maintenance[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [types, setTypes] = useState<EquipmentType[]>([]);
  const [categories, setCategories] = useState<CostCategory[]>([]);
  const [financials, setFinancials] = useState<FinancialRecord[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [units, setUnits] = useState<ManufacturingUnit[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  
  const [loading, setLoading] = useState<boolean>(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false);
  const [isShipmentModalOpen, setIsShipmentModalOpen] = useState(false); 
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isFinancialModalOpen, setIsFinancialModalOpen] = useState(false);
  
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isVisitModalOpen, setIsVisitModalOpen] = useState(false);
  const [viewTab, setViewTab] = useState<'details' | 'financial'>('details');
  const [selectedItem, setSelectedItem] = useState<Maintenance | null>(null);

  const [textFilter, setTextFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [unitFilter, setUnitFilter] = useState<string>('');

  const [formData, setFormData] = useState<Partial<Maintenance>>({
    date: format(new Date(), 'yyyy-MM-dd'),
    type: MaintenanceType.EXTERNAL,
    ticketNumber: '', vendorTicketNumber: '', companyId: '', equipmentTypeId: '', serialNumber: '', assetTag: '', brand: '', model: '', issueSummary: '', status: MaintenanceStatus.WAITING_INVOICE, unitId: ''
  });

  const [visitFormData, setVisitFormData] = useState<Partial<Visit>>({
    date: format(new Date(), 'yyyy-MM-dd'), startTime: '09:00', endTime: '10:00', ticketNumber: '',
    technicianId: '', companyId: '', equipmentTypeId: '', serialNumber: '', assetTag: '', brand: '', model: '', issueSummary: '', status: VisitStatus.SCHEDULED
  });

  const [closeData, setCloseData] = useState({
    returnDate: format(new Date(), 'yyyy-MM-dd'),
    closureNotes: ''
  });

  const [shipmentData, setShipmentData] = useState({
    date: format(new Date(), 'yyyy-MM-dd'),
    invoiceNumber: ''
  });

  const [cancelReason, setCancelReason] = useState('');
  const [costData, setCostData] = useState<Partial<FinancialRecord>>({
      categoryId: '', description: '', quantity: 1, unitValue: 0, date: format(new Date(), 'yyyy-MM-dd'), status: FinancialStatus.ESTIMATED
  });
  const [editingCostId, setEditingCostId] = useState<string | null>(null);
  const [tempCosts, setTempCosts] = useState<Partial<FinancialRecord>[]>([]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [maintData, compData, typeData, catData, finData, visitData, techData, unitData] = await Promise.all([
        ApiService.getMaintenances(),
        ApiService.getCompanies(),
        ApiService.getEquipmentTypes(),
        ApiService.getCostCategories(),
        ApiService.getFinancialRecords(), // Nota: O ApiService aponta isso para /maintenanceCosts
        ApiService.getVisits(),
        ApiService.getTechnicians(),
        ApiService.getManufacturingUnits()
      ]);
      
      setList(maintData.sort((a,b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.ticketNumber || (b as any).ticket_number || '').localeCompare(String(a.ticketNumber || (a as any).ticket_number || ''))));
      setCompanies(compData);
      setTypes(typeData);
      setCategories(catData);
      setFinancials(finData);
      setVisits(visitData);
      setTechnicians(techData);
      setUnits(unitData);
    } catch (error) {
      console.error("Erro ao carregar dados de manutenção:", error);
      toast.error("Falha ao sincronizar dados com o servidor.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  // --- Helpers de extração segura (camelCase vs snake_case) ---
  const getTicket = (m: any) => String(m?.ticketNumber || m?.ticket_number || '');
  const getSerial = (m: any) => String(m?.serialNumber || m?.serial_number || '');
  const getAsset = (m: any) => String(m?.assetTag || m?.asset_tag || '');
  const getVendorTicket = (m: any) => String(m?.vendorTicketNumber || m?.vendor_ticket_number || '');
  const getIssue = (m: any) => String(m?.issueSummary || m?.issue_summary || '');
  const getUnitId = (m: any) => String(m?.unitId || m?.unit_id || '');
  const getEquipId = (m: any) => String(m?.equipmentTypeId || m?.equipment_type_id || '');
  const getCompId = (m: any) => String(m?.companyId || m?.company_id || '');
  const getInvoice = (m: any) => String(m?.invoiceNumber || m?.invoice_number || '');
  const getClosure = (m: any) => String(m?.closureNotes || m?.closure_notes || '');
  const getReturnDate = (m: any) => String(m?.returnDate || m?.return_date || '');
  const getApprovedVal = (m: any) => Number(m?.approvedValue !== undefined ? m.approvedValue : (m?.approved_value || 0));
  
  const getMaintId = (f: any) => String(f?.maintenanceId || f?.maintenance_id || '');
  const getCatId = (f: any) => String(f?.categoryId || f?.category_id || '');
  const getTotalVal = (f: any) => Number(f?.totalValue || f?.total_value || 0);
  const getUnitVal = (f: any) => Number(f?.unitValue || f?.unit_value || 0);
  const getTechId = (v: any) => String(v?.technicianId || v?.technician_id || '');

  const handleOpenCreate = () => {
    setSelectedItem(null); 
    setFormData({ 
      date: format(new Date(), 'yyyy-MM-dd'), 
      type: MaintenanceType.EXTERNAL,
      ticketNumber: '', vendorTicketNumber: '', companyId: '', equipmentTypeId: '', serialNumber: '', assetTag: '', brand: '', model: '', issueSummary: '', 
      status: MaintenanceStatus.WAITING_INVOICE,
      unitId: ''
    }); 
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: Maintenance) => {
    setSelectedItem(item);
    setFormData({ 
      ...item,
      ticketNumber: getTicket(item),
      vendorTicketNumber: getVendorTicket(item),
      companyId: getCompId(item),
      equipmentTypeId: getEquipId(item),
      serialNumber: getSerial(item),
      assetTag: getAsset(item),
      issueSummary: getIssue(item),
      unitId: getUnitId(item)
    }); 
    setIsModalOpen(true);
  };

  const handleOpenView = (item: Maintenance) => {
    setSelectedItem(item);
    setViewTab('details');
    setIsViewModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      let initialStatus = MaintenanceStatus.WAITING_INVOICE;
      if (formData.type === MaintenanceType.WARRANTY) {
        initialStatus = MaintenanceStatus.WAITING_SCHEDULE;
      }

      const data = { 
        ...formData, 
        id: selectedItem ? selectedItem.id : undefined,
        status: selectedItem ? selectedItem.status : initialStatus,
        shipmentDate: selectedItem ? (formData.shipmentDate || (formData as any).shipment_date) : undefined 
      } as Maintenance;
      
      await ApiService.saveMaintenance(data);
      toast.success(selectedItem ? "Manutenção atualizada com sucesso!" : "Manutenção criada com sucesso!");
      setIsModalOpen(false);
      setSelectedItem(null);
      await loadData();
    } catch (error) {
      console.error(error);
      toast.error("Erro ao salvar a manutenção.");
      setLoading(false);
    }
  };

  const handleOpenVisitModal = () => {
    if (!selectedItem) return;
    setVisitFormData({
      date: format(new Date(), 'yyyy-MM-dd'),
      startTime: '09:00',
      endTime: '10:00',
      ticketNumber: getTicket(selectedItem),
      technicianId: '',
      companyId: getCompId(selectedItem),
      equipmentTypeId: getEquipId(selectedItem),
      serialNumber: getSerial(selectedItem),
      assetTag: getAsset(selectedItem),
      brand: selectedItem.brand,
      model: selectedItem.model,
      issueSummary: getIssue(selectedItem),
      status: VisitStatus.SCHEDULED,
      maintenanceId: selectedItem.id,
      unitId: getUnitId(selectedItem)
    });
    setIsVisitModalOpen(true);
  };

  const handleVisitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;

    try {
      setLoading(true);
      const data = { ...visitFormData } as Visit;
      
      // Salva a visita
      await ApiService.saveVisit(data);
      
      // Adiciona o log inicial (já que o método saveVisit acima criou a base, usamos o endpoint de log agora)
      // Como o ID é gerado pelo banco, idealmente a API retorna a visita com o ID.
      // Assumindo que você adicione logs via a funcionalidade de visitas separadamente, mas para garantir:
      toast.success("Visita agendada com sucesso!");
      
      // Update maintenance status if it was waiting for schedule
      if (selectedItem.status === MaintenanceStatus.WAITING_SCHEDULE) {
          await ApiService.saveMaintenance({ id: selectedItem.id, status: MaintenanceStatus.IN_PROGRESS } as Maintenance);
      }

      setIsVisitModalOpen(false);
      await loadData();
    } catch (error) {
      console.error(error);
      toast.error("Erro ao agendar visita.");
      setLoading(false);
    }
  };

  const handleShipmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if(!selectedItem) return;
    
    try {
      setLoading(true);
      const isWarranty = selectedItem.type === MaintenanceType.WARRANTY;
      
      const updated: Partial<Maintenance> = {
        id: selectedItem.id,
        status: isWarranty ? MaintenanceStatus.IN_PROGRESS : MaintenanceStatus.SENT,
        shipmentDate: shipmentData.date,
        invoiceNumber: isWarranty ? (shipmentData.invoiceNumber || 'N/A (Garantia)') : shipmentData.invoiceNumber
      };
      
      await ApiService.saveMaintenance(updated as Maintenance);
      toast.success("Envio registrado com sucesso!");
      setIsShipmentModalOpen(false);
      setSelectedItem(null);
      await loadData();
    } catch (error) {
      console.error(error);
      toast.error("Erro ao registrar envio.");
      setLoading(false);
    }
  };

  const handleCloseMaintenance = async (e: React.FormEvent) => {
    e.preventDefault();
    if(!selectedItem) return;

    try {
      setLoading(true);
      const promises: Promise<any>[] = [];

      const itemFinancials = financials.filter(f => getMaintId(f) === selectedItem.id);
      itemFinancials.forEach(f => {
          if(f.status === FinancialStatus.ESTIMATED) {
              promises.push(ApiService.saveFinancialRecord({
                  ...f,
                  status: FinancialStatus.REALIZED,
                  date: closeData.returnDate,
                  user: `${currentUser?.name || 'Sistema'} (Baixa)`
              }));
          }
      });

      tempCosts.forEach(cost => {
          const record: Partial<FinancialRecord> = {
              maintenanceId: selectedItem.id,
              categoryId: cost.categoryId!,
              description: cost.description || 'Lançamento na baixa',
              quantity: Number(cost.quantity),
              unitValue: Number(cost.unitValue),
              totalValue: Number(cost.quantity) * Number(cost.unitValue),
              date: closeData.returnDate,
              status: FinancialStatus.REALIZED, 
              user: currentUser?.name || 'Sistema'
          };
          promises.push(ApiService.saveFinancialRecord(record as FinancialRecord));
      });

      promises.push(ApiService.saveMaintenance({
          id: selectedItem.id,
          status: MaintenanceStatus.CONCLUDED,
          returnDate: closeData.returnDate,
          closureNotes: closeData.closureNotes
      } as Maintenance));

      await Promise.all(promises);

      toast.success("Manutenção concluída e custos realizados!");
      setIsCloseModalOpen(false);
      setSelectedItem(null);
      setTempCosts([]); 
      await loadData();
    } catch (error) {
      console.error(error);
      toast.error("Erro ao concluir manutenção.");
      setLoading(false);
    }
  };

  const handleRequestApproval = async (item?: Maintenance) => {
      const target = item || selectedItem;
      if(!target) return;
      
      const itemFinancials = financials.filter(f => getMaintId(f) === target.id);
      if(itemFinancials.length === 0) {
          await alert({
              title: "Custo Indefinido",
              message: "Adicione ao menos um custo previsto antes de solicitar aprovação.",
              type: "warning"
          });
          if(item) {
              setSelectedItem(item);
              setIsFinancialModalOpen(true);
          }
          return;
      }

      const confirmed = await confirm({
          title: "Solicitar Aprovação",
          message: "Deseja solicitar aprovação para os custos lançados? O status mudará para 'Aguardando Aprovação'.",
          type: "info"
      });

      if(confirmed) {
          try {
            setLoading(true);
            await ApiService.saveMaintenance({ id: target.id, status: MaintenanceStatus.WAITING_APPROVAL } as Maintenance);
            toast.success("Aprovação solicitada com sucesso!");
            if(!item) setIsFinancialModalOpen(false);
            await loadData();
          } catch (error) {
            toast.error("Erro ao solicitar aprovação.");
            setLoading(false);
          }
      }
  };

  const handleOpenCancel = (item: Maintenance) => {
    setSelectedItem(item);
    setCancelReason('');
    setIsCancelModalOpen(true);
  };

  const handleCancelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    try {
      setLoading(true);
      await ApiService.saveMaintenance({
        id: selectedItem.id,
        status: MaintenanceStatus.CANCELED,
        returnDate: format(new Date(), 'yyyy-MM-dd'),
        closureNotes: `CANCELADO: ${cancelReason}`
      } as Maintenance);
      toast.success("Manutenção cancelada.");
      setIsCancelModalOpen(false);
      setSelectedItem(null);
      await loadData();
    } catch (error) {
      toast.error("Erro ao cancelar.");
      setLoading(false);
    }
  };

  const handleOpenFinancial = (item: Maintenance) => {
      if (item.type === MaintenanceType.WARRANTY) {
          alert({ title: "Garantia", message: "Manutenções em garantia não possuem fluxo financeiro.", type: "info" });
          return;
      }
      setSelectedItem(item);
      setEditingCostId(null);
      setCostData({ categoryId: categories[0]?.id || '', description: '', quantity: 1, unitValue: 0, date: format(new Date(), 'yyyy-MM-dd'), status: FinancialStatus.ESTIMATED });
      setIsFinancialModalOpen(true);
  };

  const handleSaveCost = async (e: React.FormEvent) => {
      e.preventDefault();
      if(!selectedItem) return;
      if(selectedItem.status === MaintenanceStatus.CONCLUDED || selectedItem.status === MaintenanceStatus.CANCELED) return;
      
      try {
        setLoading(true);
        const newCostValue = Number(costData.quantity) * Number(costData.unitValue);

        const record: Partial<FinancialRecord> = {
            maintenanceId: selectedItem.id,
            categoryId: costData.categoryId!,
            description: costData.description!,
            quantity: Number(costData.quantity),
            unitValue: Number(costData.unitValue),
            totalValue: newCostValue,
            date: costData.date!,
            status: costData.status as FinancialStatus,
            user: currentUser?.name || 'Sistema'
        };
        
        if (editingCostId) record.id = editingCostId;
        
        const promises: Promise<any>[] = [ApiService.saveFinancialRecord(record as FinancialRecord)];

        if (record.status === FinancialStatus.ESTIMATED && 
           (selectedItem.status === MaintenanceStatus.WAITING_INVOICE || selectedItem.status === MaintenanceStatus.SENT)) {
            promises.push(ApiService.saveMaintenance({ id: selectedItem.id, status: MaintenanceStatus.WAITING_APPROVAL } as Maintenance));
        }

        await Promise.all(promises);
        toast.success(editingCostId ? "Custo atualizado!" : "Custo adicionado!");

        setCostData({ ...costData, description: '', quantity: 1, unitValue: 0 });
        setEditingCostId(null);
        await loadData();
      } catch (error) {
        toast.error("Erro ao salvar custo.");
        setLoading(false);
      }
  };

  const handleEditCost = (cost: FinancialRecord) => {
      if(selectedItem?.status === MaintenanceStatus.CONCLUDED || selectedItem?.status === MaintenanceStatus.CANCELED) return;
      setCostData({
          categoryId: getCatId(cost),
          description: cost.description,
          quantity: cost.quantity,
          unitValue: getUnitVal(cost),
          date: cost.date,
          status: cost.status
      });
      setEditingCostId(cost.id);
  };

  const handleCancelEdit = () => {
      setCostData({ categoryId: categories[0]?.id || '', description: '', quantity: 1, unitValue: 0, date: format(new Date(), 'yyyy-MM-dd'), status: FinancialStatus.ESTIMATED });
      setEditingCostId(null);
  };

  const handleDeleteCost = async (id: string, e?: React.MouseEvent) => {
      if(e) {
        e.preventDefault();
        e.stopPropagation();
      }
      if(!selectedItem) return;
      if(selectedItem.status === MaintenanceStatus.CONCLUDED || selectedItem.status === MaintenanceStatus.CANCELED) return;

      const confirmed = await confirm({
          title: "Excluir Custo",
          message: "Tem certeza que deseja remover este lançamento financeiro?",
          type: "danger"
      });

      if(!confirmed) return;

      try {
        setLoading(true);
        await ApiService.deleteFinancialRecord(id);
        toast.success("Custo removido com sucesso!");
        if (editingCostId === id) handleCancelEdit();
        await loadData();
      } catch (error) {
        toast.error("Erro ao remover custo.");
        setLoading(false);
      }
  };

  const addTempCost = () => {
      if(!costData.categoryId) return;
      setTempCosts([...tempCosts, { ...costData, totalValue: Number(costData.quantity) * Number(costData.unitValue) }]);
      setCostData({ ...costData, description: '', quantity: 1, unitValue: 0, categoryId: '' });
  };

  const getLabel = (list: any[], id: string) => list.find(i => i.id === id)?.name || '-';
  const formatCurrency = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const getStatusColor = (status: MaintenanceStatus) => {
      switch(status) {
          case MaintenanceStatus.CONCLUDED: return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 border-green-200 dark:border-green-800';
          case MaintenanceStatus.IN_PROGRESS: return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200 border-purple-200 dark:border-purple-800';
          case MaintenanceStatus.WAITING_INVOICE: return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200 border-yellow-200 dark:border-yellow-800';
          case MaintenanceStatus.WAITING_APPROVAL: return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200 border-orange-200 dark:border-orange-800';
          case MaintenanceStatus.WAITING_SCHEDULE: return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-800';
          case MaintenanceStatus.CANCELED: return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-600';
          default: return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-800';
      }
  };

  const getStatusIcon = (status: MaintenanceStatus) => {
      switch(status) {
          case MaintenanceStatus.CONCLUDED: return <CheckCircle className="w-3 h-3 mr-1"/>;
          case MaintenanceStatus.IN_PROGRESS: return <Wrench className="w-3 h-3 mr-1"/>;
          case MaintenanceStatus.WAITING_INVOICE: return <Clock className="w-3 h-3 mr-1"/>;
          case MaintenanceStatus.WAITING_APPROVAL: return <Lock className="w-3 h-3 mr-1"/>;
          case MaintenanceStatus.WAITING_SCHEDULE: return <Calendar className="w-3 h-3 mr-1"/>;
          case MaintenanceStatus.CANCELED: return <XCircle className="w-3 h-3 mr-1"/>;
          default: return <Truck className="w-3 h-3 mr-1"/>;
      }
  };

  const filteredList = list.filter(m => {
    const matchesText = 
      getTicket(m).toLowerCase().includes(textFilter.toLowerCase()) ||
      getSerial(m).toLowerCase().includes(textFilter.toLowerCase()) ||
      getAsset(m).toLowerCase().includes(textFilter.toLowerCase()) ||
      m.status.toLowerCase().includes(textFilter.toLowerCase());
    const matchesStatus = statusFilter ? m.status === statusFilter : true;
    const matchesUnit = unitFilter ? getUnitId(m) === unitFilter : true;
    return matchesText && matchesStatus && matchesUnit;
  });

  if (loading && list.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
        <p className="text-gray-500 dark:text-gray-400">Carregando lista de manutenções...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in w-full relative">
      
      {loading && list.length > 0 && (
        <div className="absolute inset-0 bg-white/50 dark:bg-gray-900/50 z-10 flex items-center justify-center rounded-lg backdrop-blur-sm">
           <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col md:flex-row justify-between items-center bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 transition-colors duration-200 gap-4">
        <div className="flex flex-1 gap-4 w-full md:w-auto">
            <div className="relative flex-1 md:max-w-md">
              <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <input 
                type="text" 
                placeholder="Buscar por chamado, N/S, RI ou status..." 
                value={textFilter} 
                onChange={e => setTextFilter(e.target.value)} 
                className="pl-10 w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm bg-gray-50 dark:bg-gray-700 focus:bg-white dark:focus:bg-gray-600 text-gray-900 dark:text-white transition-colors focus:ring-2 focus:ring-blue-500 outline-none placeholder-gray-400"
              />
            </div>
            <div className="relative w-52 hidden lg:block">
               <Filter className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
               <select 
                  value={statusFilter} 
                  onChange={e => setStatusFilter(e.target.value)}
                  className="pl-10 w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm bg-gray-50 dark:bg-gray-700 focus:bg-white dark:focus:bg-gray-600 text-gray-900 dark:text-white transition-colors focus:ring-2 focus:ring-blue-500 outline-none appearance-none cursor-pointer"
               >
                  <option value="">Todos os Status</option>
                  {Object.values(MaintenanceStatus).map(s => <option key={s} value={s}>{s}</option>)}
               </select>
            </div>
            <div className="relative w-52 hidden lg:block">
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
        <button 
          onClick={handleOpenCreate} 
          className="w-full md:w-auto flex items-center justify-center bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 text-sm font-bold shadow-lg shadow-blue-500/20 transition-all active:scale-95"
        >
          <Plus className="w-4 h-4 mr-2" /> Nova Manutenção
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm overflow-hidden border border-gray-200 dark:border-gray-700 transition-colors duration-200">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-900/50">
              <tr>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Chamado / Data</th>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Unidade</th>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Equipamento</th>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Empresa</th>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Problema</th>
                <th className="px-6 py-4 text-center text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Status</th>
                <th className="px-6 py-4 text-right text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Ações</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {filteredList.length > 0 ? (
                filteredList.map((item) => {
                  const itemCost = financials
                      .filter(f => getMaintId(f) === item.id)
                      .filter(f => item.status === MaintenanceStatus.CONCLUDED ? f.status === FinancialStatus.REALIZED : true)
                      .reduce((acc, c) => acc + getTotalVal(c), 0);

                  const isFinalized = item.status === MaintenanceStatus.CONCLUDED || item.status === MaintenanceStatus.CANCELED;
                  const isLocked = item.status === MaintenanceStatus.WAITING_APPROVAL || isFinalized;
                  
                  return (
                  <tr 
                      key={item.id} 
                      onClick={() => handleOpenView(item)}
                      className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer group"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <div className="text-sm font-bold text-gray-900 dark:text-white">{getTicket(item)}</div>
                          <div className={`mt-1 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider w-fit border ${item.type === MaintenanceType.WARRANTY ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800' : 'bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-300 dark:border-yellow-800'}`}>
                            {item.type === MaintenanceType.WARRANTY ? 'Garantia' : 'Externa'}
                          </div>
                        </div>
                        <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider flex items-center mt-1">
                            <Calendar className="w-3 h-3 mr-1" />
                            {item.date ? format(parseISO(item.date), 'dd/MM/yyyy') : '-'}
                        </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                            <Building2 size={14} className="text-gray-400" />
                            <span className="text-sm font-bold text-gray-700 dark:text-gray-300">{getLabel(units, getUnitId(item))}</span>
                        </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                        <div className="flex flex-col">
                            <span className="font-bold text-gray-900 dark:text-gray-200">
                                {getLabel(types, getEquipId(item))} <span className="font-normal text-gray-500">- {item.brand} {item.model}</span>
                            </span>
                            <span className="text-[10px] opacity-70">S/N: {getSerial(item) || 'N/A'}</span>
                            <span className="text-[10px] opacity-70">RI: {getAsset(item) || 'N/A'}</span>
                        </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-500 dark:text-gray-400">{getLabel(companies, getCompId(item))}</td>
                    <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400 truncate max-w-[150px]" title={getIssue(item)}>{getIssue(item)}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <div className="flex flex-col items-center">
                        <span className={`px-3 py-1 inline-flex items-center text-[10px] leading-5 font-black uppercase rounded-full border ${getStatusColor(item.status)}`}>
                          {getStatusIcon(item.status)}
                          {item.status}
                        </span>
                        {itemCost > 0 && (
                            <span className="text-[10px] mt-1 font-black text-blue-600 dark:text-blue-400 flex items-center justify-center tracking-widest uppercase">
                                {formatCurrency(itemCost)}
                            </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end items-center gap-2">
                        <button 
                          onClick={(e) => { 
                              e.stopPropagation(); 
                              if (item.type === MaintenanceType.WARRANTY && !isFinalized) {
                                  alert({ title: "Garantia", message: "Manutenções em garantia não possuem fluxo financeiro.", type: "info" });
                                  return;
                              }
                              handleOpenFinancial(item); 
                          }}
                          className={`${item.type === MaintenanceType.WARRANTY && !isFinalized ? 'opacity-30 cursor-not-allowed' : 'text-gray-400 hover:text-green-600 dark:hover:text-green-400 p-2 rounded-lg hover:bg-green-50 dark:hover:bg-green-900/30'} transition-all`}
                          title={isFinalized ? "Ver Custos (Leitura)" : item.type === MaintenanceType.WARRANTY ? "Garantia (Sem custos)" : "Gerenciar Custos"}
                        >
                          {isFinalized ? <Eye className="w-5 h-5" /> : <DollarSign className="w-5 h-5" />}
                        </button>

                        {item.status !== MaintenanceStatus.CONCLUDED && item.status !== MaintenanceStatus.CANCELED && (
                            <button 
                              onClick={(e) => { e.stopPropagation(); if(!isLocked) handleOpenEdit(item); }} 
                              className={`${isLocked ? 'opacity-20 cursor-not-allowed' : 'hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:text-blue-600 dark:hover:text-blue-400'} text-gray-400 p-2 rounded-lg transition-all`} 
                              title={isLocked ? "Bloqueado para Edição" : "Editar"}
                              disabled={isLocked}
                            >
                              <Edit className="w-5 h-5" />
                            </button>
                        )}

                        {item.status === MaintenanceStatus.WAITING_SCHEDULE && (
                          <button 
                              onClick={(e) => { 
                                  e.stopPropagation();
                                  setSelectedItem(item); 
                                  setShipmentData({ date: format(new Date(), 'yyyy-MM-dd'), invoiceNumber: '' }); 
                                  setIsShipmentModalOpen(true); 
                              }} 
                              className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center shadow-lg shadow-blue-500/20 transition-all active:scale-95"
                            >
                              <Calendar className="w-3 h-3 mr-1" /> Agendar
                          </button>
                        )}

                        {item.status === MaintenanceStatus.WAITING_INVOICE && (
                          <button 
                              onClick={(e) => { 
                                  e.stopPropagation();
                                  setSelectedItem(item); 
                                  setShipmentData({ date: format(new Date(), 'yyyy-MM-dd'), invoiceNumber: '' }); 
                                  setIsShipmentModalOpen(true); 
                              }} 
                              className="bg-orange-500 hover:bg-orange-600 text-white px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center shadow-lg shadow-orange-500/20 transition-all active:scale-95"
                            >
                              <Send className="w-3 h-3 mr-1" /> Enviar
                          </button>
                        )}

                        {item.status === MaintenanceStatus.SENT && (
                          <button 
                              onClick={(e) => { e.stopPropagation(); handleRequestApproval(item); }} 
                              className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center shadow-lg shadow-indigo-500/20 transition-all active:scale-95"
                              title="Solicitar Aprovação"
                          >
                              <Lock className="w-3 h-3 mr-1" /> Aprovar
                          </button>
                        )}

                        {item.status === MaintenanceStatus.IN_PROGRESS && (
                          <button 
                              onClick={(e) => { 
                                  e.stopPropagation();
                                  setSelectedItem(item); 
                                  setCloseData({ returnDate: format(new Date(), 'yyyy-MM-dd'), closureNotes: '' }); 
                                  setTempCosts([]); 
                                  setIsCloseModalOpen(true); 
                              }} 
                              className="bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center shadow-lg shadow-green-500/20 transition-all active:scale-95"
                          >
                              Baixar
                          </button>
                        )}

                         {item.status !== MaintenanceStatus.CONCLUDED && item.status !== MaintenanceStatus.CANCELED && (
                            <button 
                              onClick={(e) => { e.stopPropagation(); handleOpenCancel(item); }} 
                              className="hover:bg-red-50 dark:hover:bg-red-900/30 hover:text-red-600 text-gray-400 p-2 rounded-lg transition-all" 
                              title="Cancelar"
                            >
                              <XCircle className="w-5 h-5" />
                            </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )})
              ) : (
                <tr>
                  <td colSpan={7} className="px-6 py-24 text-center">
                    <div className="flex flex-col items-center justify-center space-y-4 opacity-50">
                      <div className="p-5 bg-gray-100 dark:bg-gray-700 rounded-full">
                        <AlertCircle size={48} className="text-gray-400" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-base font-bold text-gray-600 dark:text-gray-300">Nenhuma manutenção encontrada</p>
                        <p className="text-xs text-gray-400">Cadastre o envio de ativos para laboratório para iniciar o controle.</p>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* VIEW MODAL (DETAILS + FINANCIAL TABS) */}
      {isViewModalOpen && selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in duration-200">
            {/* Header */}
            <div className="px-8 py-6 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center bg-gray-50/50 dark:bg-gray-900/50">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-blue-600 rounded-2xl text-white shadow-lg shadow-blue-600/20">
                        <ClipboardCheck size={24} />
                    </div>
                    <div>
                        <h2 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">Manutenção: {getTicket(selectedItem)}</h2>
                        <div className="flex items-center gap-2 mt-1">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${selectedItem.type === MaintenanceType.WARRANTY ? 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900 dark:text-blue-200' : 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900 dark:text-yellow-200'}`}>
                                {selectedItem.type === MaintenanceType.WARRANTY ? 'Garantia' : 'Externa'}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${getStatusColor(selectedItem.status)}`}>
                                {selectedItem.status}
                            </span>
                            <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest flex items-center">
                                <Calendar size={12} className="mr-1" /> Aberto em {selectedItem.date ? format(parseISO(selectedItem.date), 'dd/MM/yyyy') : '-'}
                            </span>
                        </div>
                    </div>
                </div>
                <button onClick={() => setIsViewModalOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 transition-all">✕</button>
            </div>

            {/* Tab Switcher */}
            <div className="flex border-b border-gray-100 dark:border-gray-700 px-8 bg-white dark:bg-gray-800">
                <button 
                  onClick={() => setViewTab('details')}
                  className={`py-4 px-6 text-sm font-black uppercase tracking-[0.2em] border-b-2 transition-all ${viewTab === 'details' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
                >
                  <div className="flex items-center gap-2"><LayoutList size={16}/> Detalhes Técnicos</div>
                </button>
                {selectedItem.type !== MaintenanceType.WARRANTY && (
                  <button 
                    onClick={() => setViewTab('financial')}
                    className={`py-4 px-6 text-sm font-black uppercase tracking-[0.2em] border-b-2 transition-all ${viewTab === 'financial' ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
                  >
                    <div className="flex items-center gap-2"><DollarSign size={16}/> Financeiro & Custos</div>
                  </button>
                )}
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                {viewTab === 'details' ? (
                    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-300">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                            <div className="p-5 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700">
                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1.5 mb-3"><Building2 size={12}/> Unidade Fabril</span>
                                <p className="text-sm font-black text-gray-900 dark:text-white uppercase">{getLabel(units, getUnitId(selectedItem))}</p>
                            </div>
                            <div className="p-5 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700">
                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1.5 mb-3"><Tag size={12}/> Equipamento</span>
                                <p className="text-sm font-black text-gray-900 dark:text-white uppercase">{getLabel(types, getEquipId(selectedItem))}</p>
                                <p className="text-xs font-bold text-gray-500 mt-0.5">{selectedItem.brand} {selectedItem.model}</p>
                            </div>
                            <div className="p-5 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700">
                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1.5 mb-3"><Hash size={12}/> Identificação</span>
                                <p className="text-xs text-gray-500 font-bold uppercase">S/N: <span className="text-gray-900 dark:text-white">{getSerial(selectedItem) || '-'}</span></p>
                                <p className="text-xs text-gray-500 font-bold uppercase mt-1">RI: <span className="text-gray-900 dark:text-white">{getAsset(selectedItem) || '-'}</span></p>
                                {selectedItem.type === MaintenanceType.WARRANTY && (
                                    <p className="text-xs text-blue-500 font-bold uppercase mt-2">Chamado Fornecedor: <span className="text-gray-900 dark:text-white">{getVendorTicket(selectedItem) || '-'}</span></p>
                                )}
                            </div>
                            <div className="p-5 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700">
                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1.5 mb-3"><Building2 size={12}/> Fornecedor</span>
                                <p className="text-sm font-black text-gray-900 dark:text-white uppercase truncate">{getLabel(companies, getCompId(selectedItem))}</p>
                                {getInvoice(selectedItem) && <p className="text-[10px] font-black text-blue-600 mt-1 uppercase">Remessa: {getInvoice(selectedItem)}</p>}
                            </div>
                        </div>

                        <div className="p-6 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700">
                            <div className="flex justify-between items-center mb-4">
                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1.5"><Calendar size={14}/> Visitas Técnicas Associadas</span>
                                {selectedItem.status !== MaintenanceStatus.CONCLUDED && selectedItem.status !== MaintenanceStatus.CANCELED && (
                                    <button 
                                        onClick={handleOpenVisitModal}
                                        className="text-[10px] font-black text-blue-600 dark:text-blue-400 uppercase tracking-widest hover:underline flex items-center gap-1"
                                    >
                                        <Plus size={12}/> Agendar Visita
                                    </button>
                                )}
                            </div>
                            
                            <div className="space-y-3">
                                {visits.filter(v => (v.maintenanceId || (v as any).maintenance_id) === selectedItem.id).length > 0 ? (
                                    visits.filter(v => (v.maintenanceId || (v as any).maintenance_id) === selectedItem.id).map(visit => (
                                        <div key={visit.id} className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm flex justify-between items-center">
                                            <div>
                                                <p className="text-xs font-black text-gray-900 dark:text-white">{format(parseISO(visit.date), 'dd/MM/yyyy')} - {getLabel(technicians, getTechId(visit))}</p>
                                                <p className="text-[10px] text-gray-500 font-bold uppercase mt-1">{visit.status}</p>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[10px] text-gray-400 font-medium italic truncate max-w-[200px]">"{visit.issueSummary || (visit as any).issue_summary}"</p>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className="text-center py-6 bg-white dark:bg-gray-800 rounded-xl border border-dashed border-gray-200 dark:border-gray-700">
                                        <p className="text-xs text-gray-400 font-medium">Nenhuma visita técnica vinculada.</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="p-6 rounded-2xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700">
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1.5 mb-4"><AlertCircle size={14}/> Sintoma Reportado</span>
                            <div className="text-sm font-medium text-gray-700 dark:text-gray-300 leading-relaxed italic border-l-4 border-blue-200 dark:border-blue-900/40 pl-4 py-1">
                                {getIssue(selectedItem)}
                            </div>
                        </div>

                        {(selectedItem.status === MaintenanceStatus.CONCLUDED || selectedItem.status === MaintenanceStatus.CANCELED) && (
                            <div className="p-6 rounded-2xl bg-green-50 dark:bg-green-900/10 border border-green-100 dark:border-green-900/40">
                                <span className="text-[10px] font-black text-green-600 dark:text-green-400 uppercase tracking-widest flex items-center gap-1.5 mb-4"><CheckCircle size={14}/> Relatório de Laboratório</span>
                                <div className="text-sm font-bold text-green-800 dark:text-green-200 leading-relaxed">
                                    {getClosure(selectedItem) || 'Nenhuma observação final registrada.'}
                                </div>
                                <p className="text-[10px] text-green-600/60 mt-4 uppercase font-black">Data de Retorno: {getReturnDate(selectedItem) ? format(parseISO(getReturnDate(selectedItem)), 'dd/MM/yyyy') : '-'}</p>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-300">
                        {/* Cost Comparison Summary */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="p-6 rounded-3xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Valor Orçado / Aprovado</span>
                                    <div className="p-1.5 bg-gray-200 dark:bg-gray-800 rounded-lg text-gray-400"><Lock size={14}/></div>
                                </div>
                                <p className="text-3xl font-black text-gray-900 dark:text-white">
                                    {formatCurrency(getApprovedVal(selectedItem))}
                                </p>
                                <p className="text-[10px] text-gray-400 mt-2 font-bold uppercase">Base de aprovação para auditoria</p>
                            </div>

                            {(() => {
                                const realized = financials.filter(f => getMaintId(f) === selectedItem.id && f.status === FinancialStatus.REALIZED).reduce((acc, c) => acc + getTotalVal(c), 0);
                                const diff = realized - getApprovedVal(selectedItem);
                                const hasDivergence = Math.abs(diff) > 0.01;

                                return (
                                    <div className={`p-6 rounded-3xl border ${hasDivergence && realized > 0 ? 'bg-red-50 dark:bg-red-900/10 border-red-100 dark:border-red-900/40' : 'bg-blue-50 dark:bg-blue-900/10 border-blue-100 dark:border-blue-900/40'}`}>
                                        <div className="flex justify-between items-center mb-2">
                                            <span className={`text-[10px] font-black uppercase tracking-widest ${hasDivergence && realized > 0 ? 'text-red-500' : 'text-blue-500'}`}>Valor Realizado Atual</span>
                                            <div className={`p-1.5 rounded-lg ${hasDivergence && realized > 0 ? 'bg-red-100 dark:bg-red-900/40 text-red-500' : 'bg-blue-100 dark:bg-blue-900/40 text-blue-500'}`}><CheckCircle size={14}/></div>
                                        </div>
                                        <div className="flex items-baseline gap-3">
                                            <p className={`text-3xl font-black ${hasDivergence && realized > 0 ? 'text-red-600 dark:text-red-400' : 'text-blue-600 dark:text-blue-400'}`}>
                                                {formatCurrency(realized)}
                                            </p>
                                            {hasDivergence && realized > 0 && (
                                                <span className={`text-xs font-black px-2 py-0.5 rounded-full ${diff > 0 ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
                                                    {diff > 0 ? '+' : ''}{formatCurrency(diff)}
                                                </span>
                                            )}
                                        </div>
                                        <p className={`text-[10px] mt-2 font-bold uppercase ${hasDivergence && realized > 0 ? 'text-red-500/60' : 'text-blue-500/60'}`}>
                                            {hasDivergence && realized > 0 ? 'Detectada divergência de orçamento' : 'Custo dentro do teto aprovado'}
                                        </p>
                                    </div>
                                )
                            })()}
                        </div>

                        {/* List of records */}
                        <div className="space-y-4">
                            <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest flex items-center gap-2"><FileText size={14}/> Detalhamento de Lançamentos</h3>
                            <div className="border border-gray-100 dark:border-gray-700 rounded-3xl overflow-hidden shadow-sm">
                                <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800">
                                    <thead className="bg-gray-50/50 dark:bg-gray-900/50">
                                        <tr>
                                            <th className="px-6 py-4 text-left text-[10px] font-black text-gray-400 uppercase tracking-widest">Natureza / Descrição</th>
                                            <th className="px-6 py-4 text-center text-[10px] font-black text-gray-400 uppercase tracking-widest">Status</th>
                                            <th className="px-6 py-4 text-center text-[10px] font-black text-gray-400 uppercase tracking-widest">Qtd x Unit.</th>
                                            <th className="px-6 py-4 text-right text-[10px] font-black text-gray-400 uppercase tracking-widest">Valor Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-100 dark:divide-gray-800">
                                        {financials.filter(f => getMaintId(f) === selectedItem.id).map(f => (
                                            <tr key={f.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                                                <td className="px-6 py-4">
                                                    <div className="text-[10px] font-black text-gray-400 uppercase mb-0.5">{getLabel(categories, getCatId(f))}</div>
                                                    <div className="text-sm font-bold text-gray-900 dark:text-white">{f.description}</div>
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${f.status === FinancialStatus.REALIZED ? 'bg-green-100 text-green-700 dark:bg-green-900/40' : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40'}`}>
                                                        {f.status}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-center text-xs font-bold text-gray-500">
                                                    {f.quantity} x {formatCurrency(getUnitVal(f))}
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <span className="text-sm font-black text-gray-900 dark:text-white">{formatCurrency(getTotalVal(f))}</span>
                                                </td>
                                            </tr>
                                        ))}
                                        {financials.filter(f => getMaintId(f) === selectedItem.id).length === 0 && (
                                            <tr>
                                                <td colSpan={4} className="px-6 py-12 text-center text-gray-400 italic text-sm font-medium">Nenhum custo registrado para esta manutenção.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Footer Actions */}
            <div className="p-8 border-t border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 flex justify-end gap-3">
                <button 
                  onClick={() => setIsViewModalOpen(false)}
                  className="px-8 py-3 bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 font-black uppercase text-[10px] tracking-widest rounded-xl hover:bg-gray-300 dark:hover:bg-gray-600 transition-all"
                >
                  Fechar
                </button>
                {selectedItem.status !== MaintenanceStatus.CONCLUDED && selectedItem.status !== MaintenanceStatus.CANCELED && selectedItem.type !== MaintenanceType.WARRANTY && (
                    <button 
                      onClick={() => { setIsViewModalOpen(false); handleOpenFinancial(selectedItem); }}
                      className="px-8 py-3 bg-blue-600 text-white font-black uppercase text-[10px] tracking-widest rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-500/20 transition-all active:scale-95"
                    >
                      Gerenciar Custos
                    </button>
                )}
            </div>
          </div>
        </div>
      )}
      
      {/* FINANCIAL MODAL (The legacy cost manager) */}
      {isFinancialModalOpen && selectedItem && (
         <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 backdrop-blur-sm p-4">
             <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-4xl p-8 transition-colors duration-200 animate-in zoom-in duration-200">
                 {(() => {
                    const isFinalized = selectedItem.status === MaintenanceStatus.CONCLUDED || selectedItem.status === MaintenanceStatus.CANCELED;
                    const isMaintLocked = selectedItem.status === MaintenanceStatus.WAITING_APPROVAL;
                    const canEdit = !isFinalized && !isMaintLocked;

                    return (
                        <div className="flex flex-col h-full max-h-[85vh]">
                         <div className="flex justify-between items-center mb-6 border-b border-gray-100 dark:border-gray-700 pb-4">
                             <div>
                                <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                                     Gerenciar Custos: {getTicket(selectedItem)}
                                     {isFinalized ? (
                                         <span className="text-[10px] bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300 px-3 py-1 rounded-full flex items-center uppercase tracking-widest font-black">
                                             <CheckCircle className="w-3 h-3 mr-1" /> Registro Consolidado
                                         </span>
                                     ) : isMaintLocked ? (
                                         <span className="text-[10px] bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300 px-3 py-1 rounded-full flex items-center uppercase tracking-widest font-black">
                                             <Lock className="w-3 h-3 mr-1" /> Bloqueado para Aprovação
                                         </span>
                                     ) : null}
                                </h2>
                                <p className="text-sm font-bold text-gray-500 dark:text-gray-400 mt-1 uppercase tracking-widest">{getLabel(companies, getCompId(selectedItem))}</p>
                             </div>
                             <button onClick={() => { setIsFinancialModalOpen(false); setSelectedItem(null); }} className="text-gray-400 hover:text-gray-600 bg-gray-50 dark:bg-gray-700 p-2 rounded-xl transition-all">✕</button>
                         </div>

                         <div className={`grid grid-cols-1 ${canEdit ? 'md:grid-cols-3' : ''} gap-8 flex-1 overflow-hidden`}>
                             <div className={`${canEdit ? 'md:col-span-2' : ''} flex flex-col space-y-4`}>
                                 <h3 className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">Detalhamento dos Lançamentos</h3>
                                 <div className="flex-1 border border-gray-100 dark:border-gray-700 rounded-2xl overflow-hidden bg-gray-50/30 dark:bg-gray-900/30 flex flex-col">
                                    <div className="overflow-y-auto custom-scrollbar">
                                        <table className="min-w-full divide-y divide-gray-100 dark:divide-gray-800">
                                            <thead className="bg-gray-50 dark:bg-gray-800/80 sticky top-0">
                                                <tr>
                                                    <th className="px-6 py-3 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">Natureza / Descrição</th>
                                                    <th className="px-6 py-3 text-center text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">Status</th>
                                                    <th className="px-6 py-3 text-right text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">Valor Total</th>
                                                    {canEdit && <th className="px-6 py-3"></th>}
                                                </tr>
                                            </thead>
                                            <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-100 dark:divide-gray-800">
                                                {financials.filter(f => getMaintId(f) === selectedItem.id).map(f => (
                                                    <tr key={f.id} className={editingCostId === f.id ? "bg-blue-50 dark:bg-blue-900/20" : "hover:bg-gray-50/50 dark:hover:bg-gray-800/50 transition-colors"}>
                                                        <td className="px-6 py-4">
                                                            <div className="font-black text-gray-900 dark:text-white uppercase text-[9px] tracking-wider mb-0.5">{getLabel(categories, getCatId(f))}</div>
                                                            <div className="text-gray-500 dark:text-gray-400 font-medium text-xs truncate max-w-[180px]">{f.description}</div>
                                                        </td>
                                                        <td className="px-6 py-4 text-center">
                                                            <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${f.status === FinancialStatus.REALIZED ? 'bg-green-100 text-green-700 dark:bg-green-900/40' : 'bg-gray-100 text-gray-600 dark:bg-gray-700'}`}>
                                                                {f.status}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 text-sm font-black text-right text-gray-900 dark:text-white">{formatCurrency(getTotalVal(f))}</td>
                                                        {canEdit && (
                                                            <td className="px-6 py-4 text-right">
                                                                <div className="flex justify-end gap-1">
                                                                    <button type="button" onClick={() => handleEditCost(f)} className="text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/40 p-1.5 rounded-lg transition-all"><Edit className="w-4 h-4"/></button>
                                                                    <button type="button" onClick={(e) => handleDeleteCost(f.id, e)} className="text-red-500 hover:bg-red-50 dark:hover:bg-red-900/40 p-1.5 rounded-lg transition-all"><Trash2 className="w-4 h-4"/></button>
                                                                </div>
                                                            </td>
                                                        )}
                                                    </tr>
                                                ))}
                                                {financials.filter(f => getMaintId(f) === selectedItem.id).length === 0 && (
                                                    <tr><td colSpan={canEdit ? 4 : 3} className="px-6 py-12 text-center text-sm text-gray-400 italic font-medium">Nenhum custo registrado para este chamado.</td></tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                    <div className="bg-gray-100 dark:bg-gray-800 p-5 flex justify-between items-center border-t border-gray-100 dark:border-gray-700 mt-auto">
                                        <span className="text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Total Acumulado</span>
                                        <span className="text-3xl font-black text-gray-900 dark:text-white">
                                            {formatCurrency(financials.filter(f => getMaintId(f) === selectedItem.id).reduce((acc, c) => acc + getTotalVal(c), 0))}
                                        </span>
                                    </div>
                                 </div>
                             </div>

                             {canEdit && (
                                <div className="flex flex-col gap-6">
                                    <div className={`p-6 rounded-3xl border transition-all ${editingCostId ? 'bg-blue-50/50 dark:bg-blue-900/10 border-blue-200 dark:border-blue-900/40 shadow-xl shadow-blue-500/5' : 'bg-gray-50/50 dark:bg-gray-700/30 border-gray-100 dark:border-gray-700'}`}>
                                        <h3 className="text-[10px] font-black text-gray-600 dark:text-gray-400 uppercase tracking-[0.2em] mb-6 flex items-center justify-between">
                                            {editingCostId ? 'Editar Lançamento' : 'Novo Lançamento'}
                                            {editingCostId && <button onClick={handleCancelEdit} className="text-[9px] font-black text-blue-500 hover:underline">CANCELAR</button>}
                                        </h3>
                                        <form onSubmit={handleSaveCost} className="space-y-5">
                                            <SearchableSelect
                                                label="Natureza do Custo"
                                                options={categories.filter(c => c.active)}
                                                value={costData.categoryId || ''}
                                                onChange={(val) => setCostData({...costData, categoryId: val})}
                                                required
                                            />
                                            <div>
                                                <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-1 uppercase tracking-widest">Descrição</label>
                                                <input required type="text" className="w-full text-sm font-bold border-gray-200 dark:border-gray-700 rounded-xl p-3 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" placeholder="Ex: Teclado novo Dell Vostro" value={costData.description || ''} onChange={e => setCostData({...costData, description: e.target.value})} />
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-1 uppercase tracking-widest">Qtd</label>
                                                    <input required type="number" min="1" className="w-full text-sm font-black border-gray-200 dark:border-gray-700 rounded-xl p-3 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" value={costData.quantity || 1} onChange={e => setCostData({...costData, quantity: Number(e.target.value)})} />
                                                </div>
                                                <div>
                                                    <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-1 uppercase tracking-widest">Unitário (R$)</label>
                                                    <input required type="number" step="0.01" className="w-full text-sm font-black border-gray-200 dark:border-gray-700 rounded-xl p-3 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" value={costData.unitValue || 0} onChange={e => setCostData({...costData, unitValue: Number(e.target.value)})} />
                                                </div>
                                            </div>
                                            <button type="submit" disabled={loading} className="w-full text-white py-4 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] mt-2 flex justify-center items-center shadow-lg transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed bg-blue-600 hover:bg-blue-700 shadow-blue-500/20">
                                                {editingCostId ? <RefreshCw className="w-4 h-4 mr-2" /> : <Plus className="w-4 h-4 mr-2" />}
                                                {editingCostId ? 'Salvar Alteração' : 'Adicionar Item'}
                                            </button>
                                        </form>
                                    </div>
                                    
                                    {(selectedItem.status === MaintenanceStatus.WAITING_INVOICE || selectedItem.status === MaintenanceStatus.SENT) && !editingCostId && (
                                        <button 
                                            onClick={() => handleRequestApproval(selectedItem)}
                                            disabled={loading}
                                            className="w-full bg-orange-500 text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-orange-600 shadow-xl shadow-orange-500/20 flex items-center justify-center transition-all active:scale-95 border-b-4 border-orange-700 disabled:opacity-50"
                                        >
                                            <Lock className="w-4 h-4 mr-2" /> Finalizar & Solicitar Aprovação
                                        </button>
                                    )}
                                </div>
                             )}
                         </div>
                        </div>
                    );
                 })()}
             </div>
         </div>
      )}

      {/* SHIPMENT MODAL */}
      {isShipmentModalOpen && selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in duration-200">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Registrar Envio</h2>
            </div>
            <form onSubmit={handleShipmentSubmit} className="p-6 space-y-5">
              <div>
                <label className="block text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">Data de Saída</label>
                <input required type="date" value={shipmentData.date || ''} onChange={e => setShipmentData({...shipmentData, date: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">
                  {selectedItem.type === MaintenanceType.WARRANTY ? 'Número do Chamado / Protocolo' : 'Nota Fiscal de Remessa'}
                </label>
                <input 
                  required={selectedItem.type !== MaintenanceType.WARRANTY} 
                  type="text" 
                  placeholder={selectedItem.type === MaintenanceType.WARRANTY ? "Ex: Protocolo 123" : "Ex: NF-12345"} 
                  value={shipmentData.invoiceNumber || ''} 
                  onChange={e => setShipmentData({...shipmentData, invoiceNumber: e.target.value})} 
                  className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-black dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500" 
                />
              </div>
              <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-xl border border-orange-100 dark:border-orange-800 text-xs text-orange-700 dark:text-orange-300 font-medium">
                {selectedItem.type === MaintenanceType.WARRANTY 
                  ? 'O status será alterado para "Em Atendimento" visto que é uma visita técnica em garantia.' 
                  : 'O status será alterado para "Enviado para fornecedor" e o ativo será bloqueado para edição manual.'}
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => { setIsShipmentModalOpen(false); setSelectedItem(null); }} className="flex-1 px-4 py-3 bg-gray-100 dark:bg-gray-700 text-gray-500 font-bold text-xs uppercase tracking-widest hover:bg-gray-200 dark:hover:bg-gray-600 rounded-xl">Cancelar</button>
                <button type="submit" disabled={loading} className="flex-1 px-4 py-3 bg-orange-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-orange-500/20 transition-all active:scale-95 disabled:opacity-50">Confirmar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CANCEL MODAL */}
      {isCancelModalOpen && selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in duration-200">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white">Cancelar Manutenção</h2>
            </div>
            <form onSubmit={handleCancelSubmit} className="p-6 space-y-5">
              <div>
                <label className="block text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-1">Motivo do Cancelamento</label>
                <textarea required rows={3} value={cancelReason || ''} onChange={e => setCancelReason(e.target.value)} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-red-500 focus:ring-2 placeholder-gray-400" placeholder="Informe a justificativa..."></textarea>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => { setIsCancelModalOpen(false); setSelectedItem(null); }} className="flex-1 px-4 py-3 bg-gray-100 dark:bg-gray-700 text-gray-500 font-bold text-xs uppercase tracking-widest rounded-xl">Voltar</button>
                <button type="submit" disabled={loading} className="flex-1 px-4 py-3 bg-red-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-red-500/20 transition-all active:scale-95 disabled:opacity-50">Confirmar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CLOSE (BAIXA) MODAL */}
      {isCloseModalOpen && selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 backdrop-blur-sm p-4">
           <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-2xl p-8 transition-colors duration-200 max-h-[90vh] overflow-y-auto animate-in zoom-in duration-200">
              <div className="flex justify-between items-center mb-8 border-b border-gray-100 dark:border-gray-700 pb-4">
                <h2 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">Finalização de Manutenção</h2>
                <button onClick={() => { setIsCloseModalOpen(false); setSelectedItem(null); }} className="text-gray-400 hover:text-gray-600 bg-gray-50 dark:bg-gray-700 p-2 rounded-xl transition-all">✕</button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                  <div className={`p-5 rounded-2xl bg-gray-50/50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700 ${selectedItem.type === MaintenanceType.WARRANTY ? 'md:col-span-2' : ''}`}>
                      <p className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-3">Informações do Ativo</p>
                      <div className="space-y-2">
                        <div className="flex justify-between"><span className="text-xs text-gray-500">Equipamento:</span><span className="text-xs font-black dark:text-white">{getLabel(types, getEquipId(selectedItem))}</span></div>
                        <div className="flex justify-between"><span className="text-xs text-gray-500">Chamado:</span><span className="text-xs font-black dark:text-white">{getTicket(selectedItem)}</span></div>
                        <div className="flex justify-between"><span className="text-xs text-gray-500">S/N:</span><span className="text-xs font-black dark:text-white">{getSerial(selectedItem)}</span></div>
                      </div>
                  </div>
                  {selectedItem.type !== MaintenanceType.WARRANTY && (
                    <div className="p-5 rounded-2xl bg-blue-50/50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/40">
                        <p className="text-[10px] font-black text-blue-400 dark:text-blue-500 uppercase tracking-widest mb-3">Valor Orçado</p>
                        <p className="text-3xl font-black text-blue-600 dark:text-blue-400">{formatCurrency(getApprovedVal(selectedItem))}</p>
                        <p className="text-[10px] text-blue-500 mt-2 font-bold uppercase tracking-wider">Investimento autorizado pela gestão</p>
                    </div>
                  )}
              </div>

              <div className="bg-amber-50 dark:bg-amber-900/20 p-5 rounded-2xl mb-8 border border-amber-200 dark:border-amber-900/40 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-4">
                <div className="p-2 bg-amber-500 text-white rounded-lg"><AlertCircle className="w-5 h-5" /></div>
                <div>
                    <p className="font-black uppercase tracking-widest mb-1">Aviso Importante</p>
                    <p className="font-medium leading-relaxed opacity-80">Ao realizar a baixa, todos os custos "Previstos" serão automaticamente convertidos para "Realizados" na data de hoje para fins de auditoria e balanço contábil.</p>
                </div>
              </div>

              <form onSubmit={handleCloseMaintenance} className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Data de Retorno do Ativo</label>
                        <input type="date" required value={closeData.returnDate || ''} onChange={e => setCloseData({...closeData, returnDate: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-black bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" />
                      </div>
                  </div>

              {selectedItem.type !== MaintenanceType.WARRANTY && (
                <div className="p-6 rounded-3xl bg-gray-50/50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700">
                    <h4 className="text-[10px] font-black text-gray-600 dark:text-gray-400 mb-6 flex items-center uppercase tracking-[0.2em]">
                      <DollarSign className="w-4 h-4 mr-2 text-green-500"/> Custos Extras (Divergências de Laboratório)
                    </h4>
                    
                    {tempCosts.length > 0 && (
                      <div className="mb-6 space-y-2.5">
                        {tempCosts.map((tc, idx) => (
                          <div key={idx} className="flex justify-between items-center text-[11px] bg-white dark:bg-gray-800 p-3 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm animate-in slide-in-from-left duration-200">
                            <div className="flex flex-col">
                              <span className="font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest text-[9px] mb-0.5">{getLabel(categories, String(tc.categoryId))}</span>
                              <span className="font-bold text-gray-700 dark:text-gray-200">{tc.description}</span>
                            </div>
                            <span className="font-black text-blue-600 dark:text-blue-400">{formatCurrency(Number(tc.quantity) * Number(tc.unitValue))}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                      <SearchableSelect
                          options={categories.filter(c => c.active)}
                          value={costData.categoryId || ''}
                          onChange={(val) => setCostData({...costData, categoryId: val})}
                          placeholder="Categoria..."
                      />
                      <input type="text" placeholder="Descrição do item extra..." className="text-sm font-bold border-gray-200 dark:border-gray-700 rounded-xl p-3 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500" value={costData.description || ''} onChange={e => setCostData({...costData, description: e.target.value})} />
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                        <input type="number" placeholder="Qtd" className="text-sm font-black border-gray-200 dark:border-gray-700 rounded-xl p-3 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500" value={costData.quantity || 1} onChange={e => setCostData({...costData, quantity: Number(e.target.value)})} />
                        <input type="number" step="0.01" placeholder="Unitário" className="text-sm font-black border-gray-200 dark:border-gray-700 rounded-xl p-3 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500" value={costData.unitValue || 0} onChange={e => setCostData({...costData, unitValue: Number(e.target.value)})} />
                        <button type="button" onClick={addTempCost} disabled={!costData.categoryId} className="bg-gray-900 dark:bg-white dark:text-gray-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest disabled:opacity-30 hover:bg-black transition-all active:scale-95 shadow-lg">Adicionar</button>
                    </div>
                </div>
              )}

                  <div>
                    <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Relatório Técnico de Laboratório (Obrigatório)</label>
                    <textarea required rows={4} value={closeData.closureNotes || ''} onChange={e => setCloseData({...closeData, closureNotes: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-2xl p-4 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all placeholder-gray-400" placeholder="Descreva os componentes substituídos e o parecer final do fornecedor..."></textarea>
                  </div>

                  <div className="flex justify-end gap-3 pt-6 border-t border-gray-100 dark:border-gray-700">
                    <button type="button" onClick={() => { setIsCloseModalOpen(false); setSelectedItem(null); }} className="px-6 py-3 bg-gray-100 dark:bg-gray-700 text-gray-500 font-bold text-xs uppercase tracking-widest hover:bg-gray-200 dark:hover:bg-gray-600 rounded-xl transition-all">Cancelar</button>
                    <button type="submit" disabled={loading} className="px-10 py-3 bg-green-600 text-white rounded-xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-green-700 shadow-xl shadow-green-500/20 transition-all active:scale-95 disabled:opacity-50">Concluir Processo</button>
                  </div>
              </form>
           </div>
        </div>
      )}

      {/* VISIT MODAL */}
      {isVisitModalOpen && selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 overflow-y-auto backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-2xl p-8 m-4 transition-colors duration-200 animate-in zoom-in duration-200">
            <div className="flex justify-between items-center mb-8 border-b border-gray-100 dark:border-gray-700 pb-4">
                <h2 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">Agendar Visita Técnica</h2>
                <button onClick={() => setIsVisitModalOpen(false)} className="text-gray-400 hover:text-gray-600 p-2 rounded-xl bg-gray-50 dark:bg-gray-700 transition-all">✕</button>
            </div>
            <form onSubmit={handleVisitSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Número do Chamado (Obrigatório)</label>
                   <input required type="text" value={visitFormData.ticketNumber || ''} onChange={e => setVisitFormData({...visitFormData, ticketNumber: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-black bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" placeholder="Ex: SD-12345" />
                </div>
                 <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Data do Atendimento</label>
                   <input required type="date" value={visitFormData.date || ''} onChange={e => setVisitFormData({...visitFormData, date: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-black bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Horário de Início</label>
                   <input required type="time" value={visitFormData.startTime || ''} onChange={e => setVisitFormData({...visitFormData, startTime: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-black bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" />
                </div>
                 <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Previsão de Término</label>
                   <input required type="time" value={visitFormData.endTime || ''} onChange={e => setVisitFormData({...visitFormData, endTime: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-black bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div>
                    <SearchableSelect 
                        label="Unidade Fabril (Herdado)"
                        options={units.filter(u => u.active)}
                        value={visitFormData.unitId || ''}
                        onChange={(val) => setVisitFormData({...visitFormData, unitId: val})}
                        required
                    />
                 </div>
                 <div>
                    <SearchableSelect 
                        label="Técnico Alocado"
                        options={technicians.filter(t => t.active)}
                        value={visitFormData.technicianId || ''}
                        onChange={(techId) => {
                            const tech = technicians.find(t => t.id === techId);
                            const tCompId = tech ? (tech.companyId || (tech as any).company_id) : '';
                            setVisitFormData(prev => ({ ...prev, technicianId: techId, companyId: tCompId }));
                        }}
                        required
                    />
                 </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Empresa (Automático)</label>
                <div className="w-full border border-gray-100 dark:border-gray-800 rounded-xl p-3 text-sm font-bold bg-gray-100 dark:bg-gray-800/50 text-gray-500 dark:text-gray-400 truncate">
                    {companies.find(c => c.id === visitFormData.companyId)?.name || 'Selecione o técnico primeiro...'}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-1">
                   <SearchableSelect 
                        label="Tipo de Ativo"
                        options={types.filter(t => t.active)}
                        value={visitFormData.equipmentTypeId || ''}
                        onChange={(val) => setVisitFormData({...visitFormData, equipmentTypeId: val})}
                        required
                    />
                </div>
                <div className="md:col-span-1">
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Marca</label>
                   <input required type="text" value={visitFormData.brand || ''} onChange={e => setVisitFormData({...visitFormData, brand: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" placeholder="Ex: HP" />
                </div>
                <div className="md:col-span-1">
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Modelo</label>
                   <input required type="text" value={visitFormData.model || ''} onChange={e => setVisitFormData({...visitFormData, model: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" placeholder="Ex: Laserjet 1020" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Número de Série (S/N)</label>
                   <input type="text" value={visitFormData.serialNumber || ''} onChange={e => setVisitFormData({...visitFormData, serialNumber: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" />
                </div>
                <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Patrimônio (RI)</label>
                   <input type="text" value={visitFormData.assetTag || ''} onChange={e => setVisitFormData({...visitFormData, assetTag: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Resumo da Solicitação / Problema</label>
                <textarea required value={visitFormData.issueSummary || ''} onChange={e => setVisitFormData({...visitFormData, issueSummary: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-2xl p-4 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" rows={3} placeholder="Descreva o motivo do chamado técnico..."></textarea>
              </div>

              <div className="flex justify-end gap-3 pt-6 border-t border-gray-100 dark:border-gray-700">
                <button type="button" onClick={() => setIsVisitModalOpen(false)} className="px-6 py-3 text-gray-500 font-black text-xs uppercase tracking-widest hover:bg-gray-100 dark:hover:bg-gray-700 rounded-xl transition-all">Cancelar</button>
                <button type="submit" disabled={loading} className="px-8 py-3 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-blue-500/20 transition-all active:scale-95 disabled:opacity-50">Confirmar Agendamento</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-2xl my-8 overflow-hidden animate-in zoom-in duration-200">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">{selectedItem ? 'Editar' : 'Nova'} Manutenção</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 bg-gray-50 dark:bg-gray-700 p-2 rounded-xl transition-all">✕</button>
            </div>
            <form onSubmit={handleSubmit} className="p-8 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2">
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Tipo de Manutenção</label>
                   <div className="grid grid-cols-2 gap-4">
                      <button 
                        type="button"
                        onClick={() => setFormData({...formData, type: MaintenanceType.EXTERNAL})}
                        className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${formData.type === MaintenanceType.EXTERNAL ? 'border-yellow-500 bg-yellow-50 dark:bg-yellow-900/20' : 'border-gray-100 dark:border-gray-700 hover:border-gray-200'}`}
                      >
                        <DollarSign className={formData.type === MaintenanceType.EXTERNAL ? 'text-yellow-600' : 'text-gray-400'} />
                        <span className={`text-[10px] font-black uppercase tracking-widest ${formData.type === MaintenanceType.EXTERNAL ? 'text-yellow-700 dark:text-yellow-300' : 'text-gray-500'}`}>Externa (Orçamento)</span>
                      </button>
                      <button 
                        type="button"
                        onClick={() => setFormData({...formData, type: MaintenanceType.WARRANTY})}
                        className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${formData.type === MaintenanceType.WARRANTY ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-100 dark:border-gray-700 hover:border-gray-200'}`}
                      >
                        <ShieldCheck className={formData.type === MaintenanceType.WARRANTY ? 'text-blue-600' : 'text-gray-400'} />
                        <span className={`text-[10px] font-black uppercase tracking-widest ${formData.type === MaintenanceType.WARRANTY ? 'text-blue-700 dark:text-blue-300' : 'text-gray-500'}`}>Em Garantia</span>
                      </button>
                   </div>
                </div>

                <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Número do Chamado (Service Desk)</label>
                   <input required type="text" value={formData.ticketNumber || ''} onChange={e => setFormData({...formData, ticketNumber: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" placeholder="Ex: SD-2024-001" />
                </div>
                 <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Data de Abertura</label>
                   <input required type="date" value={formData.date || ''} onChange={e => setFormData({...formData, date: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" />
                </div>
              </div>

              {formData.type === MaintenanceType.WARRANTY && (
                <div className="animate-in slide-in-from-top-2 duration-200">
                   <label className="block text-[10px] font-black text-blue-600 dark:text-blue-400 mb-2 uppercase tracking-widest">Número do Chamado (Fornecedor)</label>
                   <input required type="text" value={formData.vendorTicketNumber || ''} onChange={e => setFormData({...formData, vendorTicketNumber: e.target.value})} className="w-full border-blue-200 dark:border-blue-900/40 rounded-xl p-3 text-sm font-bold bg-blue-50/30 dark:bg-blue-900/10 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm" placeholder="Obrigatório para garantia" />
                </div>
              )}

              <div>
                <SearchableSelect 
                    label="Unidade Fabril (Obrigatório)"
                    options={units.filter(u => u.active)}
                    value={formData.unitId || ''}
                    onChange={(val) => setFormData({...formData, unitId: val})}
                    required
                />
              </div>

              <div>
                <SearchableSelect 
                    label="Fornecedor / Destino"
                    options={companies.filter(c => c.active)}
                    value={formData.companyId || ''}
                    onChange={(val) => setFormData({...formData, companyId: val})}
                    required
                />
              </div>

              {/* Linha 1 de Equipamento */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="md:col-span-1">
                   <SearchableSelect 
                        label="Tipo de Equipamento"
                        options={types.filter(t => t.active)}
                        value={formData.equipmentTypeId || ''}
                        onChange={(val) => setFormData({...formData, equipmentTypeId: val})}
                        required
                    />
                </div>
                <div className="md:col-span-1">
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Marca</label>
                   <input required type="text" value={formData.brand || ''} onChange={e => setFormData({...formData, brand: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" placeholder="Ex: Dell" />
                </div>
                <div className="md:col-span-1">
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Modelo</label>
                   <input required type="text" value={formData.model || ''} onChange={e => setFormData({...formData, model: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" placeholder="Ex: Latitude 5420" />
                </div>
              </div>

              {/* Linha 2 de Identificação */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Número de Série (S/N)</label>
                   <input required type="text" value={formData.serialNumber || ''} onChange={e => setFormData({...formData, serialNumber: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" placeholder="Serial do fabricante" />
                </div>
                <div>
                   <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Patrimônio (RI)</label>
                   <input type="text" value={formData.assetTag || ''} onChange={e => setFormData({...formData, assetTag: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" placeholder="Etiqueta interna" />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Sintoma / Problema Relatado</label>
                <textarea required value={formData.issueSummary || ''} onChange={e => setFormData({...formData, issueSummary: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-2xl p-4 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" rows={3} placeholder="Descreva os sintomas apresentados pelo equipamento..."></textarea>
              </div>

              <div className="flex gap-3 pt-6 border-t border-gray-100 dark:border-gray-700">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 px-4 py-3 bg-gray-100 dark:bg-gray-700 text-gray-500 font-bold text-xs uppercase tracking-widest rounded-xl transition-all">Cancelar</button>
                <button type="submit" disabled={loading} className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-[0.2em] shadow-lg shadow-blue-500/20 transition-all active:scale-95 disabled:opacity-50">Salvar Registro</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default MaintenanceList;