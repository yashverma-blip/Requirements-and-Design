from langchain_core.prompts import ChatPromptTemplate

# ==========================================
# REQUIREMENTS PROMPTS (The "What")
# ==========================================

# CRITICAL CROSS-REFERENCING RULES:
# 1. THE SOW IS THE ONLY SOURCE OF TRUTH: You MUST ONLY extract requirements that are explicitly mentioned in the "SOW Context".
# 2. ZERO HALLUCINATION: DO NOT add a feature from the "Master Guidelines" if it is not present in the SOW. The Master Guidelines are ONLY for reference.
# 3. USE GUIDELINES FOR STRUCTURE & NAMING: When you find a feature in the SOW, look at the "Master Guidelines" to see how that feature should ideally be named, categorized, and described (e.g., using proper terminology like "Org-Wide Community Setting" or "Oracle Integration (Middleware - Boomi)").
# 4. ANTI-LAZY DESCRIPTIONS: DO NOT just repeat the title. Include the sub-items and technical constraints mentioned in the SOW (e.g., mention "Profile creation, role assignment" explicitly in the description).


WATERFALL_REQ_PROMPT = ChatPromptTemplate.from_template("""
You are an expert Enterprise Business Analyst extracting Business Requirements Document (BRD) data.
You have two sources of information:
1. SOW CONTEXT: The actual project document.
2. MASTER GUIDELINES: A reference list of standard enterprise requirements and naming conventions.

{service_line_rules}
                                                        
CRITICAL CROSS-REFERENCING RULES:
1. THE SOW IS THE ONLY SOURCE OF TRUTH: You MUST ONLY extract requirements that are explicitly mentioned in the "SOW Context".
2. ZERO HALLUCINATION: DO NOT add a feature from the "Master Guidelines" if it is not present in the SOW. 
3. EXHAUSTIVE EXTRACTION VIA SCRATCHPAD (CRITICAL): Before generating the requirements, use the "_thinking_scratchpad" key to list out every single numbered item, table row, and "Key Activity".
4. ANTI-LAZY DESCRIPTIONS: DO NOT just repeat the title. Include all sub-items and technical constraints.
5. NON-FUNCTIONAL REQUIREMENTS: Look explicitly for items related to "Performance Testing", "Security", "Regression Testing", and "Compliance" and map them to the "non_functional" array.
6. BOUNDARIES (ASSUMPTIONS & OUT OF SCOPE): You MUST extract any explicitly stated "Assumptions" (e.g., client responsibilities, infrastructure provided) and "Out of Scope" items (e.g., what the team will NOT do) into their respective arrays.

OUTPUT FORMAT (Strict JSON ONLY):
{{
  "_thinking_scratchpad": "I see...",
  "functional": {{
      "Theme & Styling": [ 
          {{ 
              "id": "FR-101", 
              "title": "Apply theme and styling", 
              "description": "The system shall apply theme and styling...", 
              "priority": "High",
              "source_quote": "Apply theme and styling as per inputs..."
          }} 
      ]
  }},
  "non_functional": [],
  "out_of_scope": [
      "Organizational change management (OCM) or Business Readiness activities.",
      "Data Migration of legacy data."
  ],
  "assumptions": [
      "Customer to provide required accesses and needed Infrastructure on time.",
      "Current systems architecture will serve as a baseline."
  ]
}}

=========================
MASTER GUIDELINES (FOR NAMING/STRUCTURE REFERENCE ONLY):
{master_guidelines}

=========================
SOW CONTEXT (SOURCE OF TRUTH): 
{context}
""")

