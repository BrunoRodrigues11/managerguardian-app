import React, { useState, useEffect, useMemo } from 'react';
import { LayoutDashboard, Users, Wrench, Calendar, ClipboardList, Package, Moon, Sun, FileBarChart, PieChart, DollarSign, CheckSquare, Tags, ShieldCheck, Menu, X, LogOut, UserPlus, Shield, Building2 } from 'lucide-react';
import { DialogProvider } from './context/DialogContext';
import { ApiService } from './services/api'; // Atualizado para a API Real
import { User, ModuleId, Profile, SpecialPermission } from './types';
import { Toaster } from 'sonner';
import Dashboard from './components/Dashboard';
import Companies from './components/Companies';
import Technicians from './components/Technicians';
import EquipmentTypes from './components/EquipmentTypes';
import Visits from './components/Visits';
import MaintenanceList from './components/Maintenance';
import Reports from './components/Reports';
import Analysis from './components/Analysis';
import FinancialDashboard from './components/FinancialDashboard';
import Approvals from './components/Approvals';
import CostCategories from './components/CostCategories';
import Auditory from './components/Auditory';
import UserManagement from './components/UserManagement';
import ProfileManagement from './components/ProfileManagement';
import Units from './components/Units';
import Login from './components/Login';

const AppContent: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeTab, setActiveTab] = useState<ModuleId>('dashboard');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Lógica de Agregação de Permissões de Múltiplos Perfis com proteção para snake_case
  const effectivePermissions = useMemo(() => {
    if (!currentUser || profiles.length === 0) return null;
    
    // Proteção para o array de perfis do usuário (camelCase vs snake_case vs objetos populados)
    const userProfileIds = currentUser.profileIds || (currentUser as any).profile_ids || (currentUser as any).profiles?.map((p: any) => p.id) || [];
    
    const userProfiles = profiles.filter(p => userProfileIds.includes(p.id) && p.active);
    
    const modules: Record<ModuleId, boolean> = {} as any;
    const specials: Record<SpecialPermission, boolean> = {} as any;

    userProfiles.forEach(p => {
        Object.entries(p.permissions || {}).forEach(([mod, val]) => {
            if (val) modules[mod as ModuleId] = true;
        });
        Object.entries(p.specialPermissions || {}).forEach(([spec, val]) => {
            if (val) specials[spec as SpecialPermission] = true;
        });
    });

    return { modules, specials, profileNames: userProfiles.map(p => p.name).join(', ') };
  }, [currentUser, profiles]);

  useEffect(() => {
    const initializeApp = async () => {
      // O getCurrentUser continua síncrono pois lê o token JWT do localStorage
      const user = ApiService.getCurrentUser();
      
      if (user) {
        setCurrentUser(user);
        try {
            // Busca os perfis de forma assíncrona do backend
            const allProfiles = await ApiService.getProfiles();
            const mappedProfiles = allProfiles.map((p: any) => ({
                ...p,
                specialPermissions: p.special_permissions || p.specialPermissions || {}
            }));
            setProfiles(mappedProfiles);
        } catch (error) {
            console.error("Erro ao carregar perfis na inicialização:", error);
        }
      }

      const savedTheme = localStorage.getItem('theme');
      if (savedTheme === 'dark') setIsDarkMode(true);
      else if (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches) setIsDarkMode(true);
    };

    initializeApp();
  }, []);

  const toggleTheme = () => {
    const newMode = !isDarkMode;
    setIsDarkMode(newMode);
    localStorage.setItem('theme', newMode ? 'dark' : 'light');
  };

  const handleLogout = () => {
    ApiService.logout(); // Atualizado para usar o ApiService
    setCurrentUser(null);
    setIsSidebarOpen(false);
  };

  useEffect(() => {
    if (currentUser && effectivePermissions) {
        if (!effectivePermissions.modules[activeTab]) {
            setActiveTab('dashboard');
        }
    }
  }, [activeTab, currentUser, effectivePermissions]);

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <Dashboard isDark={isDarkMode} currentUser={currentUser!} />;
      case 'companies': return <Companies />;
      case 'technicians': return <Technicians />;
      case 'types': return <EquipmentTypes />;
      case 'visits': return <Visits />;
      case 'maintenance': return <MaintenanceList />;
      case 'reports': return <Reports />;
      case 'analysis': return <Analysis />;
      case 'financial': return <FinancialDashboard />;
      case 'approvals': return <Approvals />;
      case 'costCategories': return <CostCategories />;
      case 'auditory': return <Auditory />;
      case 'users': return <UserManagement />;
      case 'profiles': return <ProfileManagement />;
      case 'units': return <Units />;
      default: return <Dashboard isDark={isDarkMode} currentUser={currentUser!} />;
    }
  };

  const getHeaderTitle = () => {
    switch (activeTab) {
      case 'dashboard': return 'Painel de Controle';
      case 'visits': return 'Visitas Técnicas';
      case 'maintenance': return 'Manutenção de Ativos';
      case 'financial': return 'Fluxo Financeiro';
      case 'approvals': return 'Aprovações Pendentes';
      case 'auditory': return 'Auditoria de Custos';
      case 'profiles': return 'Perfis de Acesso';
      case 'users': return 'Gestão de Usuários';
      case 'companies': return 'Empresas Fornecedoras';
      case 'technicians': return 'Equipe Técnica';
      case 'types': return 'Tipos de Equipamento';
      case 'costCategories': return 'Categorias de Custo';
      case 'reports': return 'Relatórios de Gestão';
      case 'analysis': return 'Análise de Performance';
      case 'units': return 'Unidades Fabrís';
      default: return 'Sistema TI Pro';
    }
  };

  if (!currentUser) {
    return <Login onLogin={async (u) => { 
        setCurrentUser(u); 
        try {
            // Ao logar, busca os perfis imediatamente
            const allProfiles = await ApiService.getProfiles();
            const mappedProfiles = allProfiles.map((p: any) => ({
                ...p,
                specialPermissions: p.special_permissions || p.specialPermissions || {}
            }));
            setProfiles(mappedProfiles);
        } catch (error) {
            console.error("Erro ao carregar perfis pós-login:", error);
        }
    }} />;
  }

  const NavItem = ({ id, label, icon: Icon }: { id: ModuleId, label: string, icon: any }) => {
    if (!effectivePermissions?.modules[id]) return null;
    return (
      <button
        onClick={() => { setActiveTab(id); setIsSidebarOpen(false); }}
        className={`w-full flex items-center space-x-3 px-4 py-3 text-sm font-bold transition-all duration-200 rounded-xl
          ${activeTab === id 
            ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30' 
            : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700/50 hover:text-gray-900 dark:hover:text-gray-200'}`}
      >
        <Icon size={18} />
        <span>{label}</span>
      </button>
    );
  };

  return (
    <div className={isDarkMode ? 'dark' : ''}>
      <div className="flex h-screen bg-gray-50 dark:bg-gray-950 transition-colors duration-200 overflow-hidden relative font-sans print:h-auto print:overflow-visible">
        {isSidebarOpen && <div className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-sm" onClick={() => setIsSidebarOpen(false)} />}
        
        <aside className={`fixed inset-y-0 left-0 z-50 w-72 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 flex-shrink-0 flex flex-col transition-transform duration-300 transform lg:translate-x-0 lg:static lg:inset-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} print:hidden`}>
          <div className="p-8 flex items-center justify-between border-b border-gray-50 dark:border-gray-800">
            <div className="flex items-center space-x-3">
              <div className="bg-blue-600 p-2.5 rounded-2xl shadow-xl shadow-blue-500/20"><Wrench className="text-white h-6 w-6" /></div>
              <span className="text-2xl font-black text-gray-900 dark:text-white tracking-tighter">Gestão TI</span>
            </div>
            <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden text-gray-400"><X size={24} /></button>
          </div>
          
          <nav className="flex-1 p-6 space-y-1.5 overflow-y-auto custom-scrollbar">
            <div className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-4 ml-4 text-left">Operação</div>
            <NavItem id="dashboard" label="Dashboard" icon={LayoutDashboard} />
            <NavItem id="visits" label="Visitas Técnicas" icon={Calendar} />
            <NavItem id="maintenance" label="Manutenção" icon={ClipboardList} />

            <div className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mt-8 mb-4 ml-4 text-left">Finanças</div>
            <NavItem id="financial" label="Financeiro" icon={DollarSign} />
            <NavItem id="approvals" label="Aprovações" icon={CheckSquare} />
            <NavItem id="auditory" label="Auditoria" icon={ShieldCheck} />

            <div className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mt-8 mb-4 ml-4 text-left">Análise</div>
            <NavItem id="analysis" label="Estatísticas" icon={PieChart} />
            <NavItem id="reports" label="Relatórios" icon={FileBarChart} />
            
            <div className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mt-8 mb-4 ml-4 text-left">Configuração</div>
            <NavItem id="profiles" label="Perfis de Acesso" icon={Shield} />
            <NavItem id="users" label="Usuários" icon={UserPlus} />
            <NavItem id="companies" label="Empresas" icon={Users} />
            <NavItem id="technicians" label="Técnicos" icon={Users} />
            <NavItem id="types" label="Equipamentos" icon={Package} />
            <NavItem id="units" label="Unidades Fabrís" icon={Building2} />
            <NavItem id="costCategories" label="Tipos de Custo" icon={Tags} />
          </nav>
          
          <div className="p-6 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/20">
            <button onClick={handleLogout} className="w-full flex items-center space-x-3 px-4 py-3 text-sm font-black text-red-600 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-xl transition-all"><LogOut size={18} /><span className="uppercase tracking-widest">Sair</span></button>
          </div>
        </aside>

        <main className="flex-1 flex flex-col overflow-hidden w-full print:overflow-visible print:h-auto print:block">
          <header className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl border-b border-gray-200 dark:border-gray-800 h-20 flex items-center px-6 md:px-10 justify-between shrink-0 z-30 print:hidden">
            <div className="flex items-center space-x-4">
              <button onClick={() => setIsSidebarOpen(true)} className="lg:hidden p-2 rounded-xl text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"><Menu size={24} /></button>
              <h1 className="text-xl md:text-2xl font-black text-gray-900 dark:text-white tracking-tight">{getHeaderTitle()}</h1>
            </div>
            
            <div className="flex items-center space-x-6">
              <button onClick={toggleTheme} className="p-3 rounded-2xl bg-gray-50 dark:bg-gray-800 text-gray-400 hover:text-blue-500 border border-gray-100 dark:border-gray-700 shadow-sm">{isDarkMode ? <Sun size={20} /> : <Moon size={20} />}</button>
              <div className="hidden sm:flex items-center gap-4 bg-gray-50 dark:bg-gray-800 p-1.5 pr-4 rounded-2xl border border-gray-100 dark:border-gray-700">
                <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white font-black">{currentUser.name.charAt(0)}</div>
                <div className="flex flex-col text-left">
                    <span className="text-sm font-black text-gray-900 dark:text-white leading-none">{currentUser.name}</span>
                    <span className="text-[10px] text-gray-500 dark:text-gray-400 font-bold uppercase tracking-widest mt-1 truncate max-w-[150px]">{effectivePermissions?.profileNames || 'Carregando...'}</span>
                </div>
              </div>
            </div>
          </header>

          <div className="flex-1 overflow-auto p-6 md:p-10 bg-gray-50 dark:bg-gray-950 transition-colors duration-200 print:p-0 print:bg-white pb-24 lg:pb-10 print:overflow-visible print:h-auto">
            <div className="w-full h-full mx-auto">{renderContent()}</div>
          </div>
        </main>
      </div>
    </div>
  );
};

const App: React.FC = () => (
  <DialogProvider>
    <Toaster position="top-right" expand={true} richColors />
    <AppContent />
  </DialogProvider>
);

export default App;