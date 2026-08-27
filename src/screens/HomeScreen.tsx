import React from 'react';
import { View, Text, StyleSheet, ScrollView, StatusBar } from 'react-native';
import { pick, types, isErrorWithCode, errorCodes } from '@react-native-documents/picker';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types';
import { Colors } from '../theme/colors';
import ToolCard from '../components/ToolCard';
import { version } from '../../package.json';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Home'>;

const tools = [
  {
    key: 'view' as const,
    title: 'View PDF',
    subtitle: 'Open & read any PDF, even password-locked',
    screen: 'Viewer' as keyof RootStackParamList,
  },
  {
    key: 'unlock' as const,
    title: 'Unlock PDF',
    subtitle: 'Remove password protection',
    screen: 'Unlock' as keyof RootStackParamList,
  },
  {
    key: 'merge' as const,
    title: 'Merge PDF',
    subtitle: 'Combine multiple PDFs into one',
    screen: 'Merge' as keyof RootStackParamList,
  },
  {
    key: 'split' as const,
    title: 'Split PDF',
    subtitle: 'Extract a page range to a new PDF',
    screen: 'Split' as keyof RootStackParamList,
  },
  {
    key: 'protect' as const,
    title: 'Protect PDF',
    subtitle: 'Add a password and permissions',
    screen: 'Protect' as keyof RootStackParamList,
  },
  {
    key: 'images' as const,
    title: 'Images to PDF',
    subtitle: 'Combine JPG and PNG images',
    screen: 'ImagesToPDF' as keyof RootStackParamList,
  },
  {
    key: 'organize' as const,
    title: 'Organize Pages',
    subtitle: 'Reorder, remove, or extract pages',
    screen: 'Organize' as keyof RootStackParamList,
  },
];

const HomeScreen = () => {
  const navigation = useNavigation<Nav>();

  const handleToolPress = async (screen: keyof RootStackParamList) => {
    if (screen === 'Viewer') {
      try {
        const [picked] = await pick({ type: [types.pdf] });
        if (!picked?.uri) {
          return;
        }
        navigation.navigate('Viewer', {
          filePath: picked.uri,
          fileName: picked.name ?? 'document.pdf',
        });
      } catch (e) {
        if (!(isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED)) {
          // silently ignore; other screens surface their own errors
        }
      }
      return;
    }
    navigation.navigate(screen as any);
  };

  const left = tools.filter((_, i) => i % 2 === 0);
  const right = tools.filter((_, i) => i % 2 !== 0);

  return (
    <View style={styles.root}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoText}>PDF</Text>
          </View>
          <View style={styles.appInfo}>
            <View style={styles.titleRow}>
              <Text style={styles.appName}>PDFy</Text>
              <Text style={styles.version}>v{version}</Text>
            </View>
            <Text style={styles.tagline}>Your PDF toolkit</Text>
          </View>
        </View>

        <Text style={styles.sectionLabel}>Tools</Text>

        <View style={styles.grid}>
          <View style={styles.col}>
            {left.map(t => (
              <ToolCard
                key={t.key}
                icon={Colors.tools[t.key].icon}
                title={t.title}
                subtitle={t.subtitle}
                color={Colors.tools[t.key].color}
                bg={Colors.tools[t.key].bg}
                onPress={() => handleToolPress(t.screen)}
              />
            ))}
          </View>
          <View style={styles.col}>
            {right.map(t => (
              <ToolCard
                key={t.key}
                icon={Colors.tools[t.key].icon}
                title={t.title}
                subtitle={t.subtitle}
                color={Colors.tools[t.key].color}
                bg={Colors.tools[t.key].bg}
                onPress={() => handleToolPress(t.screen)}
              />
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  scroll: {
    paddingTop: 60,
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 32,
  },
  logoBadge: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    color: '#fff',
    fontWeight: '900',
    fontSize: 14,
    letterSpacing: 1,
  },
  appInfo: {
    marginLeft: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  appName: {
    color: Colors.text,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  version: {
    color: Colors.textMuted,
    backgroundColor: Colors.glass,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    fontSize: 11,
    fontWeight: '600',
  },
  tagline: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  sectionLabel: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 10,
    marginLeft: 6,
  },
  grid: {
    flexDirection: 'row',
    marginHorizontal: -6,
  },
  col: {
    flex: 1,
  },
});

export default HomeScreen;
