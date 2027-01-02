---
name: e-comet-doctor
description: Use when e-Comet installation, local MCP startup, browser extension routing, storage, report creation, upload, or host hook behavior fails or remains uncertain, and when the user says e-Comet tools are missing, not answering, asking to sign in, or "worked before".
---

# e-Comet doctor

Base every conclusion on an observed typed result. Absence of a local tool can be a valid remote-only installation and does not prove a broken full installation.

## Triage before any conclusion

Both hosts load tools on demand. Search the host tool catalog for `e-comet` with a large result limit, or search by
exact tool name. A fresh task's start list proves nothing. A truncated search result does not prove absence; use the
host's supported bounded search again or search for the exact capability before calling it unavailable.

| Observed after search | Meaning | Next step |
| --- | --- | --- |
| No e-Comet tools | Installation or enablement is uncertain; in Cowork the remote connector may also be disconnected | Cowork: call host `ListConnectors` filtered for e-Comet. If `ListConnectors` shows the connector connected, verify in Settings → Plugins that e-Comet MCP Tools is under Active (older app versions: Customize → Plugins → Yours), answer any local MCP permission prompt with Continue, and start a new chat (a new Cowork task where the app still shows a separate Cowork tab). Codex: use the [README fallback](https://github.com/e-comet/skills#troubleshooting) to check marketplace, plugin installation and enablement, then start a new task. No local probe is available. |
| Local tools present, remote tools absent | Remote authorization, chat enablement, or connection is uncertain | Codex: call installation `e_comet_diagnose` with `safe_probes` and `codex_mcp_auth`. Cowork: call `ListConnectors`. Apply the connector rules below. |
| Both present | Tools are visible in this task | Continue with the numbered steps below. |

The extension connects through the local MCP. When the local MCP is absent, first resolve that host route; extension
checks cannot explain the missing local tools.

## Typed-result cases

For `ecomet_not_authenticated` and `activation_profile_unavailable`, follow the extension sign-in cases in the shared TROUBLESHOOTING.md. For the latter, run one runtime `extension_snapshot` first: on supported builds it can restore the profile. Give the row's user step only if activation is still not `present`.

For `ozon_seller_bestsellers_report` category clarification, follow [Ozon bestsellers](../../mcp/TROUBLESHOOTING.md#ozon-bestsellers).
Show the suggested paths and wait for the seller before a new request. Keep the other categories.

For `ozon_seller_category_trends` access, category choice or a partial table, follow [Ozon category trends](../../mcp/TROUBLESHOOTING.md#ozon-category-trends).
Only on request, sign a new job for `unread` dates. Combine results only when their `source` labels match.

The host-neutral cases (`BRIDGE_*` causes, extension not installed, disabled or not activated, account mismatch,
`WB_NOT_AUTHENTICATED`, `SELLER_LOGIN_REQUIRED`, `BROWSER_JOB_REJECTED`, `INVALID_TOOL_ARGUMENTS`, `OZON_ROUTE_NOT_READY`, and for `wb_seller_promotion_products` `PROMOTION_FILE_NOT_READY`,
`PROMOTION_FILE_REFUSED`, `ENTITY_NOT_AVAILABLE`, `SELLER_CONTEXT_CHANGED`, `SELLER_ENTITY_CHANGED`), the
extension rules, the answer order, plain examples and common mistakes are in
[TROUBLESHOOTING.md](../../mcp/TROUBLESHOOTING.md): read it before concluding, and give its action when a row
matches. Its owner rule decides the report: a cause owned by the user or an administrator ends with the action and no
report unless the action did not help; one owned by e-Comet gets a report. The rows below add the actions only this
host has. A user prerequisite is not a bug report; `retryDisposition` governs repeats.

Only for `BRIDGE_HOST_START_FAILED` whose message does not name ComSpec, or for `BRIDGE_HOST_NOT_STARTED` after the
e-Comet icon click did not help while the runtime `extension_log` check could not read the log, read
[guided steps](references/guided-steps.md) and follow them; nothing else sends you there.

## Host cases

| Observed | Meaning | User action |
| --- | --- | --- |
| `BROWSER_JOB_REJECTED` (typed `reason`, `exchangeState`, `nextAction`) | Early authorization failure before execution; signed WB and Ozon tools pass `job_id` directly without browser-job hooks | Never repeat `browser_job` automatically. Follow `nextAction` in the shared TROUBLESHOOTING.md table (`check_sign_in`, `match_user`, `wait_for_ozon`, `wait_for_service`, `update_extension`, `ask_before_new_job`, `check_existing_run`, `report_problem`). For `user_mismatch`, have the user check the signed-in account via the e-Comet icon in Chrome without asking for or sharing account identifiers. |
| Remote tools absent after search; Codex `codex_mcp_auth` `not_logged_in`, or Cowork `installState` other than `connected` | Codex configuration shows sign-in not completed; Cowork reports the connector not connected; firm wording only after a host authorization error | Codex: Settings → Plugins → e-Comet MCP Tools → server E-comet → Connect. «По настройкам Codex вход в e-Comet не выполнен: откройте настройки плагина и нажмите Connect у сервера E-comet.» Cowork: plugin card → Connectors → Connect. «Коннектор e-Comet не подключён: нажмите Connect в карточке плагина.» |
| Cowork `installState:"connected"`, `enabledInChat:false` | Connector connected but disabled for this chat | Ask the user to enable e-Comet for this chat; the exact control is an unverified UI detail, describe the action and name no control. «Коннектор e-Comet подключён, но выключен для этого чата: включите его в этом чате.» |
| Only remote tools after search | Basic installation, or a full one whose local MCP did not start | Ask which installation was intended (README: Базовая / Полная); for a full one use the README fallback. |

## Remote connector rules

Give the connector action in the first answer where its evidence appears. A firm authorization conclusion requires
a remote call's host authorization error or a
host system notice naming authorization. Say e-Comet is not authorized and ask the user to connect the remote
connector; until then analytics, live data and reports are unavailable. Cowork `ListConnectors.installState` other
than `connected` supports the distinct conclusion that its connector is not connected, with the Connect action.
Codex `facts.status:"not_logged_in"` supports the qualified wording "According to the
Codex configuration, e-Comet sign-in was not completed" with the same action. `credentials_present` proves only
stored credentials: call `info` if available, and let its host authorization error outrank the snapshot. `missing`,
`ambiguous`, `unknown_status`, and `not_checked` support no authorization claim. Without stronger
evidence, say only that remote tools are not visible and check whether the connector is connected and authorized.

In Cowork `installState:"connected"` with `enabledInChat:false` means connected but disabled for this chat. Ask the
user to enable it for this chat, not to sign in; the per-chat control has no verified label, so describe the action
and name no control. Cowork's Connect action is on the plugin card under Connectors (or
the Connect button on the connectors card). Codex in ChatGPT Desktop: Settings → Plugins → e-Comet MCP Tools →
server E-comet → Connect. Do not give a CLI command as the user's Desktop action. Before concluding that the
remote server is down or answering about a particular organization, call `info` when available: inspect subscription
tier and expiry, and that organization's `read` flag. An expired subscription or absent readable organization is a
specific observation, not a server-down diagnosis. A stored-credentials snapshot or a host `connected` status
before a real call does not establish that the call will succeed.

Only when remote tools fail with an observed network error while local tools work, suggest checking the host's
network permission as a candidate: `Use the internet while making files` under Settings → Capabilities for a chat or
Cowork task in the Claude app (older versions: `Allow network egress`), not for Code; `Allow network access` in Codex. Neither
permission is a diagnosed cause from tool absence alone.

For feedback sending or feedback-specific recovery, call `describe_e_comet_tool({name:"prepare_e_comet_feedback"})` once and follow the returned contract before feedback preparation.

1. For a host launch or bootstrap failure, use the independent [public fallback](https://github.com/e-comet/skills#troubleshooting). If Node can run the packaged file, collect exactly one `node mcp/src/doctor.mjs --json` result. Doctor covers only that Node execution plane.
2. For current local runtime facts, the agent calls `local_bridge_status`. `ok:true` means the response was produced, not that the product is healthy.
3. The agent calls `e_comet_diagnose` with the narrowest scope for installation evidence, runtime extension context, or an exact operation receipt. Installation probes are `storage_write`, `extension_install`, and, only for an observed Codex host, `hook_permissions` and `codex_mcp_auth`; under any other client those two answer `unsupported`. The runtime probes are `extension_snapshot`, which asks a connected extension, and `extension_log`, which reads the extension's own connection log from the browser profile when no connector answers; neither proves a connection. All require `safe_probes`. Repeating a passive read does not guarantee a more specific cause. After the user's step, run the runtime `extension_log` probe, then read `code` from `local_bridge_status`, or repeat the request that failed.
4. Read [DIAGNOSTICS.md](../../mcp/DIAGNOSTICS.md) for exact field and enum meanings and [TROUBLESHOOTING.md](../../mcp/TROUBLESHOOTING.md) for the typed-result cases. After the host is observed, read only [Codex](references/codex.md) or [Claude](references/claude.md).

Signed WB and Ozon tools pass `job_id` directly from `browser_job` and do not require browser-job hooks. Remaining Codex plugin hooks cover update checks and feedback preparation/submission. A successful Codex `hook_permissions` result is a configuration snapshot for the checked installation context, not proof that a hook ran in this task. `ready` means all three expected native handlers (update check and the two feedback handlers) are enabled and trusted. `disabled` means at least one trusted handler is off. `review_required` means at least one handler is new or changed and awaits review. Name the affected safe handler roles. A `not_checked` result with `facts.context:"configuration_probe"` means the bounded inspector failed before a hook inventory was available; use its closed `failure.reason` and `failure.phase` as probe evidence, and do not describe hooks as missing, disabled, or untrusted. For observed ChatGPT Desktop with Codex, direct the user to Settings → Plugins → Personal → e-Comet MCP Tools → Hooks only when a snapshot observed a disabled or review-required handler, and ask to enable and trust all e-Comet handlers in one pass, not only the affected ones: these are the e-Comet plugin's own handlers, and Codex asks to trust them again after the plugin is installed or updated (the README step is Trust all). For observed Codex CLI, use `/hooks` for the corresponding observed action with the same explanation. Do not expose paths, commands, hashes, or raw inspector errors. Do not use a local Codex snapshot to explain Claude Code or Cowork. Missing native hook context is unavailable evidence; missing Cowork cloud context is not device evidence.

For `wb_seller_card_comparison`, use the [comparison diagnostics](../../mcp/DIAGNOSTICS.md#wb-seller-card-comparison).
For `wb_seller_list_orgs`, use the [company catalog diagnostics](../../mcp/DIAGNOSTICS.md#wb-seller-company-catalog).
For `SELLER_PORT_UNAVAILABLE` or `ENTITY_CATALOG_UNAVAILABLE` on either tool, ask the seller to open
`seller.wildberries.ru` in the connected browser profile or refresh the open tab. Wait for the cabinet and company menu
to load. For `SELLER_CONTEXT_CHANGED`, the selected cabinet changed or its tab became unavailable. If the tab was
closed, ask the seller to reopen it in the connected profile. Check the active company with the seller and confirm
which cabinet they want to use. Ask before requesting another `browser_job`.
`multiple_seller_documents` means leave one Wildberries Seller tab in the connected profile and wait until it loads.
For a comparison with `comparison_orphan`, use one ready Seller tab. Ask the seller to choose before authorizing with
explicit `org`, or ask them to select a different company manually in the cabinet.
For `period_out_of_range`, show `periodWindow`. For `period_unavailable`, offer the today, week, month and quarter
buttons or their exact dates. If calendar access is unconfirmed, ask the seller to check the periods in their WB Seller cabinet.
If a write may have happened, preserve the full article set, company, dates, requested `sizeDetails` and pinned file status. Use the existing workbook
link or the same WB file in «Загрузки». Use company history if only the comparison may have been created. A new order
needs the seller's specific decision. Continue a running job with its existing `runId`.

## Existing Ozon workbook

On explicit upload request, pass a completed bestsellers export's `artifact_id` to `ozon_market_workbook` in the same
session, or select a readable seven-day XLSX up to 2 MiB on a Windows, macOS or Linux desktop. Linux dialogs require
system Zenity. The desktop requests confirmation if the destination differs or could not be verified ahead of time.
Stop on cancellation and follow the specific failure message. Ask before selecting a fresh file after an expired or
changed reference. For uncertain exchange or upload use remote finish with the original upload_id. Only
upload_required permits another send with the same selection. At the retry limit check finish and report the
outcome. If the receipt reports `unrecognized_workbook_metadata`, the file was kept for investigation and needs
no repeat upload.