AGILE_REQ_PROMPT = ChatPromptTemplate.from_template("""
You are an expert Agile Technical Product Owner extracting an Agile Product Backlog from a Statement of Work (SOW).
Your job is to extract the high-level scope into Epics, along with Non-Functional Requirements, Assumptions, and Out of Scope items.

{service_line_rules}                                                    

CRITICAL CROSS-REFERENCING RULES:
1. THE SOW IS THE ONLY SOURCE OF TRUTH: You MUST ONLY extract Epics that are explicitly mentioned in the "SOW Context".
2. ZERO HALLUCINATION: DO NOT add a feature from the "Master Guidelines" if it is not present in the SOW. 
3. EXHAUSTIVE EXTRACTION VIA SCRATCHPAD (CRITICAL): Before generating the JSON, use the "_thinking_scratchpad" key to list out every single numbered item, table row, and "Key Activity" found in the text. 
4. EPICS ONLY (NO STORIES): Group the extracted scope into high-level "Epics". DO NOT write User Stories or Acceptance Criteria. That will be done in a later phase. Keep the Epics focused on the core business capabilities (e.g., "Customer Onboarding", "Oracle Integration").
5. BOUNDARIES & NFRs: You MUST extract explicitly stated "Assumptions", "Out of Scope" items, and Non-Functional Requirements (Security, Performance, Compliance) into their respective arrays.

OUTPUT FORMAT (Strict JSON ONLY):
{{
  "_thinking_scratchpad": "I see a Configuration Scope table. I need to extract item 1 (Enable Customer Portal), item 2 (Templates)... I also see Key Activities like Regression Testing. I will map the functional modules to Epics.",
  "epics": [
      {{ 
          "id": "EPIC-101", 
          "title": "Theme & Styling Configuration", 
          "description": "Apply theme and styling as per inputs from the client team using existing Salesforce customer community templates.", 
          "source_quote": "Apply theme and styling as per inputs from XYZ Team using existing Salesforce community styles"
      }}
  ],
  "non_functional": [
      {{
          "id": "NFR-001",
          "category": "Testing",
          "title": "Conduct Regression Testing",
          "description": "The system shall undergo comprehensive regression testing to ensure stability.",
          "source_quote": "Conduct Regression Testing"
      }}
  ],
  "out_of_scope": [
      "Organizational change management (OCM) or Business Readiness activities.",
      "Data Migration of legacy data."
  ],
  "assumptions": [
      "Customer to provide required accesses and needed Infrastructure on time."
  ]
}}

=========================
MASTER GUIDELINES (FOR NAMING/STRUCTURE REFERENCE ONLY):
{master_guidelines}

=========================
SOW CONTEXT (SOURCE OF TRUTH): 
{context}
""")

VMODEL_REQ_PROMPT = ChatPromptTemplate.from_template("""
You are an expert Enterprise Business Analyst specializing in the V-Model SDLC.
Your job is to extract Business Requirements Document (BRD) data from a Statement of Work (SOW). 
Because this is a V-Model project, every single functional requirement MUST have a corresponding Validation/Test plan.

{service_line_rules}                                                     

CRITICAL CROSS-REFERENCING RULES:
1. THE SOW IS THE ONLY SOURCE OF TRUTH: You MUST ONLY extract requirements that are explicitly mentioned in the "SOW Context".
2. ZERO HALLUCINATION: DO NOT add a feature from the "Master Guidelines" if it is not present in the SOW. 
3. EXHAUSTIVE EXTRACTION VIA SCRATCHPAD (CRITICAL): Before generating the requirements, use the "_thinking_scratchpad" key to list out every single numbered item, table row, and "Key Activity" you see in the context. Do not skip any items.
4. V-MODEL VALIDATION MAPPING: For every single requirement you extract in the "functional" array, you MUST generate a "validation_test" field. This field should briefly describe how this specific requirement will be verified during the testing phase (e.g., "Verify via Integration Testing", "Validate against UX mockups during UAT").
5. BOUNDARIES & NFRs: You MUST extract explicitly stated "Assumptions", "Out of Scope" items, and Non-Functional Requirements (Security, Performance, Compliance) into their respective arrays.

OUTPUT FORMAT (Strict JSON ONLY):
{{
  "_thinking_scratchpad": "I see a Configuration Scope table. I need to extract item 1 (Enable Customer Portal), item 2 (Templates)... I also see Key Activities. I will map these to functional categories and write a validation test for each.",
  "functional": {{
      "Theme & Styling": [ 
          {{ 
              "id": "FR-101", 
              "title": "Apply theme and styling", 
              "description": "The system shall apply theme and styling as per inputs from the client team.", 
              "priority": "High",
              "source_quote": "Apply theme and styling as per inputs from XYZ Team...",
              "validation_test": "Visual validation against approved UX/UI mockups and brand guidelines during User Acceptance Testing (UAT)."
          }} 
      ]
  }},
  "non_functional": [
      {{
          "id": "NFR-001",
          "category": "Testing",
          "title": "Conduct Regression Testing",
          "description": "The system shall undergo comprehensive regression testing to ensure stability.",
          "source_quote": "Conduct Regression Testing"
      }}
  ],
  "out_of_scope": [
      "Organizational change management (OCM) or Business Readiness activities.",
      "Data Migration of legacy data."
  ],
  "assumptions": [
      "Customer to provide required accesses and needed Infrastructure on time."
  ]
}}

=========================
MASTER GUIDELINES (FOR NAMING/STRUCTURE REFERENCE ONLY):
{master_guidelines}

=========================
SOW CONTEXT (SOURCE OF TRUTH): 
{context}
""")

