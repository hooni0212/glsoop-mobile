import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, View } from "react-native";

import { homeHeaderStyles } from "@/screens/Home.styles";
import { useKeyboardFocus } from "@/hooks/useKeyboardFocus";
import { FolioHeader } from "@/components/editorial/FolioHeader";
import { useAppLanguage } from "@/localization/LanguageProvider";
import { tokens } from "@/theme/tokens";

type Props = {
  title?: string;
  subtitle?: string;
  onPressSearch?: () => void;
  onPressNotifications?: () => void;
  hasUnreadNotifications?: boolean;
  showNotifications?: boolean;
};

export function HomeHeader({
  title,
  subtitle,
  onPressSearch,
  onPressNotifications,
  hasUnreadNotifications = false,
  showNotifications = false,
}: Props) {
  const { copy } = useAppLanguage();
  const searchFocus = useKeyboardFocus();
  const notificationsFocus = useKeyboardFocus();

  return (
    <View style={homeHeaderStyles.header}>
      <FolioHeader
        title={title ?? copy.brand}
        subtitle={subtitle}
        actions={
          <>
            <Pressable
              {...searchFocus.focusProps}
              onPress={onPressSearch}
              hitSlop={12}
              style={({ pressed }) => [
                homeHeaderStyles.iconBtn,
                pressed && homeHeaderStyles.iconBtnPressed,
                searchFocus.keyboardFocused && homeHeaderStyles.focused,
              ]}
              accessibilityRole="button"
              accessibilityLabel={copy.search}
            >
              <Ionicons
                name="search-outline"
                size={22}
                color={tokens.colors.text}
              />
            </Pressable>

            {showNotifications ? (
              <Pressable
                {...notificationsFocus.focusProps}
                onPress={onPressNotifications}
                hitSlop={12}
                style={({ pressed }) => [
                  homeHeaderStyles.iconBtn,
                  pressed && homeHeaderStyles.iconBtnPressed,
                  notificationsFocus.keyboardFocused && homeHeaderStyles.focused,
                ]}
                accessibilityRole="button"
                accessibilityLabel={copy.notifications}
                accessibilityState={{ selected: hasUnreadNotifications }}
                testID="home-notifications-btn"
              >
                <Ionicons name="notifications-outline" size={22} color={tokens.colors.text} />
                {hasUnreadNotifications ? (
                  <View
                    style={homeHeaderStyles.notificationDot}
                    testID="home-notifications-unread-dot"
                  />
                ) : null}
              </Pressable>
            ) : null}
          </>
        }
      />
    </View>
  );
}
