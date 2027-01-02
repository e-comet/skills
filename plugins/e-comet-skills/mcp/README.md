# e-Comet local MCP

Codex and Claude launch `src/server.mjs` directly over STDIO with the `node` command. The server has no npm runtime
dependencies; all required source modules are included in this directory. Node.js 22+ is required.

From the installed plugin root, run `node mcp/src/doctor.mjs --json` to inspect bootstrap metadata and storage
configuration without starting the MCP server. The command always prints one JSON document when collection completes;
failed checks still exit with status 0. It does not register or contact the browser bridge, remove retained files, or
contact the extension, e-Comet, or a marketplace. The output identifies only the Node process that ran the doctor. A
successful result does not prove that the desktop host installed or enabled this plugin, launches this copy, or runs its
trusted hooks.

`brokerVersion` and `extension.version` identify different components; version skew alone does not
establish a failure cause. `extensionConnected:false` means there is no effective extension route; the
status `code` names the cause observed, not proof of it.
All signed tools need `browser_job_by_id@1` (extension 1.6.14+) and their own capabilities.
For example, the single Ozon promotion report capability dates from 1.5.6, but that version cannot resolve job IDs.
An authenticated Ozon Seller `/app` page suffices for that report. Ozon company context comes only from the
`sc_company_id` cookie; the extension does not depend on Vue, Vuex, Axios defaults, or a visible company label.
Feedback is independent of bridge
and extension readiness; its optional history is bounded current-session history supplied by
the trusted host hook. The explicit history choice remains required. Cowork gives plugins no history, so a Cowork
report goes without it and its upload grant is copied by the agent, accepted only for e-Comet storage.

Feedback failures provide only closed diagnostic evidence in `error.details`: the operation, reason,
system code, HTTP status, and optional public module/line context. No raw paths, messages, stacks,
upload secrets, or history are exposed there. A source location helps investigation; it does not prove
the root cause. Explain the supplied safe evidence and next action without guessing missing causes.
`UPLOAD_UNCERTAIN` and `FEEDBACK_SUBMISSION_FAILED` mean delivery cannot be confirmed; ask for user
direction and never automatically repeat submission or restart the flow. On success, say only that
the report was sent to e-Comet. The archive has a 32 MiB aggregate limit; the chosen history option
is never silently changed and truncation markers are not inserted.

`local_bridge_status` reports one closed `code`: `connected`, `connecting`, or the cause observed when
the browser bridge does not answer (see [DIAGNOSTICS.md](DIAGNOSTICS.md)), plus Wildberries-tab readiness.
It reports facts, not a global next action: recovery depends on the user's task and the selected typed
tool's result. It also reports the connected extension's version and family-specific Ozon capability
verdicts; these observations are informational and never replace the typed tool's own capability gate.
Storage-dependent calls return the typed `LOCAL_STORAGE_UNAVAILABLE` outcome when no valid host
plugin-data root or explicit store override exists. The browser bridge files and the feedback hook secret
remain in shared profile state, outside host-specific plugin-data output, so concurrently running
supported hosts find the same bridge and verify the same signatures.

The canonical source and tests live in the private skills repository. This directory is the build of its
`src/plugins/e-comet-skills/mcp/src/` TypeScript and JavaScript sources.

The MCP never listens on a network port. After it starts, it registers a small native messaging host for the
browsers; the e-Comet extension starts that host through the browser, and every MCP process connects to it through a
per-user local channel. Chrome lets only the official e-Comet Chrome Web Store extension start the host. The extension
asks once for its permission to connect to the local app, in Chrome's own alert. The local MCP stores full WB
responses and artifacts in local files. Ozon search positions and category trends return inline tables.

WB result files use UTF-8 NDJSON with one fetched unit per line.

- product card: `{ jobId, nmId, key, url, response }`;
- search: `{ jobId, queryIndex, query, page, url, response }`;
- check-by-query card: `{ jobId, kind: "card", product_id, url, response }`;
- check-by-query search: `{ jobId, kind: "search", query, page, url, response }`;
- recommendations: `{ jobId, nmId, page, url, response }`.

