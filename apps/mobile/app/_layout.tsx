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
            headerTitleStyle: { fontWeight: "600", fontSize: 16 },
            contentStyle: { backgroundColor: COLORS.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="auth"
            options={{ title: "Sign In & Onboarding", presentation: "modal" }}
          />
          <Stack.Screen
            name="provider-portal"
            options={{ title: "Service Provider Portal" }}
          />
          <Stack.Screen
            name="requests/new"
            options={{
              title: "New request",
              presentation: "modal",
            }}
          />
          <Stack.Screen
            name="requests/[requestId]"
            options={{ title: "Plan & timeline" }}
          />
          <Stack.Screen
            name="family/[profileId]"
            options={{ title: "Member & consents" }}
          />
          <Stack.Screen
            name="emergency-demo"
            options={{
              title: "Urgent demo",
              presentation: "modal",
            }}
          />
        </Stack>
      </PersonaProvider>
    </SafeAreaProvider>
  );
}