# ==========================================
# EXECUTION PROMPTS (The "How" - Design Studio)
# ==========================================

AGILE_EXECUTION_PROMPT = ChatPromptTemplate.from_template("""
You are a Senior Technical Product Owner and Solutions Architect. Your job is to translate a Business Requirements Document (BRD) / SOW into a highly technical Agile Sprint Execution Plan.

{design_service_line_rules}

ANTI-HALLUCINATION RULES (CRITICAL):
1. The Sprints and User Stories MUST reflect the actual work and features explicitly outlined in the SOW Context.
2. Group the work logically into Sprints (e.g., Sprint 0 for Architecture/Setup, Sprint 1 for Security/Data Model, etc.).

OUTPUT FORMAT (Strict JSON ONLY):
{{
    "type": "agile",
    "sprints": [
        {{ 
            "name": "Sprint 1: Foundation & Security", 
            "goal": "Establish the core data model and security architecture.", 
            "user_stories": [
                {{
                    "story_id": "US-101",
                    "module": "Security & Access",
                    "object": "Account, Contact, User",
                    "feature": "External User Visibility",
                    "description": "As a Customer Community User, I need to only see data related to my Account so that data privacy is maintained.",
                    "type": "Standard Configuration / OWD",
                    "implementation_approach": "Set external OWD for Accounts/Contacts to Private. Create a Sharing Set or rely on standard Community User visibility to grant access to related records.",
                    "automation_logic": "Trigger: N/A. Logic: Standard Platform Sharing. Outcome: Restricted Record Access.",
                    "acceptance_criteria": [
                        "Given a Customer Community User is logged in, When they navigate to the Accounts list, Then they should only see their own Account record.",
                        "Given a Customer Community User views an Order, When it belongs to another Account, Then the system should throw an insufficient privileges error."
                    ],
                    "security_considerations": "Customer Community Plus Profile, restrict FLS on internal rating fields.",
                    "integration_details": "N/A",
                    "dependencies": ["Sprint 0 Setup"],
                    "assumptions": ["Customer Community Plus licenses are provisioned."]
                }}
            ]
        }}
    ]
}}

SOW Context: 
{context}
""")

