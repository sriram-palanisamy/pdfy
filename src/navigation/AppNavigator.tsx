import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types';
import { Colors } from '../theme/colors';
import HomeScreen from '../screens/HomeScreen';
import ViewerScreen from '../screens/ViewerScreen';
import UnlockScreen from '../screens/UnlockScreen';
import MergeScreen from '../screens/MergeScreen';
import SplitScreen from '../screens/SplitScreen';
import ProtectScreen from '../screens/ProtectScreen';
import ImagesToPDFScreen from '../screens/ImagesToPDFScreen';
import OrganizeScreen from '../screens/OrganizeScreen';
import OptimizeScreen from '../screens/OptimizeScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();

const isExternalPdfUrl = (url: string): boolean => {
  const lower = url.toLowerCase();
  return (
    lower.startsWith('content://') ||
    lower.startsWith('file://') ||
    lower.includes('.pdf')
  );
};

const fileNameFromUrl = (url: string): string => {
  try {
    const path = decodeURIComponent(url.split('?')[0] ?? url);
    const segment = path.split('/').pop() ?? '';
    if (segment && segment.toLowerCase().endsWith('.pdf')) {
      return segment;
    }
  } catch {
    // fall through
  }
  return 'document.pdf';
};

const AppNavigator = () => {
  // undefined = still resolving the launch URL; null = normal launch (no PDF).
  const [initialPdfUrl, setInitialPdfUrl] = useState<string | null | undefined>(
    undefined,
  );

  useEffect(() => {
    Linking.getInitialURL()
      .then(url => setInitialPdfUrl(url && isExternalPdfUrl(url) ? url : null))
      .catch(() => setInitialPdfUrl(null));

    // Warm start: app already running when a PDF is opened via "Open with".
    const sub = Linking.addEventListener('url', ({ url }) => {
      if (isExternalPdfUrl(url) && navigationRef.isReady()) {
        navigationRef.navigate('Viewer', {
          filePath: url,
          fileName: fileNameFromUrl(url),
        });
      }
    });

    return () => sub.remove();
  }, []);

  // Hold rendering until the launch URL is known so Home never flashes.
  if (initialPdfUrl === undefined) {
    return <View style={styles.splash} />;
  }

  // Cold start from "Open with": Viewer is the only route, so Back exits the app.
  const initialState = initialPdfUrl
    ? {
        index: 0,
        routes: [
          {
            name: 'Viewer' as const,
            params: {
              filePath: initialPdfUrl,
              fileName: fileNameFromUrl(initialPdfUrl),
            },
          },
        ],
      }
    : undefined;

  return (
    <NavigationContainer ref={navigationRef} initialState={initialState}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: Colors.bg },
        }}
      >
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Viewer" component={ViewerScreen} />
        <Stack.Screen name="Unlock" component={UnlockScreen} />
        <Stack.Screen name="Merge" component={MergeScreen} />
        <Stack.Screen name="Split" component={SplitScreen} />
        <Stack.Screen name="Protect" component={ProtectScreen} />
        <Stack.Screen name="ImagesToPDF" component={ImagesToPDFScreen} />
        <Stack.Screen name="Organize" component={OrganizeScreen} />
        <Stack.Screen name="Optimize" component={OptimizeScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  splash: { flex: 1, backgroundColor: Colors.bg },
});

export default AppNavigator;
