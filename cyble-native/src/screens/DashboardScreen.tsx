import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  FlatList,
  TextInput,
  RefreshControl,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Feather } from '@expo/vector-icons';
import { THEME } from '../constants/theme';
import { api } from '../api/client';
import { Storage, DEFAULT_BUILDING_CONFIG } from '../db/storage';
import { syncQueue } from '../db/syncQueue';
import { AuthSession, BuildingConfig, FotoLocal, ApartamentoItem } from '../types';

interface Props {
  session: AuthSession;
  onOpenCaptura: (bloco: string, apto: string) => void;
  onOpenSyncQueue: () => void;
}

type FiltroStatus = 'todos' | 'pendentes' | 'andamento' | 'concluidos';

function gerarAptosPadrao(andares: number, aptosPorAndar: number): string[] {
  const list: string[] = [];
  for (let andar = 1; andar <= andares; andar++) {
    for (let num = 1; num <= aptosPorAndar; num++) {
      list.push(`${andar}${num < 10 ? '0' + num : num}`);
    }
  }
  return list;
}

export const DashboardScreen: React.FC<Props> = ({
  session,
  onOpenCaptura,
  onOpenSyncQueue,
}) => {
  const [config, setConfig] = useState<BuildingConfig>(DEFAULT_BUILDING_CONFIG);
  const [selectedTorre, setSelectedTorre] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filtro, setFiltro] = useState<FiltroStatus>('todos');
  const [concluidos, setConcluidos] = useState<Record<string, string[]>>({});
  const [fotosLocais, setFotosLocais] = useState<FotoLocal[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const cfg = await Storage.getBuildingConfig();
      if (cfg && Array.isArray(cfg.torres) && cfg.torres.length > 0) {
        setConfig(cfg);
      }

      const conc = await Storage.getConcluidos();
      setConcluidos(conc || {});

      const fotos = await Storage.getFotos();
      setFotosLocais(Array.isArray(fotos) ? fotos : []);

      const pending = await syncQueue.getPendingCount();
      setPendingCount(pending);

      // Sincroniza dados remotos silenciosamente
      const [remoteConc, remoteCfg] = await Promise.all([
        api.fetchConcluidos(session.pin),
        api.fetchBuildingConfig(session.pin),
      ]);

      if (remoteConc && Object.keys(remoteConc).length > 0) {
        setConcluidos(remoteConc);
        await Storage.setConcluidos(remoteConc);
      }

      if (remoteCfg && Array.isArray(remoteCfg.torres) && remoteCfg.torres.length > 0) {
        setConfig(remoteCfg);
        await Storage.setBuildingConfig(remoteCfg);
      }
    } catch (err) {
      console.warn('Dashboard loadData error:', err);
    }
  }, [session.pin]);

  useEffect(() => {
    loadData();
    const unsub = syncQueue.subscribe((pending) => {
      setPendingCount(pending);
    });
    return unsub;
  }, [loadData]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    if (session.role === 'admin') {
      await syncQueue.startSync();
    }
    setRefreshing(false);
  };

  const torresList = useMemo(() => {
    return Array.isArray(config?.torres) && config.torres.length > 0
      ? config.torres
      : DEFAULT_BUILDING_CONFIG.torres;
  }, [config]);

  const getAptosDaTorre = useCallback(
    (torre: string): ApartamentoItem[] => {
      const aptos =
        config?.lista && Array.isArray(config.lista[torre])
          ? config.lista[torre]
          : gerarAptosPadrao(config?.andares || 16, config?.aptosPorAndar || 8);

      const concluidosNaTorre = Array.isArray(concluidos[torre]) ? concluidos[torre] : [];

      return aptos.map(num => {
        const fotosDoApto = fotosLocais.filter(
          f => f.bloco === torre && f.apartamento === num
        );
        const hasAntes = fotosDoApto.some(f => f.categoria === 'cyble_antes');
        const hasDepois = fotosDoApto.some(f => f.categoria === 'cyble_depois');
        const hasDoc = fotosDoApto.some(f => f.categoria === 'documento');

        return {
          numero: num,
          bloco: torre,
          concluido: concluidosNaTorre.includes(num),
          fotosCount: fotosDoApto.length,
          hasAntes,
          hasDepois,
          hasDoc,
        };
      });
    },
    [config, concluidos, fotosLocais]
  );

  // Estatísticas por torre para a Página Inicial (BlocosGrid)
  const torreCardsData = useMemo(() => {
    return torresList.map(torre => {
      const items = getAptosDaTorre(torre);
      const total = items.length;
      const concluidosCount = items.filter(a => a.concluido).length;
      const emAndamentoCount = items.filter(a => !a.concluido && a.fotosCount > 0).length;
      const pct = total > 0 ? Math.round((concluidosCount / total) * 100) : 0;
      const pctAndamento = total > 0 ? Math.round((emAndamentoCount / total) * 100) : 0;
      return {
        torre,
        total,
        concluidosCount,
        emAndamentoCount,
        pct,
        pctAndamento,
      };
    });
  }, [torresList, getAptosDaTorre]);

  // Progresso geral do condomínio
  const globalStats = useMemo(() => {
    const total = torreCardsData.reduce((acc, t) => acc + t.total, 0);
    const concluidosCount = torreCardsData.reduce((acc, t) => acc + t.concluidosCount, 0);
    const pct = total > 0 ? Math.round((concluidosCount / total) * 100) : 0;
    return { total, concluidosCount, pct };
  }, [torreCardsData]);

  // Busca global na página inicial
  const globalSearchResults = useMemo(() => {
    const q = search.trim();
    if (!q || selectedTorre) return [];
    const results: ApartamentoItem[] = [];
    for (const t of torresList) {
      const items = getAptosDaTorre(t);
      for (const item of items) {
        if (item.numero.includes(q)) {
          results.push(item);
          if (results.length >= 30) return results;
        }
      }
    }
    return results;
  }, [search, selectedTorre, torresList, getAptosDaTorre]);

  // Lista filtrada quando uma torre está selecionada
  const apartamentosFiltrados = useMemo(() => {
    if (!selectedTorre) return [];
    let items = getAptosDaTorre(selectedTorre);

    if (search.trim()) {
      items = items.filter(i => i.numero.includes(search.trim()));
    }

    if (filtro === 'concluidos') items = items.filter(i => i.concluido);
    else if (filtro === 'andamento') items = items.filter(i => !i.concluido && i.fotosCount > 0);
    else if (filtro === 'pendentes') items = items.filter(i => !i.concluido && i.fotosCount === 0);

    return items;
  }, [selectedTorre, getAptosDaTorre, search, filtro]);

  const handleToggleConcluido = async (apto: ApartamentoItem) => {
    if (session.role !== 'admin') return;
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); } catch {}
    const novoStatus = !apto.concluido;

    if (novoStatus) {
      await Storage.addConcluido(apto.bloco, apto.numero);
      api.marcarConcluido(apto.bloco, apto.numero, session.pin);
    } else {
      await Storage.removeConcluido(apto.bloco, apto.numero);
      api.desmarcarConcluido(apto.bloco, apto.numero, session.pin);
    }

    const updated = await Storage.getConcluidos();
    setConcluidos({ ...updated });
  };

  const renderAptoCard = ({ item }: { item: ApartamentoItem }) => {
    const isAndamento = !item.concluido && item.fotosCount > 0;
    return (
      <TouchableOpacity
        style={[
          styles.aptoCard,
          item.concluido && styles.aptoCardConcluido,
          isAndamento && styles.aptoCardAndamento,
        ]}
        activeOpacity={0.75}
        onPress={() => onOpenCaptura(item.bloco, item.numero)}
        onLongPress={() => handleToggleConcluido(item)}
      >
        <View style={styles.aptoCardHeader}>
          <View>
            {!selectedTorre && <Text style={styles.aptoBlocoMini}>{item.bloco}</Text>}
            <Text style={styles.aptoNumero}>{item.numero}</Text>
          </View>
          {session.role === 'admin' ? (
            <TouchableOpacity
              onPress={() => handleToggleConcluido(item)}
              style={[styles.checkBtn, item.concluido && styles.checkBtnActive]}
            >
              <Feather
                name="check"
                size={14}
                color={item.concluido ? THEME.colors.background : THEME.colors.textMuted}
              />
            </TouchableOpacity>
          ) : (
            <Feather name="chevron-right" size={16} color={THEME.colors.textMuted} />
          )}
        </View>

        <View style={styles.dotsContainer}>
          <View style={[styles.statusDot, item.hasAntes && styles.dotAntes]}>
            <Text style={[styles.dotMiniLabel, item.hasAntes && styles.dotLabelActive]}>Antes</Text>
          </View>
          <View style={[styles.statusDot, item.hasDepois && styles.dotDepois]}>
            <Text style={[styles.dotMiniLabel, item.hasDepois && styles.dotLabelActive]}>Depois</Text>
          </View>
          <View style={[styles.statusDot, item.hasDoc && styles.dotDoc]}>
            <Text style={[styles.dotMiniLabel, item.hasDoc && styles.dotLabelActive]}>Doc</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header estilo Cyble PWA/TWA */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {selectedTorre ? (
            <TouchableOpacity
              style={styles.backToTorresBtn}
              onPress={() => {
                setSelectedTorre(null);
                setSearch('');
                setFiltro('todos');
              }}
            >
              <Feather name="arrow-left" size={18} color={THEME.colors.text} />
              <Text style={styles.headerTitle}>{selectedTorre}</Text>
            </TouchableOpacity>
          ) : (
            <View>
              <View style={styles.titleRow}>
                <View style={styles.orangeDot} />
                <Text style={styles.headerTitle}>Vistoria Cyble</Text>
              </View>
              <Text style={styles.headerSubtitle}>
                {session.role === 'admin' ? 'Modo Administrador' : 'Modo Visualização'}
              </Text>
            </View>
          )}
        </View>

        <TouchableOpacity style={styles.queueBtn} onPress={onOpenSyncQueue}>
          <Feather
            name="cloud"
            size={18}
            color={pendingCount > 0 ? THEME.colors.warning : THEME.colors.success}
          />
          {pendingCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{pendingCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Barra de Busca */}
      <View style={styles.searchSection}>
        <View style={styles.searchBar}>
          <Feather name="search" size={16} color={THEME.colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder={
              selectedTorre
                ? `Buscar em ${selectedTorre}...`
                : 'Buscar apartamento em todas as torres...'
            }
            placeholderTextColor={THEME.colors.textMuted}
            value={search}
            onChangeText={setSearch}
            keyboardType="numeric"
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Feather name="x" size={16} color={THEME.colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Conteúdo Principal: Página Inicial (Torres) ou Detalhe da Torre */}
      {!selectedTorre ? (
        search.trim() ? (
          <FlatList
            key="global-search"
            data={globalSearchResults}
            keyExtractor={item => `${item.bloco}-${item.numero}`}
            numColumns={2}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <Text style={styles.emptyText}>Nenhum apartamento encontrado para "{search}"</Text>
            }
            renderItem={renderAptoCard}
          />
        ) : (
          <FlatList
            key="torres-list"
            data={torreCardsData}
            keyExtractor={item => item.torre}
            contentContainerStyle={styles.torresContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={THEME.colors.accent}
              />
            }
            ListHeaderComponent={
              <View style={styles.summaryCard}>
                <View style={styles.summaryHeader}>
                  <Text style={styles.summaryTitle}>Progresso Geral</Text>
                  <Text style={styles.summaryPct}>{globalStats.pct}%</Text>
                </View>
                <Text style={styles.summarySub}>
                  {globalStats.concluidosCount} de {globalStats.total} unidades concluídas
                </Text>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFillSuccess,
                      { width: `${globalStats.pct}%` },
                    ]}
                  />
                </View>
              </View>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.torreCard}
                activeOpacity={0.75}
                onPress={() => {
                  try { Haptics.selectionAsync(); } catch {}
                  setSelectedTorre(item.torre);
                }}
              >
                <View style={styles.torreCardTop}>
                  <View style={styles.torreCardLeft}>
                    <View style={styles.torreIconBox}>
                      <Feather name="layers" size={18} color={THEME.colors.accent} />
                    </View>
                    <View>
                      <Text style={styles.torreName}>{item.torre}</Text>
                      <Text style={styles.torreMeta}>
                        {item.concluidosCount}/{item.total} concluídos ({item.pct}%)
                      </Text>
                    </View>
                  </View>

                  <View style={styles.ringBadge}>
                    <Text style={styles.ringText}>{item.pct}%</Text>
                  </View>
                </View>

                <View style={styles.progressTrack}>
                  <View style={[styles.progressFillSuccess, { width: `${item.pct}%` }]} />
                  {item.pctAndamento > 0 && (
                    <View
                      style={[
                        styles.progressFillWarn,
                        { width: `${item.pctAndamento}%` },
                      ]}
                    />
                  )}
                </View>
              </TouchableOpacity>
            )}
          />
        )
      ) : (
        <>
          {/* Filtros de status */}
          <View style={styles.filtersRow}>
            {(['todos', 'pendentes', 'andamento', 'concluidos'] as FiltroStatus[]).map(f => {
              const labels: Record<FiltroStatus, string> = {
                todos: 'Todos',
                pendentes: 'Pendentes',
                andamento: 'Andamento',
                concluidos: 'Concluídos',
              };
              const active = filtro === f;
              return (
                <TouchableOpacity
                  key={f}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setFiltro(f)}
                >
                  <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                    {labels[f]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <FlatList
            key="aptos-grid"
            data={apartamentosFiltrados}
            keyExtractor={item => `${item.bloco}-${item.numero}`}
            numColumns={2}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor={THEME.colors.accent}
              />
            }
            ListEmptyComponent={
              <Text style={styles.emptyText}>Nenhum apartamento neste filtro</Text>
            }
            renderItem={renderAptoCard}
          />
        </>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
  },
  headerLeft: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  headerSubtitle: {
    fontSize: 12,
    color: THEME.colors.textMuted,
    marginLeft: 17,
    marginTop: 1,
  },
  backToTorresBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  queueBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: THEME.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: THEME.colors.danger,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  searchSection: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.borderRadius.md,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: THEME.colors.text,
    fontSize: 14,
  },
  torresContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 24,
    gap: 12,
  },
  summaryCard: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.borderRadius.lg,
    padding: 16,
    marginBottom: 4,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.colors.text,
  },
  summaryPct: {
    fontSize: 16,
    fontWeight: '700',
    color: THEME.colors.accent,
  },
  summarySub: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    marginTop: 4,
    marginBottom: 10,
  },
  torreCard: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.borderRadius.lg,
    padding: 16,
  },
  torreCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  torreCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  torreIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  torreName: {
    fontSize: 16,
    fontWeight: '700',
    color: THEME.colors.text,
  },
  torreMeta: {
    fontSize: 12,
    color: THEME.colors.textMuted,
    marginTop: 2,
  },
  ringBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2.5,
    borderColor: THEME.colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.surfaceSubtle,
  },
  ringText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.text,
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: THEME.colors.surfaceSubtle,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  progressFillSuccess: {
    height: '100%',
    backgroundColor: THEME.colors.success,
  },
  progressFillWarn: {
    height: '100%',
    backgroundColor: THEME.colors.warning,
  },
  filtersRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.borderRadius.full,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  filterChipActive: {
    backgroundColor: THEME.colors.accent,
    borderColor: THEME.colors.accent,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  filterChipTextActive: {
    color: THEME.colors.background,
  },
  listContent: {
    paddingHorizontal: 12,
    paddingBottom: 24,
    gap: 10,
  },
  aptoCard: {
    flex: 1,
    marginHorizontal: 4,
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.borderRadius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    padding: 14,
  },
  aptoCardConcluido: {
    borderColor: 'rgba(52, 211, 153, 0.5)',
    backgroundColor: 'rgba(6, 78, 59, 0.25)',
  },
  aptoCardAndamento: {
    borderColor: 'rgba(251, 191, 36, 0.4)',
    backgroundColor: 'rgba(251, 191, 36, 0.06)',
  },
  aptoCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  aptoBlocoMini: {
    fontSize: 10,
    fontWeight: '600',
    color: THEME.colors.accent,
    marginBottom: 2,
  },
  aptoNumero: {
    fontSize: 18,
    fontWeight: '700',
    color: THEME.colors.text,
  },
  checkBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnActive: {
    backgroundColor: THEME.colors.success,
    borderColor: THEME.colors.success,
  },
  dotsContainer: {
    flexDirection: 'row',
    gap: 5,
  },
  statusDot: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: THEME.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  dotAntes: {
    backgroundColor: 'rgba(232, 130, 58, 0.2)',
    borderColor: THEME.colors.accent,
  },
  dotDepois: {
    backgroundColor: 'rgba(52, 211, 153, 0.2)',
    borderColor: THEME.colors.success,
  },
  dotDoc: {
    backgroundColor: 'rgba(56, 189, 248, 0.2)',
    borderColor: THEME.colors.info,
  },
  dotMiniLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: THEME.colors.textMuted,
  },
  dotLabelActive: {
    color: THEME.colors.text,
  },
  emptyText: {
    textAlign: 'center',
    color: THEME.colors.textMuted,
    marginTop: 40,
    fontSize: 14,
  },
});