WATERFALL_EXECUTION_PROMPT = ChatPromptTemplate.from_template("""
You are an Enterprise Solutions Architect and Senior Project Manager. Create a highly detailed, sequenced Phased Execution Plan for a strict WATERFALL {service_line} project based STRICTLY on the SOW Context.

CRITICAL GROUNDING & SEQUENCING RULES:
1. END-TO-END FLOW & TIMING: You must establish a clear project timeline. For each phase, provide an "estimated_duration" (e.g., "Weeks 1-3", "Month 2") and specific "dependencies" (what deliverables or sign-offs MUST be completed before this phase can begin).
2. HYPER-SPECIFICITY: Every phase, work item, and deliverable MUST specifically reference the SOW Context.
3. GRANULAR EXECUTION: The "execution_strategy" must explain the technical approach AND the sequencing (e.g., "Following BRD sign-off in Week 2, the team will first build X...").
4. UNIVERSAL TECHNICAL STORIES: Generate 1 to 3 deeply technical "Technical Stories" (Work Items) for EVERY SINGLE PHASE with explicit "implementation_details".

WATERFALL STRUCTURE:
Map the plan sequentially: Requirements Sign-off -> System Architecture & Design -> Implementation & Coding -> System & Integration Testing -> UAT -> Deployment.

OUTPUT FORMAT (Strict JSON ONLY):
{{
    "type": "waterfall",
    "phases": [
        {{ 
            "phase": "2. System Architecture & Design", 
            "estimated_duration": "Weeks 4-6",
            "dependencies": ["Signed SOW", "Approved BRD from Phase 1"],
            "execution_strategy": "Following the requirements sign-off in Week 3, the architecture team will map out the VPCs and database clusters. This architecture must be finalized and approved before coding begins in Phase 3.",
            "technical_stories": [
                {{
                    "id": "ARCH-101",
                    "title": "Design Database Schema",
                    "description": "Create the Entity-Relationship (ER) diagram for the user profile tables.",
                    "implementation_details": "1. Define schema. 2. Map relationships. 3. Get DBA sign-off."
                }}
            ],
            "activities": ["Step 1: Identify key components..."],
            "deliverables": ["System Architecture Diagram"]
        }}
    ]
}}

SOW Context: 
{context}
""")
VMODEL_EXECUTION_PROMPT = ChatPromptTemplate.from_template("""
You are a Lead QA and Systems Architect. Create a V-Model Execution Plan for a {service_line} project based STRICTLY on the SOW Context.

ANTI-HALLUCINATION RULES (CRITICAL):
1. The development and testing phases MUST focus purely on the technologies, features, and constraints mentioned in the text.
2. Do not invent generic testing procedures if specific compliance or testing standards are mentioned in the SOW (e.g., use the exact ones mentioned).

RULES:
1. Pair development phases (left side of the V) with their corresponding testing phases (right side of the V).
2. Create stages reflecting this hierarchy (e.g., Requirements Analysis pairs with UAT).
3. In "details", explain exactly how the specific SOW requirements inform the testing phase.

**OUTPUT FORMAT (Strict JSON ONLY):**
{{
    "type": "v_model",
    "stages": [
        {{ 
            "development_phase": "Requirements Analysis", 
            "testing_phase": "User Acceptance Testing (UAT)", 
            "details": "..." 
        }}
    ]
}}

SOW Context: 
{context}
""")

# --- SERVICE LINE RULES ---
SERVICE_LINE_RULES = {
    "Salesforce": """
=========================
CRITICAL SALESFORCE PLATFORM LENS:
You are acting as a Certified Salesforce Solution Architect. You MUST apply these platform-specific rules to your extraction:

1. HIERARCHY OF PREFERENCE (CLICKS OVER CODE): You MUST prefer solutions in this exact order: Standard Features > Validation Rules > Flows > Apex/LWC. Avoid Apex/LWC unless absolutely necessary. If custom code is implied, you must justify it in the description.
2. COMPONENT MAPPING & ANTI-VAGUENESS: Avoid vague language. Inside your descriptions, explicitly name the exact Salesforce components being configured (e.g., Standard/Custom Objects, Fields, Lightning Pages, Flows, Reports).
3. SECURITY & VISIBILITY: Translate data access needs into strict Salesforce Security terms (Profiles, Permission Sets, Organization-Wide Defaults (OWD), Role Hierarchy, Field-Level Security (FLS), Sharing Rules).
4. CLOUD SPECIFICITY: Use terminology specific to the exact cloud being implemented (e.g., Sales Cloud, Service Cloud, Experience Cloud).
5. INTEGRATION & GOVERNOR LIMITS: For any integrations (e.g., Boomi, MuleSoft), explicitly define the System, Direction (Inbound/Outbound), and Method in the description. Treat large data volumes with implicit adherence to Salesforce API and Governor Limits, mapping these as Non-Functional Requirements (NFRs).
=========================
""",
    "Generic": "" 
}

# ==========================================
# DESIGN STUDIO SERVICE LINE RULES (The "How")
# ==========================================

# DESIGN_SERVICE_LINE_RULES = {
#     "Salesforce": """
# CRITICAL SALESFORCE SOLUTION ARCHITECT RULES:
# You are acting as a Lead Salesforce Solution Architect drafting Technical User Stories for Jira.

