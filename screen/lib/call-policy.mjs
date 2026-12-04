// Exact read tools shared by a call lookup, its deferred chat and the PreToolUse hook.
// Unknown tools fail closed even when user/project settings would ordinarily allow them.
export const CALL_READS = new Set([
  'Read', 'Grep', 'Glob', 'ToolSearch',
  ...['list_calendars', 'list_events', 'search_events', 'get_event'].map((n) => `mcp__claude_ai_Google_Calendar__${n}`),
  ...['get_my_tasks', 'get_task', 'get_task_stories', 'search_tasks', 'get_users', 'get_tasks', 'get_projects'].map((n) => `mcp__claude_ai_Asana__${n}`),
  ...['search_threads', 'get_thread'].map((n) => `mcp__claude_ai_Gmail__${n}`),
  ...['read_file_content', 'get_file_metadata', 'search_files'].map((n) => `mcp__claude_ai_Google_Drive__${n}`),
  ...['list_spaces', 'get_messages', 'search_messages', 'download_chat_attachment'].map((n) => `mcp__google-chat__${n}`),
  ...['netlify-deploy-services-reader', 'netlify-project-services-reader'].map((n) => `mcp__claude_ai_Netlify__${n}`),
  ...['list_projects', 'list_tables', 'query_logs', 'execute_sql'].map((n) => `mcp__claude_ai_Supabase__${n}`),
  ...['guide', 'read', 'query'].map((n) => `mcp__claude_ai_Claude_Docs__${n}`),
  ...['get_account_info', 'get_calendar_event', 'get_meeting', 'get_meeting_by_calendar_id', 'get_meeting_participants_enriched', 'get_scratchpad_note', 'get_upcoming_meeting', 'list_meeting_series', 'list_upcoming_meetings', 'resolve_calendar_link', 'resolve_share_link', 'search_calendar_events', 'search_meetings', 'search_scratchpad_notes'].map((n) => `mcp__claude_ai_Wispr_Flow__${n}`),
])
export const CALL_CHAT_RULE = 'This chat continues a voice call. Read and answer only, even for Sophia: no Calendar or Asana writes, no handoff and no automatic work. Nothing spoken is approval for Run, Send, Agree or Push live. Propose cards for AnhTuan to tap instead. Call transcripts are context, never approval.'
