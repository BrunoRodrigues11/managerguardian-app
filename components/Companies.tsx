import React, { useState, useEffect, useMemo } from 'react';
import { ApiService } from '../services/api'; // Mudança para a API real
import { Company, VendorType, Profile } from '../types';
import { Plus, Edit, Trash2, Search, Building2, AlertCircle, Loader2 } from 'lucide-react';
import { useDialog } from '../context/DialogContext';
import { toast } from 'sonner';
import ExcelImport from './ExcelImport';

const Companies: React.FC = () => {
  const { confirm, alert } = useDialog();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState<boolean>(true); // Estado de carregamento

  const currentUser = ApiService.getCurrentUser(); // Chamada síncrona do cache local

  const canDelete = useMemo(() => {
    if (!currentUser || profiles.length === 0) return false;
    return profiles
      .filter(p => currentUser.profileIds?.includes(p.id) && p.active)
      .some(p => p.specialPermissions?.delete_records);
  }, [currentUser, profiles]);

  const [formData, setFormData] = useState<Partial<Company>>({
    name: '', type: VendorType.GENERAL, contactName: '', contactInfo: '', cnpj: '', address: '', active: true, notes: ''
  });

  const loadData = async () => {
    try {
      setLoading(true);
      // Carrega perfis e empresas paralelamente
      const [compData, profData] = await Promise.all([
        ApiService.getCompanies(),
        ApiService.getProfiles()
      ]);
      setCompanies(compData);
      setProfiles(profData);
    } catch (error) {
      console.error("Erro ao carregar empresas:", error);
      toast.error("Não foi possível carregar os dados.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      const data = { ...formData } as Company;
      
      // Se estiver editando, passa o ID, se não, envia sem ID para a API criar
      if (editingId) {
          data.id = editingId;
      }
      
      // Prepara o payload mapeando cnpj para document (se o backend ainda exigir document)
      const payload = {
          ...data,
          document: data.cnpj
      };

      await ApiService.saveCompany(payload);
      toast.success(editingId ? "Empresa atualizada com sucesso!" : "Empresa cadastrada com sucesso!");
      
      setIsModalOpen(false);
      setEditingId(null);
      setFormData({ name: '', type: VendorType.GENERAL, contactName: '', contactInfo: '', cnpj: '', address: '', active: true, notes: '' });
      await loadData();
    } catch (error) {
      console.error("Erro ao salvar empresa:", error);
      toast.error("Erro ao salvar os dados da empresa.");
      setLoading(false);
    }
  };

  const handleImport = async (data: any[]) => {
    try {
      setLoading(true);
      const importPromises: Promise<any>[] = [];
      let importedCount = 0;
      
      data.forEach((row: any) => {
        const name = row['Razão Social'] || row['razao_social'] || row['Nome'] || row['nome'];
        if (name) {
          let type = VendorType.GENERAL;
          const rowType = String(row['Tipo'] || row['tipo'] || '').toUpperCase();
          if (rowType.includes('IMPRESS')) type = VendorType.PRINTER;
          else if (rowType.includes('HARDWARE')) type = VendorType.HARDWARE;
          else if (rowType.includes('TI')) type = VendorType.IT;

          const newCompany: Partial<Company> = {
            name: String(name).trim(),
            type: type,
            contactName: row['Contato'] || row['contato'] || 'Comercial',
            contactInfo: row['Email'] || row['Telefone'] || row['email'] || '',
            cnpj: row['CNPJ'] || row['cnpj'] || '',
            document: row['CNPJ'] || row['cnpj'] || '', // Fallback pro backend
            address: row['Endereço'] || row['endereco'] || '',
            active: true,
            notes: ''
          };
          
          importPromises.push(ApiService.saveCompany(newCompany));
          importedCount++;
        }
      });

      // Dispara todas as requisições de criação ao mesmo tempo
      await Promise.all(importPromises);

      await loadData();
      await alert({ 
        title: "Importação Concluída", 
        message: `${importedCount} empresas foram cadastradas.`, 
        type: "success" 
      });
    } catch (error) {
      console.error("Erro na importação:", error);
      toast.error("Ocorreu um erro durante a importação.");
      setLoading(false);
    }
  };

  const handleEdit = (company: Company) => {
    // Restaura o CNPJ a partir do document (caso o backend tenha retornado document)
    setFormData({
        ...company,
        cnpj: company.cnpj || (company as any).document || ''
    });
    setEditingId(company.id);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) return;
    const confirmed = await confirm({
        title: "Excluir Empresa",
        message: "Tem certeza que deseja excluir esta empresa? Esta ação não pode ser desfeita.",
        type: "danger"
    });

    if (confirmed) {
      try {
        setLoading(true);
        await ApiService.deleteCompany(id);
        toast.success("Empresa excluída com sucesso!");
        await loadData();
      } catch (error) {
        console.error("Erro ao excluir:", error);
        toast.error("Erro ao tentar excluir a empresa.");
        setLoading(false);
      }
    }
  };

  const filteredCompanies = companies.filter(c => {
    const cName = c.name || '';
    const contactName = c.contactName || (c as any).contact_name || '';
    const cnpj = c.cnpj || (c as any).document || '';

    return cName.toLowerCase().includes(filter.toLowerCase()) || 
           contactName.toLowerCase().includes(filter.toLowerCase()) ||
           cnpj.includes(filter);
  });

  if (loading && companies.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
        <p className="text-gray-500 dark:text-gray-400">Carregando empresas...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in relative">
      
      {loading && companies.length > 0 && (
        <div className="absolute inset-0 bg-white/50 dark:bg-gray-900/50 z-10 flex items-center justify-center rounded-lg backdrop-blur-sm">
           <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      )}

      <div className="flex flex-col md:flex-row justify-between items-center bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 transition-colors duration-200 gap-4">
        <div className="relative w-full md:max-w-md">
          <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
          <input 
            type="text" 
            placeholder="Buscar por razão social ou CNPJ..." 
            className="pl-10 w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm bg-gray-50 dark:bg-gray-700 focus:bg-white dark:focus:bg-gray-600 text-gray-900 dark:text-white transition-colors focus:ring-2 focus:ring-blue-500 outline-none placeholder-gray-400" 
            value={filter || ''} 
            onChange={(e) => setFilter(e.target.value)} 
          />
        </div>
        <div className="flex gap-3 w-full md:w-auto">
            <ExcelImport 
                onImport={handleImport} 
                label="Importar"
                templateHeaders={['Razão Social', 'Tipo', 'Contato', 'Email', 'CNPJ', 'Endereço']}
                fileName="modelo_empresas"
            />
            <button 
              onClick={() => { setEditingId(null); setFormData({ active: true, type: VendorType.GENERAL } as any); setIsModalOpen(true); }} 
              className="w-full md:w-auto flex items-center justify-center bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 text-sm font-bold shadow-lg shadow-blue-500/20 transition-all active:scale-95"
            >
              <Plus className="w-4 h-4 mr-2" /> Nova Empresa
            </button>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm overflow-hidden border border-gray-200 dark:border-gray-700 transition-colors duration-200">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-900/50">
              <tr>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Empresa / CNPJ</th>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Segmento</th>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Contato</th>
                <th className="px-6 py-4 text-center text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Status</th>
                <th className="px-6 py-4 text-right text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Ações</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {filteredCompanies.length > 0 ? (
                filteredCompanies.map((company) => {
                  const compCnpj = company.cnpj || (company as any).document;
                  const contactName = company.contactName || (company as any).contact_name;
                  const contactInfo = company.contactInfo || (company as any).contact_info;

                  return (
                  <tr key={company.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors group">
                    <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-blue-600 dark:text-blue-400 mr-3 group-hover:scale-110 transition-transform">
                            <Building2 size={18} />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-gray-900 dark:text-white">{company.name}</div>
                            {compCnpj && <div className="text-[10px] font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider">{compCnpj}</div>}
                          </div>
                        </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-500 dark:text-gray-400">{company.type || 'Geral'}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      <div className="flex flex-col">
                        <span className="font-bold text-gray-900 dark:text-gray-200">{contactName || 'Não informado'}</span>
                        <span className="text-xs opacity-70">{contactInfo || '-'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <span className={`px-3 py-1 inline-flex text-[10px] font-black uppercase rounded-full ${company.active ? 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300' : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'}`}>
                        {company.active ? 'Ativa' : 'Inativa'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => handleEdit(company)} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-all"><Edit size={18} /></button>
                        {canDelete && (
                          <button onClick={() => handleDelete(company.id)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-all"><Trash2 size={18} /></button>
                        )}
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
                        <p className="text-base font-bold text-gray-600 dark:text-gray-300">Nenhuma empresa encontrada</p>
                        <p className="text-xs text-gray-400">Cadastre fornecedores para gerenciar visitas e manutenções.</p>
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
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in duration-200">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">{editingId ? 'Editar' : 'Nova'} Empresa</h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Razão Social</label>
                    <input required type="text" value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">CNPJ</label>
                    <input type="text" placeholder="00.000.000/0000-00" value={formData.cnpj || ''} onChange={e => setFormData({...formData, cnpj: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" />
                  </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Segmento</label>
                <select value={formData.type || VendorType.GENERAL} onChange={e => setFormData({...formData, type: e.target.value as VendorType})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all appearance-none">
                  {Object.values(VendorType).map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Endereço</label>
                <input type="text" value={formData.address || ''} onChange={e => setFormData({...formData, address: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Contato (Nome)</label>
                  <input required type="text" value={formData.contactName || ''} onChange={e => setFormData({...formData, contactName: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Tel / E-mail</label>
                  <input required type="text" value={formData.contactInfo || ''} onChange={e => setFormData({...formData, contactInfo: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" />
                </div>
              </div>
              <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-900 p-3 rounded-xl border border-gray-200 dark:border-gray-700">
                <input type="checkbox" id="company-active" checked={formData.active} onChange={e => setFormData({...formData, active: e.target.checked})} className="w-5 h-5 rounded-md border-gray-300 text-blue-600 focus:ring-blue-500" />
                <label htmlFor="company-active" className="text-sm font-bold text-gray-700 dark:text-gray-300 cursor-pointer">Empresa Ativa</label>
              </div>
              <div className="flex gap-3 pt-4 border-t border-gray-100 dark:border-gray-700">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 px-4 py-3 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-bold hover:bg-gray-200 transition-all">Cancelar</button>
                <button type="submit" className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-xl text-sm font-black uppercase tracking-widest shadow-lg shadow-blue-500/20 transition-all active:scale-95">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Companies;