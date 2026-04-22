import React, { useState, useEffect } from 'react';
import { ApiService } from '../services/api'; // Mudança para a API real
import { Technician, Company } from '../types';
import { Plus, Edit, Trash2, Search, User, AlertCircle, Loader2 } from 'lucide-react';
import SearchableSelect from './SearchableSelect';
import { toast } from 'sonner';
import ExcelImport from './ExcelImport';
import { useDialog } from '../context/DialogContext';

const Technicians: React.FC = () => {
  const { confirm, alert } = useDialog();
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState<boolean>(true); // Novo estado de carregamento

  const [formData, setFormData] = useState<Partial<Technician>>({
    name: '', companyId: '', phone: '', email: '', active: true, notes: ''
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [techData, compData] = await Promise.all([
        ApiService.getTechnicians(),
        ApiService.getCompanies()
      ]);
      setTechnicians(techData);
      setCompanies(compData);
    } catch (error) {
      console.error("Erro ao carregar técnicos:", error);
      toast.error("Falha ao carregar os dados.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      const data = { ...formData } as Technician;
      if (editingId) {
          data.id = editingId;
      }
      
      await ApiService.saveTechnician(data);
      toast.success(editingId ? "Técnico atualizado!" : "Técnico cadastrado!");
      setIsModalOpen(false);
      setEditingId(null);
      setFormData({ name: '', companyId: '', phone: '', email: '', active: true, notes: '' });
      await loadData();
    } catch (error) {
      console.error("Erro ao salvar técnico:", error);
      toast.error("Erro ao salvar os dados.");
      setLoading(false);
    }
  };

  const handleImport = async (data: any[]) => {
    try {
      setLoading(true);
      const importPromises: Promise<any>[] = [];
      let importedCount = 0;
      let skippedCount = 0;
      
      data.forEach((row: any) => {
        const name = row['Nome'] || row['nome'] || row['Técnico'];
        const companyName = row['Empresa'] || row['empresa'] || row['Fornecedor'];
        
        // Busca ID da empresa pelo nome
        const linkedCompany = companies.find(c => c.name.toLowerCase() === String(companyName).toLowerCase().trim());

        if (name && linkedCompany) {
          const newTech: Partial<Technician> = {
            name: String(name).trim(),
            companyId: linkedCompany.id,
            phone: row['Telefone'] || row['telefone'] || '',
            email: row['Email'] || row['email'] || '',
            active: true,
            notes: ''
          };
          importPromises.push(ApiService.saveTechnician(newTech as Technician));
          importedCount++;
        } else {
          skippedCount++;
        }
      });

      await Promise.all(importPromises);
      await loadData();
      
      let message = `${importedCount} técnicos importados.`;
      if (skippedCount > 0) message += ` ${skippedCount} ignorados (Empresa não encontrada).`;
      
      await alert({ 
        title: "Resultado da Importação", 
        message: message, 
        type: skippedCount > 0 ? "warning" : "success" 
      });
    } catch (error) {
      console.error("Erro na importação:", error);
      toast.error("Ocorreu um erro durante a importação.");
      setLoading(false);
    }
  };

  const handleEdit = (tech: Technician) => {
    setFormData({
        ...tech,
        companyId: tech.companyId || (tech as any).company_id
    });
    setEditingId(tech.id);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    const confirmed = await confirm({
        title: "Excluir Técnico",
        message: "Tem certeza que deseja excluir este técnico?",
        type: "danger"
    });
    
    if (confirmed) {
      try {
        setLoading(true);
        await ApiService.deleteTechnician(id);
        toast.success("Técnico removido.");
        await loadData();
      } catch (error) {
        console.error("Erro ao excluir:", error);
        toast.error("Erro ao excluir o técnico.");
        setLoading(false);
      }
    }
  };

  const filteredTechs = technicians.filter(t => {
    const techName = t.name || '';
    const techEmail = t.email || '';
    return techName.toLowerCase().includes(filter.toLowerCase()) || 
           techEmail.toLowerCase().includes(filter.toLowerCase());
  });

  const getCompanyName = (id: string) => companies.find(c => c.id === id)?.name || 'N/A';

  if (loading && technicians.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
        <p className="text-gray-500 dark:text-gray-400">Carregando quadro de técnicos...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in relative">
      
      {/* Overlay de carregamento para ações */}
      {loading && technicians.length > 0 && (
        <div className="absolute inset-0 bg-white/50 dark:bg-gray-900/50 z-10 flex items-center justify-center rounded-lg backdrop-blur-sm">
           <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      )}

      <div className="flex flex-col md:flex-row justify-between items-center bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 transition-colors duration-200 gap-4">
        <div className="relative w-full md:max-w-md">
           <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
           <input 
             type="text" 
             placeholder="Buscar técnico por nome ou e-mail..." 
             value={filter || ''} 
             onChange={e => setFilter(e.target.value)} 
             className="pl-10 w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm bg-gray-50 dark:bg-gray-700 focus:bg-white dark:focus:bg-gray-600 text-gray-900 dark:text-white transition-colors focus:ring-2 focus:ring-blue-500 outline-none placeholder-gray-400"
           />
        </div>
        <div className="flex gap-3 w-full md:w-auto">
            <ExcelImport 
                onImport={handleImport} 
                label="Importar"
                templateHeaders={['Nome', 'Empresa', 'Email', 'Telefone']}
                fileName="modelo_tecnicos"
            />
            <button 
              onClick={() => { setEditingId(null); setFormData({ active: true, companyId: companies[0]?.id || '' } as any); setIsModalOpen(true); }} 
              className="w-full md:w-auto flex items-center justify-center bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 text-sm font-bold shadow-lg shadow-blue-500/20 transition-all active:scale-95"
            >
              <Plus className="w-4 h-4 mr-2" /> Novo Técnico
            </button>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm overflow-hidden border border-gray-200 dark:border-gray-700 transition-colors duration-200">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-900/50">
              <tr>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Técnico</th>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Empresa</th>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Contato</th>
                <th className="px-6 py-4 text-center text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Status</th>
                <th className="px-6 py-4 text-right text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Ações</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {filteredTechs.length > 0 ? (
                filteredTechs.map((tech) => {
                  const compId = tech.companyId || (tech as any).company_id;
                  return (
                  <tr key={tech.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors group">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-blue-600 dark:text-blue-400 mr-3 group-hover:scale-110 transition-transform">
                          <User size={18} />
                        </div>
                        <span className="text-sm font-bold text-gray-900 dark:text-white">{tech.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-500 dark:text-gray-400">{getCompanyName(compId)}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                        <div className="flex flex-col">
                            <span className="font-bold text-gray-900 dark:text-gray-200">{tech.email}</span>
                            <span className="text-xs opacity-70">{tech.phone}</span>
                        </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <span className={`px-3 py-1 inline-flex text-[10px] font-black uppercase rounded-full ${tech.active ? 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300' : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'}`}>
                        {tech.active ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => handleEdit(tech)} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-all"><Edit size={18} /></button>
                        <button onClick={() => handleDelete(tech.id)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-all"><Trash2 size={18} /></button>
                      </div>
                    </td>
                  </tr>
                )})
              ) : (
                <tr>
                  <td colSpan={5} className="px-6 py-24 text-center">
                    <div className="flex flex-col items-center justify-center space-y-4 opacity-50">
                      <div className="p-5 bg-gray-100 dark:bg-gray-700 rounded-full">
                        <AlertCircle size={48} className="text-gray-400" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-base font-bold text-gray-600 dark:text-gray-300">Nenhum técnico cadastrado</p>
                        <p className="text-xs text-gray-400">Adicione técnicos vinculados às empresas fornecedoras.</p>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

       {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in duration-200">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">{editingId ? 'Editar' : 'Novo'} Técnico</h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Nome Completo</label>
                <input required type="text" value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" />
              </div>
              
              <div>
                <SearchableSelect 
                    label="Empresa Vinculada"
                    options={companies.filter(c => c.active)}
                    value={formData.companyId || ''}
                    onChange={(val) => setFormData({...formData, companyId: val})}
                    required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                   <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Telefone</label>
                   <input required type="text" value={formData.phone || ''} onChange={e => setFormData({...formData, phone: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" />
                </div>
                <div>
                   <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">E-mail</label>
                   <input required type="email" value={formData.email || ''} onChange={e => setFormData({...formData, email: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Observações</label>
                <textarea value={formData.notes || ''} onChange={e => setFormData({...formData, notes: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-medium bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" rows={2}></textarea>
              </div>

              <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-900 p-3 rounded-xl border border-gray-200 dark:border-gray-700">
                 <input type="checkbox" id="tech-active" checked={formData.active} onChange={e => setFormData({...formData, active: e.target.checked})} className="w-5 h-5 rounded-md border-gray-300 text-blue-600 focus:ring-blue-500" />
                 <label htmlFor="tech-active" className="text-sm font-bold text-gray-700 dark:text-gray-300 cursor-pointer">Técnico Ativo</label>
              </div>

              <div className="flex gap-3 pt-4 border-t border-gray-100 dark:border-gray-700">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 px-4 py-3 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-bold hover:bg-gray-200 transition-all">Cancelar</button>
                <button type="submit" disabled={loading} className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-xl text-sm font-black uppercase tracking-widest shadow-lg shadow-blue-500/20 transition-all active:scale-95 disabled:opacity-50">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Technicians;