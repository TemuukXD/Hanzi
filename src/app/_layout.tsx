import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { StudyDeckProvider, useStudyDeckContext } from '@/context/study-deck-context';
import { configureNotificationChannel } from '@/notifications/scheduler';

function ThemedRoot() {
  const { theme } = useStudyDeckContext();
  return (
    <>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen
          name="settings"
          options={{
            presentation: 'modal',
          }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [focusedHanziId, setFocusedHanziId] = useState<string | undefined>(undefined);

  useEffect(() => {
    void configureNotificationChannel();

    Notifications.getLastNotificationResponseAsync().then((response) => {
      const hanziId = response?.notification.request.content.data?.hanziId;
      if (typeof hanziId === 'string' && hanziId.length > 0) {
        setFocusedHanziId(hanziId);
      }
    });

    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const hanziId = response.notification.request.content.data?.hanziId;
      if (typeof hanziId === 'string' && hanziId.length > 0) {
        setFocusedHanziId(hanziId);
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StudyDeckProvider focusedHanziId={focusedHanziId}>
          <ThemedRoot />
        </StudyDeckProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
