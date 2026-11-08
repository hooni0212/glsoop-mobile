import { ApiError } from "@/lib/errors";
import { DEMO_PAPERS } from "./papers";

// UI review fixture adapter. Its JSON shapes follow the server routes and existing E2E
// fixtures; all mutations stay in this browser and are never sent to production.
type Row = Record<string, any>;
type DemoState = { me: Row; posts: Row[]; lists: Row[]; drafts: Record<string, Row>; comments: Row[]; blocked: string[] };
const KEY = "glsoop.uiux-demo.v1";
const now = () => new Date().toISOString();
const samples = [
  [101, 2, "여울", "느린 아침", "조금 늦게 피는 꽃도\n자신의 계절을 놓치지는 않는다.\n\n오늘은 나에게도\n그만큼의 시간을 주기로 했다.", "poem"],
  [102, 3, "서윤", "돌아오는 길", "집으로 돌아오는 길에\n늘 지나치던 나무를 보았다.\n\n어제와 다르지 않은 풍경이\n오늘은 조금 다정했다.", "essay"],
  [103, 4, "도하", "여백", "아무것도 쓰지 않은 날에도\n마음에는 문장이 자라고 있었다.", "short"],
  [104, 2, "여울", "창가", "창문을 열자 바람이 들어왔다.\n미처 이름 붙이지 못한 마음도\n잠깐은 가벼워졌다.", "short"],
  [105, 3, "서윤", "작은 약속", "하루에 한 번은\n내 마음의 안부를 묻기로 했다.\n\n괜찮다는 대답이 없어도\n묻는 일을 그만두지는 않기로.", "poem"],
];
function initial(): DemoState {
  return { me: { id: 1, name: "숲의 방문자", nickname: "숲의 방문자", email: "visitor@example.invalid", bio: "", about: "", level: 1, xp: 0, streak_days: 0, max_streak_days: 0, follower_count: 0, following_count: 2, remember_login_enabled: false, is_verified: true },
    posts: samples.map(([id, uid, name, title, content, category], i) => ({ id, user_id: uid, author_id: uid, nickname: name, author_nickname: name, author_name: name, display_name: name, title, content, category, created_at: new Date(Date.now() - (i + 1) * 86400000).toISOString(), like_count: 8 - i, bookmark_count: 0, user_liked: 0, user_bookmarked: 0, visibility: "public", comment_policy: "logged_in", hashtags: "일상,기록", template: "paper01" })),
    lists: [{ id: "1", name: "모아둔 문장", description: "", ids: [] }], drafts: {}, comments: [], blocked: [] };
}
let memory: DemoState | null = null;
const previews = new Map<string, Row>();
function state(): DemoState {
  if (memory) return memory;
  try { if (typeof localStorage !== "undefined") memory = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { /* Fresh sample on unavailable storage. */ }
  return memory ??= initial();
}
function save() { if (typeof localStorage !== "undefined") localStorage.setItem(KEY, JSON.stringify(state())); }
const escape = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]!));
function wrap(text: string, width: number) {
  const lines: string[] = [];
  text.split("\n").forEach(line => { let chunk = "", size = 0; for (const c of line) { const n = c.charCodeAt(0) > 255 ? 1 : 0.55; if (size + n > width) { lines.push(chunk); chunk = ""; size = 0; } chunk += c; size += n; } lines.push(chunk); });
  return lines.slice(0, 30);
}
function card(row: Row, page = 0) {
  const layout = row.layout_json || {};
  const box = layout.text_box || { x: .23, y: .354, w: .56, h: .405, align: "center", font_scale: 1, line_height: 1.45 };
  const titleBox = layout.title_box || { x: .24, y: .248, w: .54, h: .124, align: "center", font_scale: 1 };
  let text = String(row.content_pages?.[page] ?? row.content ?? "").replace(/<!--.*?-->/gs, "").replace(/<[^>]*>/g, "");
  const fontSize = 17 * (box.font_scale || 1);
  const lines = wrap(text, Math.max(8, box.w * 500 / fontSize));
  const align = box.align || "center", anchor = align === "left" ? "start" : align === "right" ? "end" : "middle";
  const x = 500 * (box.x + (align === "left" ? 0 : align === "right" ? box.w : box.w / 2));
  const lineHeight = fontSize * (box.line_height || 1.45);
  const y = box.y * 666 + Math.max(fontSize, (box.h * 666 - lines.length * lineHeight) / 2 + fontSize);
  const titleX = (titleBox.x + titleBox.w / 2) * 500;
  const paper = row.template === "paper02" || layout.canvas?.presetId === "paper02" ? DEMO_PAPERS.paper02 : DEMO_PAPERS.paper01;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="666" viewBox="0 0 500 666"><image href="${paper}" width="500" height="666" preserveAspectRatio="xMidYMid slice"/><g fill="#37372f" font-family="serif">${titleBox.hidden ? "" : `<text x="${titleX}" y="${(titleBox.y + titleBox.h / 2) * 666}" text-anchor="middle" font-size="${16 * (titleBox.font_scale || 1)}">${escape(row.title || "")}</text>`}<text x="${x}" text-anchor="${anchor}" font-size="${fontSize}" letter-spacing="${box.letter_spacing || 0}">${lines.map((line, i) => `<tspan x="${x}" y="${y + i * lineHeight}">${escape(line)}</tspan>`).join("")}</text>${layout.footer_box?.hidden ? "" : '<text x="470" y="630" text-anchor="end" font-size="11">글숲</text>'}</g></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
export function demoImageUrl(path: string): string | null {
  if (path.startsWith("data:image/")) return path;
  if (!path.includes("feed-images")) return null;
  const url = new URL(path, "https://demo.invalid");
  const id = url.pathname.split("/").pop() || "";
  const row = previews.get(id) || state().posts.find(p => String(p.id) === id);
  if (row) return card(row, Math.max(0, Number(url.searchParams.get("page") || 1) - 1));
  if (url.pathname.endsWith("/preview")) return card(Object.fromEntries(url.searchParams));
  return null;
}
function decorate(p: Row) {
  const image = `/api/feed-images/post/${p.id}`;
  return { ...p, image_url: image, primary_image: image, images: [image], render_images: { primary_image: image, images: [image], page_count: 1, has_multiple: false } };
}
export async function demoRequest(rawPath: string, method: string, input?: unknown): Promise<any> {
  const url = new URL(rawPath, "https://demo.invalid"), p = url.pathname, b = (input || {}) as Row, s = state();
  const ok = (result: Row = {}) => { if (method !== "GET") save(); return { ok: true, ...result }; };
  if (p === "/api/me") { if (method !== "GET") Object.assign(s.me, b); return ok(s.me); }
  if (p === "/api/login") return ok({ token: "uiux-local-demo-session", user: s.me });
  if (p === "/api/logout") return ok();
  if (p === "/api/runtime-config") return ok({ legal: { versions: {}, urls: { terms: "https://www.glsoop.com/terms", privacy: "https://www.glsoop.com/privacy", guidelines: "https://www.glsoop.com/guidelines" } }, safety: { report_enabled: true, block_enabled: true, report_reasons: [{ code: "spam", label: "스팸 또는 광고", target_types: ["post", "user"] }, { code: "abuse", label: "욕설 또는 괴롭힘", target_types: ["post", "user"] }] } });
  if (p.startsWith("/api/writing-events/")) return ok({ event: { active: true, key: "daily-writing", title: "글숲 한달 글쓰기 프로젝트", total_days: 30, current_day: 1, completed_days: 0, local_date_key: now().slice(0, 10), prompt_label: "오늘의 글감" }, today_prompt: { key: "day-01", day: 1, title: "지금 마음에 오래 남아 있는 장면", body: "잘 쓰려고 애쓰지 말고, 떠오르는 문장부터 천천히 적어보세요.", default_category: "short", suggested_hashtags: [] }, prompts: [], progress_steps: [], posts: [] });
  if (p === "/api/drafts") { if (method === "DELETE") s.drafts = {}; return ok({ drafts: Object.values(s.drafts) }); }
  if (p.startsWith("/api/drafts/")) { const id = decodeURIComponent(p.split("/").pop()!); if (method === "DELETE") delete s.drafts[id]; else if (method === "PUT") s.drafts[id] = { draft_key: id, ...b }; return ok({ draft: s.drafts[id] }); }
  if (p === "/api/feed-images/preview/sessions") {
    const id = `preview-${Date.now()}`; previews.set(id, b);
    const pages = Array.isArray(b.content_pages) ? b.content_pages.filter((x: string) => x.trim()) : [b.content];
    const images = pages.map((_: string, i: number) => `/api/feed-images/preview/sessions/${id}?page=${i + 1}`);
    return ok({ primary_image: images[0], images, has_multiple: images.length > 1, render_images: { primary_image: images[0], images, page_count: images.length, page_cap: 8, preview_session_id: id, expires_at: new Date(Date.now() + 1800000).toISOString() } });
  }
  if (p === "/api/posts" && method === "POST") {
    const id = Date.now(); s.posts.unshift({ ...b, id, user_id: 1, author_id: 1, nickname: s.me.nickname, display_name: s.me.nickname, author_nickname: s.me.nickname, created_at: now(), like_count: 0, user_liked: 0, user_bookmarked: 0 }); s.me.streak_days = 1;
    return ok({ post_id: id, post: decorate(s.posts[0]) });
  }
  if (p === "/api/posts" || /^\/api\/users\/\d+\/posts$/.test(p)) {
    let posts = s.posts.filter(x => !s.blocked.includes(String(x.author_id)));
    if (p.includes("/users/")) posts = posts.filter(x => String(x.author_id) === p.split("/")[3]);
    if (url.searchParams.get("category") && url.searchParams.get("category") !== "all") posts = posts.filter(x => x.category === url.searchParams.get("category"));
    if (url.searchParams.get("sort") === "oldest") posts = [...posts].reverse();
    if (url.searchParams.get("sort") === "likes") posts = [...posts].sort((a, b) => b.like_count - a.like_count);
    const offset = Number(url.searchParams.get("offset") || 0), limit = Number(url.searchParams.get("limit") || 20);
    return ok({ posts: posts.slice(offset, offset + limit).map(decorate), has_more: offset + limit < posts.length });
  }
  if (p === "/api/search") { const q = (url.searchParams.get("q") || "").toLowerCase(); const posts = s.posts.filter(x => `${x.title} ${x.content} ${x.nickname}`.toLowerCase().includes(q)); const authors = [...new Map(s.posts.filter(x => String(x.nickname).includes(q)).map(x => [x.author_id, { id: x.author_id, nickname: x.nickname, display_name: x.nickname, post_count: s.posts.filter(y => y.author_id === x.author_id).length, follower_count: 3 }])).values()]; return ok({ posts: posts.map(decorate), authors, has_more: false }); }
  const postMatch = p.match(/^\/api\/posts\/(\d+)(?:\/(.*))?$/);
  if (postMatch) {
    const post = s.posts.find(x => String(x.id) === postMatch[1]); if (!post) throw new ApiError("글을 찾을 수 없어요.", { status: 404 });
    const action = postMatch[2];
    if (action === "toggle-like") { post.user_liked = post.user_liked ? 0 : 1; post.like_count += post.user_liked ? 1 : -1; return ok({ liked: !!post.user_liked, like_count: post.like_count }); }
    if (action === "bookmark-lists") return ok({ lists: s.lists.map(l => ({ ...l, contains: l.ids.includes(String(post.id)), item_count: l.ids.length })) });
    if (action === "related") return ok({ posts: s.posts.filter(x => x.id !== post.id).slice(0, 3).map(decorate) });
    if (action === "report") return ok({ message: "이 브라우저의 체험 기록에 저장했어요." });
    if (action === "comments") { if (method === "POST") { const comment = { id: Date.now(), post_id: post.id, content: b.content, author: { id: 1, nickname: s.me.nickname, display_name: s.me.nickname }, created_at: now(), status: "active", like_count: 0 }; s.comments.push(comment); return ok({ comment }); } return ok({ comments: s.comments.filter(c => c.post_id === post.id), pagination: { total: s.comments.filter(c => c.post_id === post.id).length, has_more: false } }); }
    if (method === "DELETE") { s.posts = s.posts.filter(x => x.id !== post.id); return ok(); }
    if (method === "PUT") Object.assign(post, b);
    return ok({ post: decorate(post) });
  }
  if (/^\/api\/users\/\d+\/profile$/.test(p)) { const id = Number(p.split("/")[3]), post = s.posts.find(x => x.author_id === id); return ok({ user: id === 1 ? s.me : { id, nickname: post?.nickname || "숲의 작가", name: post?.nickname, bio: "일상의 작은 장면을 적습니다." }, stats: { post_count: s.posts.filter(x => x.author_id === id).length, like_count: 8, follower_count: 3, following_count: 2 }, viewer: { is_following: false } }); }
  if (p.includes("/toggle-follow")) return ok({ following: true, follower_count: 4 });
  if (p === "/api/bookmarks/lists" || p === "/api/bookmarks/lists/recent") {
    if (method === "POST") { const list = { id: String(Date.now()), name: b.name || "새 폴더", description: b.description || "", ids: [] }; s.lists.push(list); return ok({ list }); }
    return ok({ lists: s.lists.map(l => ({ ...l, item_count: l.ids.length })) });
  }
  const listMatch = p.match(/^\/api\/bookmarks\/lists\/([^/]+)(?:\/items(?:\/([^/]+))?)?$/);
  if (listMatch) { const list = s.lists.find(l => l.id === listMatch[1]); if (!list) throw new ApiError("폴더를 찾을 수 없어요.", { status: 404 });
    if (p.includes("/items")) { if (method === "POST") { const id = String(b.postId ?? b.post_id); if (!list.ids.includes(id)) list.ids.push(id); } if (method === "DELETE") list.ids = list.ids.filter((id: string) => id !== listMatch[2]); s.posts.forEach(x => x.user_bookmarked = s.lists.some(l => l.ids.includes(String(x.id))) ? 1 : 0); return ok({ posts: s.posts.filter(x => list.ids.includes(String(x.id))).map(decorate), has_more: false }); }
    if (method === "PATCH") Object.assign(list, b); if (method === "DELETE") s.lists = s.lists.filter(l => l.id !== list.id); return ok({ list });
  }
  if (p.startsWith("/api/notifications")) return ok({ notifications: [], unread_count: 0, has_more: false });
  if (p.startsWith("/api/growth/") || p === "/api/quests/active") return ok({ summary: { level: 1, current_xp: 0, next_level_xp: 100, today_xp: 0, weekly_posts: s.posts.filter(x => x.author_id === 1).length, streak_days: s.me.streak_days, max_streak_days: s.me.streak_days, title: "첫 문장" }, achievements: [], campaigns: [], quests: [], top_posts: [], activity: [], records: [] });
  if (p === "/api/entitlements/me") return ok({ entitlements: [] });
  if (p.startsWith("/api/cosmetics")) return ok({ profile: {}, owned: [], inventory: [], catalog: [] });
  if (p === "/api/me/blocks") return ok({ users: s.blocked.map(id => ({ id, nickname: s.posts.find(x => String(x.author_id) === id)?.nickname })) });
  if (/^\/api\/users\/\d+\/block$/.test(p)) { const id = p.split("/")[3]; s.blocked = method === "DELETE" ? s.blocked.filter(x => x !== id) : [...new Set([...s.blocked, id])]; return ok({ blocked: method !== "DELETE" }); }
  if (p === "/api/marketing-push-consent") return ok({ marketing_push_opt_in: false });
  if (p.includes("/sessions")) return ok({ sessions: [] });
  if (p.includes("/followers") || p.includes("/followings")) return ok({ users: [], has_more: false });
  if (["/api/ux-events", "/api/share-events", "/api/push-tokens"].includes(p)) return ok();
  if (p === "/api/store/catalog") return ok({ products: [{ id: "monthly", product_key: "premium_monthly", platform: "apple", product_type: "subscription", entitlement_key: "premium:glsoop", is_active: true, meta: { billing_period: "monthly" }, title: "글숲 프리미엄 월간", description: "광고 없이 문장을 간직하세요.", store_sku: "glsoop_premium_monthly", billing_period: "monthly", price: 1100, currency: "KRW" }, { id: "yearly", product_key: "premium_yearly", platform: "apple", product_type: "subscription", entitlement_key: "premium:glsoop", is_active: true, meta: { billing_period: "yearly" }, title: "글숲 프리미엄 연간", description: "일 년의 문장을 함께 모아요.", store_sku: "glsoop_premium_yearly", billing_period: "yearly", price: 11000, currency: "KRW" }] });
  if (p === "/api/me/profile-photo") return ok({ allowed: false, has_photo: false });
  throw new ApiError("이 기능은 웹 체험 범위에 포함되지 않아요.", { status: 501, code: "DEMO_UNSUPPORTED" });
}