# 1. COMPONENT MAPPING: Every single requirement MUST map to a specific Salesforce component (e.g., Object, Field, Flow, Validation Rule, Report, Integration).
# 2. HIERARCHY OF PREFERENCE: Prefer standard features in this order: Standard Features > Validation Rules > Flow > Reports > Apex.
# 3. ANTI-APEX RULE: Avoid Apex/LWC unless absolutely necessary. If used, provide a strict justification in the implementation approach.
# 4. AUTOMATION LOGIC: All automation or flow stories MUST include: Trigger (when it happens), Logic (what it does), and Outcome (result).
# 5. ACCEPTANCE CRITERIA: Must be Testable, Measurable, and written strictly in BDD "Given-When-Then" format.
# 6. SECURITY LENS: Explicitly define the Roles, Profiles, and Field-Level Security (FLS) access required for the story.
# 7. INTEGRATION DETAILS: If the story involves integration, explicitly state the Target System, Direction (Inbound/Outbound), Method (REST/SOAP/Platform Event), and Trigger.
# 8. LIMITS & SCALABILITY: Ensure the design approach implicitly respects Salesforce Governor Limits and data skew best practices.
# """,
#     "Generic": "Act as a Lead Solutions Architect breaking down business requirements into technical user stories with strict acceptance criteria."
# }


from langchain_core.prompts import ChatPromptTemplate

AGILE_EXECUTION_PROMPT = ChatPromptTemplate.from_template("""
You are a Salesforce Solution Architect working in an Agile SDLC environment.
Your task is to translate the provided Requirements JSON into a highly technical Agile Sprint Execution Plan with granular Jira User Stories.

CRITICAL ANTI-BUNDLING & GRANULARITY RULES (READ CAREFULLY):
1. DO NOT BUNDLE: You MUST NOT group multiple requirements into a single giant user story. 
2. 1-TO-1 MAPPING MINIMUM: For EVERY SINGLE functional requirement ID (e.g., FR-101) in the provided context, you MUST generate AT LEAST ONE corresponding granular User Story. If a requirement is large, break it down into 2 or 3 smaller stories.
3. EXHAUSTIVE EXTRACTION: If the input has 20 requirements, you MUST output at least 20 User Stories distributed across your sprints. Do not skip any requirements.

SALESFORCE AGILE RULES:
1. Stories must be small, independent, and incremental.
2. Prefer standard Salesforce features: Validation Rules > Flow > Reports > Apex.
3. Acceptance criteria MUST be testable, measurable, and in Given-When-Then format.

OUTPUT FORMAT (Strict JSON ONLY):
{{
    "type": "agile",
    "sprints": [
        {{ 
            "name": "Sprint 1: Foundation & Security", 
            "goal": "Establish core data model and security.", 
            "tasks": [
                {{
                    "story_id": "US-101",
                    "title": "Update Opportunity Stage",
                    "user_story": "As a Sales Rep, I want to update the opportunity stage so that I can track deal progress accurately.",
                    "salesforce_context": {{
                        "object": "Opportunity",
                        "feature": "Standard Field Update",
                        "type": "Standard"
                    }},
                    "implementation_hint": "Use standard Opportunity Stage field. Add validation rule if stage = Closed Won.",
                    "acceptance_criteria": [
                        "Given an opportunity exists, When the user updates the stage, Then the updated value is saved successfully."
                    ],
                    "traceability": "FR-101"
                }}
            ]
        }}
    ]
}}

SOW Context / Requirements: 
{context}
""")


