import { Pressable, StyleSheet, Text } from "react-native";

import { useKeyboardFocus } from "@/hooks/useKeyboardFocus";
import { keyboardFocusRingStyle } from "@/theme/accessibility";
import { tokens } from "@/theme/tokens";
import { languagePreviewEnabled, useAppLanguage } from "./LanguageProvider";

export function LanguageSwitch() {
  const { language, setLanguage } = useAppLanguage();
  const focus = useKeyboardFocus();
  if (!languagePreviewEnabled) return null;

  const nextLanguage = language === "ko" ? "en" : "ko";
  const label = nextLanguage === "en" ? "English" : "한국어";

  return (
    <Pressable
      {...focus.focusProps}
      accessibilityRole="button"
      accessibilityLanguage={nextLanguage}
      onPress={() => setLanguage(nextLanguage)}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.pressed,
        focus.keyboardFocused && keyboardFocusRingStyle,
      ]}
      testID="app-language-switch"
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    justifyContent: "center",
    alignSelf: "center",
    paddingHorizontal: tokens.space.sm,
  },
  pressed: { opacity: 0.65 },
  label: { color: tokens.colors.green700, fontSize: tokens.font.small, fontWeight: "600" },
});