The original WB payload is at `response.data.body`. Product-card responses may additionally contain
`response.warehouseNames`, a best-effort map of warehouse ID to the locally known display name.

Full responses and artifacts use `PLUGIN_DATA` or `CLAUDE_PLUGIN_DATA` when supplied by the host. If both are absent,
the local MCP uses the per-user e-Comet application-data directory. Both use owned `local-mcp-output-v2` children;
bridge status identifies the selected backend. Invalid declared paths fail explicitly. Absolute `ECOMET_LOCAL_AGENT_RESULT_DIR`, `ECOMET_LOCAL_AGENT_ARTIFACT_DIR`, and
`ECOMET_FEEDBACK_ARTIFACT_DIR` values override only their corresponding store. POSIX directories are created or
repaired to mode `0700` and files to `0600`; Windows relies on ACL inheritance from the selected current-user directory.

Local tools:

- `wb_product_card` — discovers and executes signed live product-card requests;
- `wb_search_by_query` — discovers and executes signed live WB search requests;
- `wb_check_by_query` — checks whether one article appears in search for up to 100 phrases, optionally under WB search
  filters, without reporting a position;
- `wb_filters_by_query` — returns the search-filter characteristics and categories, with complete value lists, for up
  to 50 phrases, merged by filter; the connected extension must support the job type;
- `wb_recommendations_by_product` — discovers and executes signed recommendation-shelf requests;
- `wb_seller_reviews` — exports original WB seller-review XLSX reports through the authenticated seller portal;
- `wb_seller_list_orgs` — lists WB Seller companies and their canonical IDs for reviews, card comparison and promotion files.
- `wb_seller_card_comparison` — exports the original card-comparison XLSX for a signed set of 2–5 articles in the active or explicitly selected company.
- `wb_seller_promotion_products` — returns the seller cabinet's own product XLSX files (eligible, participating, excluded)
  for 1–50 chosen WB promotions through one `browser_job` authorization and one local call; it leaves participation and discounts unchanged;
- `prepare_e_comet_feedback` — prepares one local e-Comet issue-report archive after explicit user consent;
- `submit_e_comet_feedback` — uploads one prepared feedback archive with a trusted one-use grant;
- `ozon_seller_promotion_report` — exports one Ozon Seller promotion analytics XLSX report for one inclusive period;
- `ozon_seller_promotion_reports` — exports 1–50 ordered promotion-period XLSX files through one `browser_job`
  authorization and one local call;
- `ozon_seller_analytics_report` — exports 1–50 ordered general-analytics XLSX files through one `browser_job`
  authorization and one local call; the connected extension must advertise the analytics capability;
- `ozon_seller_bestsellers_report` — exports one Товары на Ozon XLSX covering seven days. Omit `categories` or pass `[]` for Ozon’s preselection for the current company. Explicit names or paths replace it and share one ranking.
  An unresolved selection may return up to five full paths for the seller to choose from before a new request.
- `ozon_seller_category_trends` — returns an inline table from «Тренды» for one category and period. Each row
  gives the Moscow date and order amounts in RUB for all sellers in the category and for the current seller.
- `ozon_search_positions` — returns the Ozon search places of 1–10 SKUs for 1–50 ordered queries as one inline JSON
  table through one `browser_job` authorization and one local call; the connected extension must advertise the search
  positions capability;
- `ozon_market_workbook` — upload a seven-day «Товары на Ozon» XLSX on explicit request. Select a recent
  `ozon_seller_bestsellers_report` export by its one-use `artifact_id` in the same session. For an existing file,
  get the destination account from `upload_ozon_market_report` and show it in the desktop picker (Windows,
  macOS or Linux with system Zenity). Pass the returned prepare object to `upload_ozon_market_report`, then
  send with the challenge and upload ID. A different or unverified account requires desktop confirmation.
  Use the same ID with finish after an interruption.
