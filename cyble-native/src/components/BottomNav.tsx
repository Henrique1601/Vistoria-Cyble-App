import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { THEME } from '../constants/theme';

export type NavTab = 'inicio' | 'camera' | 'galeria' | 'sync_queue' | 'config';

interface Props {
  active: NavTab;
  pendingCount: number;
  onNavigate: (tab: NavTab) => void;
}

const ITEMS: Array<{ key: NavTab; label: string; icon: keyof typeof Feather.glyphMap }> = [
  { key: 'inicio', label: 'Início', icon: 'home' },
  { key: 'camera', label: 'Câmera', icon: 'camera' },
  { key: 'galeria', label: 'Galeria', icon: 'image' },
  { key: 'sync_queue', label: 'Sync', icon: 'refresh-cw' },
  { key: 'config', label: 'Config', icon: 'settings' },
];

export const BottomNav: React.FC<Props> = ({ active, pendingCount, onNavigate }) => {
  return (
    <View style={styles.container}>
      {ITEMS.map(item => {
        const isActive = active === item.key;
        const showBadge = item.key === 'sync_queue' && pendingCount > 0;
        return (
          <TouchableOpacity
            key={item.key}
            style={styles.tab}
            activeOpacity={0.7}
            onPress={() => {
              try { Haptics.selectionAsync(); } catch {}
              onNavigate(item.key);
            }}
          >
            {isActive && <View style={styles.activeIndicator} />}
            <View style={styles.iconWrap}>
              <Feather
                name={item.icon}
                size={20}
                color={isActive ? THEME.colors.accent : THEME.colors.textMuted}
              />
              {showBadge && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {pendingCount > 99 ? '99+' : pendingCount}
                  </Text>
                </View>
              )}
            </View>
            <Text style={[styles.label, isActive && styles.labelActive]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.surface,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
    paddingBottom: 10,
    paddingTop: 6,
    paddingHorizontal: 6,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    minHeight: 48,
    position: 'relative',
  },
  activeIndicator: {
    position: 'absolute',
    top: -6,
    width: 28,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: THEME.colors.accent,
  },
  iconWrap: {
    position: 'relative',
    marginBottom: 3,
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: THEME.colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '700',
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    color: THEME.colors.textMuted,
  },
  labelActive: {
    color: THEME.colors.accent,
  },
});
