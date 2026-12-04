import { API_BASE_URL } from '../constants/theme';
import { FotoLocal, FotoNuvem, BuildingConfig, TowerStats } from '../types';

export class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  async validatePin(pin: string): Promise<{ ok: boolean; role?: 'admin' | 'viewer'; error?: string }> {
    try {
      const resp = await fetch(`${this.baseUrl}/api/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-app-pin': pin,
        },
        body: JSON.stringify({}),
      });

      if (!resp.ok) {
        return { ok: false, error: 'PIN incorreto' };
      }

      const data = await resp.json();
      if (!data?.ok) {
        return { ok: false, error: 'PIN incorreto' };
      }
      return { ok: true, role: data.role === 'admin' ? 'admin' : 'viewer' };
    } catch (err: any) {
      return { ok: false, error: 'Sem conexão para validar agora' };
    }
  }

  async fetchStatus(pin: string): Promise<Record<string, TowerStats>> {
    try {
      const resp = await fetch(`${this.baseUrl}/api/status`, {
        method: 'GET',
        headers: { 'x-app-pin': pin },
      });
      if (!resp.ok) return {};
      const data = await resp.json();
      return data?.status && typeof data.status === 'object' ? data.status : {};
    } catch {
      return {};
    }
  }

  async fetchConcluidos(pin: string): Promise<Record<string, string[]>> {
    try {
      const resp = await fetch(`${this.baseUrl}/api/concluidos`, {
        method: 'GET',
        headers: { 'x-app-pin': pin },
      });
      if (!resp.ok) return {};
      const data = await resp.json();
      return data && typeof data === 'object' && !Array.isArray(data) && !data.error ? data : {};
    } catch {
      return {};
    }
  }

  async fetchBuildingConfig(pin: string): Promise<BuildingConfig | null> {
    try {
      const resp = await fetch(`${this.baseUrl}/api/building-config`, {
        method: 'GET',
        headers: { 'x-app-pin': pin },
      });
      if (!resp.ok) return null;
      const data = await resp.json();

      // O endpoint retorna { buildings: [{ id, nome, config: { "Torre A": [...] } }] }
      if (data && Array.isArray(data.buildings) && data.buildings.length > 0) {
        const rawConfig = data.buildings[0]?.config;
        if (rawConfig && typeof rawConfig === 'object' && !Array.isArray(rawConfig)) {
          // Caso já venha no formato { torres, andares, aptosPorAndar }
          if (Array.isArray(rawConfig.torres) && rawConfig.torres.length > 0) {
            return rawConfig as BuildingConfig;
          }
          // Caso venha no formato mapa { "Torre A": ["0031", ...], ... }
          const keys = Object.keys(rawConfig).filter(k => Array.isArray(rawConfig[k]));
          if (keys.length > 0) {
            return {
              torres: keys,
              andares: 16,
              aptosPorAndar: 8,
              lista: rawConfig as Record<string, string[]>,
            };
          }
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  async fetchFotos(pin: string): Promise<FotoNuvem[]> {
    try {
      const resp = await fetch(`${this.baseUrl}/api/fotos`, {
        method: 'GET',
        headers: { 'x-app-pin': pin },
      });
      if (!resp.ok) return [];
      const data = await resp.json();
      return Array.isArray(data?.fotos) ? data.fotos : [];
    } catch {
      return [];
    }
  }

  async uploadFoto(foto: FotoLocal, pin: string): Promise<{ ok: boolean; url?: string; error?: string }> {
    try {
      const formData = new FormData();

      const filename = `${foto.categoria}-${foto.timestamp}.jpg`;
      formData.append('file', {
        uri: foto.uri,
        name: filename,
        type: 'image/jpeg',
      } as any);

      formData.append('bloco', foto.bloco);
      formData.append('apartamento', foto.apartamento);
      formData.append('categoria', foto.categoria);
      formData.append('timestamp', String(foto.timestamp));
      formData.append('provedor_nuvem', 'blob');

      const resp = await fetch(`${this.baseUrl}/api/upload`, {
        method: 'POST',
        headers: {
          'x-app-pin': pin,
        },
        body: formData,
      });

      if (!resp.ok) {
        const errText = await resp.text();
        return { ok: false, error: `Upload falhou (${resp.status}): ${errText}` };
      }

      const resData = await resp.json();
      return { ok: true, url: resData.url };
    } catch (err: any) {
      return { ok: false, error: err.message || 'Erro de rede no upload' };
    }
  }

  async marcarConcluido(bloco: string, apartamento: string, pin: string): Promise<boolean> {
    try {
      const resp = await fetch(`${this.baseUrl}/api/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-app-pin': pin,
        },
        body: JSON.stringify({ bloco, apartamento, concluido: true }),
      });
      return resp.ok;
    } catch {
      return false;
    }
  }

  async desmarcarConcluido(bloco: string, apartamento: string, pin: string): Promise<boolean> {
    try {
      const resp = await fetch(`${this.baseUrl}/api/status`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'x-app-pin': pin,
        },
        body: JSON.stringify({ bloco, apartamento }),
      });
      return resp.ok;
    } catch {
      return false;
    }
  }
}

export const api = new ApiClient();
