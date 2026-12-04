import AsyncStorage from '@react-native-async-storage/async-storage';
import { FotoLocal, AuthSession, BuildingConfig } from '../types';

const KEYS = {
  SESSION: '@cyble_auth_session',
  VALIDATED_PINS: '@cyble_validated_pins',
  FOTOS: '@cyble_fotos_locais',
  CONCLUIDOS: '@cyble_concluidos_locais',
  BUILDING_CONFIG: '@cyble_building_config',
};

export const DEFAULT_BUILDING_CONFIG: BuildingConfig = {
  torres: ['Torre A', 'Torre B', 'Torre C', 'Torre D', 'Torre E', 'Torre F', 'Torre G', 'Torre H'],
  andares: 16,
  aptosPorAndar: 8,
};

export const Storage = {
  // --- Auth Session ---
  async getSession(): Promise<AuthSession | null> {
    try {
      const data = await AsyncStorage.getItem(KEYS.SESSION);
      if (!data) return null;
      const parsed = JSON.parse(data);
      if (parsed && typeof parsed.pin === 'string' && parsed.authenticated) {
        return parsed as AuthSession;
      }
      return null;
    } catch {
      return null;
    }
  },

  async setSession(session: AuthSession): Promise<void> {
    try {
      await AsyncStorage.setItem(KEYS.SESSION, JSON.stringify(session));
      const cachedRaw = await AsyncStorage.getItem(KEYS.VALIDATED_PINS);
      const cached = cachedRaw ? JSON.parse(cachedRaw) : {};
      cached[session.pin] = session.role;
      await AsyncStorage.setItem(KEYS.VALIDATED_PINS, JSON.stringify(cached));
    } catch (err) {
      console.error('Failed to set session', err);
    }
  },

  async getCachedPinRole(pin: string): Promise<'admin' | 'viewer' | null> {
    try {
      const cachedRaw = await AsyncStorage.getItem(KEYS.VALIDATED_PINS);
      if (!cachedRaw) return null;
      const cached = JSON.parse(cachedRaw);
      const role = cached?.[pin];
      return role === 'admin' || role === 'viewer' ? role : null;
    } catch {
      return null;
    }
  },

  async clearSession(): Promise<void> {
    try {
      await AsyncStorage.removeItem(KEYS.SESSION);
    } catch (err) {
      console.error('Failed to clear session', err);
    }
  },

  // --- Fotos Locais ---
  async getFotos(): Promise<FotoLocal[]> {
    try {
      const data = await AsyncStorage.getItem(KEYS.FOTOS);
      const parsed = data ? JSON.parse(data) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  async saveFoto(foto: FotoLocal): Promise<void> {
    try {
      const fotos = await Storage.getFotos();
      const existingIdx = fotos.findIndex(f => f.id === foto.id);
      if (existingIdx >= 0) {
        fotos[existingIdx] = foto;
      } else {
        fotos.unshift(foto);
      }
      await AsyncStorage.setItem(KEYS.FOTOS, JSON.stringify(fotos));
    } catch (err) {
      console.error('Failed to save foto', err);
    }
  },

  async updateFotoStatus(id: string, status: FotoLocal['status'], cloudUrl?: string, erro?: string): Promise<void> {
    try {
      const fotos = await Storage.getFotos();
      const item = fotos.find(f => f.id === id);
      if (item) {
        item.status = status;
        if (cloudUrl) item.cloudUrl = cloudUrl;
        if (erro) item.erro = erro;
        await AsyncStorage.setItem(KEYS.FOTOS, JSON.stringify(fotos));
      }
    } catch (err) {
      console.error('Failed to update foto status', err);
    }
  },

  // --- Concluidos ---
  async getConcluidos(): Promise<Record<string, string[]>> {
    try {
      const data = await AsyncStorage.getItem(KEYS.CONCLUIDOS);
      const parsed = data ? JSON.parse(data) : {};
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  },

  async setConcluidos(concluidos: Record<string, string[]>): Promise<void> {
    try {
      await AsyncStorage.setItem(KEYS.CONCLUIDOS, JSON.stringify(concluidos));
    } catch (err) {
      console.error('Failed to set concluidos', err);
    }
  },

  async addConcluido(bloco: string, apartamento: string): Promise<void> {
    try {
      const concluidos = await Storage.getConcluidos();
      if (!Array.isArray(concluidos[bloco])) concluidos[bloco] = [];
      if (!concluidos[bloco].includes(apartamento)) {
        concluidos[bloco].push(apartamento);
        await Storage.setConcluidos(concluidos);
      }
    } catch (err) {
      console.error('Failed to add concluido', err);
    }
  },

  async removeConcluido(bloco: string, apartamento: string): Promise<void> {
    try {
      const concluidos = await Storage.getConcluidos();
      if (Array.isArray(concluidos[bloco])) {
        concluidos[bloco] = concluidos[bloco].filter(a => a !== apartamento);
        await Storage.setConcluidos(concluidos);
      }
    } catch (err) {
      console.error('Failed to remove concluido', err);
    }
  },

  // --- Building Config ---
  async getBuildingConfig(): Promise<BuildingConfig> {
    try {
      const data = await AsyncStorage.getItem(KEYS.BUILDING_CONFIG);
      if (data) {
        const parsed = JSON.parse(data);
        if (parsed && Array.isArray(parsed.torres) && parsed.torres.length > 0) {
          return parsed as BuildingConfig;
        }
      }
    } catch {}

    return DEFAULT_BUILDING_CONFIG;
  },

  async setBuildingConfig(config: BuildingConfig): Promise<void> {
    try {
      if (config && Array.isArray(config.torres) && config.torres.length > 0) {
        await AsyncStorage.setItem(KEYS.BUILDING_CONFIG, JSON.stringify(config));
      }
    } catch (err) {
      console.error('Failed to set building config', err);
    }
  },
};
