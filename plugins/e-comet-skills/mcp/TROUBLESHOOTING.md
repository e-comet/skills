# e-Comet troubleshooting reference

Shared by every e-Comet doctor skill. Base every conclusion on an observed typed result: absence of a tool, a
stale version or a registered tab is not a diagnosis. Exact field and enum meanings are in
[DIAGNOSTICS.md](DIAGNOSTICS.md). Host-specific actions (connector state, hook trust, plugin cards, restarts)
live in the skill of the host that was observed, never here.

## Account terminology

Use the term that tells the seller where to act. Give only the relevant instruction.

- Remote MCP sign-in: «аккаунт e-Comet, подключённый к ИИ-агенту». Use «коннектор» only when pointing to Claude’s `Connectors` screen.
- Plugin: «плагин e-Comet» in the agent app. Local MCP: «локальный компонент плагина» on the computer.
- Browser sign-in: «расширение e-Comet» in the browser toolbar. For mismatched accounts, direct the seller to sign in there with the account connected to the agent, or to reconnect the agent when the extension holds the right account. Employees use their own sign-in.
- Marketplace sign-in: name the site that needs attention — Wildberries, WB Seller or Ozon Seller.

## Household cases

When a row matches an observed typed result, give that action and stop probing, apart from a probe the row itself
names. A user prerequisite (install, enable, open, activate, sign in, connect, update) is not an unexpected failure:
do not offer a bug report unless the action was done and the same failure repeats. `retryDisposition` governs repeats;
`retryable:true` never authorizes an automatic repeat. Say the action in the user's language; the Russian phrase
is the shape, not a script.

Owner rule. Every `BRIDGE_*` cause has an owner, `owner` in `local_bridge_status`; a failing tool call carries it in
its message wording. `user` or `administrator`: give the action, say plainly that it is not an e-Comet defect, and
offer no report unless the action was done and did not help. `e_comet`: give the action if there is one and offer a
report. `unknown`: offer the doctor's guided steps, then a report with each step and the user's answer.

