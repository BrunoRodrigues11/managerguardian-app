import React, { useState, useEffect } from 'react';
import { ApiService } from '../services/api'; // Atualizado para a API Real
import { Profile, ModuleId, SpecialPermission } from '../types';
import { Plus, Search, Edit, Trash2, Shield, Layout, Settings, Check, X, Loader2 } from 'lucide-react';
import { useDialog } from '../context/DialogContext';
import { toast } from 'sonner';

const MODULES_LABELS: Record<ModuleId, string> = {
  dashboard: 'Painel de Controle',
  financial: 'Financeiro',
  approvals: 'Aprovações',
  auditory: 'Auditoria',
  visits: 'Visitas Técnicas',
  maintenance: 'Manutenção',
  analysis: 'Análise KPIs',
  reports: 'Relatórios',
  companies: 'Empresas',
  technicians: 'Técnicos',
  types: 'Equipamentos',
  costCategories: 'Tipos Custo',
  units: 'Unidades Fabrís',
  users: 'Usuários',
  profiles: 'Perfis de Acesso'
};

const SPECIAL_PERMS_LABELS: Record<SpecialPermission, { label: string, desc: string }> = {
  delete_records: { label: 'Excluir Registros', desc: 'Permite remover cadastros e manutenções do sistema.' },
  approve_costs: { label: 'Aprovar Orçamentos', desc: 'Permite autorizar custos orçados por fornecedores.' },
  audit_records: { label: 'Auditar Conformidade', desc: 'Permite revisar e finalizar auditorias de custos.' },
  export_data: { label: 'Exportar Dados', desc: 'Habilita o download de CSV e relatórios detalhados.' }
};