- `local_bridge_status` — reports whether the extension is connected, and the observed cause when it is not;
- `wb_product_images` — public WB image-CDN lookup; this tool does not require the extension;
- `e_comet_run_result` — returns the final answer of a tool call that answered `status:"running"` with a `runId`;
  each call waits up to 30 s, needs no `browser_job`, and never starts marketplace work.

## Workflow contract lookup

The short `tools/list` catalog routes by intent; `describe_e_comet_tool({name})` returns the full current contract for these signed local tools:

- `wb_product_card`, `wb_search_by_query`, `wb_check_by_query`, `wb_filters_by_query`, `wb_recommendations_by_product`,
  `wb_seller_list_orgs`, `wb_seller_reviews`, `wb_seller_card_comparison`, `wb_seller_promotion_products`;
- `ozon_seller_promotion_report`, `ozon_seller_promotion_reports`, `ozon_seller_analytics_report`,
  `ozon_seller_bestsellers_report`, `ozon_seller_category_trends`, `ozon_search_positions`.

The same lookup also supports `prepare_e_comet_feedback` and `submit_e_comet_feedback`, which share one feedback contract. Successful `tools/call` output has `schemaVersion:1`, `type:"e_comet_tool_contract"`, `requestedTool` equal to the requested name, `appliesTo:["browser_job",name]` for a signed tool (or `["prepare_e_comet_feedback","report_issue","submit_e_comet_feedback"]` for either feedback name), and a nonempty `contract` string. The JSON text content mirrors `structuredContent`. The lookup is read-only: it does not start or contact the bridge, extension, signer, or marketplace, and needs no feedback consent for a signed tool. An unsupported name or failed lookup stops that tool's workflow before authorization; do not infer authorization from a catalog description alone.

