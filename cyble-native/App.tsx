import React, { useState, useEffect, Component, ErrorInfo, ReactNode } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { THEME } from './src/constants/theme';
import { Storage } from './src/db/storage';
import { syncQueue } from './src/db/syncQueue';
import { AuthSession } from './src/types';
import { BottomNav, NavTab } from './src/components/BottomNav';
import { PinGateScreen } from './src/screens/PinGateScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { CapturaScreen } from './src/screens/CapturaScreen';
import { SyncQueueScreen } from './src/screens/SyncQueueScreen';
import { GaleriaScreen } from './src/screens/GaleriaScreen';
import { ConfigScreen } from './src/screens/ConfigScreen';

// Mantém splash até o app estar pronto, ignorando erro se já oculto
SplashScreen.preventAutoHideAsync().catch(() => {});

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; errorMsg: string }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMsg: error?.message || 'Erro desconhecido na interface' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Ops! Erro ao carregar tela</Text>
          <Text style={styles.errorText}>{this.state.errorMsg}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => this.setState({ hasError: false, errorMsg: '' })}
          >
            <Text style={styles.retryBtnText}>Tentar Novamente</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('inicio');
  const [inCaptura, setInCaptura] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);
  const [selectedTarget, setSelectedTarget] = useState<{ bloco: string; apto: string }>({
    bloco: 'Torre A',
    apto: '0031',
  });

  useEffect(() => {
    let mounted = true;
    const fallbackTimer = setTimeout(() => {
      if (mounted) {
        setLoading(false);
        SplashScreen.hideAsync().catch(() => {});
      }
    }, 1500);

    (async () => {
      try {
        const [cached, pending] = await Promise.all([
          Storage.getSession(),
          syncQueue.getPendingCount(),
        ]);
        if (mounted) {
          setPendingCount(pending);
          if (cached && cached.authenticated) {
            setSession(cached);
          }
        }
      } catch (err) {
        console.warn('Failed to restore session', err);
      } finally {
        clearTimeout(fallbackTimer);
        if (mounted) {
          setLoading(false);
          SplashScreen.hideAsync().catch(() => {});
        }
      }
    })();

    const unsub = syncQueue.subscribe((pending) => {
      if (mounted) setPendingCount(pending);
    });

    return () => {
      mounted = false;
      clearTimeout(fallbackTimer);
      unsub();
    };
  }, []);

  const handleLoginSuccess = (newSession: AuthSession) => {
    setSession(newSession);
    setActiveTab('inicio');
    setInCaptura(false);
  };

  const handleLogout = async () => {
    await Storage.clearSession();
    setSession(null);
    setActiveTab('inicio');
    setInCaptura(false);
  };

  const handleOpenCaptura = (bloco: string, apto: string) => {
    setSelectedTarget({ bloco, apto });
    setInCaptura(true);
  };

  const handleNavigate = (tab: NavTab) => {
    if (tab === 'camera') {
      setInCaptura(true);
    } else {
      setInCaptura(false);
      setActiveTab(tab);
    }
  };

  const androidTopPadding = Platform.OS === 'android' ? (RNStatusBar.currentHeight || 0) : 0;

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={THEME.colors.accent} />
        <StatusBar style="light" />
      </View>
    );
  }

  return (
    <ErrorBoundary>
      <View style={[styles.container, { paddingTop: androidTopPadding }]}>
        <StatusBar style="light" />

        {!session ? (
          <PinGateScreen onSuccess={handleLoginSuccess} />
        ) : inCaptura ? (
          <CapturaScreen
            bloco={selectedTarget.bloco}
            apartamento={selectedTarget.apto}
            onBack={() => setInCaptura(false)}
          />
        ) : (
          <>
            <View style={styles.screenBody}>
              {activeTab === 'inicio' && (
                <DashboardScreen
                  key={refreshTick}
                  session={session}
                  onOpenCaptura={handleOpenCaptura}
                  onOpenSyncQueue={() => setActiveTab('sync_queue')}
                />
              )}

              {activeTab === 'galeria' && <GaleriaScreen session={session} />}

              {activeTab === 'sync_queue' && (
                <SyncQueueScreen onBack={() => setActiveTab('inicio')} />
              )}

              {activeTab === 'config' && (
                <ConfigScreen
                  session={session}
                  pendingCount={pendingCount}
                  onLogout={handleLogout}
                  onRefreshData={() => setRefreshTick(t => t + 1)}
                />
              )}
            </View>

            <BottomNav
              active={activeTab}
              pendingCount={pendingCount}
              onNavigate={handleNavigate}
            />
          </>
        )}
      </View>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  screenBody: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: THEME.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorContainer: {
    flex: 1,
    backgroundColor: THEME.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: THEME.colors.danger,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 14,
    color: THEME.colors.textMuted,
    textAlign: 'center',
    marginBottom: 24,
  },
  retryBtn: {
    backgroundColor: THEME.colors.accent,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
  },
  retryBtnText: {
    color: THEME.colors.background,
    fontWeight: '700',
  },
});
