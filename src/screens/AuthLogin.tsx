import React from "react";
import { Image } from "expo-image";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/auth/AuthContext";
import { AppError } from "@/components/state/AppError";
import { extractAuthToken } from "@/lib/authResponse";
import { buildAuthRoute, resolvePostAuthRedirect } from "@/lib/authRedirect";
import { apiPost } from "@/lib/api";
import { COOKIE_SESSION_TOKEN } from "@/lib/authToken";
import { formatKstDateTime } from "@/lib/dateTime";
import { ApiError, normalizeApiError } from "@/lib/errors";
import { useAppLanguage } from "@/localization/LanguageProvider";
import { LanguageSwitch } from "@/localization/LanguageSwitch";
import { navigateFromAppRoot } from "@/navigation/rootNavigation";
import { tokens } from "@/theme/tokens";

const glsoopIcon = require("../../assets/images/icon.png");

type LoginResponse = {
  ok: boolean;
  message?: string;
  token?: string;
  reactivation_required?: boolean;
  scheduled_purge_at?: string | null;
};

type PendingReactivation = {
  email: string;
  pw: string;
  message: string;
  scheduledPurgeAt?: string | null;
};

function formatReactivationDeadline(iso?: string | null) {
  return formatKstDateTime(iso);
}

export default function AuthLogin() {
  const router = useRouter();
  const { copy } = useAppLanguage();
  const params = useLocalSearchParams<{ redirect?: string }>();
  const { signIn } = useAuth();
  const redirect = params?.redirect ? String(params.redirect) : undefined;

  const [email, setEmail] = React.useState("");
  const [pw, setPw] = React.useState("");
  const passwordInputRef = React.useRef<TextInput>(null);
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [error, setError] = React.useState<ReturnType<typeof normalizeApiError> | null>(null);
  const [pendingReactivation, setPendingReactivation] = React.useState<PendingReactivation | null>(
    null
  );
  const [reactivationBusy, setReactivationBusy] = React.useState(false);

  async function finishLogin(res: LoginResponse) {
    const nextAuthToken =
      Platform.OS === "web" ? COOKIE_SESSION_TOKEN : extractAuthToken(res);
    if (!nextAuthToken) {
      setMessage(copy.missingAuthToken);
      return;
    }

    await signIn(nextAuthToken);
    await navigateFromAppRoot(resolvePostAuthRedirect(redirect));
  }

  async function onReactivate() {
    if (!pendingReactivation || reactivationBusy) return;

    setReactivationBusy(true);
    setMessage(null);
    setError(null);

    try {
      const res = await apiPost<LoginResponse>("/api/login/reactivate", {
        email: pendingReactivation.email,
        pw: pendingReactivation.pw,
      });
      if (!res?.ok) {
        setPendingReactivation(null);
        setMessage(res?.message || copy.reactivateFailed);
        return;
      }

      setPendingReactivation(null);
      await finishLogin(res);
    } catch (e) {
      const rawMessage = e instanceof Error ? e.message : "";
      if (e instanceof ApiError && e.status && e.status < 500) {
        setPendingReactivation(null);
        setMessage(rawMessage || copy.reactivateFailed);
        return;
      }
      setPendingReactivation(null);
      setError(normalizeApiError(e));
    } finally {
      setReactivationBusy(false);
    }
  }

  async function onLogin() {
    setBusy(true);
    setMessage(null);
    setError(null);

    try {
      const res = await apiPost<LoginResponse>("/api/login", { email, pw });
      if (!res?.ok) {
        setMessage(res?.message || copy.loginFailed);
        return;
      }
      if (res?.reactivation_required) {
        setPendingReactivation({
          email,
          pw,
          message: res.message || copy.reactivateRequired,
          scheduledPurgeAt: res.scheduled_purge_at ?? null,
        });
        setMessage(res.message || copy.reactivateRequired);
        return;
      }

      await finishLogin(res);
    } catch (e) {
      const rawMessage = e instanceof Error ? e.message : "";
      if (e instanceof ApiError && e.status && e.status < 500) {
        setMessage(rawMessage || copy.loginFailed);
        return;
      }
      setError(normalizeApiError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="auth-login-screen">
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            <View style={styles.headerRow}>
              <Pressable
                onPress={() => router.back()}
                style={styles.backBtn}
                accessibilityRole="button"
                accessibilityLabel={copy.back}
              >
                <Text style={styles.backText}>←</Text>
              </Pressable>
              <LanguageSwitch />
              <View style={styles.headerSpacer} />
            </View>

            <View style={styles.brandBlock}>
              <View style={styles.logoFrame}>
                <Image
                  source={glsoopIcon}
                  style={styles.logoImage}
                  contentFit="cover"
                  transition={120}
                />
              </View>
              <Text style={styles.h1}>{copy.login}</Text>
              <Text style={styles.sub}>{copy.loginSubtitle}</Text>
            </View>

            <View style={styles.panel}>
              {error ? (
                <View style={styles.block}>
                  <AppError error={error} />
                </View>
              ) : null}

              <View style={styles.form}>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder={copy.email}
                  placeholderTextColor={tokens.colors.inputPlaceholder}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  textContentType="emailAddress"
                  returnKeyType="next"
                  // Keep the native keyboard open while advancing to the password.
                  blurOnSubmit={false}
                  onSubmitEditing={() => passwordInputRef.current?.focus()}
                  style={styles.input}
                  editable={!busy && !reactivationBusy}
                  testID="login-email-input"
                />
                <TextInput
                  ref={passwordInputRef}
                  value={pw}
                  onChangeText={setPw}
                  placeholder={copy.password}
                  placeholderTextColor={tokens.colors.inputPlaceholder}
                  secureTextEntry
                  autoComplete="password"
                  textContentType="password"
                  returnKeyType="go"
                  onSubmitEditing={() => {
                    if (!busy && !reactivationBusy && email && pw) {
                      void onLogin();
                    }
                  }}
                  style={styles.input}
                  editable={!busy && !reactivationBusy}
                  testID="login-password-input"
                />

                <Pressable
                  onPress={onLogin}
                  disabled={busy || reactivationBusy || !email || !pw}
                  testID="login-submit-btn"
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    (busy || reactivationBusy || !email || !pw) && styles.primaryBtnDisabled,
                    pressed && !busy && styles.primaryBtnPressed,
                  ]}
                >
                  <Text style={styles.primaryBtnText}>{busy ? copy.loggingIn : copy.login}</Text>
                </Pressable>

                {message ? <Text style={styles.helper}>{message}</Text> : null}

                <View style={styles.linkGroup}>
                  <Pressable
                    onPress={() => router.push(buildAuthRoute("/(auth)/forgot-password", redirect))}
                    style={styles.linkButton}
                  >
                    <Text style={styles.link}>{copy.forgotPassword}</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => router.push(buildAuthRoute("/(auth)/signup", redirect))}
                    style={styles.linkButton}
                  >
                    <Text style={styles.link}>{copy.signup}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal transparent visible={!!pendingReactivation} animationType="fade">
        <View style={styles.modalOverlay} testID="login-reactivation-modal">
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{copy.reactivate}</Text>
            <Text style={styles.modalDescription}>
              {copy.reactivateDescription}
            </Text>
            <Text style={styles.modalMessage}>
              {pendingReactivation?.message || copy.reactivateRequired}
            </Text>
            {pendingReactivation?.scheduledPurgeAt ? (
              <Text style={styles.modalMeta}>
                {copy.scheduledDeletion(formatReactivationDeadline(pendingReactivation.scheduledPurgeAt))}
              </Text>
            ) : null}

            <View style={styles.modalButtons}>
              <Pressable
                onPress={() => {
                  if (reactivationBusy) return;
                  setPendingReactivation(null);
                  setMessage(copy.reactivateCancelled);
                }}
                style={[styles.modalBtn, styles.modalBtnCancel]}
                disabled={reactivationBusy}
                testID="login-reactivation-cancel-btn"
              >
                <Text style={[styles.modalBtnText, styles.modalBtnTextCancel]}>{copy.cancel}</Text>
              </Pressable>

              <Pressable
                onPress={() => void onReactivate()}
                style={[styles.modalBtn, styles.modalBtnPrimary]}
                disabled={reactivationBusy}
                testID="login-reactivation-continue-btn"
              >
                <Text style={[styles.modalBtnText, styles.modalBtnTextPrimary]}>
                  {reactivationBusy ? copy.reactivating : copy.reactivateContinue}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: tokens.colors.bg },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: tokens.space.xl,
    paddingTop: tokens.space.md,
    paddingBottom: tokens.space.xl * 1.5,
  },
  container: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    gap: tokens.space.md as any,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerSpacer: { width: 36, height: 36 },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: tokens.radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: tokens.colors.surfaceStrong,
    borderWidth: 1,
    borderColor: tokens.colors.border,
  },
  backText: { fontSize: 18, fontWeight: "600", color: tokens.colors.text },
  brandBlock: {
    alignItems: "center",
    paddingTop: tokens.space.md,
    paddingBottom: tokens.space.sm,
    gap: tokens.space.sm as any,
  },
  logoFrame: {
    width: 78,
    height: 78,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: tokens.colors.surface,
    borderWidth: 1,
    borderColor: tokens.colors.border,
  },
  logoImage: {
    width: "100%",
    height: "100%",
  },
  h1: { fontSize: 28, fontWeight: "600", color: tokens.colors.text, letterSpacing: 0 },
  sub: {
    maxWidth: 270,
    textAlign: "center",
    fontSize: tokens.font.body,
    fontWeight: "500",
    color: tokens.colors.textMuted,
    lineHeight: 22,
  },
  panel: {
    borderWidth: 1,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.xl,
    backgroundColor: tokens.colors.surfaceStrong,
    padding: tokens.space.lg,
    gap: tokens.space.sm as any,
  },
  block: { marginBottom: tokens.space.xs },
  form: { gap: tokens.space.sm as any },
  input: {
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong,
    backgroundColor: tokens.colors.white,
    borderRadius: tokens.radius.lg,
    paddingHorizontal: tokens.space.lg,
    paddingVertical: 14,
    fontSize: tokens.font.body,
    fontWeight: "500",
    color: tokens.colors.text,
  },
  primaryBtn: {
    backgroundColor: tokens.colors.green700,
    borderRadius: tokens.radius.lg,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: tokens.space.sm,
  },
  primaryBtnPressed: { opacity: 0.92 },
  primaryBtnDisabled: { opacity: 0.5 },
  primaryBtnText: { color: "white", fontSize: 15, fontWeight: "500" },
  helper: { fontSize: tokens.font.small, color: tokens.colors.textMuted, marginTop: 4 },
  linkGroup: {
    marginTop: tokens.space.xs,
    gap: tokens.space.xs as any,
  },
  linkButton: {
    alignItems: "center",
    paddingVertical: tokens.space.xs,
  },
  link: {
    fontSize: tokens.font.small,
    color: tokens.colors.green900,
    fontWeight: "500",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: tokens.colors.overlay,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: tokens.space.lg,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    maxHeight: "84%",
    backgroundColor: tokens.colors.surfaceStrong,
    borderRadius: tokens.radius.xl,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    padding: tokens.space.xl,
    gap: tokens.space.sm as any,
  },
  modalTitle: {
    fontSize: tokens.font.h1,
    fontWeight: "600",
    color: tokens.colors.text,
  },
  modalDescription: {
    fontSize: tokens.font.body,
    color: tokens.colors.text,
    lineHeight: 22,
  },
  modalMessage: {
    fontSize: tokens.font.small,
    color: tokens.colors.textMuted,
    lineHeight: 20,
  },
  modalMeta: {
    fontSize: tokens.font.small,
    color: tokens.colors.green900,
    fontWeight: "500",
  },
  modalButtons: {
    flexDirection: "row",
    gap: tokens.space.sm as any,
    marginTop: tokens.space.sm,
  },
  modalBtn: {
    flex: 1,
    borderRadius: tokens.radius.lg,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  modalBtnCancel: {
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.borderStrong,
  },
  modalBtnPrimary: {
    backgroundColor: tokens.colors.green700,
    borderColor: tokens.colors.green700,
  },
  modalBtnText: {
    fontSize: tokens.font.small,
    fontWeight: "500",
  },
  modalBtnTextCancel: {
    color: tokens.colors.text,
  },
  modalBtnTextPrimary: {
    color: tokens.colors.textInverse,
  },
});
