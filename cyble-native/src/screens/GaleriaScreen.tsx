import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  SafeAreaView,
  RefreshControl,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { THEME } from '../constants/theme';
import { api } from '../api/client';
import { Storage } from '../db/storage';
import { AuthSession, FotoNuvem } from '../types';

interface Props {
  session: AuthSession;
}

interface GalleryItem {
  id: string;
  uri: string;
  bloco: string;
  apartamento: string;
  origem: 'Nuvem' | 'Local';
  data?: string;
}

export const GaleriaScreen: React.FC<Props> = ({ session }) => {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [preview, setPreview] = useState<GalleryItem | null>(null);

  const loadFotos = useCallback(async () => {
    try {
      const [locais, nuvem] = await Promise.all([
        Storage.getFotos(),
        api.fetchFotos(session.pin),
      ]);

      const localItems: GalleryItem[] = (locais || []).map(f => ({
        id: `local-${f.id}`,
        uri: f.uri,
        bloco: f.bloco,
        apartamento: f.apartamento,
        origem: f.status === 'enviado' ? 'Nuvem' : 'Local',
        data: new Date(f.timestamp).toLocaleDateString('pt-BR'),
      }));

      const cloudItems: GalleryItem[] = (nuvem || []).slice(0, 60).map((f: FotoNuvem) => ({
        id: `cloud-${f.id}`,
        uri: f.foto_url,
        bloco: f.bloco,
        apartamento: f.apartamento,
        origem: 'Nuvem',
        data: f.data_leitura ? f.data_leitura.slice(0, 10) : undefined,
      }));

      setItems([...localItems, ...cloudItems]);
    } catch (err) {
      console.warn('Galeria loadFotos error:', err);
    } finally {
      setLoading(false);
    }
  }, [session.pin]);

  useEffect(() => {
    loadFotos();
  }, [loadFotos]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadFotos();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.orangeDot} />
          <Text style={styles.headerTitle}>Galeria de Fotos</Text>
        </View>
        <Text style={styles.countText}>{items.length} fotos</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={THEME.colors.accent} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => item.id}
          numColumns={3}
          contentContainerStyle={styles.grid}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={THEME.colors.accent}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Feather name="image" size={40} color={THEME.colors.textMuted} />
              <Text style={styles.emptyText}>Nenhuma foto registrada ainda.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.thumbCard}
              activeOpacity={0.8}
              onPress={() => setPreview(item)}
            >
              <Image source={{ uri: item.uri }} style={styles.thumbImg} />
              <View style={styles.thumbOverlay}>
                <Text style={styles.thumbLabel} numberOfLines={1}>
                  {item.bloco.replace('Torre ', 'T')} • {item.apartamento}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      {/* Modal Preview */}
      <Modal visible={!!preview} transparent animationType="fade" onRequestClose={() => setPreview(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modalTop}>
            <Text style={styles.modalTitle}>
              {preview?.bloco} — Apto {preview?.apartamento}
            </Text>
            <TouchableOpacity style={styles.closeBtn} onPress={() => setPreview(null)}>
              <Feather name="x" size={22} color={THEME.colors.text} />
            </TouchableOpacity>
          </View>
          {preview && (
            <Image source={{ uri: preview.uri }} style={styles.fullImg} resizeMode="contain" />
          )}
          <Text style={styles.modalMeta}>
            Origem: {preview?.origem} {preview?.data ? `• ${preview.data}` : ''}
          </Text>
        </View>
      </Modal>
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
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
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
  countText: {
    fontSize: 12,
    color: THEME.colors.textMuted,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    padding: 8,
  },
  thumbCard: {
    flex: 1 / 3,
    aspectRatio: 1,
    margin: 4,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  thumbOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(12, 15, 20, 0.78)',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  thumbLabel: {
    color: THEME.colors.text,
    fontSize: 10,
    fontWeight: '700',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    gap: 12,
  },
  emptyText: {
    color: THEME.colors.textMuted,
    fontSize: 14,
  },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.94)',
    justifyContent: 'space-between',
    paddingVertical: 36,
    paddingHorizontal: 16,
  },
  modalTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    color: THEME.colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: THEME.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullImg: {
    flex: 1,
    width: '100%',
    marginVertical: 16,
  },
  modalMeta: {
    textAlign: 'center',
    color: THEME.colors.textSecondary,
    fontSize: 12,
  },
});
