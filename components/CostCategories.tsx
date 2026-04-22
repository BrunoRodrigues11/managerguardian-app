import React, { useState, useEffect } from 'react';
import { ApiService } from '../services/api'; // Atualizado para a API real
import { CostCategory } from '../types';
import { Plus, Edit, Trash2, Tags, AlertCircle, Loader2 } from 'lucide-react';
import ExcelImport from './ExcelImport';
import { useDialog } from '../context/DialogContext';
import { toast } from 'sonner';

const CostCategories: React.FC = () => {
  const { confirm, alert } = useDialog();
  const [list, setList] = useState<CostCategory[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Partial<CostCategory>>({ name: '', description: '', active: true });
  const [loading, setLoading] = useState<boolean>(true); // Estado de carregamento

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await ApiService.getCostCategories();
      setList(data);
    } catch (error) {
      console.error("Erro ao carregar categorias:", error);
      toast.error("Erro ao carregar as categorias de custo.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      const data = { ...formData } as CostCategory;
      
      if (editingId) {
          data.id = editingId;
      }
      
      await ApiService.saveCostCategory(data);
      toast.success(editingId ? "Categoria atualizada!" : "Categoria cadastrada!");
      
      setIsModalOpen(false);
      setEditingId(null);
      setFormData({ name: '', description: '', active: true });
      await loadData();
    } catch (error) {
      console.error("Erro ao salvar categoria:", error);
      toast.error("Erro ao salvar a categoria de custo.");
      setLoading(false);
    }
  };

  const handleImport = async (data: any[]) => {
    try {
      setLoading(true);
      const importPromises: Promise<any>[] = [];
      let importedCount = 0;
      
      data.forEach((row: any) => {
        // Mapeamento flexível de colunas
        const name = row['Nome'] || row['nome'] || row['Natureza'] || row['natureza'];
        const desc = row['Descrição'] || row['descricao'] || row['Description'] || '';
        
        if (name) {
          const newCategory: Partial<CostCategory> = {
            name: String(name).trim(),
            description: String(desc).trim(),
            active: true
          };
          importPromises.push(ApiService.saveCostCategory(newCategory));
          importedCount++;
        }
      });

      // Dispara todas as requisições simultaneamente
      await Promise.all(importPromises);

      await loadData();
      await alert({ 
        title: "Importação Concluída", 
        message: `${importedCount} categorias foram importadas com sucesso.`, 
        type: "success" 
      });
    } catch (error) {
      console.error("Erro na importação:", error);
      toast.error("Ocorreu um erro durante a importação das categorias.");
      setLoading(false);
    }
  };

  const handleEdit = (item: CostCategory) => {
    setFormData(item);
    setEditingId(item.id);
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    const confirmed = await confirm({
        title: "Excluir Categoria",
        message: "Tem certeza que deseja excluir esta categoria? Ela não aparecerá mais nos lançamentos.",
        type: "danger"
    });

    if (confirmed) {
      try {
        setLoading(true);
        await ApiService.deleteCostCategory(id);
        toast.success("Categoria removida.");
        await loadData();
      } catch (error) {
        console.error("Erro ao remover:", error);
        toast.error("Erro ao tentar excluir a categoria.");
        setLoading(false);
      }
    }
  };

  if (loading && list.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-96 space-y-4">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
        <p className="text-gray-500 dark:text-gray-400">Carregando categorias...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in relative">
      
      {/* Overlay de carregamento para ações (salvar, excluir, importar) */}
      {loading && list.length > 0 && (
        <div className="absolute inset-0 bg-white/50 dark:bg-gray-900/50 z-10 flex items-center justify-center rounded-lg backdrop-blur-sm">
           <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      )}

      <div className="flex flex-col md:flex-row justify-between items-center bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 transition-colors duration-200 gap-4">
        <h3 className="text-sm font-black text-gray-400 uppercase tracking-[0.2em] ml-2">Tabela de Naturezas de Custo</h3>
        <div className="flex gap-3 w-full md:w-auto">
            <ExcelImport 
              onImport={handleImport} 
              label="Importar"
              templateHeaders={['Nome', 'Descrição']}
              fileName="modelo_naturezas_custo"
            />
            <button 
              onClick={() => { setEditingId(null); setFormData({ active: true } as any); setIsModalOpen(true); }} 
              className="flex items-center justify-center bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 text-sm font-bold shadow-lg shadow-blue-500/20 transition-all active:scale-95 flex-1 md:flex-none"
            >
              <Plus className="w-4 h-4 mr-2" /> Novo Tipo
            </button>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm overflow-hidden border border-gray-200 dark:border-gray-700 transition-colors duration-200">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-900/50">
              <tr>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Natureza</th>
                <th className="px-6 py-4 text-left text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Descrição</th>
                <th className="px-6 py-4 text-center text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Status</th>
                <th className="px-6 py-4 text-right text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-[0.2em]">Ações</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {list.length > 0 ? (
                list.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors group">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-blue-600 dark:text-blue-400 mr-3 group-hover:scale-110 transition-transform">
                          <Tags size={18} />
                        </div>
                        <span className="text-sm font-bold text-gray-900 dark:text-white">{item.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-500 dark:text-gray-400">{item.description || '-'}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-center">
                      <span className={`px-3 py-1 inline-flex text-[10px] font-black uppercase rounded-full ${item.active ? 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300' : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'}`}>
                        {item.active ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => handleEdit(item)} className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-all"><Edit size={18} /></button>
                        <button onClick={() => handleDelete(item.id)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-all"><Trash2 size={18} /></button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="px-6 py-24 text-center">
                    <div className="flex flex-col items-center justify-center space-y-4 opacity-50">
                      <div className="p-5 bg-gray-100 dark:bg-gray-700 rounded-full">
                        <AlertCircle size={48} className="text-gray-400" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-base font-bold text-gray-600 dark:text-gray-300">Nenhuma categoria encontrada</p>
                        <p className="text-xs text-gray-400">Classifique os custos de manutenção para uma melhor análise financeira.</p>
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
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">{editingId ? 'Editar' : 'Novo'} Tipo de Custo</h2>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Nome (ex: Mão de Obra)</label>
                <input required type="text" value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-bold bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 dark:text-gray-400 mb-2 uppercase tracking-widest">Descrição</label>
                <textarea value={formData.description || ''} onChange={e => setFormData({...formData, description: e.target.value})} className="w-full border-gray-200 dark:border-gray-700 rounded-xl p-3 text-sm font-medium bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500 transition-all" rows={2}></textarea>
              </div>
              <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-900 p-3 rounded-xl border border-gray-200 dark:border-gray-700">
                 <input type="checkbox" id="cat-active" checked={formData.active} onChange={e => setFormData({...formData, active: e.target.checked})} className="w-5 h-5 rounded-md border-gray-300 text-blue-600 focus:ring-blue-500" />
                 <label htmlFor="cat-active" className="text-sm font-bold text-gray-700 dark:text-gray-300 cursor-pointer">Ativo para Lançamentos</label>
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

export default CostCategories;