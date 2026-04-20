
import React, { useState, useEffect } from 'react';
import { StorageService } from '../services/storage';
import { Visit, Maintenance, Company, Technician, VisitStatus, MaintenanceStatus, EquipmentType, FinancialRecord, FinancialStatus, ManufacturingUnit } from '../types';
import { Download, Filter, FileText, Search, Calendar, FileDown, ShieldCheck, Building2 } from 'lucide-react';
import { format, parseISO, isWithinInterval, startOfDay, endOfDay } from 'date-fns';
import SearchableSelect from './SearchableSelect';

type ReportType = 'visits' | 'maintenance' | 'auditory';

const Reports: React.FC = () => {
  // Master Data
  const [companies, setCompanies] = useState<Company[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [equipTypes, setEquipTypes] = useState<EquipmentType[]>([]);
  const [financials, setFinancials] = useState<FinancialRecord[]>([]);
  const [units, setUnits] = useState<ManufacturingUnit[]>([]);

  // Filter State
  const [reportType, setReportType] = useState<ReportType>('visits');
  const [startDate, setStartDate] = useState(format(new Date().setDate(new Date().getDate() - 30), 'yyyy-MM-dd')); // Last 30 days
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedCompany, setSelectedCompany] = useState<string>('all');
  const [selectedTech, setSelectedTech] = useState<string>('all'); // Only for visits
  const [selectedUnit, setSelectedUnit] = useState<string>('all');

  // Results State
  const [visitResults, setVisitResults] = useState<Visit[]>([]);
  const [maintenanceResults, setMaintenanceResults] = useState<Maintenance[]>([]);

  useEffect(() => {
    setCompanies(StorageService.getCompanies());
    setTechnicians(StorageService.getTechnicians());
    setEquipTypes(StorageService.getEquipmentTypes());
    setFinancials(StorageService.getFinancialRecords());
    setUnits(StorageService.getManufacturingUnits());
  }, []);

  // Filter Logic
  useEffect(() => {
    const start = startOfDay(parseISO(startDate));
    const end = endOfDay(parseISO(endDate));

    if (reportType === 'visits') {
      const allVisits = StorageService.getVisits();
      const filtered = allVisits.filter(v => {
        const vDate = parseISO(v.date);
        const dateMatch = isWithinInterval(vDate, { start, end });
        const statusMatch = selectedStatus === 'all' || v.status === selectedStatus;
        const companyMatch = selectedCompany === 'all' || v.companyId === selectedCompany;
        const techMatch = selectedTech === 'all' || v.technicianId === selectedTech;
        const unitMatch = selectedUnit === 'all' || v.unitId === selectedUnit;
        return dateMatch && statusMatch && companyMatch && techMatch && unitMatch;
      });
      setVisitResults(filtered.sort((a, b) => b.date.localeCompare(a.date)));
    } else if (reportType === 'maintenance') {
      const allMaintenance = StorageService.getMaintenances();
      const filtered = allMaintenance.filter(m => {
        // Para manutenção, filtramos pela data de abertura (date) ou data de registro
        const mDate = m.date ? parseISO(m.date) : (m.shipmentDate ? parseISO(m.shipmentDate) : new Date());
        const dateMatch = isWithinInterval(mDate, { start, end });
        
        const statusMatch = selectedStatus === 'all' || m.status === selectedStatus;
        const companyMatch = selectedCompany === 'all' || m.companyId === selectedCompany;
        const unitMatch = selectedUnit === 'all' || m.unitId === selectedUnit;
        return dateMatch && statusMatch && companyMatch && unitMatch;
      });
      setMaintenanceResults(filtered);
    } else if (reportType === 'auditory') {
      const allMaintenance = StorageService.getMaintenances();
      const filtered = allMaintenance.filter(m => {
        // Para auditoria, filtramos apenas os auditados e pela data da auditoria
        if (!m.isAudited || !m.auditDate) return false;

        const auditDate = parseISO(m.auditDate);
        const dateMatch = isWithinInterval(auditDate, { start, end });
        const companyMatch = selectedCompany === 'all' || m.companyId === selectedCompany;
        const unitMatch = selectedUnit === 'all' || m.unitId === selectedUnit;
        
        return dateMatch && companyMatch && unitMatch;
      });
      setMaintenanceResults(filtered.sort((a, b) => (b.auditDate || '').localeCompare(a.auditDate || '')));
    }
  }, [reportType, startDate, endDate, selectedStatus, selectedCompany, selectedTech, selectedUnit]);

  // Helpers
  const getName = (list: any[], id: string) => list.find(i => i.id === id)?.name || '-';
  const formatCurrency = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const getRealizedCost = (maintId: string) => {
    return financials
      .filter(f => f.maintenanceId === maintId && f.status === FinancialStatus.REALIZED)
      .reduce((acc, curr) => acc + curr.totalValue, 0);
  };

  // Export to PDF (Native Print)
  const handleExportPDF = () => {
    window.print();
  };

  // Export to CSV
  const handleExportCSV = () => {
    let headers = [];
    let data: any[] = [];
    let filename = '';

    if (reportType === 'visits') {
      headers = ['Data', 'Chamado', 'Status', 'Unidade', 'Empresa', 'Técnico', 'Tipo Equip.', 'Marca', 'Modelo', 'Serial', 'Patrimonio', 'Problema', 'Início', 'Fim'];
      data = visitResults.map(v => [
        v.date,
        v.ticketNumber,
        v.status,
        getName(units, v.unitId),
        getName(companies, v.companyId),
        getName(technicians, v.technicianId),
        getName(equipTypes, v.equipmentTypeId),
        v.brand || '',
        v.model || '',
        v.serialNumber || '',
        v.assetTag || '',
        `"${v.issueSummary.replace(/"/g, '""')}"`, // Quote and escape quotes
        v.startTime,
        v.endTime
      ]);
      filename = `relatorio_visitas_${startDate}_${endDate}.csv`;
    } else if (reportType === 'maintenance') {
      headers = ['Chamado', 'Status', 'Unidade', 'Empresa', 'Equipamento', 'Marca', 'Modelo', 'Serial', 'Patrimônio', 'Data Envio', 'NF', 'Data Retorno'];
      data = maintenanceResults.map(m => [
        m.ticketNumber,
        m.status,
        getName(units, m.unitId),
        getName(companies, m.companyId),
        getName(equipTypes, m.equipmentTypeId),
        m.brand || '',
        m.model,
        m.serialNumber,
        m.assetTag,
        m.shipmentDate || '',
        m.invoiceNumber || '',
        m.returnDate || ''
      ]);
      filename = `relatorio_manutencao_${startDate}_${endDate}.csv`;
    } else if (reportType === 'auditory') {
      headers = ['Data Auditoria', 'Chamado', 'Empresa', 'Equipamento', 'Valor Aprovado', 'Valor Realizado', 'Divergencia', 'Auditor', 'Notas'];
      data = maintenanceResults.map(m => {
        const approved = m.approvedValue || 0;
        const realized = getRealizedCost(m.id);
        const diff = realized - approved;
        return [
            m.auditDate ? format(parseISO(m.auditDate), 'dd/MM/yyyy HH:mm') : '',
            m.ticketNumber,
            getName(companies, m.companyId),
            getName(equipTypes, m.equipmentTypeId),
            approved.toFixed(2),
            realized.toFixed(2),
            diff.toFixed(2),
            m.auditUser || '',
            `"${(m.auditNotes || '').replace(/"/g, '""')}"`
        ];
      });
      filename = `relatorio_auditoria_${startDate}_${endDate}.csv`;
    }

    const csvContent = [
      headers.join(';'),
      ...data.map(row => row.join(';'))
    ].join('\n');

    const blob = new Blob(["\ufeff" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Convert enums to options for SearchableSelect
  const getStatusOptions = (type: ReportType) => {
    if (type === 'auditory') return [];
    const enumObj = type === 'visits' ? VisitStatus : MaintenanceStatus;
    const opts = Object.values(enumObj).map(s => ({ id: s, name: s }));
    return [{ id: 'all', name: 'Todos os Status' }, ...opts];
  };

  const getCompanyOptions = () => [{ id: 'all', name: 'Todas as Empresas' }, ...companies];
  const getTechOptions = () => [{ id: 'all', name: 'Todos os Técnicos' }, ...technicians];
  const getUnitOptions = () => [{ id: 'all', name: 'Todas as Unidades' }, ...units];

  return (
    <div className="space-y-6">
      
      {/* Print Header (Visible only on print) */}
      <div className="hidden print:block mb-8 border-b-2 border-gray-800 pb-4">
          <div className="flex justify-between items-center">
              <div>
                  <h1 className="text-2xl font-bold text-gray-900">Relatório de Gestão de TI</h1>
                  <p className="text-sm text-gray-600">Sistema Gestão TI Pro</p>
              </div>
              <div className="text-right">
                  <p className="text-sm font-semibold">Tipo: {reportType === 'visits' ? 'Visitas Técnicas' : reportType === 'maintenance' ? 'Manutenção de Equipamentos' : 'Auditoria de Custos'}</p>
                  <p className="text-xs text-gray-500">Período: {format(parseISO(startDate), 'dd/MM/yyyy')} até {format(parseISO(endDate), 'dd/MM/yyyy')}</p>
              </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 text-[10px] text-gray-600">
              <div><span className="font-bold">Unidade:</span> {selectedUnit === 'all' ? 'Todas' : getName(units, selectedUnit)}</div>
              <div><span className="font-bold">Filtro Empresa:</span> {selectedCompany === 'all' ? 'Todas' : getName(companies, selectedCompany)}</div>
              {reportType === 'visits' && <div><span className="font-bold">Filtro Técnico:</span> {selectedTech === 'all' ? 'Todos' : getName(technicians, selectedTech)}</div>}
              {reportType !== 'auditory' && <div><span className="font-bold">Filtro Status:</span> {selectedStatus === 'all' ? 'Todos' : selectedStatus}</div>}
              <div className="text-right">Gerado em: {format(new Date(), 'dd/MM/yyyy HH:mm')}</div>
          </div>
      </div>

      {/* Controls Card (Hidden on print) */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 transition-colors duration-200 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
           <h2 className="text-lg font-bold text-gray-800 dark:text-white flex items-center">
             <Filter className="w-5 h-5 mr-2" /> Configuração do Relatório
           </h2>
           <div className="flex gap-2">
               <button onClick={handleExportCSV} className="flex items-center bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 px-4 py-2 rounded-md hover:bg-gray-200 dark:hover:bg-gray-600 text-sm font-medium transition-all">
                 <Download className="w-4 h-4 mr-2" /> CSV
               </button>
               <button onClick={handleExportPDF} className="flex items-center bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 text-sm font-medium shadow-sm transition-all">
                 <FileDown className="w-4 h-4 mr-2" /> Exportar PDF
               </button>
           </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Report Type */}
          <div className="lg:col-span-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Tipo de Relatório</label>
            <div className="flex rounded-md shadow-sm" role="group">
              <button
                type="button"
                onClick={() => setReportType('visits')}
                className={`flex-1 px-4 py-2 text-sm font-medium border rounded-l-lg ${reportType === 'visits' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600'}`}
              >
                Visitas
              </button>
              <button
                type="button"
                onClick={() => setReportType('maintenance')}
                className={`flex-1 px-4 py-2 text-sm font-medium border-t border-b ${reportType === 'maintenance' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600'}`}
              >
                Manutenção
              </button>
              <button
                type="button"
                onClick={() => setReportType('auditory')}
                className={`flex-1 px-4 py-2 text-sm font-medium border rounded-r-lg ${reportType === 'auditory' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600'}`}
              >
                Auditoria
              </button>
            </div>
          </div>

          {/* Date Range */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Período ({reportType === 'auditory' ? 'da Auditoria' : 'do Registro'})</label>
            <div className="flex space-x-2">
              <input type="date" value={startDate || ''} onChange={e => setStartDate(e.target.value)} className="block w-full border border-gray-300 dark:border-gray-600 rounded-md p-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500" />
              <input type="date" value={endDate || ''} onChange={e => setEndDate(e.target.value)} className="block w-full border border-gray-300 dark:border-gray-600 rounded-md p-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>

          {/* Company Filter */}
          <div>
            <SearchableSelect 
                label="Empresa"
                options={getCompanyOptions()}
                value={selectedCompany}
                onChange={setSelectedCompany}
            />
          </div>

          {/* Unit Filter */}
          <div>
            <SearchableSelect 
                label="Unidade Fabril"
                options={getUnitOptions()}
                value={selectedUnit}
                onChange={setSelectedUnit}
            />
          </div>

          {/* Dynamic Filter (Tech or Status) */}
          {reportType === 'visits' && (
             <>
                <div>
                    <SearchableSelect 
                        label="Técnico"
                        options={getTechOptions()}
                        value={selectedTech}
                        onChange={setSelectedTech}
                    />
                </div>
                <div className="md:col-span-2 lg:col-span-1">
                    <SearchableSelect 
                        label="Status da Visita"
                        options={getStatusOptions('visits')}
                        value={selectedStatus}
                        onChange={setSelectedStatus}
                    />
                </div>
             </>
          )}
          
          {reportType === 'maintenance' && (
             <div>
                <SearchableSelect 
                    label="Status"
                    options={getStatusOptions('maintenance')}
                    value={selectedStatus}
                    onChange={setSelectedStatus}
                />
             </div>
          )}

        </div>
      </div>

      {/* Summary Stats (Hidden on print) */}
      <div className="flex items-center space-x-4 print:hidden">
         <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-200 px-4 py-2 rounded-md border border-blue-100 dark:border-blue-800 text-sm font-medium">
            Registros Encontrados: {reportType === 'visits' ? visitResults.length : maintenanceResults.length}
         </div>
      </div>

      {/* Results Table */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm overflow-hidden border border-gray-200 dark:border-gray-700 transition-colors duration-200 print:shadow-none print:border-gray-300">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 print:divide-gray-300">
            <thead className="bg-gray-50 dark:bg-gray-700 print:bg-gray-100">
               {reportType === 'visits' ? (
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Data</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Chamado</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Unidade</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Empresa</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Técnico</th>
                  </tr>
               ) : reportType === 'maintenance' ? (
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Chamado</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Unidade</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Empresa</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Equipamento</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Envio / NF</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Retorno</th>
                  </tr>
               ) : (
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Chamado</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Empresa</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Aprovado</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Realizado</th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Divergência</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Data Auditoria</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider print:text-black">Auditor</th>
                  </tr>
               )}
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700 print:divide-gray-300">
              {reportType === 'visits' ? (
                 visitResults.length > 0 ? visitResults.map(row => (
                    <tr key={row.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 print:hover:bg-transparent">
                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white print:text-black">{format(parseISO(row.date), 'dd/MM/yyyy')}</td>
                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white font-medium print:text-black">{row.ticketNumber}</td>
                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 print:text-black">{getName(units, row.unitId)}</td>
                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 print:text-black">{row.status}</td>
                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 print:text-black">{getName(companies, row.companyId)}</td>
                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 print:text-black">{getName(technicians, row.technicianId)}</td>
                    </tr>
                 )) : <tr><td colSpan={6} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400 print:text-black">Nenhum registro encontrado para os filtros selecionados.</td></tr>
              ) : reportType === 'maintenance' ? (
                 maintenanceResults.length > 0 ? maintenanceResults.map(row => (
                    <tr key={row.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 print:hover:bg-transparent">
                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white font-medium print:text-black">{row.ticketNumber}</td>
                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 print:text-black">{getName(units, row.unitId)}</td>
                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 print:text-black">{row.status}</td>
                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 print:text-black">{getName(companies, row.companyId)}</td>
                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 print:text-black">{getName(equipTypes, row.equipmentTypeId)} - {row.model}</td>
                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 print:text-black">
                          {row.shipmentDate && format(parseISO(row.shipmentDate), 'dd/MM/yyyy')}
                          {row.invoiceNumber && <span className="block text-xs text-gray-400 print:text-gray-600">NF: {row.invoiceNumber}</span>}
                       </td>
                       <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 print:text-black">
                          {row.returnDate ? format(parseISO(row.returnDate), 'dd/MM/yyyy') : '-'}
                       </td>
                    </tr>
                 )) : <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400 print:text-black">Nenhum registro encontrado para os filtros selecionados.</td></tr>
              ) : (
                 maintenanceResults.length > 0 ? maintenanceResults.map(row => {
                    const approved = row.approvedValue || 0;
                    const realized = getRealizedCost(row.id);
                    const diff = realized - approved;
                    const hasDivergence = Math.abs(diff) > 0.01;

                    return (
                        <tr key={row.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 print:hover:bg-transparent">
                           <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white font-medium print:text-black">{row.ticketNumber}</td>
                           <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 print:text-black">{getName(companies, row.companyId)}</td>
                           <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-gray-500 dark:text-gray-400 print:text-black">{formatCurrency(approved)}</td>
                           <td className="px-6 py-4 whitespace-nowrap text-right text-sm text-gray-900 dark:text-white font-bold print:text-black">{formatCurrency(realized)}</td>
                           <td className={`px-6 py-4 whitespace-nowrap text-center text-sm font-bold ${hasDivergence ? 'text-red-600' : 'text-green-600'}`}>
                               {diff > 0 ? '+' : ''}{formatCurrency(diff)}
                           </td>
                           <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 print:text-black">
                              {row.auditDate ? format(parseISO(row.auditDate), 'dd/MM/yyyy HH:mm') : '-'}
                           </td>
                           <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 print:text-black">{row.auditUser || '-'}</td>
                        </tr>
                    );
                 }) : <tr><td colSpan={7} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400 print:text-black">Nenhum registro de auditoria encontrado para os filtros selecionados.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      
      {/* Footer information (Visible only on print) */}
      <div className="hidden print:block mt-8 text-center text-[10px] text-gray-400">
          <p>Documento gerado eletronicamente pelo Sistema de Gestão de TI Pro.</p>
          <p>© {new Date().getFullYear()} - Todos os direitos reservados.</p>
      </div>
    </div>
  );
};

export default Reports;
