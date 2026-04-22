import React, { useState, useEffect, useMemo } from 'react';
import { ApiService } from '../services/api'; // Integrado com a API Real
import { EquipmentType, Profile } from '../types';
import { Plus, Edit, Trash2, Package, Search, AlertCircle, Loader2 } from 'lucide-react';
import { useDialog } from '../context/DialogContext';
import { toast } from 'sonner';
import ExcelImport from './ExcelImport';

const EquipmentTypes: React.FC = () => {
  const { confirm, alert } = useDialog();
  const [types, setTypes] = useState<EquipmentType[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [formData, setFormData] = useState<Partial<EquipmentType>>({ name: '', active: true });
  const [loading, setLoading] = useState<boolean>(true); // Estado de carregamento

  const currentUser = ApiService.getCurrentUser();
  
  const canDelete = useMemo(() => {
    if (!currentUser || profiles.length === 0) return false;
    return profiles
      .filter(p => currentUser.profileIds?.includes(p.id) && p.active)
      .some(p => p.specialPermissions?.delete_records);
  }, [currentUser, profiles]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [typeData, profData] = await Promise.all([
        ApiService.getEquipmentTypes(),
        ApiService.getProfiles()
      ]);
      setTypes(typeData);
      setProfiles(profData);
    } catch (error) {
      console.error("Erro ao carregar tipos de equipamento:", error);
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
      const data = { ...formData } as EquipmentType;
      
      if (editingId) {
          data.id = editingId;
      }

      await ApiService.saveEquipmentType(data);
      toast.success(editingId ? "Tipo atualizado!" : "Tipo cadastrado!");
      
      setIsModalOpen(false);
      setEditingId(null);
      setFormData({ name: '', active: true });
      await loadData();
    } catch (error) {
      console.error("Erro ao salvar tipo de equipamento:", error);
      toast.error("Erro ao tentar salvar o registro.");
      setLoading(false);
    }
  };

  const handleImport = async (data: any[]) => {
    try {
      setLoading(true);
      const importPromises: Promise<any>[] = [];
      let importedCount = 0;
      
      data.forEach((row: any) => {
        const name = row['Nome'] || row['nome'] || row['Tipo'] || row['tipo'];
        if (name) {
          const newType: Partial<EquipmentType> = {
            name: String(name).trim(),
            active: true
          };
          importPromises.push(ApiService.saveEquipmentType(newType));
          importedCount++;
        }
      });

      await Promise.all(importPromises);
      await loadData();
      await alert({ 
        title: "Importação Concluída", 
        message: `${importedCount} tipos de equipamento importados.`, 
        type: "success" 
      });
    } catch (error) {
      console.error("Erro na importação:", error);
      toast.error("Ocorreu um erro durante a importação em lote.");
      setLoading(false);
    }
  };

  const handleEdit = (item: EquipmentType) => {
    setFormData(item);
    setEditingId(item.id);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) return;
    const confirmed = await confirm({
      title: "Excluir Tipo",
      message: "Tem certeza que deseja remover este tipo de equipamento? Isso pode afetar registros vinculados.",
      type: "danger"
    });

    if (confirmed) {
      try {
        setLoading(true);
        await ApiService.deleteEquipmentType(id);
        toast.success("Tipo removido com sucesso!");
        await loadData();
      } catch (error) {
        console.error("Erro ao excluir:", error);
        toast.error("Erro ao tentar remover o tipo de equipamento.");
        setLoading(false);
      }
    }
  };

  const filteredTypes = types.filter(t => (t.name || '').toLowerCase().includes(filter.toLowerCase()));

  if (loading && types.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
        <p className="text-gray-500 dark:text-gray-400">Carregando equipamentos...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in relative">
      
      {/* Overlay de carregamento para ações */}
      {loading && types.length > 0 && (
        <div className="absolute inset-0 bg-white/50 dark:bg-gray-900/50 z-10 flex items-center justify-center rounded-lg backdrop-blur-sm">
           <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col md:flex-row justify-between items-center bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm gap-4">
        <div className="relative w-full md:max-w-xs">
          <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
          <input 
            type="text" 
            placeholder="Filtrar equipamentos..." 
            className="pl-10 w-full border border-gray-300 dark:border-gray-600 rounded-lg p-2.5 text-sm bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
            value={filter || ''}
            onChange={e => setFilter(e.target.value)}
          />
        </div>
        <div className="flex gap-3 w-full md:w-auto">
            <ExcelImport 
                onImport={handleImport} 
                label="Importar"
                templateHeaders={['Nome']}
                fileName="modelo_tipos_equipamento"
            />
            <button 
              onClick={() => { setEditingId(null); setFormData({ active: true } as any); setIsModalOpen(true); }} 
              className="w-full md:w-auto flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-lg text-sm font-bold shadow-lg shadow-blue-500/20 transition-all active:scale-95"
            >
              <Plus className="w-4 h-4 mr-2" /> Novo Tipo
            </button>
        </div>
      </div>

      {/* Table Section */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm overflow-hidden border border-gray-200 dark:border-gray-700 transition-colors duration-200">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-900/50">
              <tr>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Descrição do Equipamento</th>
                <th className="px-6 py-4 text-center text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Status</th>
                <th className="px-6 py-4 text-right text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Ações</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {filteredTypes.length > 0 ? (
                filteredTypes.map((type) => (
                  <tr key={type.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors group">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform">
                          <Package size={18} />
                        </div>
                        <span className="text-sm font-bold text-gray-900 dark:text-white">{type.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <span className={`px-3 py-1 inline-flex text-[10px] leading-5 font-black uppercase rounded-full ${type.active ? 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300' : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'}`}>
                        {type.active ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => handleEdit(type)} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-all" title="Editar"><Edit size={18} /></button>
                        {canDelete && (
                          <button onClick={() => handleDelete(type.id)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-all" title="Excluir"><Trash2 size={18} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={3} className="px-6 py-20 text-center">
                    <div className="flex flex-col items-center justify-center space-y-3 opacity-50">
                      <div className="p-4 bg-gray-100 dark:bg-gray-700 rounded-full">
                        <AlertCircle size={40} className="text-gray-400" />
                      </div>
                      <p className="text-sm font-bold text-gray-500 dark:text-gray-400">Nenhum tipo de equipamento encontrado.</p>
                      <p className="text-xs text-gray-400">Clique em "Novo Tipo" para registrar um novo item na base.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal CRUD */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in zoom-in duration-200">
            <div className="p-6 border-b border-gray-100 dark:border-gray-700">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">{editingId ? 'Editar' : 'Novo'} Tipo</h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Descrição</label>
                <input 
                  required 
                  type="text" 
                  value={formData.name || ''} 
                  onChange={e => setFormData({...formData, name: e.target.value})} 
                  placeholder="Ex: Notebook, Monitor, Switch..."
                  className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" 
                />
              </div>
              <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-900 p-3 rounded-xl border border-gray-200 dark:border-gray-700">
                <input 
                  type="checkbox" 
                  id="active-check"
                  checked={formData.active} 
                  onChange={e => setFormData({...formData, active: e.target.checked})} 
                  className="w-5 h-5 rounded-md border-gray-300 text-blue-600 focus:ring-blue-500" 
                />
                <label htmlFor="active-check" className="text-sm font-bold text-gray-700 dark:text-gray-200 cursor-pointer">Habilitado para uso</label>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 px-4 py-3 text-gray-500 font-bold text-sm hover:bg-gray-100 dark:hover:bg-gray-700 rounded-xl transition-all">Cancelar</button>
                <button type="submit" className="flex-1 px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-black uppercase tracking-widest shadow-lg shadow-blue-500/20 transition-all">Salvar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default EquipmentTypes;