const ProfileManagement: React.FC = () => {
  const { confirm, alert } = useDialog();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [filter, setFilter] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(true); // Novo estado de carregamento

  const [formData, setFormData] = useState<Partial<Profile>>({
    name: '', description: '', active: true, permissions: {} as any, specialPermissions: {} as any
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await ApiService.getProfiles();
      
      // Mapeamento de snake_case (Banco) para camelCase (Front-end)
      const mappedProfiles = data.map((p: any) => ({
          ...p,
          specialPermissions: p.special_permissions || p.specialPermissions || {}
      }));
      
      setProfiles(mappedProfiles);
    } catch (error) {
      console.error("Erro ao carregar perfis:", error);
      toast.error("Falha ao carregar os perfis de acesso.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const handleOpenCreate = () => {
    setSelectedProfile(null);
    const perms = {} as Record<ModuleId, boolean>;
    const specials = {} as Record<SpecialPermission, boolean>;
    Object.keys(MODULES_LABELS).forEach(k => perms[k as ModuleId] = false);
    Object.keys(SPECIAL_PERMS_LABELS).forEach(k => specials[k as SpecialPermission] = false);
    perms.dashboard = true;

    setFormData({ name: '', description: '', active: true, permissions: perms, specialPermissions: specials });
    setIsModalOpen(true);
  };

  const handleEdit = (profile: Profile) => {
    setSelectedProfile(profile);
    setFormData({ ...profile });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      setLoading(true);
      // Busca os usuários reais para validar se o perfil está em uso
      const users = await ApiService.getUsers();
      
      // A estrutura do backend retorna um array de objetos de perfil dentro de "profiles"
      const isProfileInUse = users.some(u => 
        u.profileIds?.includes(id) || 
        (u as any).profiles?.some((p: any) => p.id === id)
      );

      if (isProfileInUse) {
          setLoading(false);
          return alert({ 
            title: "Perfil em Uso", 
            message: "Não é possível excluir este perfil pois existem usuários vinculados a ele.", 
            type: "warning" 
          });
      }

      const confirmed = await confirm({ 
        title: "Excluir Perfil", 
        message: "Esta ação removerá permanentemente as definições deste perfil.", 
        type: "danger" 
      });

      if (confirmed) {
          await ApiService.deleteProfile(id);
          toast.success("Perfil excluído.");
          await loadData();
      } else {
          setLoading(false);
      }
    } catch (error) {
      console.error("Erro ao excluir perfil:", error);
      toast.error("Erro ao tentar remover o perfil.");
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      
      // Prepara o payload convertendo o specialPermissions para o padrão do banco
      const payload: any = { 
        ...formData, 
        special_permissions: formData.specialPermissions 
      };
      
      if (selectedProfile) {
          payload.id = selectedProfile.id;
      }

      await ApiService.saveProfile(payload);
      toast.success(selectedProfile ? "Perfil atualizado!" : "Perfil cadastrado com sucesso!");
      setIsModalOpen(false);
      await loadData();
    } catch (error) {
      console.error("Erro ao salvar perfil:", error);
      toast.error("Erro ao salvar o perfil de acesso.");
      setLoading(false);
    }
  };

  const toggleModule = (id: ModuleId) => {
    if (id === 'dashboard') return; // Dashboard é obrigatório
    setFormData(prev => ({ 
      ...prev, 
      permissions: { ...prev.permissions!, [id]: !prev.permissions![id] } 
    }));
  };

  const toggleSpecial = (id: SpecialPermission) => {
    setFormData(prev => ({ 
      ...prev, 
      specialPermissions: { ...prev.specialPermissions!, [id]: !prev.specialPermissions![id] } 
    }));
  };

  if (loading && profiles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
        <p className="text-gray-500 dark:text-gray-400">Carregando permissões...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 relative animate-fade-in">
      
      {/* Overlay de loading durante salvamento/exclusão */}
      {loading && profiles.length > 0 && (
        <div className="absolute inset-0 bg-white/50 dark:bg-gray-900/50 z-10 flex items-center justify-center rounded-lg backdrop-blur-sm">
           <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      )}

      <div className="flex justify-between items-center bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
          <input 
            type="text" 
            placeholder="Buscar perfil..." 
            className="pl-10 w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" 
            value={filter || ''} 
            onChange={e => setFilter(e.target.value)} 
          />
        </div>
        <button onClick={handleOpenCreate} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 shadow-lg shadow-blue-500/20 transition-all active:scale-95">
          <Plus size={18} /> Novo Perfil
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {profiles.filter(p => p.name.toLowerCase().includes(filter.toLowerCase())).map(profile => (
          <div key={profile.id} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 flex flex-col justify-between transition-colors hover:shadow-md">
            <div>
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-xl text-blue-600">
                  <Shield size={24} />
                </div>
                <div className="flex gap-2">
                  <button onClick={() => handleEdit(profile)} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-all"><Edit size={18} /></button>
                  <button onClick={() => handleDelete(profile.id)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-all"><Trash2 size={18} /></button>
                </div>
              </div>
              <h3 className="font-bold text-gray-900 dark:text-white text-lg">{profile.name}</h3>
              <p className="text-sm text-gray-500 mb-4">{profile.description}</p>
              
              <div className="flex flex-wrap gap-2 mb-4">
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                  {Object.values(profile.permissions || {}).filter(v => v).length} Módulos
                </span>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">
                  {Object.values(profile.specialPermissions || {}).filter(v => v).length} Permissões Especiais
                </span>
              </div>
            </div>
          </div>
        ))}
        
        {profiles.filter(p => p.name.toLowerCase().includes(filter.toLowerCase())).length === 0 && (
            <div className="md:col-span-2 text-center py-20 bg-white dark:bg-gray-800 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700">
                <Shield size={48} className="text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500 font-medium">Nenhum perfil encontrado com os filtros atuais.</p>
            </div>
        )}
      </div>

      {/* MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in duration-200">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center bg-gray-50/50 dark:bg-gray-900/50">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Configuração de Perfil</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 p-2 rounded-xl transition-all"><X /></button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-8 custom-scrollbar">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                <div className="space-y-6">
                  <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest flex items-center gap-2"><Settings size={14}/> Dados Gerais</h3>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2">Nome do Perfil</label>
                    <input 
                      required 
                      type="text" 
                      className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" 
                      value={formData.name || ''} 
                      onChange={e => setFormData({...formData, name: e.target.value})} 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2">Descrição Curta</label>
                    <textarea 
                      className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" 
                      rows={3} 
                      value={formData.description || ''} 
                      onChange={e => setFormData({...formData, description: e.target.value})} 
                    />
                  </div>
                </div>

                <div className="space-y-6 lg:col-span-2">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                      <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-4"><Layout size={14}/> Acesso aos Módulos</h3>
                      <div className="space-y-2 bg-gray-50 dark:bg-gray-900/50 p-4 rounded-2xl border border-gray-100 dark:border-gray-700">
                        {Object.entries(MODULES_LABELS).map(([id, label]) => (
                          <button 
                            key={id} 
                            type="button" 
                            onClick={() => toggleModule(id as ModuleId)} 
                            className={`flex items-center gap-3 w-full p-2.5 rounded-lg transition-all ${formData.permissions?.[id as ModuleId] ? 'bg-blue-600 text-white shadow-sm' : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400'}`}
                          >
                            <div className={`w-5 h-5 rounded flex items-center justify-center border ${formData.permissions?.[id as ModuleId] ? 'border-white bg-white text-blue-600' : 'border-gray-300 dark:border-gray-600'}`}>
                                <Check size={12} className={formData.permissions?.[id as ModuleId] ? 'block' : 'hidden'}/>
                            </div>
                            <span className="text-xs font-bold">{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-4"><Shield size={14}/> Permissões Especiais</h3>
                      <div className="space-y-4">
                        {Object.entries(SPECIAL_PERMS_LABELS).map(([id, { label, desc }]) => (
                          <div 
                            key={id} 
                            className={`p-4 rounded-2xl border transition-all cursor-pointer ${formData.specialPermissions?.[id as SpecialPermission] ? 'bg-purple-50 dark:bg-purple-900/10 border-purple-200 dark:border-purple-800' : 'bg-gray-50 dark:bg-gray-900/50 border-transparent opacity-60 hover:opacity-100'}`} 
                            onClick={() => toggleSpecial(id as SpecialPermission)}
                          >
                            <div className="flex items-center justify-between">
                              <span className={`text-sm font-black ${formData.specialPermissions?.[id as SpecialPermission] ? 'text-purple-700 dark:text-purple-400' : 'text-gray-600 dark:text-gray-400'}`}>{label}</span>
                              <div className={`w-10 h-5 rounded-full relative transition-colors ${formData.specialPermissions?.[id as SpecialPermission] ? 'bg-purple-600' : 'bg-gray-300 dark:bg-gray-600'}`}>
                                <div className={`absolute top-1 w-3 h-3 rounded-full bg-white transition-all ${formData.specialPermissions?.[id as SpecialPermission] ? 'left-6' : 'left-1'}`} />
                              </div>
                            </div>
                            <p className="text-[10px] text-gray-500 mt-1">{desc}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-12 flex justify-end gap-3 pt-6 border-t border-gray-100 dark:border-gray-700">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-3 text-gray-500 font-bold text-sm hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-all">Cancelar</button>
                <button type="submit" disabled={loading} className="px-10 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-black uppercase tracking-widest shadow-lg shadow-blue-500/25 transition-all active:scale-95 disabled:opacity-50">
                  Salvar Perfil
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileManagement;