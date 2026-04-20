
import { Company, Technician, EquipmentType, Visit, Maintenance, VendorType, MaintenanceStatus, VisitStatus, CostCategory, FinancialRecord, FinancialStatus, User, ModuleId, Profile, SpecialPermission, ManufacturingUnit } from '../types';

const generateId = () => Math.random().toString(36).substring(2, 15);

const STORAGE_KEYS = {
  COMPANIES: 'ti_app_companies',
  TECHNICIANS: 'ti_app_technicians',
  EQUIP_TYPES: 'ti_app_equip_types',
  VISITS: 'ti_app_visits',
  MAINTENANCE: 'ti_app_maintenance',
  COST_CATEGORIES: 'ti_app_cost_categories',
  FINANCIAL_RECORDS: 'ti_app_financial_records',
  AUTH_USER: 'ti_app_auth_user',
  USERS: 'ti_app_users_list',
  PROFILES: 'ti_app_profiles_list',
  UNITS: 'ti_app_units',
};

const seedData = () => {
  if (!localStorage.getItem(STORAGE_KEYS.PROFILES)) {
    const adminProfile: Profile = {
      id: 'prof-admin',
      name: 'Administrador Full',
      description: 'Acesso total a todos os módulos e exclusão de registros.',
      active: true,
      permissions: {
        dashboard: true, companies: true, technicians: true, types: true, visits: true, 
        maintenance: true, reports: true, analysis: true, financial: true, approvals: true, 
        costCategories: true, auditory: true, users: true, profiles: true, units: true
      },
      specialPermissions: {
        delete_records: true, approve_costs: true, audit_records: true, export_data: true
      }
    };
    const operatorProfile: Profile = {
      id: 'prof-operator',
      name: 'Operador de Campo',
      description: 'Focado em visitas e manutenções, sem acesso financeiro ou exclusão.',
      active: true,
      permissions: {
        dashboard: true, companies: true, technicians: true, types: true, visits: true, 
        maintenance: true, reports: true, analysis: false, financial: false, approvals: false, 
        costCategories: false, auditory: false, users: false, profiles: false, units: true
      },
      specialPermissions: {
        delete_records: false, approve_costs: false, audit_records: false, export_data: true
      }
    };
    localStorage.setItem(STORAGE_KEYS.PROFILES, JSON.stringify([adminProfile, operatorProfile]));
  }

  if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
    const masterAdmin: User = {
      id: 'admin-master',
      name: 'Supervisor de TI',
      email: 'admin@ti.com',
      password: 'admin',
      role: 'admin',
      profileIds: ['prof-admin'], // Alterado para array
      active: true
    };
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify([masterAdmin]));
  }
};

seedData();

const getItems = <T>(key: string): T[] => {
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : [];
};

const saveItems = <T>(key: string, items: T[]) => {
  localStorage.setItem(key, JSON.stringify(items));
};

