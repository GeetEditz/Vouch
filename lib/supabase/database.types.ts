
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "ai_usage": {
                  Row: {
                    "calls": number,"day": string,"feature": string,"input_tokens": number,"output_tokens": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "calls"?: number,"day": string,"feature": string,"input_tokens"?: number,"output_tokens"?: number,"user_id": string
                  }
                  Update: {
                    "calls"?: number,"day"?: string,"feature"?: string,"input_tokens"?: number,"output_tokens"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"auto_reply_actions": {
                  Row: {
                    "ai_model": string | null,"attach_resume": boolean,"categories": (string)[],"confidence": number | null,"created_at": string,"draft_body": string | null,"engine": Database["public"]['Enums']["engine_kind"],"id": string,"in_reply_to": string | null,"inbound_id": string,"outreach_id": string | null,"reasons": (string)[],"send_after": string | null,"status": Database["public"]['Enums']["auto_reply_status"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_model"?: string | null,"attach_resume"?: boolean,"categories"?: (string)[],"confidence"?: number | null,"created_at"?: string,"draft_body"?: string | null,"engine"?: Database["public"]['Enums']["engine_kind"],"id"?: string,"in_reply_to"?: string | null,"inbound_id": string,"outreach_id"?: string | null,"reasons"?: (string)[],"send_after"?: string | null,"status"?: Database["public"]['Enums']["auto_reply_status"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "ai_model"?: string | null,"attach_resume"?: boolean,"categories"?: (string)[],"confidence"?: number | null,"created_at"?: string,"draft_body"?: string | null,"engine"?: Database["public"]['Enums']["engine_kind"],"id"?: string,"in_reply_to"?: string | null,"inbound_id"?: string,"outreach_id"?: string | null,"reasons"?: (string)[],"send_after"?: string | null,"status"?: Database["public"]['Enums']["auto_reply_status"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "auto_reply_actions_inbound_id_user_id_fkey"
      columns: ["inbound_id","user_id"]
isOneToOne: false
      referencedRelation: "inbound_messages"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "auto_reply_actions_outreach_id_fkey"
      columns: ["outreach_id"]
isOneToOne: false
      referencedRelation: "outreach"
      referencedColumns: ["id"]
    }
                  ]
                },"blocked_companies": {
                  Row: {
                    "created_at": string,"domain": string | null,"id": string,"name": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"domain"?: string | null,"id"?: string,"name"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"domain"?: string | null,"id"?: string,"name"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"board_health": {
                  Row: {
                    "board": string,"consecutive_failures": number,"cooldown_until": string | null,"last_count": number | null,"last_error": string | null,"last_success_at": string | null,"provider": Database["public"]['Enums']["job_source"]
                  }
                  ComputedFields: never
                  Insert: {
                    "board": string,"consecutive_failures"?: number,"cooldown_until"?: string | null,"last_count"?: number | null,"last_error"?: string | null,"last_success_at"?: string | null,"provider": Database["public"]['Enums']["job_source"]
                  }
                  Update: {
                    "board"?: string,"consecutive_failures"?: number,"cooldown_until"?: string | null,"last_count"?: number | null,"last_error"?: string | null,"last_success_at"?: string | null,"provider"?: Database["public"]['Enums']["job_source"]
                  }
                  Relationships: [
                    
                  ]
                },"boards": {
                  Row: {
                    "activated_at": string | null,"added_by": Database["public"]['Enums']["board_origin"],"board": string,"company_id": string | null,"company_name": string,"created_at": string,"id": string,"is_demo": boolean,"last_attempt_at": string | null,"provider": Database["public"]['Enums']["job_source"],"region": string,"status": Database["public"]['Enums']["board_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "activated_at"?: string | null,"added_by"?: Database["public"]['Enums']["board_origin"],"board": string,"company_id"?: string | null,"company_name"?: string,"created_at"?: string,"id"?: string,"is_demo"?: boolean,"last_attempt_at"?: string | null,"provider": Database["public"]['Enums']["job_source"],"region"?: string,"status"?: Database["public"]['Enums']["board_status"]
                  }
                  Update: {
                    "activated_at"?: string | null,"added_by"?: Database["public"]['Enums']["board_origin"],"board"?: string,"company_id"?: string | null,"company_name"?: string,"created_at"?: string,"id"?: string,"is_demo"?: boolean,"last_attempt_at"?: string | null,"provider"?: Database["public"]['Enums']["job_source"],"region"?: string,"status"?: Database["public"]['Enums']["board_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "boards_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "activity_runs"
      referencedColumns: ["company_id"]
    },{
      foreignKeyName: "boards_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "boards_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "job_feed"
      referencedColumns: ["company_id"]
    }
                  ]
                },"companies": {
                  Row: {
                    "created_by": string | null,"domain": string | null,"email_pattern": string | null,"id": string,"is_demo": boolean,"logo_url": string | null,"name": string,"pattern_confidence": number | null,"size": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_by"?: string | null,"domain"?: string | null,"email_pattern"?: string | null,"id"?: string,"is_demo"?: boolean,"logo_url"?: string | null,"name": string,"pattern_confidence"?: number | null,"size"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "created_by"?: string | null,"domain"?: string | null,"email_pattern"?: string | null,"id"?: string,"is_demo"?: boolean,"logo_url"?: string | null,"name"?: string,"pattern_confidence"?: number | null,"size"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"company_cooldowns": {
                  Row: {
                    "company_id": string,"created_at": string,"said_by": string,"until": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"said_by"?: string,"until": string,"user_id": string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"said_by"?: string,"until"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_cooldowns_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "activity_runs"
      referencedColumns: ["company_id"]
    },{
      foreignKeyName: "company_cooldowns_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "company_cooldowns_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "job_feed"
      referencedColumns: ["company_id"]
    }
                  ]
                },"connected_accounts": {
                  Row: {
                    "connected_at": string,"email": string | null,"id": string,"last_history_id": string | null,"provider": Database["public"]['Enums']["account_provider"],"refresh_token_encrypted": string | null,"scopes": (string)[],"status": Database["public"]['Enums']["account_status"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "connected_at"?: string,"email"?: string | null,"id"?: string,"last_history_id"?: string | null,"provider": Database["public"]['Enums']["account_provider"],"refresh_token_encrypted"?: string | null,"scopes"?: (string)[],"status"?: Database["public"]['Enums']["account_status"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "connected_at"?: string,"email"?: string | null,"id"?: string,"last_history_id"?: string | null,"provider"?: Database["public"]['Enums']["account_provider"],"refresh_token_encrypted"?: string | null,"scopes"?: (string)[],"status"?: Database["public"]['Enums']["account_status"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"contacts": {
                  Row: {
                    "company_id": string,"created_at": string,"email": string | null,"email_status": Database["public"]['Enums']["email_status"],"full_name": string,"id": string,"is_demo": boolean,"linkedin_url": string | null,"source": string,"title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"email"?: string | null,"email_status"?: Database["public"]['Enums']["email_status"],"full_name": string,"id"?: string,"is_demo"?: boolean,"linkedin_url"?: string | null,"source"?: string,"title"?: string | null
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"email"?: string | null,"email_status"?: Database["public"]['Enums']["email_status"],"full_name"?: string,"id"?: string,"is_demo"?: boolean,"linkedin_url"?: string | null,"source"?: string,"title"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "contacts_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "activity_runs"
      referencedColumns: ["company_id"]
    },{
      foreignKeyName: "contacts_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "contacts_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "job_feed"
      referencedColumns: ["company_id"]
    }
                  ]
                },"inbound_messages": {
                  Row: {
                    "body": string | null,"classification": NonNullable<Json>,"from_email": string,"gmail_message_id": string,"gmail_thread_id": string,"id": string,"kind": string,"received_at": string,"sentiment": Database["public"]['Enums']["sentiment"],"snippet": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"classification"?: NonNullable<Json>,"from_email": string,"gmail_message_id": string,"gmail_thread_id": string,"id"?: string,"kind"?: string,"received_at": string,"sentiment"?: Database["public"]['Enums']["sentiment"],"snippet"?: string | null,"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"classification"?: NonNullable<Json>,"from_email"?: string,"gmail_message_id"?: string,"gmail_thread_id"?: string,"id"?: string,"kind"?: string,"received_at"?: string,"sentiment"?: Database["public"]['Enums']["sentiment"],"snippet"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ingest_runs": {
                  Row: {
                    "boards_failed": number,"boards_ok": number,"cursor": string | null,"detail_used": number,"finished_at": string | null,"id": string,"jobs_closed": number,"jobs_new": number,"jobs_updated": number,"open_jobs": number,"provider": Database["public"]['Enums']["job_source"],"started_at": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "boards_failed"?: number,"boards_ok"?: number,"cursor"?: string | null,"detail_used"?: number,"finished_at"?: string | null,"id"?: string,"jobs_closed"?: number,"jobs_new"?: number,"jobs_updated"?: number,"open_jobs"?: number,"provider": Database["public"]['Enums']["job_source"],"started_at"?: string,"updated_at"?: string
                  }
                  Update: {
                    "boards_failed"?: number,"boards_ok"?: number,"cursor"?: string | null,"detail_used"?: number,"finished_at"?: string | null,"id"?: string,"jobs_closed"?: number,"jobs_new"?: number,"jobs_updated"?: number,"open_jobs"?: number,"provider"?: Database["public"]['Enums']["job_source"],"started_at"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"job_matches": {
                  Row: {
                    "ai_model": string | null,"computed_at": string,"engine": Database["public"]['Enums']["engine_kind"],"job_id": string,"matched_skills": (string)[],"reasons": string | null,"score": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_model"?: string | null,"computed_at"?: string,"engine"?: Database["public"]['Enums']["engine_kind"],"job_id": string,"matched_skills"?: (string)[],"reasons"?: string | null,"score": number,"user_id": string
                  }
                  Update: {
                    "ai_model"?: string | null,"computed_at"?: string,"engine"?: Database["public"]['Enums']["engine_kind"],"job_id"?: string,"matched_skills"?: (string)[],"reasons"?: string | null,"score"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_matches_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "activity_runs"
      referencedColumns: ["job_id"]
    },{
      foreignKeyName: "job_matches_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "job_feed"
      referencedColumns: ["job_id"]
    },{
      foreignKeyName: "job_matches_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"job_refresh": {
                  Row: {
                    "id": boolean,"requested_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: boolean,"requested_at": string
                  }
                  Update: {
                    "id"?: boolean,"requested_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"jobs": {
                  Row: {
                    "ai_model": string | null,"apply_url": string | null,"board_id": string | null,"closed_at": string | null,"closed_by_check": boolean,"company_id": string,"content_hash": string | null,"created_by": string | null,"description": string | null,"employment_type": string | null,"engine": Database["public"]['Enums']["engine_kind"],"exp_max": number | null,"exp_min": number | null,"expires_at": string | null,"external_id": string,"fingerprint": string | null,"id": string,"ingested_at": string,"is_demo": boolean,"last_seen_at": string,"locations": (string)[],"posted_at": string | null,"remote": boolean | null,"salary_max_inr": number | null,"salary_min_inr": number | null,"skills": (string)[],"source": Database["public"]['Enums']["job_source"],"title": string,"url": string | null,"verified_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_model"?: string | null,"apply_url"?: string | null,"board_id"?: string | null,"closed_at"?: string | null,"closed_by_check"?: boolean,"company_id": string,"content_hash"?: string | null,"created_by"?: string | null,"description"?: string | null,"employment_type"?: string | null,"engine"?: Database["public"]['Enums']["engine_kind"],"exp_max"?: number | null,"exp_min"?: number | null,"expires_at"?: string | null,"external_id": string,"fingerprint"?: string | null,"id"?: string,"ingested_at"?: string,"is_demo"?: boolean,"last_seen_at"?: string,"locations"?: (string)[],"posted_at"?: string | null,"remote"?: boolean | null,"salary_max_inr"?: number | null,"salary_min_inr"?: number | null,"skills"?: (string)[],"source": Database["public"]['Enums']["job_source"],"title": string,"url"?: string | null,"verified_at"?: string | null
                  }
                  Update: {
                    "ai_model"?: string | null,"apply_url"?: string | null,"board_id"?: string | null,"closed_at"?: string | null,"closed_by_check"?: boolean,"company_id"?: string,"content_hash"?: string | null,"created_by"?: string | null,"description"?: string | null,"employment_type"?: string | null,"engine"?: Database["public"]['Enums']["engine_kind"],"exp_max"?: number | null,"exp_min"?: number | null,"expires_at"?: string | null,"external_id"?: string,"fingerprint"?: string | null,"id"?: string,"ingested_at"?: string,"is_demo"?: boolean,"last_seen_at"?: string,"locations"?: (string)[],"posted_at"?: string | null,"remote"?: boolean | null,"salary_max_inr"?: number | null,"salary_min_inr"?: number | null,"skills"?: (string)[],"source"?: Database["public"]['Enums']["job_source"],"title"?: string,"url"?: string | null,"verified_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "jobs_board_id_fkey"
      columns: ["board_id"]
isOneToOne: false
      referencedRelation: "boards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "activity_runs"
      referencedColumns: ["company_id"]
    },{
      foreignKeyName: "jobs_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "jobs_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "job_feed"
      referencedColumns: ["company_id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string | null,"created_at": string,"emailed_at": string | null,"id": string,"link": string | null,"read_at": string | null,"title": string,"type": Database["public"]['Enums']["notification_type"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"emailed_at"?: string | null,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title": string,"type": Database["public"]['Enums']["notification_type"],"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"emailed_at"?: string | null,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title"?: string,"type"?: Database["public"]['Enums']["notification_type"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"outreach": {
                  Row: {
                    "ai_model": string | null,"attach_resume": boolean,"body": string,"bounced_at": string | null,"contact_id": string | null,"created_at": string,"engine": Database["public"]['Enums']["engine_kind"],"error": string | null,"followup_index": number,"gmail_message_id": string | null,"gmail_thread_id": string | null,"id": string,"in_reply_to": string | null,"kind": Database["public"]['Enums']["outreach_kind"],"locked_at": string | null,"reminded_at": string | null,"run_id": string | null,"scheduled_for": string | null,"sent_at": string | null,"status": Database["public"]['Enums']["outreach_status"],"subject": string,"to_email": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_model"?: string | null,"attach_resume"?: boolean,"body": string,"bounced_at"?: string | null,"contact_id"?: string | null,"created_at"?: string,"engine"?: Database["public"]['Enums']["engine_kind"],"error"?: string | null,"followup_index"?: number,"gmail_message_id"?: string | null,"gmail_thread_id"?: string | null,"id"?: string,"in_reply_to"?: string | null,"kind": Database["public"]['Enums']["outreach_kind"],"locked_at"?: string | null,"reminded_at"?: string | null,"run_id"?: string | null,"scheduled_for"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["outreach_status"],"subject": string,"to_email"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "ai_model"?: string | null,"attach_resume"?: boolean,"body"?: string,"bounced_at"?: string | null,"contact_id"?: string | null,"created_at"?: string,"engine"?: Database["public"]['Enums']["engine_kind"],"error"?: string | null,"followup_index"?: number,"gmail_message_id"?: string | null,"gmail_thread_id"?: string | null,"id"?: string,"in_reply_to"?: string | null,"kind"?: Database["public"]['Enums']["outreach_kind"],"locked_at"?: string | null,"reminded_at"?: string | null,"run_id"?: string | null,"scheduled_for"?: string | null,"sent_at"?: string | null,"status"?: Database["public"]['Enums']["outreach_status"],"subject"?: string,"to_email"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "outreach_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "outreach_run_id_user_id_fkey"
      columns: ["run_id","user_id"]
isOneToOne: false
      referencedRelation: "activity_runs"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "outreach_run_id_user_id_fkey"
      columns: ["run_id","user_id"]
isOneToOne: false
      referencedRelation: "runs"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"plan_limits": {
                  Row: {
                    "ai_actions_per_day": number,"autopilot": boolean,"daily_email_cap": number,"max_followups": number,"plan": Database["public"]['Enums']["plan_id"],"runs_per_day": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_actions_per_day": number,"autopilot": boolean,"daily_email_cap": number,"max_followups": number,"plan": Database["public"]['Enums']["plan_id"],"runs_per_day": number
                  }
                  Update: {
                    "ai_actions_per_day"?: number,"autopilot"?: boolean,"daily_email_cap"?: number,"max_followups"?: number,"plan"?: Database["public"]['Enums']["plan_id"],"runs_per_day"?: number
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "autopilot_pause_reason": string | null,"autopilot_paused": boolean,"background": NonNullable<Json>,"created_at": string,"experience_years": number | null,"full_name": string,"headline": string,"id": string,"internship_months": number,"is_demo": boolean,"last_active_at": string,"links": NonNullable<Json>,"matched_at": string | null,"onboarded": boolean,"plan": Database["public"]['Enums']["plan_id"],"plan_expires_at": string | null,"talent": NonNullable<Json>,"timezone": string,"tours_seen": (string)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "autopilot_pause_reason"?: string | null,"autopilot_paused"?: boolean,"background"?: NonNullable<Json>,"created_at"?: string,"experience_years"?: number | null,"full_name"?: string,"headline"?: string,"id": string,"internship_months"?: number,"is_demo"?: boolean,"last_active_at"?: string,"links"?: NonNullable<Json>,"matched_at"?: string | null,"onboarded"?: boolean,"plan"?: Database["public"]['Enums']["plan_id"],"plan_expires_at"?: string | null,"talent"?: NonNullable<Json>,"timezone"?: string,"tours_seen"?: (string)[],"updated_at"?: string
                  }
                  Update: {
                    "autopilot_pause_reason"?: string | null,"autopilot_paused"?: boolean,"background"?: NonNullable<Json>,"created_at"?: string,"experience_years"?: number | null,"full_name"?: string,"headline"?: string,"id"?: string,"internship_months"?: number,"is_demo"?: boolean,"last_active_at"?: string,"links"?: NonNullable<Json>,"matched_at"?: string | null,"onboarded"?: boolean,"plan"?: Database["public"]['Enums']["plan_id"],"plan_expires_at"?: string | null,"talent"?: NonNullable<Json>,"timezone"?: string,"tours_seen"?: (string)[],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"resumes": {
                  Row: {
                    "ai_model": string | null,"created_at": string,"engine": Database["public"]['Enums']["engine_kind"],"id": string,"is_active": boolean,"parsed": NonNullable<Json>,"raw_text": string | null,"storage_path": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_model"?: string | null,"created_at"?: string,"engine"?: Database["public"]['Enums']["engine_kind"],"id"?: string,"is_active"?: boolean,"parsed"?: NonNullable<Json>,"raw_text"?: string | null,"storage_path": string,"user_id": string
                  }
                  Update: {
                    "ai_model"?: string | null,"created_at"?: string,"engine"?: Database["public"]['Enums']["engine_kind"],"id"?: string,"is_active"?: boolean,"parsed"?: NonNullable<Json>,"raw_text"?: string | null,"storage_path"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rules_misses": {
                  Row: {
                    "category": string,"engine": string,"hits": number,"last_seen_at": string,"term": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"engine": string,"hits"?: number,"last_seen_at"?: string,"term": string
                  }
                  Update: {
                    "category"?: string,"engine"?: string,"hits"?: number,"last_seen_at"?: string,"term"?: string
                  }
                  Relationships: [
                    
                  ]
                },"run_contacts": {
                  Row: {
                    "contact_id": string,"rank": number,"reason": string | null,"run_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_id": string,"rank"?: number,"reason"?: string | null,"run_id": string,"user_id": string
                  }
                  Update: {
                    "contact_id"?: string,"rank"?: number,"reason"?: string | null,"run_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "run_contacts_contact_id_fkey"
      columns: ["contact_id"]
isOneToOne: false
      referencedRelation: "contacts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "run_contacts_run_id_user_id_fkey"
      columns: ["run_id","user_id"]
isOneToOne: false
      referencedRelation: "activity_runs"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "run_contacts_run_id_user_id_fkey"
      columns: ["run_id","user_id"]
isOneToOne: false
      referencedRelation: "runs"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"run_events": {
                  Row: {
                    "created_at": string,"id": number,"message": string,"run_id": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"message": string,"run_id": string,"type": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"message"?: string,"run_id"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "run_events_run_id_user_id_fkey"
      columns: ["run_id","user_id"]
isOneToOne: false
      referencedRelation: "activity_runs"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "run_events_run_id_user_id_fkey"
      columns: ["run_id","user_id"]
isOneToOne: false
      referencedRelation: "runs"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"runs": {
                  Row: {
                    "created_at": string,"error": string | null,"id": string,"job_id": string,"locked_at": string | null,"outcome": Database["public"]['Enums']["run_outcome"] | null,"status": Database["public"]['Enums']["run_status"],"trigger": Database["public"]['Enums']["run_trigger"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"error"?: string | null,"id"?: string,"job_id": string,"locked_at"?: string | null,"outcome"?: Database["public"]['Enums']["run_outcome"] | null,"status"?: Database["public"]['Enums']["run_status"],"trigger"?: Database["public"]['Enums']["run_trigger"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"error"?: string | null,"id"?: string,"job_id"?: string,"locked_at"?: string | null,"outcome"?: Database["public"]['Enums']["run_outcome"] | null,"status"?: Database["public"]['Enums']["run_status"],"trigger"?: Database["public"]['Enums']["run_trigger"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "runs_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "activity_runs"
      referencedColumns: ["job_id"]
    },{
      foreignKeyName: "runs_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "job_feed"
      referencedColumns: ["job_id"]
    },{
      foreignKeyName: "runs_job_id_fkey"
      columns: ["job_id"]
isOneToOne: false
      referencedRelation: "jobs"
      referencedColumns: ["id"]
    }
                  ]
                },"settings": {
                  Row: {
                    "auto_reply": NonNullable<Json>,"autopilot": NonNullable<Json>,"followup": NonNullable<Json>,"intelligence": NonNullable<Json>,"outreach": NonNullable<Json>,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auto_reply"?: NonNullable<Json>,"autopilot"?: NonNullable<Json>,"followup"?: NonNullable<Json>,"intelligence"?: NonNullable<Json>,"outreach"?: NonNullable<Json>,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "auto_reply"?: NonNullable<Json>,"autopilot"?: NonNullable<Json>,"followup"?: NonNullable<Json>,"intelligence"?: NonNullable<Json>,"outreach"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"suppression_list": {
                  Row: {
                    "created_at": string,"email": string,"reason": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"reason": string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"reason"?: string
                  }
                  Relationships: [
                    
                  ]
                },"templates": {
                  Row: {
                    "ai_personalise": boolean,"attach_resume": boolean,"body": string,"id": string,"kind": Database["public"]['Enums']["template_kind"],"subject": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_personalise"?: boolean,"attach_resume"?: boolean,"body": string,"id"?: string,"kind": Database["public"]['Enums']["template_kind"],"subject": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "ai_personalise"?: boolean,"attach_resume"?: boolean,"body"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["template_kind"],"subject"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"todos": {
                  Row: {
                    "created_at": string,"done_at": string | null,"id": string,"inbound_id": string,"link": string | null,"reason": string,"reminded_at": string | null,"run_id": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"done_at"?: string | null,"id"?: string,"inbound_id": string,"link"?: string | null,"reason": string,"reminded_at"?: string | null,"run_id"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"done_at"?: string | null,"id"?: string,"inbound_id"?: string,"link"?: string | null,"reason"?: string,"reminded_at"?: string | null,"run_id"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "todos_inbound_id_fkey"
      columns: ["inbound_id"]
isOneToOne: true
      referencedRelation: "inbound_messages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "todos_run_id_fkey"
      columns: ["run_id"]
isOneToOne: false
      referencedRelation: "activity_runs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "todos_run_id_fkey"
      columns: ["run_id"]
isOneToOne: false
      referencedRelation: "runs"
      referencedColumns: ["id"]
    }
                  ]
                },"usage_daily": {
                  Row: {
                    "day": string,"emails_sent": number,"runs_used": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"emails_sent"?: number,"runs_used"?: number,"user_id": string
                  }
                  Update: {
                    "day"?: string,"emails_sent"?: number,"runs_used"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "activity_runs": {
                  Row: {
                    "company_id": string,"company_name": string,"created_at": string,"error": string | null,"has_draft": boolean | null,"has_followup": boolean | null,"has_response": boolean | null,"id": string,"job_id": string,"job_title": string,"job_url": string | null,"last_activity": string | null,"needs_you": boolean | null,"outcome": Database["public"]['Enums']["run_outcome"] | null,"run_no": number | null,"status": Database["public"]['Enums']["run_status"],"trigger": Database["public"]['Enums']["run_trigger"],"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"job_feed": {
                  Row: {
                    "already_run": boolean | null,"blocked": boolean | null,"company_id": string,"company_name": string,"company_size": number | null,"exp_max": number | null,"exp_min": number | null,"is_duplicate": boolean | null,"job_id": string,"listed_at": string | null,"location_text": string | null,"locations": (string)[],"matched_skills": (string)[],"posted_at": string | null,"reasons": string | null,"remote": boolean | null,"score": number,"skills": (string)[],"title": string,"url": string | null,"user_id": string,"verified_at": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "admin_schedules":
{ Args: Record<PropertyKey, never>; Returns: {
              "active": boolean,"jobname": string,"last_end": string,"last_start": string,"last_status": string,"schedule": string
            }[]
                           },
"board_weekly_report":
{ Args: { "weeks"?: number }; Returns: {
              "activated": number,"discovered": number,"week": string
            }[]
                           },
"cancel_run_for_closed_job":
{ Args: { "rid": string }; Returns: number
                           },
"claim_outreach":
{ Args: { "max_users"?: number }; Returns: {
              "ai_model": string | null,
"attach_resume": boolean,
"body": string,
"bounced_at": string | null,
"contact_id": string | null,
"created_at": string,
"engine": Database["public"]['Enums']["engine_kind"],
"error": string | null,
"followup_index": number,
"gmail_message_id": string | null,
"gmail_thread_id": string | null,
"id": string,
"in_reply_to": string | null,
"kind": Database["public"]['Enums']["outreach_kind"],
"locked_at": string | null,
"reminded_at": string | null,
"run_id": string | null,
"scheduled_for": string | null,
"sent_at": string | null,
"status": Database["public"]['Enums']["outreach_status"],
"subject": string,
"to_email": string,
"updated_at": string,
"user_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "outreach"
        isOneToOne: false
        isSetofReturn: true
      } },
"claim_run":
{ Args: { "only_run"?: string }; Returns: {
              "created_at": string,
"error": string | null,
"id": string,
"job_id": string,
"locked_at": string | null,
"outcome": Database["public"]['Enums']["run_outcome"] | null,
"status": Database["public"]['Enums']["run_status"],
"trigger": Database["public"]['Enums']["run_trigger"],
"updated_at": string,
"user_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "runs"
        isOneToOne: false
        isSetofReturn: true
      } },
"close_expired_jobs":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"consume_ai_call":
{ Args: { "ai_feature": string,"uid": string }; Returns: boolean
                           },
"consume_run":
{ Args: { "uid": string }; Returns: boolean
                           },
"create_run":
{ Args: { "jid": string,"override_pause"?: boolean,"run_by"?: Database["public"]['Enums']["run_trigger"],"uid": string }; Returns: string
                           },
"discover_boards":
{ Args: { "candidates": Json }; Returns: number
                           },
"effective_email_cap":
{ Args: { "uid": string,"user_cap": number }; Returns: number
                           },
"hit_rate_limit":
{ Args: { "bucket": string,"max_hits": number,"window_seconds": number }; Returns: boolean
                           },
"ingest_close_missing":
{ Args: { "seen": (string)[],"target_board": string }; Returns: number
                           },
"ingest_close_stale":
{ Args: { "days": number,"target_board": string }; Returns: number
                           },
"ingest_save":
{ Args: { "jobs": Json,"seen": (string)[],"target_board": string }; Returns: {
              "added": number,"updated": number
            }[]
                           },
"is_company_blocked":
{ Args: { "cid": string,"uid": string }; Returns: boolean
                           },
"job_is_closed":
{ Args: { "closed_at": string,"expires_at": string }; Returns: boolean
                           },
"job_is_fresh":
{ Args: { "exempt": boolean,"last_seen_at": string,"source": Database["public"]['Enums']["job_source"],"verified_at": string }; Returns: boolean
                           },
"mark_job_closed":
{ Args: { "jid": string }; Returns: undefined
                           },
"mark_job_live":
{ Args: { "jid": string }; Returns: undefined
                           },
"record_misses":
{ Args: { "from_engine": string,"in_category": string,"terms": (string)[] }; Returns: undefined
                           },
"request_job_refresh":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"reserve_email_send":
{ Args: { "cap": number,"uid": string }; Returns: boolean
                           },
"user_today":
{ Args: { "uid": string }; Returns: string
                           }
          }
          Enums: {
            "account_provider": "google"|"linkedin","account_status": "active"|"expired"|"revoked","auto_reply_status": "pending"|"sent"|"needs_user"|"skipped","board_origin": "seed"|"discovery"|"user"|"admin","board_status": "pending"|"active"|"retired"|"rejected","email_status": "verified"|"risky"|"invalid"|"unknown","engine_kind": "rules"|"llm","job_source": "greenhouse"|"lever"|"ashby"|"recruitee"|"keka"|"zoho"|"freshteam"|"instahyre"|"jsonld"|"freehire"|"manual","notification_type": "reply_received"|"needs_you"|"run_completed"|"run_failed"|"gmail_expired"|"daily_limit"|"autopilot_paused"|"drafts_expiring"|"daily_digest"|"admin_alert","outreach_kind": "referral"|"followup"|"auto_reply","outreach_status": "draft"|"scheduled"|"sent"|"failed"|"cancelled","plan_id": "trial"|"sprint"|"allin"|"untilyouland","run_outcome": "got_referral"|"not_interested","run_status": "queued"|"finding_people"|"finding_emails"|"drafting"|"awaiting_approval"|"sending"|"completed"|"partial"|"failed"|"replied"|"job_closed","run_trigger": "manual"|"auto","sentiment": "positive"|"neutral"|"negative"|"stop","template_kind": "referral"|"followup"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "account_provider": ["google", "linkedin"],"account_status": ["active", "expired", "revoked"],"auto_reply_status": ["pending", "sent", "needs_user", "skipped"],"board_origin": ["seed", "discovery", "user", "admin"],"board_status": ["pending", "active", "retired", "rejected"],"email_status": ["verified", "risky", "invalid", "unknown"],"engine_kind": ["rules", "llm"],"job_source": ["greenhouse", "lever", "ashby", "recruitee", "keka", "zoho", "freshteam", "instahyre", "jsonld", "freehire", "manual"],"notification_type": ["reply_received", "needs_you", "run_completed", "run_failed", "gmail_expired", "daily_limit", "autopilot_paused", "drafts_expiring", "daily_digest", "admin_alert"],"outreach_kind": ["referral", "followup", "auto_reply"],"outreach_status": ["draft", "scheduled", "sent", "failed", "cancelled"],"plan_id": ["trial", "sprint", "allin", "untilyouland"],"run_outcome": ["got_referral", "not_interested"],"run_status": ["queued", "finding_people", "finding_emails", "drafting", "awaiting_approval", "sending", "completed", "partial", "failed", "replied", "job_closed"],"run_trigger": ["manual", "auto"],"sentiment": ["positive", "neutral", "negative", "stop"],"template_kind": ["referral", "followup"]
          }
        }
} as const
