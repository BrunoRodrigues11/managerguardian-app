import axios from 'axios';
import { 
  Company, Technician, EquipmentType, Visit, Maintenance, 
  CostCategory, FinancialRecord, User, Profile, ManufacturingUnit 
} from '../types';

// ==========================================
// 1. Configuração do Cliente HTTP (Axios)
// ==========================================

// Substitua esta URL pela URL base da sua API em produção (ou via variável de ambiente)
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
const STORAGE_KEY_AUTH = 'ti_app_auth_token';
const STORAGE_KEY_USER = 'ti_app_auth_user';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor: Injeta o Token JWT em todas as requisições
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(STORAGE_KEY_AUTH);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => Promise.reject(error));

// Interceptor: Captura erros globais (ex: Token expirado)
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Se a API retornar 401 Não Autorizado, limpamos os dados e forçamos o logout
      localStorage.removeItem(STORAGE_KEY_AUTH);
      localStorage.removeItem(STORAGE_KEY_USER);
      window.dispatchEvent(new Event('auth:unauthorized')); // Dispara evento para a UI reagir (ex: redirecionar pro login)
    }
    return Promise.reject(error);
  }
);


// ==========================================
// 2. Serviço de Chamadas à API (Substitui o StorageService)
// ==========================================
// Nota: Todas as funções agora retornam Promises (são assíncronas).
// Você precisará usar await ou .then() onde chamá-las nos componentes React/Vue.

