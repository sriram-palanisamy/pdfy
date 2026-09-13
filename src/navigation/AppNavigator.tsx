import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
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

const AppNavigator = () => {
  return (
    <NavigationContainer>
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
