import React from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useChild } from "@/contexts/ChildContext";
import { useColors } from "@/hooks/useColors";

const P = "#8B5CF6";

export function ChildSwitcher() {
  const { childList, activeChild, setActiveChild } = useChild();
  const colors = useColors();

  if (childList.length === 0) return null;

  return (
    <View style={[sw.wrap, { borderBottomColor: colors.border }]}>
      <FlatList
        horizontal
        data={childList}
        keyExtractor={(c) => c.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 10, gap: 8 }}
        renderItem={({ item }) => {
          const isActive = activeChild?.id === item.id;
          return (
            <Pressable
              onPress={() => setActiveChild(item)}
              style={({ pressed }) => [
                sw.pill,
                { backgroundColor: isActive ? P : colors.card, borderColor: isActive ? P : colors.border, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <View style={[sw.dot, { backgroundColor: isActive ? "#FFFFFF30" : P + "18" }]}>
                <Text style={[sw.dotText, { color: isActive ? "#FFF" : P }]}>
                  {item.firstName[0]?.toUpperCase()}
                </Text>
              </View>
              <View>
                <Text style={[sw.name, { color: isActive ? "#FFF" : colors.foreground }]}>{item.firstName}</Text>
                {item.className ? (
                  <Text style={[sw.cls, { color: isActive ? "#FFFFFFBB" : colors.mutedForeground }]}>{item.className}</Text>
                ) : null}
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const sw = StyleSheet.create({
  wrap: { borderBottomWidth: 1 },
  pill: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 24, borderWidth: 1.5 },
  dot: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  dotText: { fontSize: 13, fontFamily: "Inter_700Bold" },
  name: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  cls: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 1 },
});
