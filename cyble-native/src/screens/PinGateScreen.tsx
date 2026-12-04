import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Feather } from '@expo/vector-icons';
import { THEME } from '../constants/theme';
import { api } from '../api/client';
import { Storage } from '../db/storage';
import { AuthSession } from '../types';

interface Props {
  onSuccess: (session: AuthSession) => void;
}

export const PinGateScreen: React.FC<Props> = ({ onSuccess }) => {
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleKeyPress = (num: string) => {
    if (pin.length < 8) {
      try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
      setPin(prev => prev + num);
      setErrorMsg('');
    }
  };

  const handleDelete = () => {
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch {}
    setPin(prev => prev.slice(0, -1));
    setErrorMsg('');
  };

  const handleConfirm = async () => {
    if (!pin || loading) {
      if (!pin) setErrorMsg('Digite seu PIN de acesso');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const res = await api.validatePin(pin);
      if (res.ok && res.role) {
        const session: AuthSession = { pin, role: res.role, authenticated: true };
        await Storage.setSession(session);
        try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
        onSuccess(session);
        return;
      }

      // Offline fallback: verificar PINs validados em cache
      const cachedRole = await Storage.getCachedPinRole(pin);
      if (cachedRole) {
        const session: AuthSession = { pin, role: cachedRole, authenticated: true };
        await Storage.setSession(session);
        try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); } catch {}
        onSuccess(session);
        return;
      }

      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error); } catch {}
      setErrorMsg(res.error || 'PIN incorreto');
    } catch {
      setErrorMsg('Falha na autenticação');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        {/* Header igual ao PWA/TWA */}
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <View style={styles.orangeDot} />
            <Text style={styles.title}>Vistoria Cyble</Text>
          </View>
          <Text style={styles.subtitle}>Digite o PIN de acesso.</Text>
        </View>

        {/* Card de PIN igual ao PWA/TWA */}
        <View style={styles.card}>
          <View style={styles.cardLabelRow}>
            <Feather name="lock" size={14} color={THEME.colors.textMuted} />
            <Text style={styles.cardLabel}>PIN</Text>
          </View>

          <View style={styles.pinBox}>
            <Text style={styles.pinDotsText}>
              {pin.length > 0 ? '• '.repeat(pin.length).trim() : '****'}
            </Text>
          </View>

          {errorMsg ? (
            <View style={styles.errorBox}>
              <Feather name="alert-triangle" size={14} color={THEME.colors.danger} />
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={[styles.enterBtn, (!pin || loading) && styles.enterBtnDisabled]}
            activeOpacity={0.85}
            onPress={handleConfirm}
            disabled={!pin || loading}
          >
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={THEME.colors.background} />
                <Text style={styles.enterBtnText}>Verificando...</Text>
              </View>
            ) : (
              <Text style={styles.enterBtnText}>Entrar</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Teclado numérico tátil */}
        <View style={styles.keypad}>
          {[
            ['1', '2', '3'],
            ['4', '5', '6'],
            ['7', '8', '9'],
            ['limpar', '0', 'del'],
          ].map((row, rowIdx) => (
            <View key={rowIdx} style={styles.keypadRow}>
              {row.map(item => {
                if (item === 'del') {
                  return (
                    <TouchableOpacity
                      key={item}
                      style={[styles.key, styles.specialKey]}
                      onPress={handleDelete}
                      disabled={loading || pin.length === 0}
                    >
                      <Feather name="delete" size={22} color={THEME.colors.textSecondary} />
                    </TouchableOpacity>
                  );
                }
                if (item === 'limpar') {
                  return (
                    <TouchableOpacity
                      key={item}
                      style={[styles.key, styles.specialKey]}
                      onPress={() => {
                        setPin('');
                        setErrorMsg('');
                      }}
                      disabled={loading || pin.length === 0}
                    >
                      <Text style={styles.clearText}>Limpar</Text>
                    </TouchableOpacity>
                  );
                }
                return (
                  <TouchableOpacity
                    key={item}
                    style={styles.key}
                    onPress={() => handleKeyPress(item)}
                    disabled={loading}
                  >
                    <Text style={styles.keyText}>{item}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  header: {
    marginTop: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  orangeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: THEME.colors.accent,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: THEME.colors.text,
  },
  subtitle: {
    fontSize: 14,
    color: THEME.colors.textMuted,
    marginLeft: 20,
    marginTop: 4,
  },
  card: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.borderRadius.lg,
    padding: 20,
  },
  cardLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  cardLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: THEME.colors.textMuted,
  },
  pinBox: {
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.borderRadius.md,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinDotsText: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 6,
    color: THEME.colors.text,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: THEME.borderRadius.sm,
    backgroundColor: 'rgba(248, 113, 113, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.3)',
  },
  errorText: {
    color: THEME.colors.danger,
    fontSize: 12,
    flex: 1,
  },
  enterBtn: {
    marginTop: 16,
    backgroundColor: THEME.colors.accent,
    borderRadius: THEME.borderRadius.md,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  enterBtnDisabled: {
    opacity: 0.4,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  enterBtnText: {
    color: THEME.colors.background,
    fontSize: 15,
    fontWeight: '700',
  },
  keypad: {
    gap: 10,
    marginBottom: 8,
  },
  keypadRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 14,
  },
  key: {
    width: 78,
    height: 60,
    borderRadius: THEME.borderRadius.md,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  specialKey: {
    backgroundColor: THEME.colors.surfaceSubtle,
  },
  keyText: {
    fontSize: 24,
    fontWeight: '600',
    color: THEME.colors.text,
  },
  clearText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
});