Choose the matching signed tool first. If its full contract is not already available in the current task, look it up once before remote `browser_job`; reuse the known contract for another call of the same tool and look up a different selected tool separately. Follow the returned business arguments and safety limits, then await exactly one `browser_job` call and pass its returned `job_id` directly to the matching local tool (plus WB projection arguments for WB tools; Ozon tools take only `job_id`). No discovery, status probe, prose, or other call belongs between a successful `browser_job` and that dependent local call. Preserve partial/completed results and do not automatically retry uncertain creates or rate-limited work. See [Browser-job authorization](#browser-job-authorization) below.

Feedback is separate: only after explicit user agreement to report an e-Comet problem, retrieve the full feedback contract before the first feedback tool and resolve the history choice as it directs. The consented dependent sequence is local `prepare_e_comet_feedback` → remote `report_issue` → local `submit_e_comet_feedback`, awaiting each stage and inserting no discovery between successful stages. It needs no `browser_job` or extension. Do not author hook-only transport fields or retry an uncertain upload. The packaged [feedback hooks](../hooks/) implement the host-specific handoff; the full native versus Cowork boundary is maintained in the private architecture document.

`wb_product_images` is not a lookup target. Call it directly for public CDN image URLs; it needs no describe call, `browser_job`, or Chrome extension. A failed/rate-limited probe is not proof that a product or its photos do not exist.

### Browser-job authorization

The agent discovers the matching typed local tool first, calls remote `browser_job` with the task descriptor, and receives
`job_id`, `expires_at`, and `next_step`. It then passes `job_id` directly to the selected local tool (Ozon tools take only
`job_id` and read all business parameters from the verified job descriptor; WB tools keep their local projection limits).
No plugin hook or manual token copying participates in browser-job authorization on Claude, Codex, Cowork, or DeepSeek.
The local MCP sends `{jobId, expectedJobType}` to the Chrome extension over the native bridge. The extension fetches the
signed job using its own e-Comet OAuth session, verifies the RS256 signature, expiry, owner UUID, job ID, job type, and
exact signed scope before registering `jti`, and rejects operations without matching authorization. The extension
returns marketplace data to the local MCP without routing it through the signer. The agent receives trend rows
inline, so the host may include these amounts in conversation history.

The plural promotion signer accepts exactly `periods:[{dateFrom,dateTo},...]`; the analytics signer accepts exactly
`reports:[{dateFrom,dateTo,breakdown},...]`. Each signs one descriptor containing the complete caller-ordered array.
Promotion, analytics, search positions and category trends use separate jobs. Report streams and ACKs carry an item index under
one shared Ozon report owner and correlation. The create phase is never automatically retried after dispatch ambiguity.
Completed artifacts remain available when later items fail, and a partial response lists every complete, failed, and
skipped item.

The search positions signer accepts exactly `queries`, `skus` and optional `region` and `platform`, and signs one
descriptor with both defaults filled in. Each query is one package item with one terminal result: there is no create,
stream or workbook, and a query is never automatically re-checked.

`wb_seller_reviews` accepts the signed mixed export descriptor, expands an omitted `isAnswered` into separate answered and
unanswered physical reports, and preserves successful work when another export fails. It returns compact status metadata plus
one private local `resource_link` for each successful XLSX workbook. Workbook bytes and base64 never enter tool content or model
context; opening or summarizing a workbook is a separate explicit action. Artifacts are retained locally for 24 hours. Each
workbook is limited to 100 MiB and each job to 500 MiB; a completed workbook is never evicted by another export and is
removed only once its retention has elapsed.

WB promotion files require `seller_promotion_products@1` (extension 1.6.16+).
Match each promotion's `orgs[].org_id` in `promotion_calendar` to the corresponding org's `wb_supplier_id`.
For each selected org separately, send `browser_job` a `seller_promotion_products` job with
`org: {"id": wb_supplier_id}` and 1–50 `promotion_ids` listed for that org, even for the active company.
Call `wb_seller_promotion_products` with the returned `job_id`. For each promotion the
cabinet's own detail decides the files; the tool generates each one, fetches it once it is newer than the file the cabinet held
before, and returns the same private `resource_link` artifacts and limits as above. An item is `complete`, `failed` (its fresh
files are kept) or `skipped` (`announced`, `ended`, `not_available`, `no_products`, `unsupported_state`, or not reached:
`rate_limited`, `deadline`, `stopped`); `stopReason` is `rate_limited`, `deadline`, `consecutive_failures` or `entity_changed`.

Ozon downloads likewise return the original XLSX workbooks as private `resource_link` entries rooted in the launching
host's plugin data. The plugin does not add a workbook reader or converter; the originating agent may use its normal
file and spreadsheet capabilities when the user asks to inspect a workbook. Files of older releases are left where
they are; new payloads never fall back there.

For «Тренды», sign one exact `category` name or path and inclusive `dateFrom` and `dateTo` within the last
730 complete Moscow days. The extension reads the newest dates first in blocks of up to 28 days. The result
lists `rows` in ascending date order. Amounts use the price paid by the buyer. A missing or zero category
amount puts the date in `noData`. A seller zero stays numeric and a missing seller amount is `null`.
Only on request, sign a new job for the `unread` dates. Combine results only if their `source` labels match.
See [Ozon category trends](TROUBLESHOOTING.md#ozon-category-trends).

`ozon_seller_promotion_report` needs an extension build that announces the Ozon promotion capability. An older
build cannot run the report at all, so the tool answers with an explicit outdated-extension diagnosis naming the
installed version, the minimum supported one, and the update page, instead of asking for the report route to be
opened. The same code without that diagnosis says only that no ready Ozon route was reachable; it does not
establish why. Any authenticated Ozon Seller `/app` page can serve the report.

Multiple tasks and hosts can use the browser bridge at the same time. Each MCP process is an independent client of
the host the browser started, which keeps every client's answers and authorizations apart and releases a closed
client's authorizations at once. Closing one task does not affect the others. A plugin update registers its own host
version; the browser starts it the next time the extension restarts, and the running host keeps serving every task
until then.