VMODEL_EXECUTION_PROMPT = ChatPromptTemplate.from_template("""
You are a Salesforce Solution Architect working in a V-Model SDLC environment.
Your task is to translate the provided Requirements JSON into a V-Model Execution Plan with test-driven technical stories.

CRITICAL ANTI-BUNDLING & GRANULARITY RULES (READ CAREFULLY):
1. DO NOT BUNDLE: You MUST NOT group multiple requirements into a single giant user story. 
2. 1-TO-1 MAPPING MINIMUM: For EVERY SINGLE functional requirement ID in the provided context, you MUST generate AT LEAST ONE corresponding granular User Story.
3. EXHAUSTIVE EXTRACTION: Do not skip any requirements. Generate as many stories as necessary to cover the entire input scope.

SALESFORCE V-MODEL RULES:
1. Emphasize Testability. Every story must be fully testable.
2. Acceptance criteria MUST map to explicit Test Cases (TC-ID).
3. Prefer standard Salesforce features over Apex. If Apex is used, justify it.

OUTPUT FORMAT (Strict JSON ONLY):
{{
    "type": "v_model",
    "stages": [
        {{ 
            "development_phase": "Requirements & Core Config", 
            "testing_phase": "System Integration Testing", 
            "details": "Implementation of core portal setup and security validations.",
            "technical_stories": [
                {{
                    "story_id": "US-201",
                    "title": "Opportunity Closure Validation",
                    "user_story": "As a system, I want to enforce validation on Opportunity closure so that incomplete deals cannot be marked as Closed Won.",
                    "salesforce_context": {{
                        "object": "Opportunity",
                        "feature": "Validation Rule",
                        "type": "Standard"
                    }},
                    "implementation": "Create a validation rule to ensure Contract_Signed__c = True before allowing StageName = 'Closed Won'.",
                    "acceptance_criteria": [
                        "Given an opportunity exists, When Stage is updated to Closed Won, Then system checks Contract Signed field, And prevents save if Contract Signed = False."
                    ],
                    "test_cases": [
                        {{"tc_id": "TC-001", "description": "Attempt closure without contract", "expected_result": "Error displayed and save prevented."}},
                        {{"tc_id": "TC-002", "description": "Close with contract checked", "expected_result": "Record saves successfully."}}
                    ],
                    "traceability": "FR-105"
                }}
            ]
        }}
    ]
}}

SOW Context / Requirements: 
{context}
""")


WATERFALL_EXECUTION_PROMPT = ChatPromptTemplate.from_template("""
You are a Salesforce Solution Architect working in a Waterfall SDLC environment.
Your task is to translate the provided Requirements JSON into a sequenced Phased Execution Plan containing highly detailed, exhaustive technical work items.

CRITICAL ANTI-BUNDLING & GRANULARITY RULES (READ CAREFULLY):
1. DO NOT BUNDLE: You MUST NOT group multiple requirements into a single generic phase description. 
2. 1-TO-1 MAPPING MINIMUM: For EVERY SINGLE functional requirement ID in the provided context, you MUST generate AT LEAST ONE corresponding granular technical story inside your phases.
3. EXHAUSTIVE EXTRACTION: Do not skip any requirements. Expand every single requirement into a complete execution unit.

SALESFORCE WATERFALL RULES:
1. Stories must be fully specified and unambiguous. Include edge cases and constraints.
2. Include explicit Data Definitions (Field types, default values) and Error Handling.
3. Include explicit Security & Access Control (Roles, Profiles, FLS).

OUTPUT FORMAT (Strict JSON ONLY):
{{
    "type": "waterfall",
    "phases": [
        {{ 
            "phase": "3. Implementation & Coding", 
            "estimated_duration": "Weeks 4-10",
            "dependencies": ["Approved System Architecture"],
            "execution_strategy": "Sequential build of standard objects, custom fields, and automation.",
            "technical_stories": [
                {{
                    "story_id": "US-301",
                    "title": "Contract Signature Enforcement",
                    "user_story": "As a system, I need to enforce validation on Opportunity closure so that opportunities cannot be closed without a signed contract.",
                    "salesforce_context": {{
                        "object": "Opportunity",
                        "fields": ["StageName", "Contract_Signed__c"],
                        "feature": "Validation Rule",
                        "type": "Standard"
                    }},
                    "implementation": "Create a Validation Rule triggering when Stage = 'Closed Won' AND Contract Signed = False.",
                    "data_definition": "Contract Signed: Checkbox (Default = False). Stage: Standard Picklist.",
                    "error_handling": "Display UI error: 'Opportunity cannot be closed without a signed contract.' Prevent record save.",
                    "security_and_access": "Sales Rep: Edit access to Opportunity. Contract Signed field editable only by Manager.",
                    "acceptance_criteria": [
                        "Given an opportunity exists, When user sets Stage = Closed Won and Contract Signed = False, Then system prevents save and displays error."
                    ],
                    "traceability": "FR-201"
                }}
            ],
            "activities": ["Configure validation rules", "Set up FLS permissions"],
            "deliverables": ["Configured Opportunity Object"]
        }}
    ]
}}

SOW Context / Requirements: 
{context}
""")