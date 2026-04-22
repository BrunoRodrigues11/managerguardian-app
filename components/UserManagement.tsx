import React, { useState, useEffect } from 'react';
import { ApiService } from '../services/api'; // Atualizado para a API Real
import { User, Profile } from '../types';
import { Plus, Search, Edit, Trash2, Mail, User as UserIcon, Shield, X, ShieldCheck, Check, AlertCircle, Loader2 } from 'lucide-react';
import { useDialog } from '../context/DialogContext';
import { toast } from 'sonner';

const UserManagement: React.FC = () => {
  const { confirm, alert } = useDialog();
  const [users, setUsers] = useState<User[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [filter, setFilter] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true); // Estado de carregamento

  const [formData, setFormData] = useState<Partial<User>>({
    name: '', email: '', password: '', profileIds: [], role: 'viewer', active: true
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [usersData, profilesData] = await Promise.all([
        ApiService.getUsers(),
        ApiService.getProfiles()
      ]);
      
      // Mapeamento seguro: extrai os perfis independentemente do formato (snake_case ou objetos populados)
      const mappedUsers = usersData.map((u: any) => ({
          ...u,
          profileIds: u.profileIds || u.profile_ids || (u.profiles ? u.profiles.map((p:any) => p.id) : [])
      }));

      setUsers(mappedUsers);
      setProfiles(profilesData);
    } catch (error) {
      console.error("Erro ao carregar dados de usuários:", error);
      toast.error("Falha ao carregar lista de usuários e perfis.");
    } finally {
      setLoading(false);
    }
  };
  
  useEffect(() => { loadData(); }, []);

  const handleOpenCreate = () => {
    setSelectedUser(null);
    setFormData({ name: '', email: '', password: '', profileIds: [], role: 'viewer', active: true });
    setIsModalOpen(true);
  };

  const handleEdit = (user: User) => {
    setSelectedUser(user);
    setFormData({ ...user, password: '' }); // A senha vem vazia para não sobrescrever caso não haja edição
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    const currentUser = ApiService.getCurrentUser();
    if (id === currentUser?.id) {
        return alert({ title: "Operação Negada", message: "Você não pode excluir o seu próprio usuário.", type: "danger" });
    }
    
    const confirmed = await confirm({ title: "Excluir Usuário", message: "Remover este usuário impedirá seu acesso imediato.", type: "danger" });
    if (confirmed) {
      try {
        setLoading(true);
        await ApiService.deleteUser(id);
        toast.success("Usuário removido com sucesso!");
        await loadData();
      } catch (error) {
        console.error("Erro ao remover usuário:", error);
        toast.error("Erro ao tentar remover o usuário.");
        setLoading(false);
      }
    }
  };

  const toggleProfileSelection = (id: string) => {
    const current = formData.profileIds || [];
    if (current.includes(id)) {
        setFormData({ ...formData, profileIds: current.filter(pid => pid !== id) });
    } else {
        setFormData({ ...formData, profileIds: [...current, id] });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.profileIds || formData.profileIds.length === 0) {
        return alert({ title: "Perfil Necessário", message: "Selecione ao menos um perfil para o usuário.", type: "warning" });
    }

    try {
      setLoading(true);
      
      const payload: any = {
          ...formData,
          profile_ids: formData.profileIds // Prepara o envio para o backend
      };

      if (selectedUser) {
          payload.id = selectedUser.id;
          // Se não digitou senha na edição, remove do payload
          if (!payload.password) {
              delete payload.password;
          }
      }

      await ApiService.saveUser(payload);
      toast.success(selectedUser ? "Usuário atualizado!" : "Usuário cadastrado com sucesso!");
      setIsModalOpen(false);
      await loadData();
    } catch (error) {
      console.error("Erro ao salvar usuário:", error);
      toast.error("Erro ao processar as informações do usuário.");
      setLoading(false);
    }
  };

  const filteredUsers = users.filter(u => 
    (u.name || '').toLowerCase().includes(filter.toLowerCase()) || 
    (u.email || '').toLowerCase().includes(filter.toLowerCase())
  );

  if (loading && users.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
        <p className="text-gray-500 dark:text-gray-400">Carregando lista de usuários...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in relative">
      
      {/* Overlay de carregamento para ações */}
      {loading && users.length > 0 && (
        <div className="absolute inset-0 bg-white/50 dark:bg-gray-900/50 z-10 flex items-center justify-center rounded-lg backdrop-blur-sm">
           <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      )}

      <div className="flex justify-between items-center bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm transition-colors">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
          <input 
            type="text" 
            placeholder="Buscar usuário por nome ou e-mail..." 
            className="pl-10 w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" 
            value={filter || ''} 
            onChange={e => setFilter(e.target.value)} 
          />
        </div>
        <button onClick={handleOpenCreate} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 shadow-lg shadow-blue-500/20 transition-all active:scale-95">
          <Plus size={18} /> Novo Usuário
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredUsers.length > 0 ? (
          filteredUsers.map(user => (
            <div key={user.id} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 hover:shadow-md transition-all h-full flex flex-col group">
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-xl text-blue-600 group-hover:scale-110 transition-transform">
                  <UserIcon size={24} />
                </div>
                <div className="flex gap-2">
                  <button onClick={() => handleEdit(user)} className="p-2 text-gray-400 hover:text-blue-600 bg-gray-50 dark:bg-gray-700 rounded-lg transition-colors"><Edit size={18} /></button>
                  <button onClick={() => handleDelete(user.id)} className="p-2 text-gray-400 hover:text-red-600 bg-gray-50 dark:bg-gray-700 rounded-lg transition-colors"><Trash2 size={18} /></button>
                </div>
              </div>
              <h3 className="font-bold text-gray-900 dark:text-white text-lg truncate mb-1">{user.name}</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 flex items-center gap-1.5 truncate font-medium"><Mail size={14} className="opacity-60"/> {user.email}</p>
              <div className="mt-auto pt-5 border-t border-gray-50 dark:border-gray-700/50 space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                      {user.profileIds.map(pid => (
                           <span key={pid} className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 flex items-center gap-1 border border-gray-200 dark:border-gray-600">
                              <Shield size={8}/> {profiles.find(p => p.id === pid)?.name || pid}
                          </span>
                      ))}
                      {user.profileIds.length === 0 && <span className="text-[9px] font-black uppercase text-red-400">Sem Perfil Vinculado</span>}
                  </div>
                  <div className="flex items-center justify-between">
                      <span className={`text-[10px] font-black uppercase px-3 py-1 rounded-full ${user.active ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'}`}>
                        {user.active ? 'Ativo' : 'Bloqueado'}
                      </span>
                      <span className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">{user.role}</span>
                  </div>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full">
             <div className="bg-white dark:bg-gray-800 rounded-3xl border-2 border-dashed border-gray-200 dark:border-gray-700 py-24 px-6 text-center opacity-60">
                <div className="mx-auto w-24 h-24 bg-gray-50 dark:bg-gray-700/50 rounded-full flex items-center justify-center mb-6">
                    <UserIcon className="text-gray-400 w-12 h-12" />
                </div>
                <h3 className="text-xl font-black text-gray-900 dark:text-white mb-2 uppercase tracking-tighter">Nenhum usuário encontrado</h3>
                <p className="text-gray-500 dark:text-gray-400 max-w-xs mx-auto text-sm font-medium">Refine sua busca ou cadastre um novo colaborador para acesso ao sistema.</p>
             </div>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-2xl animate-in zoom-in duration-200 overflow-hidden flex flex-col max-h-[95vh]">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center bg-gray-50 dark:bg-gray-900/50">
              <h2 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">{selectedUser ? 'Editar' : 'Novo'} Usuário</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 bg-white dark:bg-gray-700 p-2 rounded-xl shadow-sm transition-colors"><X /></button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-6 overflow-y-auto custom-scrollbar flex-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-1 uppercase tracking-widest">Nome Completo</label>
                  <input required type="text" className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-1 uppercase tracking-widest">E-mail Corporativo</label>
                  <input required type="email" className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" value={formData.email || ''} onChange={e => setFormData({...formData, email: e.target.value})} />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-1 uppercase tracking-widest">Senha</label>
                  <input required={!selectedUser} type="password" placeholder={selectedUser ? "Deixe em branco para manter a atual" : "••••••••"} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" value={formData.password || ''} onChange={e => setFormData({...formData, password: e.target.value})} />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-1 uppercase tracking-widest">Papel Administrativo</label>
                  <select className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all cursor-pointer appearance-none" value={formData.role} onChange={e => setFormData({...formData, role: e.target.value as any})}>
                    <option value="viewer">Visualizador / Operador</option>
                    <option value="admin">Supervisor do Sistema</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-gray-600 dark:text-gray-400 mb-3 uppercase tracking-widest flex items-center gap-2">
                    <Shield size={12}/> Seleção de Perfis de Acesso (Cumulativo)
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-gray-50 dark:bg-gray-900 p-4 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-inner max-h-[250px] overflow-y-auto custom-scrollbar">
                    {profiles.map(p => (
                        <button 
                            key={p.id}
                            type="button"
                            onClick={() => toggleProfileSelection(p.id)}
                            className={`flex items-center gap-3 p-3 rounded-xl border transition-all text-left ${formData.profileIds?.includes(p.id) ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-500/20' : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-100 dark:border-gray-700 hover:border-blue-200 dark:hover:border-blue-800'}`}
                        >
                            <div className={`w-5 h-5 rounded flex items-center justify-center border transition-all flex-shrink-0 ${formData.profileIds?.includes(p.id) ? 'bg-white text-blue-600 border-white' : 'border-gray-300 dark:border-gray-600'}`}>
                                {formData.profileIds?.includes(p.id) && <Check size={12} strokeWidth={4}/>}
                            </div>
                            <div className="overflow-hidden">
                                <p className="text-xs font-black uppercase tracking-wider truncate">{p.name}</p>
                                <p className={`text-[9px] font-bold truncate ${formData.profileIds?.includes(p.id) ? 'text-blue-100' : 'text-gray-400 dark:text-gray-500'}`}>{p.description}</p>
                            </div>
                        </button>
                    ))}
                    {profiles.length === 0 && <p className="col-span-1 md:col-span-2 text-center text-xs text-gray-400 py-4 italic">Nenhum perfil cadastrado no sistema.</p>}
                </div>
              </div>

              <div className="flex items-center gap-4 bg-blue-50 dark:bg-blue-900/20 p-5 rounded-2xl border border-blue-100 dark:border-blue-800/50 shadow-sm">
                <div className="p-2 bg-blue-600 rounded-lg text-white"><ShieldCheck size={24}/></div>
                <div>
                    <p className="text-xs font-black text-blue-700 dark:text-blue-300 uppercase tracking-widest">Herança de Permissões</p>
                    <p className="text-[10px] text-blue-600 dark:text-blue-400 mt-1 leading-relaxed font-medium">As permissões finais deste usuário serão a união (soma) de todos os privilégios concedidos em cada perfil selecionado.</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4 pt-6 border-t border-gray-100 dark:border-gray-700 mt-auto">
                <label className="flex items-center gap-3 cursor-pointer bg-gray-50 dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-700 w-full sm:flex-1 transition-all hover:bg-gray-100 dark:hover:bg-gray-800">
                  <input type="checkbox" checked={formData.active} onChange={e => setFormData({...formData, active: e.target.checked})} className="w-5 h-5 rounded-md border-gray-300 text-blue-600 focus:ring-blue-500" />
                  <span className="text-sm font-black text-gray-700 dark:text-gray-200 uppercase tracking-widest">Acesso Ativo</span>
                </label>
                <div className="flex justify-end gap-3 w-full sm:flex-1">
                    <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-3 text-gray-500 font-black text-xs uppercase tracking-widest hover:bg-gray-100 dark:hover:bg-gray-700 rounded-xl transition-all">Cancelar</button>
                    <button type="submit" disabled={loading} className="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-xl shadow-blue-500/30 transition-all active:scale-95 disabled:opacity-50">Salvar Registro</button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManagement;