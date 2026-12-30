// Prose that several tool contracts and descriptions share (spec §6.3). The describe_e_comet_tool and tools/list
// golden files pin every composition byte for byte.
export const authorizationWorkflow = 'This typed local tool owns the workflow: select it based on user intent, then call the remote e-Comet browser_job once with the matching typed job and invoke this tool once browser_job returns with its job_id, never in the same parallel step. ' +
    'Do not pass a URL, JWT or stockpile job_ids for later reuse. ' +
    'Do not infer an authorization failure from client status: attempt the actual call and report only the confirmed error in user-friendly language. If a tool is missing from the catalog, repeat the host tool search up to three times; never repeat browser_job or this tool to make an error disappear. ';
export const reportCopyGuidance = "When the host provides a project output directory, the tool automatically creates verified report copies in its e-comet-reports folder. In Cowork without a project, the copies go to the user's Documents/e-comet-reports folder: to read them, ask the user to allow access to that folder, then request it with device_request_folder_access (auto mode refuses a request the user did not ask for). ";
export const reportOpeningGuidance = 'fileDelivery describes copying separately from report generation; use its stage, reason and systemCode to diagnose a failure. Never ask to mount internal Cowork plugin/session storage. ' +
    'Use the exact returned resource_link.uri or artifact.path: name is a display name and may differ from the stored filename. ' +
    'If opening fails, check that exact file with the host file capability that can access the MCP host filesystem. An empty filename search, an unavailable resource listing, or an Excel opening error does not prove deletion or retention cleanup. ' +
    'When the file exists, recover delivery through the host file capability using the same workbook; if a copy is needed, preserve the original and verify the copy against the returned size and SHA-256. ';
export const reportDeliveryGuidance = reportCopyGuidance +
    'The workbooks declare a one-cell sheet range: read every row (e.g. openpyxl without read_only), never the declared range. ' +
    reportOpeningGuidance +
    "ARTIFACT_REJECTED with details.class says why the local workbook write failed: limit means the job's workbooks exceed the per-job storage limit, so split it into smaller jobs on the user's decision; disk carries details.systemCode, read as for LOCAL_STORAGE_FAILED; integrity and format are e-Comet defects to report. " +
    'Do not recreate a completed report because opening or reading its downloaded workbook failed. If the exact file cannot be checked from this host, report that verification gap without claiming the file is missing. ';
export const BRIDGE_FAILURE_GUIDANCE = "A BRIDGE_* code (stage local or extension; for Ozon runtime failures OZON_AUTHORIZATION_REJECTED: read details.bridgeCode) names the observed reason no browser connection exists, and its message is the user's next step: relay that step in the user's language. " +
    'It is not a login or marketplace failure; never prescribe a WB or Ozon tab for it. ' +
    'Offer to report BRIDGE_BROKER_FAILED, BRIDGE_FRAME_TOO_LARGE, BRIDGE_HOST_NOT_FOUND and BRIDGE_HOST_FORBIDDEN to e-Comet without guessing a cause; BRIDGE_UNAVAILABLE_IN_WSL and BRIDGE_UNSUPPORTED_PLATFORM are setups e-Comet does not support. ' +
    'A cause owned by the user or an administrator, as its message says, ends with that step and no report unless the step did not help. ' +
    "EXTENSION_DISCONNECTED means the browser connection closed: check local_bridge_status, and never repeat a report create without the user's decision. ";
export const localBridgeFailureGuidance = BRIDGE_FAILURE_GUIDANCE +
    'For LOCAL_STORAGE_FAILED, use details.systemCode and the message when supplied to distinguish access, space/quota and path conflicts; do not infer the cause from the generic code alone. ';
export const sellerCabinetRecoveryGuidance = 'For SELLER_PORT_UNAVAILABLE, ENTITY_CATALOG_UNAVAILABLE or SELLER_CONTEXT_CHANGED, relay the recovery step from the message. ' +
    'Wait for the seller’s decision before requesting a fresh browser_job. ';
export const rejectionAndHandoffGuidance = 'Early authorization failures return ok:false with code, stage, reason, exchangeState (not_started, not_received, received, unknown), nextAction and retryable. ' +
    'retryable describes repeating the same valid job_id only after the user fixes the cause; it never authorizes requesting a new browser_job. ' +
    'On 404 job_not_found (nextAction ask_before_new_job), show the server message and ask the user before calling browser_job again. ' +
    'On 403 user_mismatch (nextAction match_user), tell the user to open the e-Comet icon in Chrome and check the signed-in account without asking for or sharing account identifiers in chat. ' +
    'On session_changed, cancelled, received or unknown exchangeState, never repeat automatically; check the existing run on unknown or token_reuse. ' +
    'On ecomet_not_authenticated or activation_profile_unavailable, run e_comet_diagnose once if needed or have the user check sign-in via the e-Comet icon in Chrome. ' +
    'On subject_mismatch (BROWSER_JOB_ACCOUNT_MISMATCH), the extension and AI agent use different e-Comet accounts. ' +
    'See packaged mcp/DIAGNOSTICS.md for troubleshooting. ';
// Every signed tool may hand an unfinished job over to e_comet_run_result after 30 s.
export const runningAnswerGuidance = 'A "running" answer (status:"running" with a runId) is not a failure and not a reason for another browser_job: the job continues on this device. ' +
    "Tell the user its progress in one line, then call e_comet_run_result with that runId, again while it answers running; it returns this tool's own final answer, read by this contract. " +
    'RUN_RESULT_UNAVAILABLE means the outcome is unknown: tell the user, and call this tool again only if the user asks.';
// Failures any signed tool can end with, each with the step its message names.
export const descriptorAndUpdateGuidance = 'BROWSER_JOB_DESCRIPTOR_INVALID (details.rule) and BROWSER_JOB_LEASE_INVALID are e-Comet defects with no user step: offer to report, and never request another authorization for the same job. ' +
    'When a missing-capability message says the extension update is already downloaded, the user restarts the browser or applies the update on app.e-comet.io, then retries with the same valid job_id.';
export const authorizationEndGuidance = "BROWSER_JOB_REAUTHORIZATION_REQUIRED names in details.reason why the authorization ended: expired means the job outlasted one authorization, so split the remaining work into smaller jobs, each with its own browser_job on the user's decision; released or route_changed need one fresh browser_job on the user's decision. " +
    descriptorAndUpdateGuidance;
export const signedDiscovery = (name, type) => `Unless its complete contract is already in this task, call describe_e_comet_tool({name:"${name}"}) and await it before browser_job. ` +
    `Then call browser_job once with the matching ${type} descriptor and, after it returns, this local tool once with its job_id; do not insert discovery between them. ` +
    'Do not pass a URL, JWT or stockpile job_ids. ';
export const completeContractGuidance = 'Follow the returned complete contract for exact descriptors, defaults, fields and recovery.';
export const packageSafety = 'May create saved reports. Never automatically retry browser_job or the local call, including rate-limited work. ' +
    'Caller order is execution priority; correlate results by itemIndex and explain skipped work using stopReason. Preserve every completed workbook/private resource link; never regenerate for delivery failure. ' +
    'Continue only user-selected skipped items; CREATE_OUTCOME_UNKNOWN needs a separate item-specific retry decision because creation may have succeeded. ';
