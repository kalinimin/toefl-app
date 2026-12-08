import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColors } from '../components/ui';
import { StorageProvider } from '../lib/storage';
import { ProgressProvider } from '../lib/progress-store';

export default function RootLayout() {
  const c = useColors();
  return (
    <StorageProvider>
      <ProgressProvider>
        <StatusBar style="auto" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: c.bg },
            headerTintColor: c.text,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: c.bg },
          }}
        >
          <Stack.Screen name="index" options={{ title: 'TOEFL-тренажёр' }} />
          <Stack.Screen name="settings" options={{ title: 'Настройки' }} />
          <Stack.Screen name="section/[section]" options={{ title: '' }} />
          <Stack.Screen name="task/[id]" options={{ title: '' }} />
        </Stack>
      </ProgressProvider>
    </StorageProvider>
  );
}
