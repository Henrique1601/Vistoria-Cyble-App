import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { THEME, API_BASE_URL } from '../constants/theme';
import { AuthSession } from '../types';
import { api } from '../api/client';
import { Storage } from '../db/storage';
import { syncQueue } from '../db/syncQueue';

interface Props {
  session: AuthSession;
  pendingCount: number;
  onLogout: () => void;
  onRefreshData: () => void;
}

export const ConfigScreen: React.FC<Props> = ({
  session,
  pendingCount,
  onLogout,
  onRefreshData,
}) => {
  const [testing, setTesting] = useState(false);
  const [apiStatus, setApiStatus] = useState<'idle' | 'ok' | 'erro'>('idle');

  const handleTestConnection = async () => {
    setTesting(true);
    const res = await api.validatePin(session.pin);
    setApiStatus(res.ok ? 'ok' : 'erro');
    setTesting(false);
  };

  const handleSyncConfig = async () => {
    setTesting(true);
    const cfg = await api.fetchBuildingConfig(session.pin);
    if (cfg) {
      await Storage.setBuildingConfig(cfg);
      onRefreshData();
      Alert.alert('Sincronizado', `Configuração de ${cfg.torres.length} torres atualizada.`);
    } else {
      Alert.alert('Aviso', 'Usando configuração local padrão (sem resposta do servidor).');
    }
    setTesting(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.orangeDot} />
          <Text style={styles.headerTitle}>Configurações</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Perfil */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>ACESSO ATUAL</Text>
          <View style={styles.rowBetween}>
            <View style={styles.rowGap}>
              <Feather name="shield" size={18} color={THEME.colors.accent} />
              <Text style={styles.rowTitle}>
                {session.role === 'admin' ? 'Administrador (Edição Total)' : 'Visualizador (Somente Leitura)'}
              </Text>
            </View>
            <View style={[styles.pill, session.role === 'admin' ? styles.pillAdmin : styles.pillViewer]}>
              <Text style={styles.pillText}>{session.role.toUpperCase()}</Text>
            </View>
          </View>
        </View>

        {/* Servidor & Conexão */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>SERVIDOR & SINCRONIZAÇÃO</Text>
          <Text style={styles.urlText}>{API_BASE_URL}</Text>

          <View style={styles.statusLine}>
            <View
              style={[
                styles.statusDot,
                apiStatus === 'ok'
                  ? { backgroundColor: THEME.colors.success }
                  : apiStatus === 'erro'
                  ? { backgroundColor: THEME.colors.danger }
                  : { backgroundColor: THEME.colors.textMuted },
              ]}
            />
            <Text style={styles.statusText}>
              {apiStatus === 'ok'
                ? 'Conectado à Vercel + Neon'
                : apiStatus === 'erro'
                ? 'Sem conexão ou PIN inválido'
                : 'Toque abaixo para testar conexão'}
            </Text>
          </View>

          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.secondaryBtn} onPress={handleTestConnection} disabled={testing}>
              {testing ? (
                <ActivityIndicator size="small" color={THEME.colors.text} />
              ) : (
                <>
                  <Feather name="wifi" size={16} color={THEME.colors.text} />
                  <Text style={styles.secondaryBtnText}>Testar API</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryBtn} onPress={handleSyncConfig} disabled={testing}>
              <Feather name="download-cloud" size={16} color={THEME.colors.accent} />
              <Text style={styles.secondaryBtnText}>Atualizar Torres</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Fila Offline */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>FILA OFFLINE</Text>
          <Text style={styles.rowTitle}>
            {pendingCount > 0 ? `${pendingCount} fotos aguardando envio` : 'Nenhuma foto pendente'}
          </Text>
          {pendingCount > 0 && session.role === 'admin' && (
            <TouchableOpacity
              style={[styles.primaryBtn, { marginTop: 12 }]}
              onPress={() => syncQueue.startSync()}
            >
              <Feather name="upload-cloud" size={16} color={THEME.colors.background} />
              <Text style={styles.primaryBtnText}>Sincronizar Agora</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Sair */}
        <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
          <Feather name="log-out" size={18} color={THEME.colors.danger} />
          <Text style={styles.logoutText}>Sair / Trocar PIN</Text>
        </TouchableOpacity>

        <Text style={styles.versionText}>Vistoria Cyble Nativo v1.1.0 • com.cyble.nativeapp</Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  orangeDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: THEME.colors.accent,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: THEME.colors.text,
  },
  content: {
    padding: 16,
    gap: 14,
  },
  card: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.borderRadius.lg,
    padding: 16,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: THEME.colors.textMuted,
    marginBottom: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.colors.text,
    flexShrink: 1,
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pillAdmin: {
    backgroundColor: 'rgba(232, 130, 58, 0.15)',
  },
  pillViewer: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
  },
  pillText: {
    fontSize: 10,
    fontWeight: '700',
    color: THEME.colors.text,
  },
  urlText: {
    fontSize: 13,
    color: THEME.colors.textSecondary,
    marginBottom: 10,
  },
  statusLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 13,
    color: THEME.colors.textSecondary,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.borderRadius.md,
    paddingVertical: 11,
  },
  secondaryBtnText: {
    color: THEME.colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.colors.accent,
    borderRadius: THEME.borderRadius.md,
    paddingVertical: 12,
  },
  primaryBtnText: {
    color: THEME.colors.background,
    fontSize: 14,
    fontWeight: '700',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(248, 113, 113, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.3)',
    borderRadius: THEME.borderRadius.md,
    paddingVertical: 14,
    marginTop: 4,
  },
  logoutText: {
    color: THEME.colors.danger,
    fontSize: 14,
    fontWeight: '700',
  },
  versionText: {
    textAlign: 'center',
    fontSize: 11,
    color: THEME.colors.textMuted,
    marginTop: 8,
  },
});
