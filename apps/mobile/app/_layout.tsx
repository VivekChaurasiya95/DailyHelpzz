import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PersonaProvider } from "@/lib/api";
import { COLORS } from "@/theme";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PersonaProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: COLORS.bg },
            headerShadowVisible: false,
            headerTintColor: COLORS.ink,
            contentStyle: { backgroundColor: COLORS.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="requests/new"
            options={{ title: "Request Assistance", presentation: "modal" }}
          />
          <Stack.Screen
            name="requests/[requestId]"
            options={{ title: "Plan & Coordination" }}
          />
          <Stack.Screen
            name="family/[profileId]"
            options={{ title: "Member & Consents" }}
          />
          <Stack.Screen
            name="emergency-demo"
            options={{ title: "Urgent Demo", presentation: "modal" }}
          />
        </Stack>
      </PersonaProvider>
    </SafeAreaProvider>
  );
}

