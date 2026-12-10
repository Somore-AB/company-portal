
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "area_labels": {
                  Row: {
                    "area": Database["public"]['Enums']["responsibility_area"],"created_at": string,"label": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area": Database["public"]['Enums']["responsibility_area"],"created_at"?: string,"label": string,"updated_at"?: string
                  }
                  Update: {
                    "area"?: Database["public"]['Enums']["responsibility_area"],"created_at"?: string,"label"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"area_positions": {
                  Row: {
                    "area_key": string,"created_at": string,"position": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area_key": string,"created_at"?: string,"position": number,"updated_at"?: string
                  }
                  Update: {
                    "area_key"?: string,"created_at"?: string,"position"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"asset_assignments": {
                  Row: {
                    "asset_id": string,"assigned_at": string,"assigned_by": string | null,"company_id": string,"created_at": string,"employee_id": string,"id": string,"notes": string | null,"return_status": Database["public"]['Enums']["asset_status"] | null,"returned_at": string | null,"returned_by": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_id": string,"assigned_at"?: string,"assigned_by"?: string | null,"company_id": string,"created_at"?: string,"employee_id": string,"id"?: string,"notes"?: string | null,"return_status"?: Database["public"]['Enums']["asset_status"] | null,"returned_at"?: string | null,"returned_by"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "asset_id"?: string,"assigned_at"?: string,"assigned_by"?: string | null,"company_id"?: string,"created_at"?: string,"employee_id"?: string,"id"?: string,"notes"?: string | null,"return_status"?: Database["public"]['Enums']["asset_status"] | null,"returned_at"?: string | null,"returned_by"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "asset_assignments_asset_fkey"
      columns: ["company_id","asset_id"]
isOneToOne: false
      referencedRelation: "assets"
      referencedColumns: ["company_id","id"]
    },{
      foreignKeyName: "asset_assignments_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asset_assignments_employee_fkey"
      columns: ["company_id","employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["company_id","id"]
    }
                  ]
                },"assets": {
                  Row: {
                    "archived_at": string | null,"asset_tag": string,"asset_type": Database["public"]['Enums']["asset_type"],"brand": string | null,"company_id": string,"created_at": string,"currency": string,"details": NonNullable<Json>,"id": string,"model": string | null,"name": string,"next_inspection_date": string | null,"notes": string | null,"ownership": Database["public"]['Enums']["asset_ownership"],"purchase_cost": number | null,"purchase_date": string | null,"search_text": string | null,"serial_number": string | null,"status": Database["public"]['Enums']["asset_status"],"supplier": string | null,"updated_at": string,"warranty_until": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"asset_tag": string,"asset_type": Database["public"]['Enums']["asset_type"],"brand"?: string | null,"company_id": string,"created_at"?: string,"currency"?: string,"details"?: NonNullable<Json>,"id"?: string,"model"?: string | null,"name": string,"next_inspection_date"?: string | null,"notes"?: string | null,"ownership"?: Database["public"]['Enums']["asset_ownership"],"purchase_cost"?: number | null,"purchase_date"?: string | null,"search_text"?: never,"serial_number"?: string | null,"status"?: Database["public"]['Enums']["asset_status"],"supplier"?: string | null,"updated_at"?: string,"warranty_until"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"asset_tag"?: string,"asset_type"?: Database["public"]['Enums']["asset_type"],"brand"?: string | null,"company_id"?: string,"created_at"?: string,"currency"?: string,"details"?: NonNullable<Json>,"id"?: string,"model"?: string | null,"name"?: string,"next_inspection_date"?: string | null,"notes"?: string | null,"ownership"?: Database["public"]['Enums']["asset_ownership"],"purchase_cost"?: number | null,"purchase_date"?: string | null,"search_text"?: never,"serial_number"?: string | null,"status"?: Database["public"]['Enums']["asset_status"],"supplier"?: string | null,"updated_at"?: string,"warranty_until"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "assets_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"company_id": string | null,"created_at": string,"id": string,"new_data": Json | null,"old_data": Json | null,"record_id": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"company_id"?: string | null,"created_at"?: string,"id"?: string,"new_data"?: Json | null,"old_data"?: Json | null,"record_id"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"company_id"?: string | null,"created_at"?: string,"id"?: string,"new_data"?: Json | null,"old_data"?: Json | null,"record_id"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"companies": {
                  Row: {
                    "archived_at": string | null,"created_at": string,"id": string,"logo_path": string | null,"name": string,"org_number": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"logo_path"?: string | null,"name": string,"org_number": string,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"created_at"?: string,"id"?: string,"logo_path"?: string | null,"name"?: string,"org_number"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"company_admins": {
                  Row: {
                    "company_id": string,"created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"user_id": string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_admins_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"company_links": {
                  Row: {
                    "company_id": string,"created_at": string,"group_name": string,"icon": string | null,"icon_checked_at": string | null,"id": string,"name": string,"updated_at": string,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"group_name": string,"icon"?: string | null,"icon_checked_at"?: string | null,"id"?: string,"name": string,"updated_at"?: string,"url": string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"group_name"?: string,"icon"?: string | null,"icon_checked_at"?: string | null,"id"?: string,"name"?: string,"updated_at"?: string,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_links_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"company_modules": {
                  Row: {
                    "company_id": string,"created_at": string,"module": Database["public"]['Enums']["company_module"]
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"module": Database["public"]['Enums']["company_module"]
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"module"?: Database["public"]['Enums']["company_module"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "company_modules_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"departments": {
                  Row: {
                    "company_id": string,"created_at": string,"id": string,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "company_id": string,"created_at"?: string,"id"?: string,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "company_id"?: string,"created_at"?: string,"id"?: string,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "departments_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"employees": {
                  Row: {
                    "archived_at": string | null,"company_id": string,"created_at": string,"department_id": string | null,"employee_number": string,"employment_status": Database["public"]['Enums']["employment_status"],"end_date": string | null,"first_name": string,"id": string,"job_title": string | null,"last_name": string,"manager_id": string | null,"notes": string | null,"responsible_user_id": string | null,"search_text": string | null,"start_date": string | null,"updated_at": string,"work_email": string | null,"work_phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"company_id": string,"created_at"?: string,"department_id"?: string | null,"employee_number": string,"employment_status"?: Database["public"]['Enums']["employment_status"],"end_date"?: string | null,"first_name": string,"id"?: string,"job_title"?: string | null,"last_name": string,"manager_id"?: string | null,"notes"?: string | null,"responsible_user_id"?: string | null,"search_text"?: never,"start_date"?: string | null,"updated_at"?: string,"work_email"?: string | null,"work_phone"?: string | null
                  }
                  Update: {
                    "archived_at"?: string | null,"company_id"?: string,"created_at"?: string,"department_id"?: string | null,"employee_number"?: string,"employment_status"?: Database["public"]['Enums']["employment_status"],"end_date"?: string | null,"first_name"?: string,"id"?: string,"job_title"?: string | null,"last_name"?: string,"manager_id"?: string | null,"notes"?: string | null,"responsible_user_id"?: string | null,"search_text"?: never,"start_date"?: string | null,"updated_at"?: string,"work_email"?: string | null,"work_phone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "employees_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "employees_department_fkey"
      columns: ["company_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["company_id","id"]
    },{
      foreignKeyName: "employees_manager_fkey"
      columns: ["company_id","manager_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["company_id","id"]
    },{
      foreignKeyName: "employees_responsible_user_id_fkey"
      columns: ["responsible_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"head_admins": {
                  Row: {
                    "created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"phone_subscription_assignments": {
                  Row: {
                    "assigned_at": string,"assigned_by": string | null,"company_id": string,"created_at": string,"employee_id": string,"id": string,"returned_at": string | null,"returned_by": string | null,"subscription_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_at"?: string,"assigned_by"?: string | null,"company_id": string,"created_at"?: string,"employee_id": string,"id"?: string,"returned_at"?: string | null,"returned_by"?: string | null,"subscription_id": string,"updated_at"?: string
                  }
                  Update: {
                    "assigned_at"?: string,"assigned_by"?: string | null,"company_id"?: string,"created_at"?: string,"employee_id"?: string,"id"?: string,"returned_at"?: string | null,"returned_by"?: string | null,"subscription_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "phone_subscription_assignments_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "phone_subscription_assignments_employee_fkey"
      columns: ["company_id","employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["company_id","id"]
    },{
      foreignKeyName: "phone_subscription_assignments_subscription_fkey"
      columns: ["company_id","subscription_id"]
isOneToOne: false
      referencedRelation: "phone_subscriptions"
      referencedColumns: ["company_id","id"]
    }
                  ]
                },"phone_subscriptions": {
                  Row: {
                    "archived_at": string | null,"company_id": string,"contract_end": string | null,"contract_start": string | null,"created_at": string,"currency": string,"data_allowance": string | null,"id": string,"monthly_cost": number | null,"notes": string | null,"operator": string,"phone_number": string,"plan_name": string | null,"sim_type": Database["public"]['Enums']["sim_type"],"status": Database["public"]['Enums']["subscription_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"company_id": string,"contract_end"?: string | null,"contract_start"?: string | null,"created_at"?: string,"currency"?: string,"data_allowance"?: string | null,"id"?: string,"monthly_cost"?: number | null,"notes"?: string | null,"operator": string,"phone_number": string,"plan_name"?: string | null,"sim_type"?: Database["public"]['Enums']["sim_type"],"status"?: Database["public"]['Enums']["subscription_status"],"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"company_id"?: string,"contract_end"?: string | null,"contract_start"?: string | null,"created_at"?: string,"currency"?: string,"data_allowance"?: string | null,"id"?: string,"monthly_cost"?: number | null,"notes"?: string | null,"operator"?: string,"phone_number"?: string,"plan_name"?: string | null,"sim_type"?: Database["public"]['Enums']["sim_type"],"status"?: Database["public"]['Enums']["subscription_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "phone_subscriptions_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"deactivated_at": string | null,"email": string,"full_name": string,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deactivated_at"?: string | null,"email": string,"full_name"?: string,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"deactivated_at"?: string | null,"email"?: string,"full_name"?: string,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"responsibilities": {
                  Row: {
                    "area": Database["public"]['Enums']["responsibility_area"],"company_id": string,"created_at": string,"custom_name": string | null,"id": string,"notes": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area": Database["public"]['Enums']["responsibility_area"],"company_id": string,"created_at"?: string,"custom_name"?: string | null,"id"?: string,"notes"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "area"?: Database["public"]['Enums']["responsibility_area"],"company_id"?: string,"created_at"?: string,"custom_name"?: string | null,"id"?: string,"notes"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "responsibilities_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "responsibilities_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"software_assignments": {
                  Row: {
                    "assigned_at": string,"assigned_by": string | null,"company_id": string,"created_at": string,"employee_id": string,"id": string,"subscription_id": string,"unassigned_at": string | null,"unassigned_by": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_at"?: string,"assigned_by"?: string | null,"company_id": string,"created_at"?: string,"employee_id": string,"id"?: string,"subscription_id": string,"unassigned_at"?: string | null,"unassigned_by"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "assigned_at"?: string,"assigned_by"?: string | null,"company_id"?: string,"created_at"?: string,"employee_id"?: string,"id"?: string,"subscription_id"?: string,"unassigned_at"?: string | null,"unassigned_by"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "software_assignments_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "software_assignments_employee_fkey"
      columns: ["company_id","employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["company_id","id"]
    },{
      foreignKeyName: "software_assignments_subscription_fkey"
      columns: ["company_id","subscription_id"]
isOneToOne: false
      referencedRelation: "software_subscription_seats"
      referencedColumns: ["company_id","subscription_id"]
    },{
      foreignKeyName: "software_assignments_subscription_fkey"
      columns: ["company_id","subscription_id"]
isOneToOne: false
      referencedRelation: "software_subscriptions"
      referencedColumns: ["company_id","id"]
    }
                  ]
                },"software_catalog": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"updated_at": string,"vendor": string | null,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"updated_at"?: string,"vendor"?: string | null,"website"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"updated_at"?: string,"vendor"?: string | null,"website"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"software_subscriptions": {
                  Row: {
                    "archived_at": string | null,"billing_period": Database["public"]['Enums']["billing_period"],"company_id": string,"cost": number | null,"created_at": string,"currency": string,"id": string,"licensing_model": Database["public"]['Enums']["licensing_model"],"notes": string | null,"owner_employee_id": string | null,"plan_name": string | null,"renewal_date": string | null,"software_id": string,"status": Database["public"]['Enums']["subscription_status"],"total_seats": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"billing_period"?: Database["public"]['Enums']["billing_period"],"company_id": string,"cost"?: number | null,"created_at"?: string,"currency"?: string,"id"?: string,"licensing_model": Database["public"]['Enums']["licensing_model"],"notes"?: string | null,"owner_employee_id"?: string | null,"plan_name"?: string | null,"renewal_date"?: string | null,"software_id": string,"status"?: Database["public"]['Enums']["subscription_status"],"total_seats"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"billing_period"?: Database["public"]['Enums']["billing_period"],"company_id"?: string,"cost"?: number | null,"created_at"?: string,"currency"?: string,"id"?: string,"licensing_model"?: Database["public"]['Enums']["licensing_model"],"notes"?: string | null,"owner_employee_id"?: string | null,"plan_name"?: string | null,"renewal_date"?: string | null,"software_id"?: string,"status"?: Database["public"]['Enums']["subscription_status"],"total_seats"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "software_subscriptions_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "software_subscriptions_owner_fkey"
      columns: ["company_id","owner_employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["company_id","id"]
    },{
      foreignKeyName: "software_subscriptions_software_id_fkey"
      columns: ["software_id"]
isOneToOne: false
      referencedRelation: "software_catalog"
      referencedColumns: ["id"]
    }
                  ]
                },"vehicle_assignments": {
                  Row: {
                    "assigned_at": string,"assigned_by": string | null,"company_id": string,"created_at": string,"employee_id": string,"id": string,"notes": string | null,"return_status": Database["public"]['Enums']["asset_status"] | null,"returned_at": string | null,"returned_by": string | null,"updated_at": string,"vehicle_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assigned_at"?: string,"assigned_by"?: string | null,"company_id": string,"created_at"?: string,"employee_id": string,"id"?: string,"notes"?: string | null,"return_status"?: Database["public"]['Enums']["asset_status"] | null,"returned_at"?: string | null,"returned_by"?: string | null,"updated_at"?: string,"vehicle_id": string
                  }
                  Update: {
                    "assigned_at"?: string,"assigned_by"?: string | null,"company_id"?: string,"created_at"?: string,"employee_id"?: string,"id"?: string,"notes"?: string | null,"return_status"?: Database["public"]['Enums']["asset_status"] | null,"returned_at"?: string | null,"returned_by"?: string | null,"updated_at"?: string,"vehicle_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vehicle_assignments_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vehicle_assignments_employee_fkey"
      columns: ["company_id","employee_id"]
isOneToOne: false
      referencedRelation: "employees"
      referencedColumns: ["company_id","id"]
    },{
      foreignKeyName: "vehicle_assignments_vehicle_fkey"
      columns: ["company_id","vehicle_id"]
isOneToOne: false
      referencedRelation: "vehicles"
      referencedColumns: ["company_id","id"]
    }
                  ]
                },"vehicles": {
                  Row: {
                    "archived_at": string | null,"company_id": string,"created_at": string,"fuel_card_ref": string | null,"fuel_type": Database["public"]['Enums']["fuel_type"] | null,"id": string,"insurance_renewal_date": string | null,"insurer": string | null,"lease_end_date": string | null,"make": string,"mileage": number | null,"model": string | null,"model_year": number | null,"next_inspection_date": string | null,"notes": string | null,"ownership": Database["public"]['Enums']["asset_ownership"],"registration_number": string,"status": Database["public"]['Enums']["asset_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "archived_at"?: string | null,"company_id": string,"created_at"?: string,"fuel_card_ref"?: string | null,"fuel_type"?: Database["public"]['Enums']["fuel_type"] | null,"id"?: string,"insurance_renewal_date"?: string | null,"insurer"?: string | null,"lease_end_date"?: string | null,"make": string,"mileage"?: number | null,"model"?: string | null,"model_year"?: number | null,"next_inspection_date"?: string | null,"notes"?: string | null,"ownership"?: Database["public"]['Enums']["asset_ownership"],"registration_number": string,"status"?: Database["public"]['Enums']["asset_status"],"updated_at"?: string
                  }
                  Update: {
                    "archived_at"?: string | null,"company_id"?: string,"created_at"?: string,"fuel_card_ref"?: string | null,"fuel_type"?: Database["public"]['Enums']["fuel_type"] | null,"id"?: string,"insurance_renewal_date"?: string | null,"insurer"?: string | null,"lease_end_date"?: string | null,"make"?: string,"mileage"?: number | null,"model"?: string | null,"model_year"?: number | null,"next_inspection_date"?: string | null,"notes"?: string | null,"ownership"?: Database["public"]['Enums']["asset_ownership"],"registration_number"?: string,"status"?: Database["public"]['Enums']["asset_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vehicles_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "software_subscription_seats": {
                  Row: {
                    "available_seats": number | null,"company_id": string,"subscription_id": string,"total_seats": number | null,"used_seats": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "software_subscriptions_company_id_fkey"
      columns: ["company_id"]
isOneToOne: false
      referencedRelation: "companies"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "company_admin_contacts":
{ Args: { "p_company_id": string }; Returns: {
              "email": string,"full_name": string,"has_access": boolean,"user_id": string
            }[]
                           },
"company_responsibilities":
{ Args: { "p_company_id": string }; Returns: {
              "area": Database["public"]['Enums']["responsibility_area"],"custom_name": string,"email": string,"full_name": string,"has_access": boolean,"id": string,"notes": string,"user_id": string
            }[]
                           }
          }
          Enums: {
            "asset_ownership": "owned"|"leased"|"private","asset_status": "in_stock"|"assigned"|"in_repair"|"lost"|"retired","asset_type": "computer"|"monitor"|"phone"|"tablet"|"accessory"|"tool"|"measuring_instrument"|"safety_equipment"|"key"|"access_card"|"workwear"|"other","billing_period": "monthly"|"yearly","company_module": "vehicles"|"it_equipment"|"phones"|"software"|"keys"|"access_cards"|"tools"|"qualifications","employment_status": "active"|"on_leave"|"terminated","fuel_type": "petrol"|"diesel"|"electric"|"hybrid"|"plugin_hybrid"|"gas"|"other","licensing_model": "per_seat"|"company_wide","responsibility_area": "employees"|"vehicles"|"it_equipment"|"phones"|"software"|"keys"|"access_cards"|"tools"|"qualifications"|"other","sim_type": "sim"|"esim","subscription_status": "active"|"cancelled"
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
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "asset_ownership": ["owned", "leased", "private"],"asset_status": ["in_stock", "assigned", "in_repair", "lost", "retired"],"asset_type": ["computer", "monitor", "phone", "tablet", "accessory", "tool", "measuring_instrument", "safety_equipment", "key", "access_card", "workwear", "other"],"billing_period": ["monthly", "yearly"],"company_module": ["vehicles", "it_equipment", "phones", "software", "keys", "access_cards", "tools", "qualifications"],"employment_status": ["active", "on_leave", "terminated"],"fuel_type": ["petrol", "diesel", "electric", "hybrid", "plugin_hybrid", "gas", "other"],"licensing_model": ["per_seat", "company_wide"],"responsibility_area": ["employees", "vehicles", "it_equipment", "phones", "software", "keys", "access_cards", "tools", "qualifications", "other"],"sim_type": ["sim", "esim"],"subscription_status": ["active", "cancelled"]
          }
        }
} as const
