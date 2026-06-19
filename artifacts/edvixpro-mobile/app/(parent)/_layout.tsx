import { BlurView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Tabs } from "expo-router";
import { Icon, Label, NativeTabs } from "expo-router/unstable-native-tabs";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Platform, StyleSheet, View, useColorScheme } from "react-native";
import { useColors } from "@/hooks/useColors";

function NativeParentTabs() {
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index"><Icon sf={{ default: "house", selected: "house.fill" }} /><Label>Home</Label></NativeTabs.Trigger>
      <NativeTabs.Trigger name="attendance"><Icon sf={{ default: "calendar", selected: "calendar.fill" }} /><Label>Attendance</Label></NativeTabs.Trigger>
      <NativeTabs.Trigger name="fees"><Icon sf={{ default: "creditcard", selected: "creditcard.fill" }} /><Label>Fees</Label></NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile"><Icon sf={{ default: "person.circle", selected: "person.circle.fill" }} /><Label>Profile</Label></NativeTabs.Trigger>
    </NativeTabs>
  );
}

function ClassicParentTabs() {
  const colors = useColors();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: "#8B5CF6",
      tabBarInactiveTintColor: colors.mutedForeground,
      tabBarStyle: { position: "absolute", backgroundColor: isIOS ? "transparent" : colors.card, borderTopWidth: 0, elevation: 0, ...(isWeb ? { height: 84 } : {}) },
      tabBarBackground: () => isIOS ? <BlurView intensity={90} tint={isDark ? "dark" : "light"} style={StyleSheet.absoluteFill} /> : isWeb ? <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.border }]} /> : null,
    }}>
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: ({ color }) => <Ionicons name="home-outline" size={22} color={color} /> }} />
      <Tabs.Screen name="attendance" options={{ title: "Attendance", tabBarIcon: ({ color }) => <Ionicons name="calendar-outline" size={22} color={color} /> }} />
      <Tabs.Screen name="fees" options={{ title: "Fees", tabBarIcon: ({ color }) => <Ionicons name="card-outline" size={22} color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: ({ color }) => <Ionicons name="person-circle-outline" size={22} color={color} /> }} />
    </Tabs>
  );
}

export default function ParentLayout() {
  if (isLiquidGlassAvailable()) return <NativeParentTabs />;
  return <ClassicParentTabs />;
}