export const StorageService = {
  getCurrentUser: (): User | null => {
    const data = localStorage.getItem(STORAGE_KEYS.AUTH_USER);
    if (!data) return null;
    const users = JSON.parse(data);
    return users.length > 0 ? users[0] : null;
  },
  login: (user: User) => saveItems(STORAGE_KEYS.AUTH_USER, [user]),
  logout: () => localStorage.removeItem(STORAGE_KEYS.AUTH_USER),

  getProfiles: () => getItems<Profile>(STORAGE_KEYS.PROFILES),
  saveProfile: (profile: Profile) => {
    const profiles = getItems<Profile>(STORAGE_KEYS.PROFILES);
    const index = profiles.findIndex(p => p.id === profile.id);
    if (index >= 0) profiles[index] = profile;
    else profiles.push({ ...profile, id: profile.id || generateId() });
    saveItems(STORAGE_KEYS.PROFILES, profiles);
  },
  deleteProfile: (id: string) => saveItems(STORAGE_KEYS.PROFILES, getItems<Profile>(STORAGE_KEYS.PROFILES).filter(p => p.id !== id)),

  getUsers: () => getItems<User>(STORAGE_KEYS.USERS),
  saveUser: (user: User) => {
    const users = getItems<User>(STORAGE_KEYS.USERS);
    const index = users.findIndex(u => u.id === user.id);
    if (index >= 0) users[index] = user;
    else users.push({ ...user, id: user.id || generateId() });
    saveItems(STORAGE_KEYS.USERS, users);
  },
  deleteUser: (id: string) => saveItems(STORAGE_KEYS.USERS, getItems<User>(STORAGE_KEYS.USERS).filter(u => u.id !== id)),

  getCompanies: () => getItems<Company>(STORAGE_KEYS.COMPANIES),
  saveCompany: (item: Company) => {
    const items = getItems<Company>(STORAGE_KEYS.COMPANIES);
    const index = items.findIndex(i => i.id === item.id);
    if (index >= 0) items[index] = item;
    else items.push({ ...item, id: generateId() });
    saveItems(STORAGE_KEYS.COMPANIES, items);
  },
  deleteCompany: (id: string) => saveItems(STORAGE_KEYS.COMPANIES, getItems<Company>(STORAGE_KEYS.COMPANIES).filter(i => i.id !== id)),

  getTechnicians: () => getItems<Technician>(STORAGE_KEYS.TECHNICIANS),
  saveTechnician: (item: Technician) => {
    const items = getItems<Technician>(STORAGE_KEYS.TECHNICIANS);
    const index = items.findIndex(i => i.id === item.id);
    if (index >= 0) items[index] = item;
    else items.push({ ...item, id: generateId() });
    saveItems(STORAGE_KEYS.TECHNICIANS, items);
  },
  deleteTechnician: (id: string) => saveItems(STORAGE_KEYS.TECHNICIANS, getItems<Technician>(STORAGE_KEYS.TECHNICIANS).filter(i => i.id !== id)),

  getEquipmentTypes: () => getItems<EquipmentType>(STORAGE_KEYS.EQUIP_TYPES),
  saveEquipmentType: (item: EquipmentType) => {
    const items = getItems<EquipmentType>(STORAGE_KEYS.EQUIP_TYPES);
    const index = items.findIndex(i => i.id === item.id);
    if (index >= 0) items[index] = item;
    else items.push({ ...item, id: generateId() });
    saveItems(STORAGE_KEYS.EQUIP_TYPES, items);
  },
  deleteEquipmentType: (id: string) => saveItems(STORAGE_KEYS.EQUIP_TYPES, getItems<EquipmentType>(STORAGE_KEYS.EQUIP_TYPES).filter(i => i.id !== id)),

  getManufacturingUnits: () => getItems<ManufacturingUnit>(STORAGE_KEYS.UNITS),
  saveManufacturingUnit: (item: ManufacturingUnit) => {
    const items = getItems<ManufacturingUnit>(STORAGE_KEYS.UNITS);
    const index = items.findIndex(i => i.id === item.id);
    if (index >= 0) items[index] = item;
    else items.push({ ...item, id: generateId() });
    saveItems(STORAGE_KEYS.UNITS, items);
  },
  deleteManufacturingUnit: (id: string) => saveItems(STORAGE_KEYS.UNITS, getItems<ManufacturingUnit>(STORAGE_KEYS.UNITS).filter(i => i.id !== id)),

  getVisits: () => getItems<Visit>(STORAGE_KEYS.VISITS),
  saveVisit: (item: Visit) => {
    const items = getItems<Visit>(STORAGE_KEYS.VISITS);
    const index = items.findIndex(i => i.id === item.id);
    if (index >= 0) items[index] = item;
    else items.push({ ...item, id: generateId() });
    saveItems(STORAGE_KEYS.VISITS, items);
  },
  deleteVisit: (id: string) => saveItems(STORAGE_KEYS.VISITS, getItems<Visit>(STORAGE_KEYS.VISITS).filter(i => i.id !== id)),
  addVisitLog: (visitId: string, message: string, user: string) => {
    const items = getItems<Visit>(STORAGE_KEYS.VISITS);
    const visit = items.find(v => v.id === visitId);
    if (visit) {
        if(!visit.logs) visit.logs = [];
        visit.logs.push({ id: generateId(), date: new Date().toISOString(), message, user });
        saveItems(STORAGE_KEYS.VISITS, items);
    }
  },

  getMaintenances: () => getItems<Maintenance>(STORAGE_KEYS.MAINTENANCE),
  saveMaintenance: (item: Maintenance) => {
    const items = getItems<Maintenance>(STORAGE_KEYS.MAINTENANCE);
    const index = items.findIndex(i => i.id === item.id);
    if (index >= 0) items[index] = item;
    else items.push({ ...item, id: generateId() });
    saveItems(STORAGE_KEYS.MAINTENANCE, items);
  },
  deleteMaintenance: (id: string) => saveItems(STORAGE_KEYS.MAINTENANCE, getItems<Maintenance>(STORAGE_KEYS.MAINTENANCE).filter(i => i.id !== id)),

  getCostCategories: () => getItems<CostCategory>(STORAGE_KEYS.COST_CATEGORIES),
  saveCostCategory: (item: CostCategory) => {
    const items = getItems<CostCategory>(STORAGE_KEYS.COST_CATEGORIES);
    const index = items.findIndex(i => i.id === item.id);
    if (index >= 0) items[index] = item;
    else items.push({ ...item, id: generateId() });
    saveItems(STORAGE_KEYS.COST_CATEGORIES, items);
  },
  deleteCostCategory: (id: string) => saveItems(STORAGE_KEYS.COST_CATEGORIES, getItems<CostCategory>(STORAGE_KEYS.COST_CATEGORIES).filter(i => i.id !== id)),

  getFinancialRecords: () => getItems<FinancialRecord>(STORAGE_KEYS.FINANCIAL_RECORDS),
  saveFinancialRecord: (item: FinancialRecord) => {
    const items = getItems<FinancialRecord>(STORAGE_KEYS.FINANCIAL_RECORDS);
    const index = items.findIndex(i => i.id === item.id);
    if (index >= 0) items[index] = item;
    else items.push({ ...item, id: generateId() });
    saveItems(STORAGE_KEYS.FINANCIAL_RECORDS, items);
  },
  deleteFinancialRecord: (id: string) => saveItems(STORAGE_KEYS.FINANCIAL_RECORDS, getItems<FinancialRecord>(STORAGE_KEYS.FINANCIAL_RECORDS).filter(i => i.id !== id)),
  
  generateId
};