export const ApiService = {
  // --- Autenticação ---
  getCurrentUser: (): User | null => {
    // Retorna os dados cacheados do usuário logado
    const data = localStorage.getItem(STORAGE_KEY_USER);
    return data ? JSON.parse(data) : null;
  },
  
  login: async (email: string, password: string): Promise<User> => {
    const response = await apiClient.post('/users/login', { email, password });
    const { user, token } = response.data;
    
    // Salva o token para o Axios usar e os dados do usuário para a UI usar
    localStorage.setItem(STORAGE_KEY_AUTH, token);
    localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
    return user;
  },
  
  logout: () => {
    localStorage.removeItem(STORAGE_KEY_AUTH);
    localStorage.removeItem(STORAGE_KEY_USER);
  },

  forgotPassword: async (email: string): Promise<any> => {
    const response = await apiClient.post('/users/forgot-password', { email });
    return response.data;
  },
  resetPassword: async (email: string, code: string, newPassword: string): Promise<any> => {
    const response = await apiClient.post('/users/reset-password', { email, code, newPassword });
    return response.data;
  },

  // --- Perfis (Profiles) ---
  getProfiles: async (): Promise<Profile[]> => {
    const response = await apiClient.get('/profiles');
    return response.data;
  },
  saveProfile: async (profile: Partial<Profile>): Promise<Profile> => {
    if (profile.id) {
      const response = await apiClient.put(`/profiles/${profile.id}`, profile);
      return response.data;
    }
    const response = await apiClient.post('/profiles', profile);
    return response.data;
  },
  deleteProfile: async (id: string): Promise<void> => {
    await apiClient.delete(`/profiles/${id}`);
  },

  // --- Usuários (Users) ---
  getUsers: async (): Promise<User[]> => {
    const response = await apiClient.get('/users');
    return response.data;
  },
  saveUser: async (user: Partial<User>): Promise<User> => {
    if (user.id) {
      const response = await apiClient.put(`/users/${user.id}`, user);
      return response.data;
    }
    const response = await apiClient.post('/users', user);
    return response.data;
  },
  deleteUser: async (id: string): Promise<void> => {
    await apiClient.delete(`/users/${id}`);
  },

  // --- Empresas/Fornecedores (Companies) ---
  getCompanies: async (): Promise<Company[]> => {
    const response = await apiClient.get('/companies');
    return response.data;
  },
  saveCompany: async (item: Partial<Company>): Promise<Company> => {
    if (item.id) {
      const response = await apiClient.put(`/companies/${item.id}`, item);
      return response.data;
    }
    const response = await apiClient.post('/companies', item);
    return response.data;
  },
  deleteCompany: async (id: string): Promise<void> => {
    await apiClient.delete(`/companies/${id}`);
  },

  // --- Técnicos (Technicians) ---
  getTechnicians: async (): Promise<Technician[]> => {
    const response = await apiClient.get('/technicians');
    return response.data;
  },
  saveTechnician: async (item: Partial<Technician>): Promise<Technician> => {
    if (item.id) {
      const response = await apiClient.put(`/technicians/${item.id}`, item);
      return response.data;
    }
    const response = await apiClient.post('/technicians', item);
    return response.data;
  },
  deleteTechnician: async (id: string): Promise<void> => {
    await apiClient.delete(`/technicians/${id}`);
  },

  // --- Tipos de Equipamento (EquipmentTypes) ---
  getEquipmentTypes: async (): Promise<EquipmentType[]> => {
    const response = await apiClient.get('/equipmentTypes');
    return response.data;
  },
  saveEquipmentType: async (item: Partial<EquipmentType>): Promise<EquipmentType> => {
    if (item.id) {
      const response = await apiClient.put(`/equipmentTypes/${item.id}`, item);
      return response.data;
    }
    const response = await apiClient.post('/equipmentTypes', item);
    return response.data;
  },
  deleteEquipmentType: async (id: string): Promise<void> => {
    await apiClient.delete(`/equipmentTypes/${id}`);
  },

  // --- Unidades Fabris (ManufacturingUnits) ---
  getManufacturingUnits: async (): Promise<ManufacturingUnit[]> => {
    const response = await apiClient.get('/manufacturingUnits');
    return response.data;
  },
  saveManufacturingUnit: async (item: Partial<ManufacturingUnit>): Promise<ManufacturingUnit> => {
    if (item.id) {
      const response = await apiClient.put(`/manufacturingUnits/${item.id}`, item);
      return response.data;
    }
    const response = await apiClient.post('/manufacturingUnits', item);
    return response.data;
  },
  deleteManufacturingUnit: async (id: string): Promise<void> => {
    await apiClient.delete(`/manufacturingUnits/${id}`);
  },

  // --- Visitas (Visits) ---
  getVisits: async (): Promise<Visit[]> => {
    const response = await apiClient.get('/visits');
    return response.data;
  },
  saveVisit: async (item: Partial<Visit>): Promise<Visit> => {
    if (item.id) {
      const response = await apiClient.put(`/visits/${item.id}`, item);
      return response.data;
    }
    const response = await apiClient.post('/visits', item);
    return response.data;
  },
  deleteVisit: async (id: string): Promise<void> => {
    await apiClient.delete(`/visits/${id}`);
  },
  addVisitLog: async (visitId: string, message: string, userName: string): Promise<void> => {
    // Agora o log é uma tabela separada no banco (visit_logs)
    await apiClient.post('/visitLogs', { visit_id: visitId, message, user_name: userName });
  },

  // --- Manutenções (Maintenances) ---
  getMaintenances: async (): Promise<Maintenance[]> => {
    const response = await apiClient.get('/maintenances');
    return response.data;
  },
  saveMaintenance: async (item: Partial<Maintenance>): Promise<Maintenance> => {
    if (item.id) {
      const response = await apiClient.put(`/maintenances/${item.id}`, item);
      return response.data;
    }
    const response = await apiClient.post('/maintenances', item);
    return response.data;
  },
  deleteMaintenance: async (id: string): Promise<void> => {
    // Se você implementou o DELETE no controller de manutenções
    await apiClient.delete(`/maintenances/${id}`); 
  },

  // --- Categorias de Custo (CostCategories) ---
  getCostCategories: async (): Promise<CostCategory[]> => {
    const response = await apiClient.get('/costCategories');
    return response.data;
  },
  saveCostCategory: async (item: Partial<CostCategory>): Promise<CostCategory> => {
    if (item.id) {
      const response = await apiClient.put(`/costCategories/${item.id}`, item);
      return response.data;
    }
    const response = await apiClient.post('/costCategories', item);
    return response.data;
  },
  deleteCostCategory: async (id: string): Promise<void> => {
    await apiClient.delete(`/costCategories/${id}`);
  },

  // --- Registros Financeiros / Custos de Manutenção ---
  // Nota: O nome antigo era "FinancialRecords", mas no nosso backend chamamos de "MaintenanceCosts"
  getFinancialRecords: async (): Promise<FinancialRecord[]> => {
    const response = await apiClient.get('/maintenanceCosts');
    return response.data;
  },
  saveFinancialRecord: async (item: Partial<FinancialRecord>): Promise<FinancialRecord> => {
    if (item.id) {
      const response = await apiClient.put(`/maintenanceCosts/${item.id}`, item);
      return response.data;
    }
    const response = await apiClient.post('/maintenanceCosts', item);
    return response.data;
  },
  deleteFinancialRecord: async (id: string): Promise<void> => {
    await apiClient.delete(`/maintenanceCosts/${id}`);
  }
};