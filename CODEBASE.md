# Mobile code boundaries

| Classification | Modules | Rule |
| --- | --- | --- |
| Current | `app/`, `src/screens/`, API services, writing-campaign `model.ts` and `writingEventPosts.ts` | Use server activity, prompts, dates and progress. |
| Required compatibility | Hidden growth/bookmarks routes, auth/storage migrations, `dailyWritingCampaign.ts` facade | Preserve old links and exports until callers/data migration are verified. |
| Historical implementation | `src/features/writingCampaign/legacy/dailyWritingCampaign.ts` | Old local catalogue/calendar. No active screen/service imports. |
| Development | `app/ui-kit.tsx`, E2E flags and fixtures | Tooling is separate from the product flow. |
| Isolated preview branch | `feature/uiux-web-preview` | Demo API/storage changes belong to that branch; do not merge them into the production API layer. |

The current model requires an explicit server-derived status. Its presentation
helpers do not invent a live campaign from the device date when the API returns
inactive. The compatibility facade preserves historical exports and behaviour.
The campaign key containing `prototype` remains a stable API/storage identifier.

Run `npm run check:boundaries`, `npm run typecheck`, `npm run lint`, and the
home/model E2E specs after changes. Repository code is the source of truth;
product planning lives in the local `glsoop-docs` vault.
