import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { router } from "expo-router";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppError } from "@/components/state/AppError";
import { AppLoading } from "@/components/state/AppLoading";
import type { MeResponse } from "@/features/me/accountCenter";
import { useAuthorPosts } from "@/features/users/useAuthorPosts";
import { apiGet } from "@/lib/api";
import { normalizeApiError } from "@/lib/errors";
import { trackNativeUxEvent } from "@/lib/nativeAnalytics";
import { useAppLanguage } from "@/localization/LanguageProvider";
import { useBottomDock } from "@/navigation/bottomDock";
import { listWriteDrafts, type WriteDraft } from "@/services/draftStorage";
import { tokens } from "@/theme/tokens";
import { typography } from "@/theme/typography";
import { keyboardFocusRingStyle } from "@/theme/accessibility";
import { useKeyboardFocus } from "@/hooks/useKeyboardFocus";
import { FolioHeader } from "@/components/editorial/FolioHeader";

export default function BookScreen() {
  const dock = useBottomDock();
  const { copy } = useAppLanguage();
  const [me, setMe] = React.useState<MeResponse | null>(null);
  const [drafts, setDrafts] = React.useState<WriteDraft[]>([]);
  const [loadingMe, setLoadingMe] = React.useState(true);
  const [meError, setMeError] = React.useState<ReturnType<typeof normalizeApiError> | null>(null);
  const posts = useAuthorPosts(me?.id ? String(me.id) : undefined, "newest");

  const loadBook = React.useCallback(async () => {
    setLoadingMe(true);
    setMeError(null);
    try {
      const [nextMe, nextDrafts] = await Promise.all([
        apiGet<MeResponse>("/api/me"),
        listWriteDrafts(),
      ]);
      setMe(nextMe);
      setDrafts(nextDrafts);
    } catch (error) {
      setMeError(normalizeApiError(error));
    } finally {
      setLoadingMe(false);
    }
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      void loadBook();
      void trackNativeUxEvent("book_view", { pagePath: "/book" });
    }, [loadBook])
  );

  if (loadingMe && !me) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}><AppLoading message={copy.bookLoading} /></View>
      </SafeAreaView>
    );
  }

  if (meError && !me) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <AppError error={meError} onRetry={meError.canRetry ? loadBook : undefined} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: dock.tab.height + 28 }]}
        showsVerticalScrollIndicator={false}
      >
        <FolioHeader
          title={copy.book}
          subtitle={copy.bookSubtitle}
        />

        <View style={styles.summary}>
          <SummaryCell value={posts.items.length} label={copy.written} />
          <View style={styles.summaryDivider} />
          <SummaryCell value={drafts.length} label={copy.inProgress} />
          <View style={styles.summaryDivider} />
          <SummaryCell value={me?.streak_days ?? 0} label={copy.streak} />
        </View>

        <View style={styles.actionGrid}>
          <BookAction
            icon="document-text-outline"
            title={copy.drafts}
            description={drafts.length > 0 ? copy.draftsToResume(drafts.length) : copy.startWriting}
            onPress={() => router.push(drafts.length > 0 ? "/write-drafts" : "/write")}
          />
          <BookAction
            icon="bookmark-outline"
            title={copy.savedWriting}
            description={copy.savedWritingDescription}
            onPress={() => router.push("/(tabs)/bookmarks")}
          />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{copy.recentWriting}</Text>
          <Pressable onPress={() => router.push("/(tabs)/me")} hitSlop={10}>
            <Text style={styles.textButton}>{copy.viewAll}</Text>
          </Pressable>
        </View>

        {posts.loading && posts.items.length === 0 ? <AppLoading message={copy.recentWritingLoading} /> : null}
        {posts.error && posts.items.length === 0 ? (
          <AppError error={posts.error} onRetry={posts.error.canRetry ? posts.refresh : undefined} />
        ) : null}
        {!posts.loading && !posts.error && posts.items.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="book-outline" size={28} color={tokens.colors.green700} />
            <Text style={styles.emptyTitle}>{copy.emptyBookTitle}</Text>
            <Text style={styles.emptyCopy}>{copy.emptyBookDescription}</Text>
            <Pressable onPress={() => router.push("/write")} style={styles.emptyButton}>
              <Text style={styles.emptyButtonText}>{copy.writeFirstPiece}</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.postList}>
          {posts.items.slice(0, 6).map((post, index) => (
            <Pressable
              key={post.id}
              onPress={() => router.push(`/posts/${post.id}`)}
              style={({ pressed }) => [styles.postRow, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={copy.openWriting(post.title || copy.untitled)}
            >
              <Text style={styles.postNumber}>{String(index + 1).padStart(2, "0")}</Text>
              <View style={styles.postText}>
                <Text style={styles.postTitle} numberOfLines={1}>{post.title || copy.untitled}</Text>
                <Text style={styles.postExcerpt} numberOfLines={2}>{post.excerpt || copy.revisitWriting}</Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={tokens.colors.textFaint} />
            </Pressable>
          ))}
        </View>

        <Pressable
          onPress={() => router.push("/(tabs)/growth")}
          style={({ pressed }) => [styles.growthLink, pressed && styles.pressed]}
        >
          <Ionicons name="calendar-outline" size={20} color={tokens.colors.green700} />
          <View style={styles.growthText}>
            <Text style={styles.growthTitle}>{copy.writingHistory}</Text>
            <Text style={styles.growthCopy}>{copy.writingHistoryDescription}</Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={tokens.colors.textFaint} />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function SummaryCell({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.summaryCell}>
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

function BookAction({
  icon,
  title,
  description,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  title: string;
  description: string;
  onPress: () => void;
}) {
  const focus = useKeyboardFocus();

  return (
    <Pressable
      {...focus.focusProps}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionCard,
        pressed && styles.pressed,
        focus.keyboardFocused && styles.focused,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${description}`}
    >
      <Ionicons name={icon} size={21} color={tokens.colors.green700} />
      <View style={styles.actionCopy}>
        <Text style={styles.actionTitle}>{title}</Text>
        <Text style={styles.actionDescription}>{description}</Text>
      </View>
      <Ionicons name="arrow-forward" size={18} color={tokens.colors.textFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: tokens.colors.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  content: { width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 22 },
  summary: {
    minHeight: 84,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderColor: tokens.colors.divider,
  },
  summaryCell: { flex: 1, alignItems: "center" },
  summaryValue: { ...typography.sectionTitle, fontSize: 21, lineHeight: 29, color: tokens.colors.text },
  summaryLabel: { ...typography.eyebrow, marginTop: 2, color: tokens.colors.textMuted },
  summaryDivider: { width: 1, height: 32, backgroundColor: tokens.colors.divider },
  actionGrid: {
    marginTop: 26,
    borderTopWidth: 1,
    borderTopColor: tokens.colors.divider,
  },
  actionCard: {
    minHeight: 82,
    paddingVertical: 15,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: tokens.colors.divider,
  },
  actionCopy: { flex: 1, marginHorizontal: 14 },
  actionTitle: { ...typography.sectionTitle, color: tokens.colors.text },
  actionDescription: { ...typography.meta, marginTop: 3, color: tokens.colors.textMuted },
  sectionHeader: {
    marginTop: 34,
    marginBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: { ...typography.sectionTitle, fontSize: 19, lineHeight: 28, color: tokens.colors.text },
  textButton: { ...typography.meta, color: tokens.colors.green700 },
  empty: { alignItems: "center", paddingVertical: 34, paddingHorizontal: 20 },
  emptyTitle: { ...typography.sectionTitle, marginTop: 12, fontSize: 17, color: tokens.colors.text },
  emptyCopy: { ...typography.meta, marginTop: 6, lineHeight: 20, textAlign: "center", color: tokens.colors.textMuted },
  emptyButton: { marginTop: 18, paddingVertical: 11, paddingHorizontal: 20, borderRadius: tokens.radius.md, backgroundColor: tokens.colors.green700 },
  emptyButtonText: { ...typography.action, color: tokens.colors.textInverse },
  postList: { borderTopWidth: 1, borderColor: tokens.colors.divider },
  postRow: { minHeight: 92, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, borderColor: tokens.colors.divider },
  postNumber: { ...typography.meta, width: 34, color: tokens.colors.textFaint },
  postText: { flex: 1, paddingVertical: 14, paddingRight: 10 },
  postTitle: { ...typography.sectionTitle, color: tokens.colors.text },
  postExcerpt: { ...typography.meta, marginTop: 5, color: tokens.colors.textMuted },
  growthLink: {
    marginTop: 24,
    paddingVertical: 18,
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: tokens.colors.divider,
  },
  growthText: { flex: 1, marginHorizontal: 12 },
  growthTitle: { ...typography.action, color: tokens.colors.text },
  growthCopy: { ...typography.meta, marginTop: 3, color: tokens.colors.textMuted },
  pressed: { opacity: 0.7 },
  focused: keyboardFocusRingStyle,
});
