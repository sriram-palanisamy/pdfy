import React, { useEffect, useRef } from 'react';
import { Linking } from 'react-native';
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
  const pendingUrl = useRef<string | null>(null);

  const openPdfUrl = (url: string) => {
    if (!isExternalPdfUrl(url) || !navigationRef.isReady()) {
      return;
    }
    navigationRef.navigate('Viewer', {
      filePath: url,
      fileName: fileNameFromUrl(url),
    });
  };

  const handleIncomingUrl = (url: string | null) => {
    if (!url || !isExternalPdfUrl(url)) {
      return;
    }
    if (navigationRef.isReady()) {
      openPdfUrl(url);
    } else {
      pendingUrl.current = url;
    }
  };

  useEffect(() => {
    Linking.getInitialURL()
      .then(handleIncomingUrl)
      .catch(() => {
        // Ignore launch URL errors; Home still works.
      });

    const sub = Linking.addEventListener('url', ({ url }) => {
      handleIncomingUrl(url);
    });

    return () => sub.remove();
  }, []);

  return (
    <NavigationContainer
      ref={navigationRef}
      onReady={() => {
        if (pendingUrl.current) {
          openPdfUrl(pendingUrl.current);
          pendingUrl.current = null;
        }
      }}
    >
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

export default AppNavigator;