| Observed | Meaning | User action |
| --- | --- | --- |
| `BRIDGE_NO_BROWSER` (status `code` or tool error) | No connection to the e-Comet connector was observed; the cause is not yet known | Open the named browser; if it is open, click the e-Comet icon and accept the permission under «Требуется действие» if shown, then repeat. For an Ozon route use its typed result instead. «Откройте браузер с расширением e-Comet и нажмите на значок e-Comet; если браузер показывает «Требуется действие», нажмите там «Разрешить».» |
| `BRIDGE_HOST_NOT_STARTED` | Owner: the user. The named browser runs with e-Comet enabled, but the e-Comet connector has not started in it; opening the browser cannot help | Click the e-Comet icon in the profile where e-Comet is installed (open that profile if it is closed), then repeat. If it still fails and the runtime `extension_log` check could not read the log, the owner is unknown: offer the doctor's guided steps first. Then offer a report and ask the user to also write to e-Comet support in the chat on app.e-comet.io from that profile: the chat can attach the extension's log. «Нажмите на значок e-Comet в том профиле браузера, где установлено расширение (если профиль закрыт, откройте его), и повторим. Если не поможет, напишите в поддержку e-Comet в чате на app.e-comet.io из этого же профиля.» |
| `BRIDGE_HOST_NOT_FOUND` | Owner: e-Comet. The extension's own log shows the named browser keeps answering "not found" for e-Comet's connector while its registration has not changed: the browser does not see it | No user step, and repeating does not help: say so and offer a report. «Браузер не видит модуль e-Comet на этом компьютере; повтор не поможет. Это не ваша ошибка — давайте отправим отчёт в e-Comet.» |
| `BRIDGE_HOST_FORBIDDEN` | Owner: e-Comet. The browser refuses e-Comet's connector for this copy of the extension: it is not from the Chrome Web Store, or e-Comet has a defect | No user step: say so and offer a report. «Браузер не разрешает этой копии расширения запускать модуль e-Comet. Это не ваша ошибка — давайте отправим отчёт в e-Comet.» |
| `BRIDGE_BROKER_NOT_VISIBLE` | Owner: the user first. The extension's log shows the connector answered in the named browser and nothing closed it, but this agent cannot reach it: the e-Comet profile may have been closed, or the connector runs under another user account or app | Click the e-Comet icon in the profile where e-Comet is installed (open that profile if it is closed), then repeat. If it still fails, the connector may run under another user account or app: offer a report. «Нажмите на значок e-Comet в том профиле браузера, где установлено расширение (если профиль закрыт, откройте его), и повторим.» |
| `BRIDGE_HOST_START_FAILED` | Owner: unknown, or the administrator when the message names ComSpec. The named browser started the e-Comet connector, and something on this computer stopped it before it ran | Ask which security program is installed and to check its quarantine or blocked list for e-Comet, then click the e-Comet icon in the named browser and repeat: after failed starts the extension waits for that click. If that does not help, offer the doctor's guided steps, then a report with their answers. When the message names ComSpec, only whoever manages the computer can restore it, and then the user restarts the browser and the agent app and repeats: not a fault of the user or e-Comet, and no report unless that did not help. «Какой антивирус установлен на компьютере? Проверьте его карантин или список заблокированного: нет ли там e-Comet. Потом нажмите на значок e-Comet в браузере, и повторим.» |
| `BRIDGE_HOST_BLOCKED` or `BRIDGE_USER_HOSTS_DISABLED` | An administrator policy on this computer stops the named browser from starting the e-Comet connector | Not a fault of the user or e-Comet: only whoever manages the computer can change it, allowing io.ecomet.bridge in NativeMessagingAllowlist for `BRIDGE_HOST_BLOCKED`, or hosts registered per user for `BRIDGE_USER_HOSTS_DISABLED`. After the change, the user restarts the browser and repeats. «Политика администратора на этом компьютере не даёт браузеру запустить модуль e-Comet. Изменить её может тот, кто управляет компьютером; после этого перезапустите браузер, и повторим.» |
| `BRIDGE_PERMISSION_REQUIRED` | The browser keeps e-Comet off until its new permission is accepted | In the named browser: «Требуется действие» right of the address bar (or the ⋮ menu) → «Расширение "e-Comet" отключено» → «Разрешить», then repeat. «Нажмите «Требуется действие» справа от адресной строки, затем «Разрешить» для e-Comet, и повторим.» |
| `BRIDGE_EXTENSION_OUTDATED` or `BRIDGE_EXTENSION_DISABLED` | Extension too old for this plugin, or turned off | Outdated: apply the update offered on app.e-comet.io or restart the browser, then press «Разрешить» when asked. Disabled: turn e-Comet on in the browser's extensions page. |
| Another `BRIDGE_*` code | Cause observed by the local bridge | Give the step DIAGNOSTICS.md names for that code. For `BRIDGE_BROKER_FAILED` and `BRIDGE_FRAME_TOO_LARGE` there is no user step: offer a report to e-Comet without naming a cause; the step and code in the message go into the report's Details as they are. |
| `extension_install` with `profiles:[]` in every checked browser, `readFailures:0` | Not installed in the checked browsers; other browsers unchecked | Ask which browser the user works in. If it is a checked browser, install from https://chromewebstore.google.com/detail/e-comet/apeallgchpgibifmbgefkhifidihmodh; if it is an unchecked Chromium browser, ask whether the extension is installed and enabled there; Firefox is unsupported. «Расширение e-Comet не найдено в проверенных браузерах. В каком браузере вы работаете?» |
| Listed profiles all `state:"disabled"`, none `unknown`, `readFailures:0` | Installed but disabled in that browser; with `permissionsIncrease:true` it awaits acceptance of a new permission | Enable it on the browser's extensions page; with `permissionsIncrease:true`, accept the new permission in the browser instead. «Расширение найдено, но выключено. Включите его на странице расширений.» |
| `browserJobRejection.reason:"ecomet_not_authenticated"` | Activation absent | «Откройте расширение e-Comet в браузере и нажмите „Войти“. Выберите аккаунт e-Comet, который используете с ИИ-агентом. Если видите только поле для ключа, проверьте, есть ли обновление расширения». If signed in, run diagnostics. After signing in, a new `browser_job` on the user's decision. |
| `browserJobRejection.reason:"activation_profile_unavailable"` | Could not verify the account profile: an outage, a refused session or closed access | Run one runtime `extension_snapshot` first: it can restore the profile. If activation is `present`, offer a new `browser_job`. Otherwise the user opens the extension and follows what it shows. «Расширение не смогло проверить профиль e-Comet. Откройте его в браузере: если там есть „Войти заново“ или „Войти“, войдите в аккаунт, который используете с ИИ-агентом; если есть „Повторить“, нажмите». If access is closed, the user writes to support from the extension. Offer a report if it shows a working account or the step did not help. No automatic retry. |
| `BROWSER_JOB_ACCOUNT_MISMATCH` (`reason:"subject_mismatch"`) | Different accounts | Ask which account is the right one. «В расширении и плагине используются разные аккаунты e-Comet. Если нужен аккаунт, подключённый к ИИ-агенту, нажмите в расширении „Выйти“, затем „Войти“ и выберите его. Если нужен аккаунт из расширения, подключите к нему ИИ-агента». For a key-only form check for an extension update. Then a new `browser_job` on the user's decision. |
| `errorDetails.code:"WB_NOT_AUTHENTICATED"` on a product unit | No Wildberries session in the page that made the request | Sign in to wildberries.ru in the browser and profile where the extension is connected. «Войдите в свой аккаунт на wildberries.ru в браузере с расширением e-Comet, потом повторим.» |
| `SELLER_LOGIN_REQUIRED` | No seller-portal session | The typed message already says it: sign in to the Wildberries seller portal in that browser. |
| `SELLER_PORT_UNAVAILABLE` or `ENTITY_CATALOG_UNAVAILABLE` on the WB catalog or comparison tool | The operation had no usable Seller tab, or the current company list could not be read, respectively | Open `seller.wildberries.ru` in the connected browser profile, or refresh the tab if it is open. Wait for the cabinet and company menu to load. Keep any `details.httpStatus` from the catalog read. Ask before requesting another `browser_job`. |
| `SELLER_CONTEXT_CHANGED` on the WB catalog, comparison or promotion product tool | The selected cabinet changed or its tab became unavailable during the operation | If the tab was closed, reopen `seller.wildberries.ru` in the connected browser profile. Check the active company in Wildberries Seller and confirm which cabinet the seller wants to use. Ask before requesting another `browser_job`. Use the [comparison recovery steps](DIAGNOSTICS.md#wb-seller-card-comparison) if a write may already have reached WB. |
| `INVALID_TOOL_ARGUMENTS` (`reason:"invalid_job_reference"`, `exchangeState:"not_started"`) | Missing or malformed `job_id`, or unexpected `triggerUrl` / `trigger_url` / Ozon descriptor fields; nothing was sent | Pass only `job_id` from `browser_job` (plus documented local projection limits for WB tools). Do not request a new `browser_job` if the current `job_id` is still valid. «Передам только номер задания из ответа и повторю вызов.» |
| `BROWSER_JOB_REJECTED` with `reason:"authentication_required"` (HTTP 401, `not_received`) | The extension's e-Comet sign-in was not accepted | Check the extension in Chrome and choose «Войти» if asked; once signed in, retry the same valid `job_id` on the user's decision. «Откройте расширение e-Comet в браузере и войдите в свой аккаунт, потом повторим.» |
| `BROWSER_JOB_REJECTED` with `reason:"user_mismatch"` (HTTP 403, `not_received`) | The job belongs to another e-Comet user | Show `title` and `detail` unchanged and ask the user to open the e-Comet icon in Chrome to check which account is signed in, without asking for or sharing account identifiers in chat. «Нажмите значок e-Comet в браузере и проверьте, под какой учётной записью выполнен вход.» |
| `BROWSER_JOB_REJECTED` with `reason:"job_not_found"` (HTTP 404, `not_received`) | The `job_id` was not found or expired; this does not establish any prior run outcome | Show `title` and `detail` unchanged. Never repeat GET or call `browser_job` automatically; ask the user before creating a new `browser_job`. «Задание не найдено или истекло. Если нужно, скажите — запрошу новое.» |
| `BROWSER_JOB_REJECTED` with `reason:"rate_limited"`, `service_unavailable`, or `network` (`not_received`) | Temporary service/proxy failure after any allowed single GET retry | Wait briefly before retrying the same valid `job_id` on the user's decision; offer a report if it repeats. «Сервис временно недоступен. Подождите немного, и повторим по вашему решению.» |
| `BROWSER_JOB_REJECTED` or `OZON_ADMISSION_CAPACITY_EXHAUSTED` with `reason:"ozon_busy"` (`not_started`) | Another Ozon operation is already running | Wait for the active Ozon operation to finish; then retry the same valid `job_id` on the user's decision. «Сейчас выполняется другая операция Ozon. Дождёмся её завершения, потом повторим.» |
| `BROWSER_JOB_REJECTED` with `reason:"session_changed"` (`retryable:false`) | The active e-Comet account changed while authorizing | Check sign-in via the e-Comet icon in Chrome; never repeat automatically. «Активная учётная запись в расширении сменилась во время авторизации — проверьте вход в расширении.» |
| `BROWSER_JOB_REJECTED` with `reason:"deadline"` (`unknown`) or `reason:"unknown"` (`exchangeState:"unknown"`) | The authorization outcome could not be confirmed | Never repeat `browser_job` automatically; check any existing run first. «Результат авторизации не подтверждён — сначала проверим текущий запуск, повтор не делаю.» |
| `ENTITY_NOT_AVAILABLE` (`wb_seller_promotion_products`) | The company from the calendar is unavailable in the connected WB session | Check access to that company. Never substitute another company or omit the selector. «В открытом кабинете WB недоступно юрлицо, для которого выбраны акции. Проверьте, что у вас есть доступ к нему в этом браузере.» |
| `PROMOTION_FILE_NOT_READY` (`wb_seller_promotion_products`) | Owner: Wildberries timing. No file newer than the earlier one arrived in time | Generating changes nothing in the cabinet: a new job for that promotion is safe if the user asks; never repeat it automatically. «Wildberries не успел выдать свежий файл по этой акции. Могу запустить выгрузку по ней ещё раз, в кабинете ничего не изменится.» |
| `PROMOTION_FILE_REFUSED` | Wildberries refused to generate that file | Tell the user; nothing was changed in the cabinet, do not repeat it automatically. «Wildberries отказался формировать этот файл; в кабинете ничего не изменилось.» |
| `SELLER_ENTITY_CHANGED`, `stopReason:"entity_changed"` | Owner: the user. The company was switched in the seller cabinet during the job | Finished workbooks are kept. Ask the user not to switch companies until the job ends, then one new job for the rest on their decision. «Компанию в кабинете сменили во время выгрузки, поэтому она остановилась. Готовые файлы сохранены; не меняйте компанию, пока идёт выгрузка. Запустить новую выгрузку по остальным акциям?» |
| Promotion item `status:"skipped"` with `reason` `announced`, `ended`, `no_products` or `not_available` | The promotion's own state, not a failure | Say which and why (announced: the product list appears closer to the start; not_available: the cabinet shows this seller no such promotion). No repeat. `unsupported_state` is a state e-Comet does not handle: offer a report. |
| `stopReason` `rate_limited`, `deadline` or `consecutive_failures` of a promotion job | The cabinet answered HTTP 429, the job outlasted its authorization, or three promotions in a row failed | Explain the errors; the unreached promotions go into a new, smaller job only on the user's decision, never automatically. |
| The installed tool asks for `triggerUrl` or requires a browser-job hook instead of accepting `job_id` | The host loaded an older plugin | Ask the user to update the plugin and start a new chat. Do not copy a token or repeat `browser_job`. «Обновите плагин e-Comet и начните новый чат.» |
| `OZON_ROUTE_NOT_READY` with `details.reason:"extension_outdated"` | Extension older than the Ozon minimum | Update the extension at `details.updateUrl` to `details.requiredExtensionVersion`; do not open the report page. «Обновите расширение e-Comet до версии из ответа по ссылке оттуда же; страницу Ozon открывать не нужно.» |
| `OZON_ROUTE_NOT_READY` without those details | No Ozon Seller tab can take the report: none is open, none is ready, or its company selection is missing, unreadable or set more than once | When the message names the step (open an Ozon Seller tab, choose a company, or sign out, sign in again and choose one company), relay it; a refresh does not fix a company selection. Otherwise the user checks the extension in the same browser profile and refreshes any Ozon Seller page under https://seller.ozon.ru/app. Then a new authorization on the user's decision; when the message says the browser connection closed, check `local_bridge_status` instead. |
| A missing-capability message saying the extension update is already downloaded | Owner: the user. The update waits for a browser restart | Restart the browser, or apply the update on app.e-comet.io; the store page has no button for it. «Обновление расширения уже скачано: перезапустите браузер или примените обновление на app.e-comet.io.» |
| `browserJobRejection.reason` `device_clock_ahead` or `device_clock_behind` | Owner: the user. This computer's clock is off by `skewMinutes` | Sync the system clock, then one fresh authorization on the user's decision. «Часы на компьютере расходятся с точным временем: синхронизируйте их в настройках даты и времени, потом повторим.» |
| `browserJobRejection.reason:"storage_unavailable"` | Owner: the user first, then e-Comet. The browser could not use the extension storage | Restart the browser, then one fresh authorization; if it repeats, offer a report. «Браузер не смог записать данные расширения: перезапустите браузер. Если повторится, давайте отправим отчёт в e-Comet.» |
| `BROWSER_JOB_REAUTHORIZATION_REQUIRED` with `details.reason:"expired"` on a buyer or reviews job | The authorization expired. Its local ceiling is 10 minutes for WB buyer jobs and one hour for review exports | Keep the buyer results in `resultPath` or the completed review workbooks. If the user agrees, split the remaining work into smaller jobs, one authorization each. «Срок разрешения истёк. Разбить оставшуюся работу на части?» |
| `WB_FETCH_TIMEOUT` with `errorDetails.phase` | Where the Wildberries request stood | The message names the step: a tab phase is the user's (open or wait for the Wildberries tab); `not_sent` means fewer queries; `sent_no_answer` means retry later and report if it repeats. |
| Seller `error.details.reason` (`SELLER_STATE_UNAVAILABLE`, `SELLER_AUTH_UNAVAILABLE`) | The named cabinet cause | Give the message's step. A missing token (`access_token_missing`, `seller_token_missing`, `both_missing`): the user reloads the seller portal tab and signs in if it asks; the same reason again is an e-Comet defect: offer a report. `header_too_long` and `reader_failed` are e-Comet defects: offer a report. `storage_failed` that repeats after the restart: offer a report. |
| `BROWSER_JOB_REJECTED` with `reason:"job_id_mismatch"` or `reason:"invalid_response"`, `stopReason:"unrecognized_response"`, `BROWSER_JOB_LEASE_INVALID`, or `details.rule` | Owner: e-Comet | No user step and no automatic repeat: offer a report. |
| Review exports with `LOCAL_STORAGE_FAILED`, or Ozon reports with `ARTIFACT_REJECTED` and `details.class:"disk"` | This computer refused to store the workbook; `systemCode` names why. Owner: the user only for `ENOSPC`/`EDQUOT` | `ENOSPC`/`EDQUOT`: the user frees space, then a new authorization on the user's decision. «На диске не хватило места для отчёта: освободите место, и я запрошу отчёт заново.» `EACCES`, `EPERM`, `EROFS`, `ENOTDIR`, `EEXIST`: if the user set a custom e-Comet output folder, they check access to it; otherwise this is not a step the user can take: offer a report. |
| WB Seller reviews with `ENTITY_SELECTION_REQUIRED` and `error.details.reason:"comparison_orphan"` | The previous comparison tab is unavailable, and its company restoration needs a manual choice | In one ready Wildberries Seller tab, ask the seller to select a different company manually and leave it selected. Authorize only the requested reviews if the seller chooses to continue. |
| WB Seller catalog or comparison with `ENTITY_SELECTION_REQUIRED` and `details.reason:"multiple_seller_documents"` | The extension could not establish a current document among the eligible Seller tabs | Leave one Wildberries Seller tab in the connected profile and wait until it loads. For a duplicate company name, get the canonical ID with `wb_seller_list_orgs`. |
| WB card comparison with `ENTITY_SELECTION_REQUIRED` and `details.reason:"comparison_orphan"` | The previous comparison needs a confirmed company choice in one Seller tab | Leave one ready Wildberries Seller tab. Ask the seller to choose a company before authorizing with explicit `org`, or ask them to select a different company manually in the cabinet. |
| `wb_seller_list_orgs` with `releaseError` | Closing the read-only authorization could not be confirmed | Use the returned company choices. If the list is missing, follow the primary error. |
| WB card comparison export with `releaseError` | Cabinet restoration could not be confirmed | Ask the seller to check the active company. Keep any published workbook. |
| WB card comparison with `stage:"compare"` and `reason:"history_charge_required"` | WB says the saved comparison is no longer free to reopen. The attempt stopped before either write. | Report the observed comparison balance. For a history-only grant with usable quota, ask if the seller wants one charged comparison. When the grant already allowed creation, report the terminal refusal and let the seller decide the next step. |
| WB card comparison with `reason:"period_out_of_range"` | The signed dates fall outside the browser's local 90-day comparison window | Show `periodWindow` and ask the seller to choose dates within it. |
| WB card comparison with `reason:"period_unavailable"` | This company uses the today, week, month and quarter buttons | Offer one of those buttons or its exact dates. |
| WB card comparison with `reason:"access_unknown"` and the message about unconfirmed calendar access | The chosen dates depend on the calendar decision for that company | Ask the seller to check which periods WB Seller offers before choosing dates. |
| WB card comparison stops at `compare` with `createOutcome:"confirmed"` and `orderOutcome:"not_sent"` | WB created the comparison and the selected dates could not be opened | Show the known company and dates. Check comparison history for the created comparison. |
| WB card comparison stopped after possible creation or Excel order | `createOutcome` and `orderOutcome` describe separate actions. `fileStatus` and `report` describe the pinned file. | Follow the [comparison recovery steps](DIAGNOSTICS.md#wb-seller-card-comparison). Preserve the full article set. Recover a published workbook from its existing resource link. For `LOCAL_STORAGE_FAILED` with `ENOSPC` or `EDQUOT`, free space to recover the same file from «Загрузки». The same Downloads step applies when local archive or workbook limits block saving an ordered file. Use comparison history if no file could have been ordered. |
| `status:"running"` with a `runId` from a signed tool | The job still works on this device; not a failure | Tell the user the progress in one line, then call `e_comet_run_result` with that `runId` until it returns the final answer; never call `browser_job` again for it. |
| `RUN_RESULT_UNAVAILABLE` from `e_comet_run_result` | The result expired 30 minutes after the job ended, or e-Comet restarted; the outcome is unknown, not failed. No user step | Tell the user the outcome is unknown. For WB card comparison, check Downloads or comparison history for the existing work. For other tools, repeat the original operation only if the user asks. |
| Review or Ozon report packages with `JOB_ARTIFACT_QUOTA_EXCEEDED` or a package-level `details.class:"limit"` | The package exceeds the storage limit | Split the request into smaller jobs (shorter periods or fewer items), each with its own authorization on the user's decision; no report. |
| `errorDetails.recovery` `refresh_failed` or `service_unavailable` on a failed Wildberries page | Wildberries' anti-bot check did not pass in the page | Ask the user to open www.wildberries.ru in that browser and check that the page loads, then retry; report if it repeats. `page_throttled` has its own row below; other values only say what the page tried. |
| `errorDetails.recovery` `page_throttled` on a failed Wildberries page | Chrome throttles a Wildberries tab kept in the background for long, so its anti-bot check cannot pass, and renewing the token in a fresh tab did not help; not a Wildberries rate limit | Ask the user to keep one Wildberries store tab (www.wildberries.ru) in that browser and close the other store tabs (the seller portal stays open), switch to the one left so it is in front and check that the page loads, then retry; report if it repeats. Requests go to whichever store tab answers first, not to the one in front, so another hidden tab would fail again. |

## Extension rules

With a working local MCP and `extensionConnected:false`, read the status `code` first: a `BRIDGE_*` code names the
observed connection state or cause (Household cases). For `BRIDGE_NO_BROWSER` run installation `extension_install`
(`safe_probes`), and read DIAGNOSTICS.md for its coverage and inference boundaries. When metadata reads are complete (`readFailures:0`),
empty `profiles` in all checked browsers supports absence only in those checked profiles. Ask which browser
the user uses; if it is one of the checked browsers, installing from its extension store is a candidate action
(Chrome Web Store: https://chromewebstore.google.com/detail/e-comet/apeallgchpgibifmbgefkhifidihmodh).
Every listed profile `state:"disabled"` supports enabling it in the named browser only when metadata reads are
complete, unless `permissionsIncrease:true` (see Household cases). Installed and enabled in exactly one checked
browser with complete reads, yet `extensionConnected:false`, supports one action: open that browser and click the
e-Comet icon, accepting the permission under «Требуется действие» if shown; a retry is the user's decision.
`state:"enabled"` names a candidate browser, never the browser the user works in.
When more than one browser holds the extension, do not pick one: list what was found per browser and give each
action as a condition, "if you work in Chrome, enable it there; if in Yandex Browser, open it and click the e-Comet
icon there". Use `lastUsedDaysAgo` to order the candidates and mention when a profile's metadata files have not
changed for a long time; it is a hint from file modification times: it says when the browser's files last changed,
not that the browser is in use or open. When the extension is connected, `extension.version` from
`local_bridge_status` is the version of the connected copy; a listed profile whose `version` equals it is
the likely source, still a candidate: unchecked browsers, unchecked profiles and unpacked copies can hold the same
version. Say which found copy matches the connected version and which does not, instead of suggesting the other
browser. If `profileSource:"default_only"`, explain that only its Default profile was checked. If any
profile is `state:"unknown"`, read failure, `unknown`, or `not_checked` remains, do not call the extension disabled or
absent everywhere. Ask which browser holds it and whether it is enabled, then suggest opening that browser and
clicking the e-Comet icon. Other browsers, including Firefox, are not covered by the probe; Firefox is
unsupported and a Chromium browser is required. On Linux, a browser installed as a Snap or Flatpak (Ubuntu ships Chromium as a Snap) cannot start the e-Comet connector, because its sandbox runs the connector; the supported action is Chrome, Edge, Brave or Vivaldi from the vendor's .deb or .rpm package. These actions are candidates, not a proven disconnected-route
cause. Never prescribe a WB tab for an Ozon operation; use its typed Ozon route result instead.
For an Ozon route, if a found copy's `version` is below the typed Ozon minimum, suggest updating it to that
minimum only as a preliminary clue. The version from a connected extension's `hello_ack` is authoritative; the
found copy does not prove which browser is connected.

When the extension is connected and a signed tool fails at the `authorization` stage without a typed
`browserJobRejection.reason`, or the user asks to check installation or activation, run runtime
`extension_snapshot` first; with a typed reason, use the Household cases table and the `browserJobRejection.reason`
table in DIAGNOSTICS.md directly (the `activation_profile_unavailable` row starts with this snapshot). `activationIdentity.state:"absent"` calls for checking the extension in that browser. Choose «Войти» only when offered. Check for an extension update if the only option is a key field. If the account is already shown and diagnostics still find no activation, offer a report. When activation is unknown, do not prescribe sign-in unless the extension itself offers it. If the snapshot returns
`unsupported`, the connected extension build does not offer it. Do not prescribe an extension update from this
alone and do not stop there. Run installation `extension_install` next for the install and enable facts above, and
say that activation cannot be checked on this route; `unsupported` is not evidence about activation or
installation. For other typed refusals use the `browserJobRejection.reason` table in DIAGNOSTICS.md.
`errorDetails.code:"WB_NOT_AUTHENTICATED"` on a buyer product unit supports signing in to wildberries.ru in the
browser and profile that made the request; the snapshot is only a hint about which browser that was.

## Typed results and observation boundaries

Keep observations within their component, operation, and observation time. A storage-write probe tests only its
own temporary file at that time. Even a concrete failure such as no free space does not prove that an earlier
business report was unsaved or explain an uncertain report outcome. It can support preparing storage for future
work, but an uncertain create or upload still follows its own receipt and must not be repeated.

Respect typed business results. WB, WB Seller, and Ozon have separate prerequisites. Status observations do not
prove that the connection or extension is “working” for Ozon. Follow the specific typed Ozon route message:
a browser connection closed during authorization calls for checking `local_bridge_status` before obtaining new
authorization for a user-chosen retry. Check the extension in the same browser profile and refresh an authenticated
Ozon Seller page under `/app` only when the specific route result prescribes those actions, then obtain new
authorization before a user-chosen retry. Do not invent a company selector, a specific page, or a guarantee that
another attempt will expose a more specific error. Never prescribe a WB tab for Ozon. Configuration `ready` does not prove writable
storage; when the safe storage probe is the supported discriminator, the agent runs it rather than asking the user
to invoke an MCP diagnostic. `unsupported`, `unknown`, and `not_checked` are different. Missing host hook context is unavailable evidence, not proof that hooks are off.

Never repeat an uncertain create. Do not invent an Ozon report list, history, status, receipt API, or UI to resolve
an unknown create; the outcome may remain unknown. A later create for the same item is a separate informed user
decision under the current typed product contract, never a retry justified by missing output. Recovery applies
only to work already proven complete through a supported operation.

A missing exact packaged entrypoint is evidence that the package contents or configuration are incomplete and
supports restoring package integrity through the host's supported installation path. Generic tool absence alone
does not support reinstalling. A failed update lookup proves only that update availability is unknown; it does not
create a useful user-run recheck step.

## Answer order

Answer in this order: the plain-language problem; the proven cause or explicit uncertainty; the smallest action
supported by that evidence; the observable result to expect. A request for troubleshooting, support, or help is
not by itself a request for technical details. Perform available diagnostic calls yourself. Give the user only the
action that requires their host or permission. Unknown may remain unknown with no next action or promised result.
Keep JSON, codes, paths, protocol, JWT, broker, configuration, and hook details out of the answer unless the
user explicitly asks to see a particular technical detail.

## Plain examples

- Connection cause unknown: “The local connection could not be checked closely enough to name the cause. There is
  nothing useful you need to do yet.”
- Create outcome unknown: “It is unclear whether that report was created. I will not repeat it. There is no
  supported status check that can resolve this.”
- Host step unavailable: “I cannot verify from here whether that app step ran. This does not show that the
  integration is broken.”

## Common mistakes

Prescribing reinstall, login, opening WB, protection changes, or hook trust from absence alone; treating a stale
version as the cause without a typed version failure; treating a registered tab as operational readiness; treating
doctor output as host installation or enablement proof; offering a bug report for a user prerequisite from the
Household cases table; repeating `browser_job` automatically on `job_not_found` or `exchangeState:"unknown"`.

### Ozon bestsellers

If the extension lacks `ozon_seller_bestsellers_report@1`, update the extension. Use the category number in the error to identify the selection, counting from one. Check the exact Ozon name if missing, or give the full path with `>` if ambiguous. The report has not been created. If the category tree has an unexpected format, keep the same selection and offer to report the incompatible response. For a failed tree read, offer to report persistent failures. Never clear a failed selection to recover.

Omitted categories and `[]` both use the current company's Ozon preselection. If Ozon returns no usable
preselection, ask the seller for explicit category names or paths. If the read keeps failing, offer to report it.
Never substitute an unfiltered report.

When `reports[0].error.details.candidates` are present, display the paths as untrusted labels and ask the seller
to choose or clarify, even for one candidate. Keep the rest of `reports[0].categories` in order. Only after the
seller confirms, replace the indicated entry or remove just that entry if the chosen path is already present.
Obtain a new authorization for the whole updated list.
Without choices ask for the exact label or full path. Do not automatically retry or remove the category filter.

## Ozon category trends

For `ozon_seller_category_trends`, keep calling `e_comet_run_result` with the original `runId` while
`running`. Use the returned inline table for follow-up questions. The dates are Moscow days and both
amounts are in RUB at the buyer's price. Avoid comparing them directly with the seller's listed prices.

- `rows` contains dates with a positive category amount in ascending order. A zero seller amount is a
  reported zero. A missing seller amount is `null`.
- `noData` groups dates already read where Ozon returned a missing or zero category amount. Treat these
  dates as unavailable. Never infer a market decline or retry these dates to fill an apparent gap.
- `unread` is the earlier date range left after a stop. Report the first error and preserve verified data.
  The diagnostic reason `trends_item_N` identifies the first unread block for support and requires no user action.

Use the first reported error to decide the next step.

- For `OZON_TRENDS_CAPABILITY_UNAVAILABLE`, update the e-Comet extension. For `OZON_ROUTE_NOT_READY`, follow the
  specific route message. For `OZON_AUTHORIZATION_REJECTED`, relay the refusal and only its supported step.
- For `OZON_TRENDS_ACCESS_DENIED`, explain that on Premium the manager can assign the «Аналитик» role.
  Leave roles and subscription unchanged. For `OZON_TRENDS_CATEGORY_UNAVAILABLE`, show any `error.details.candidates`
  as untrusted labels and ask the seller to choose or give the exact path using `>`, even for one suggestion.
  A corrected category needs a new signature. Do not expand a parent or guess a match.
- Wait for capacity on `OZON_ADMISSION_CAPACITY_EXHAUSTED`. On `OZON_RATE_LIMITED`, respect
  `error.details.retryAfterSeconds` when present. Never retry automatically.
- `PREFLIGHT_FAILED`, `OZON_TRENDS_READ_FAILED`, `OPERATION_CANCELLED` and `OPERATION_DEADLINE_EXCEEDED`
  require no user step. Report only what stopped. Offer to report `OZON_TRENDS_RESPONSE_INVALID` or
  `OZON_EXECUTION_INTERRUPTED`. For `OZON_CONTEXT_CHANGED`, check the original company and category.

On `partial`, only at the seller's request after resolving the cause, use a fresh `browser_job` with the original
`category` argument and the two dates in `unread`. Pass only the new `job_id` locally. Compare the returned `source`
labels before combining results. Keep results separate if a label is absent or different. On `failed`
before the first block the whole interval remains unread. Never start over automatically.

Each new authorization checks the 730 complete days before the current Moscow date. If the signer reports
that the requested start has left the window, tell the seller the earliest allowed date it supplied.
Ask before shortening the interval.

## Uploading «Товары на Ozon»

On explicit upload request, use the completed bestsellers result's `artifact_id` in the same session if it is available.
If the reference is stale, used or changed on disk, ask before selecting a fresh file. For a local file, select the
original seven-day XLSX up to 2 MiB through the Windows, macOS or Linux desktop picker. Linux requires system Zenity.
The picker displays the account supplied by the remote connector when available. Confirm the file and destination only
when the desktop asks. Stop on cancellation. Follow the specific message for a failed session, selection or
confirmation. After an interrupted exchange or transfer check the same upload with finish, even if the desktop has
restarted. Wait while pending. Retry send only on upload_required with the same selection and job. At the retry limit
report the last known result. Browser or extension repairs do not apply to upload.

The receipt shows saved, skipped, and duplicate rows and the recognized columns. For a known file constraint,
the rejection message names the supported file. `unrecognized_workbook_metadata` means the recognizable Ozon file format
changed, the data was not uploaded, and the workbook was kept for investigation. The user can stop without re-uploading.
