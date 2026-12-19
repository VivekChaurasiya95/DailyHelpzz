import { Tabs } from "expo-router";
import { FloatingTabBar, PremiumHeader } from "@/components/PremiumUI";
import { Activity, ClipboardList, Home, MapPin, Users } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { COLORS } from "@/theme";

export default function TabsLayout() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.bg }} edges={["top"]}>
      <PremiumHeader />
      <Tabs
        tabBar={(props) => <FloatingTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: COLORS.bg },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{ title: "Home", tabBarIcon: ({ color, size }) => <Home size={size} color={color} /> }}
        />
        <Tabs.Screen
          name="requests"
          options={{ title: "Requests", tabBarIcon: ({ color, size }) => <ClipboardList size={size} color={color} /> }}
        />
        <Tabs.Screen
          name="nearby"
          options={{ title: "Nearby", tabBarIcon: ({ color, size }) => <MapPin size={size} color={color} /> }}
        />
        <Tabs.Screen
          name="family"
          options={{ title: "Family", tabBarIcon: ({ color, size }) => <Users size={size} color={color} /> }}
        />
        <Tabs.Screen
          name="activity"
          options={{ title: "Activity", tabBarIcon: ({ color, size }) => <Activity size={size} color={color} /> }}
        />
      </Tabs>
    </SafeAreaView>
  );
}
