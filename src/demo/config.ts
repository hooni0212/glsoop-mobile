import { Platform } from "react-native";

// Opt-in only: App Store builds continue to use the real server unchanged.
export const UIUX_DEMO = Platform.OS === "web" && process.env.EXPO_PUBLIC_UIUX_DEMO === "true";

export function initializeUiuxDemo() {
  if (!UIUX_DEMO || typeof window === "undefined") return;
  if (new URLSearchParams(window.location.search).get("reset") === "1") {
    Object.keys(localStorage).filter((key) => key.startsWith("glsoop") || key.startsWith("@glsoop"))
      .forEach((key) => localStorage.removeItem(key));
    window.history.replaceState(null, "", "/");
  }
  // A synthetic session identifies this browser's isolated sample account, never a credential.
  if (!localStorage.getItem("glsoop_auth_token_v1")) {
    localStorage.setItem("glsoop_auth_token_v1", "uiux-local-demo-session");
  }
  localStorage.setItem("glsoop.public_ugc_notice_ack", JSON.stringify({
    versionKey: "public-ugc-notice.v1", acknowledgedAt: new Date().toISOString(),
  }));
}
