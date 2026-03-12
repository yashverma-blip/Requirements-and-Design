import os
import shutil
import json
import re
from dotenv import load_dotenv
from langchain_community.chat_models import ChatOllama 
from langchain_chroma import Chroma
from langchain_community.embeddings import HuggingFaceEmbeddings 
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_core.prompts import ChatPromptTemplate
from app.services.extractor import robust_extractor


load_dotenv()

class RAGEngine:
    def __init__(self, project_id: str):
        self.project_id = project_id
        self.persist_directory = f"./data/chroma_db/{project_id}"
        
        # LLM Setup
        base_url = os.getenv("LLAMA_BASE_URL")
        if base_url and base_url.endswith("/api"): base_url = base_url[:-4]
        
        self.llm = ChatOllama(
            base_url=base_url,
            model=os.getenv("LLAMA_MODEL", "deepseek-coder:6.7b"),
            temperature=0.1,
            num_ctx=16384,
            format="json"
        )
        
        self.embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
        self.text_splitter = RecursiveCharacterTextSplitter(chunk_size=2000, chunk_overlap=200)
        self.extractor = robust_extractor()

    # ... (ingest_documents aur get_vector_db same rahenge, unhe copy-paste karne ki zarurat nahi agar same hain) ...
    def ingest_documents(self, rfp_path: str, sow_path: str):
        # (Ye function bilkul same rahega jaisa pichli baar tha)
        print(f"[{self.project_id}] 1. Reading Full Files...")
        rfp_docs = self.extractor.extract_documents(rfp_path)
        sow_docs = self.extractor.extract_documents(sow_path)
        if not rfp_docs or not sow_docs: return False
        rfp_docs[0].metadata["doc_type"] = "RFP"
        sow_docs[0].metadata["doc_type"] = "SOW"
        print(f"[{self.project_id}] 2. Intelligent Chunking...")
        all_chunks = self.text_splitter.split_documents(rfp_docs + sow_docs)
        if os.path.exists(self.persist_directory):
            try: shutil.rmtree(self.persist_directory)
            except: pass
        Chroma.from_documents(documents=all_chunks, embedding=self.embeddings, persist_directory=self.persist_directory)
        return True

    def get_vector_db(self):
        if not os.path.exists(self.persist_directory): raise ValueError("Index missing")
        return Chroma(persist_directory=self.persist_directory, embedding_function=self.embeddings)

    def generate_analysis_tab_data(self):
        """
        Retrieves specific chunks for Financials, Risks, and Scope separately.
        """
        vector_db = self.get_vector_db()
        retriever = vector_db.as_retriever(search_kwargs={"k": 7}) 

        print(f"[{self.project_id}] 3. Targeted Retrieval (Analysis)...")
        
        financial_docs = retriever.invoke("total cost price recurring fee payment terms MRF implementation cost")
        risk_docs = retriever.invoke("risk penalty liability delay termination SLA breach")
        scope_docs = retriever.invoke("project scope deliverables inclusions exclusions summary")

        context_str = "--- FINANCIAL DATA ---\n" + "\n".join([d.page_content for d in financial_docs])
        context_str += "\n\n--- RISK DATA ---\n" + "\n".join([d.page_content for d in risk_docs])
        context_str += "\n\n--- SCOPE DATA ---\n" + "\n".join([d.page_content for d in scope_docs])

        # --- STRICT PROMPT ---
        prompt = ChatPromptTemplate.from_template("""
        You are a STRICT JSON Extraction Engine. Analyze the provided context.
        
        CRITICAL RULE: YOU MUST RETURN EXACTLY THIS JSON STRUCTURE AND NOTHING ELSE. DO NOT ADD NEW KEYS.
        If a value is not found, strictly return "Not found" or an empty array [].
        
        <CONTEXT>
        {context}
        </CONTEXT>
        
        EXPECTED OUTPUT FORMAT (STRICT):
        {{
            "executive_summary": "Summarize in 2 sentences.",
            "match_score": 85,
            "financials": {{
                "implementation_cost": "Extracted total cost string",
                "recurring_cost": "Extracted monthly/yearly cost string",
                "payment_terms": "Extracted payment terms string"
            }},
            "risks": ["Risk 1", "Risk 2", "Risk 3"]
        }}
        """)
        
        print(f"[{self.project_id}] 4. Generating Analysis JSON...")
        try:
            chain = prompt | self.llm
            response_text = chain.invoke({"context": context_str}).content
            clean_json = response_text.replace("```json", "").replace("```", "").strip()
            
            # LLM ka raw data
            llm_result = json.loads(clean_json)
            
            # --- FORCE SCHEMA LAYER (The Fix) ---
            # LLM chahe kuch bhi bheje, hum frontend ko yahi fixed format bhejenge
            final_data = {
                "executive_summary": llm_result.get("executive_summary", "Summary not available."),
                "match_score": llm_result.get("match_score", 0),
                "financials": {
                    "implementation_cost": "Not found",
                    "recurring_cost": "Not found",
                    "payment_terms": "Not found"
                },
                "risks": []
            }
            
            # 1. Map Financials Safely
            if "financials" in llm_result and isinstance(llm_result["financials"], dict):
                f_data = llm_result["financials"]
                
                # Agar usne expected keys bheji hain
                final_data["financials"]["implementation_cost"] = str(f_data.get("implementation_cost", "Not found"))
                final_data["financials"]["recurring_cost"] = str(f_data.get("recurring_cost", "Not found"))
                final_data["financials"]["payment_terms"] = str(f_data.get("payment_terms", "Not found"))
                
                # Agar usne galti se 'recurring_costs' array bhej diya (Jaise aapke error me hua tha)
                if final_data["financials"]["recurring_cost"] == "Not found" and "recurring_costs" in f_data:
                    final_data["financials"]["recurring_cost"] = "See detailed report (Array format detected)"

            # 2. Map Risks Safely (Ensure it's a List of Strings)
            raw_risks = llm_result.get("risks", [])
            if isinstance(raw_risks, list):
                for r in raw_risks:
                    if isinstance(r, str):
                        final_data["risks"].append(r)
                    elif isinstance(r, dict):
                        # Agar object bhej diya to string me convert kar do
                        final_data["risks"].append(str(r.get("risk", r.get("description", "Unknown Risk"))))
            
            return final_data
            
        except Exception as e:
            return {"error": str(e)}
        

    # --- UPDATED FUNCTION FOR NFR ---
    def generate_requirements_tab_data(self):
        vector_db = self.get_vector_db()
        retriever = vector_db.as_retriever(search_kwargs={"k": 25, "filter": {"doc_type": "SOW"}})

        print(f"[{self.project_id}] Retrieving chunks for Functional & Non-Functional Req...")

        queries = [
            "authentication authorization login user access",
            "client hub customer profile CRM",
            "team hub employee management tracking",
            "operations workflow tracking documents",
            "admin console settings configuration management",
            "security compliance performance hosting scalability"
        ]

        context_parts = [d.page_content for q in queries for d in retriever.invoke(q)]
        context_str = "\n\n".join(set(context_parts)) # Remove duplicates

        # --- STRICT PROMPT FOR 5 SPECIFIC SECTIONS ---
        prompt = ChatPromptTemplate.from_template("""
        You are an expert Business Analyst. Extract BOTH Functional and Non-Functional requirements from the SOW context.
        
        CRITICAL RULES:
        1. For "functional", you MUST use EXACTLY these 5 categories (do not change the names):
           - "Authentication and Authorization"
           - "Client Hub"
           - "Team Hub"
           - "Operations"
           - "Admin Console"
        2. You MUST generate AT LEAST 4 to 5 requirements for EACH of the 5 functional categories. If the SOW lacks explicit details, infer standard industry requirements based on the context.
        
        **OUTPUT FORMAT (Strict JSON):**
        {{
          "functional": {{
              "Authentication and Authorization": [ {{ "id": "F-101", "title": "...", "description": "..." }}, ... (min 4 items) ],
              "Client Hub": [ ... (min 4 items) ],
              "Team Hub": [ ... (min 4 items) ],
              "Operations": [ ... (min 4 items) ],
              "Admin Console": [ ... (min 4 items) ]
          }},
          "non_functional": [
              {{ "id": "NFR-01", "category": "Security", "title": "...", "description": "..." }}
          ]
        }}

        **SOW Context:**
        {context}
        """)

        print(f"[{self.project_id}] Sending Prompt to LLM...")
        try:
            chain = prompt | self.llm
            response_text = chain.invoke({"context": context_str}).content
            cleaned = response_text.replace("```json", "").replace("```", "").strip()
            result_json = json.loads(cleaned)
            return result_json
        except Exception as e:
            print(f"Requirements Generation Error: {e}")
            raise e

    # --- NEW FUNCTION: REFINE SPECIFIC CATEGORY ---
    def refine_functional_category(self, category_name: str, user_prompt: str, existing_reqs: list, attached_text: str = ""):
        print(f"[{self.project_id}] Refining category: {category_name} | Prompt: {user_prompt[:30]}...")
        vector_db = self.get_vector_db()
        
        search_query = f"{category_name} {user_prompt}"
        retriever = vector_db.as_retriever(search_kwargs={"k": 10, "filter": {"doc_type": "SOW"}})
        docs = retriever.invoke(search_query)
        
        context_str = "--- VECTOR DB CHUNKS (SOW) ---\n" + "\n\n".join([d.page_content for d in docs])
        if attached_text:
            context_str += f"\n\n--- ATTACHED FILE CONTEXT ---\n{attached_text}"

        existing_reqs_str = json.dumps(existing_reqs, indent=2)

        # --- STRICTER PROMPT ---
        prompt = ChatPromptTemplate.from_template("""
        You are an AI Business Analyst. You are given a specific category of requirements: '{category_name}'.
        
        YOUR GOAL: Modify the existing requirements based STRICTLY on the USER INSTRUCTION.

        USER INSTRUCTION:
        {user_prompt}

        EXISTING REQUIREMENTS TO MODIFY:
        {existing_reqs}
        
        REFERENCE CONTEXT (Use if facts are needed):
        {context}

        CRITICAL RULES:
        1. Apply the user instruction to the EXISTING REQUIREMENTS. For example, if they asked for simpler language, rewrite the descriptions simply.
        2. Keep the IDs consistent (e.g., F-101) or generate new ones in the same sequence.
        3. YOU MUST RETURN ONLY A JSON ARRAY OF OBJECTS. Do not wrap it in a dictionary.

        EXPECTED EXACT OUTPUT FORMAT:
        [
            {{ "id": "F-XXX", "title": "Updated Title", "description": "Updated Description..." }},
            {{ "id": "F-XXX", "title": "Updated Title", "description": "Updated Description..." }}
        ]
        """)
        
        try:
            chain = prompt | self.llm
            response_text = chain.invoke({
                "category_name": category_name, 
                "user_prompt": user_prompt if user_prompt else "Make these requirements more detailed.", 
                "existing_reqs": existing_reqs_str,
                "context": context_str
            }).content
            
            cleaned = response_text.replace("```json", "").replace("```", "").strip()
            result_json = json.loads(cleaned)
            
            # Fallback Check: Agar LLM ne galti se Dictionary return ki hai (jaise { "Operations": [...] }), toh list nikal lo
            if isinstance(result_json, dict):
                for key, val in result_json.items():
                    if isinstance(val, list):
                        return val
                return existing_reqs # Default
                
            return result_json
            
        except Exception as e:
            print(f"Refinement Error: {e}")
            raise e
        
# ---------------------------------------------------------
    # DESIGN STUDIO: 1. GENERATE USER STORIES (OPTIMIZED)
    # ---------------------------------------------------------
    def generate_user_stories(self, service_line="Enterprise Software", sdlc_model="Agile"):
        print(f"[{self.project_id}] Generating {service_line} User Stories...")
        vector_db = self.get_vector_db()
        retriever = vector_db.as_retriever(search_kwargs={"k": 20, "filter": {"doc_type": "SOW"}})

        # Document Retrieval
        search_query = f"{service_line} {sdlc_model} features requirements user roles functionalities"
        docs = retriever.invoke(search_query)
        context_str = "\n\n".join([d.page_content for d in docs])

        # --- BULLETPROOF PROMPT ---
        prompt = ChatPromptTemplate.from_template("""
        You are a highly technical Agile Product Owner managing a {service_line} implementation using the {sdlc_model} methodology. 
        Read the SOW Context and extract highly detailed, platform-specific User Stories.
        
        CRITICAL ENTERPRISE RULES:
        1. Write detailed User Stories strictly tailored to the {service_line} architecture. Include technical nuances (e.g., if Salesforce, use terms like Custom Objects, LWC. If ServiceNow, use GlideRecords, Workflows).
        2. DO NOT write basic generic stories. Be extremely specific to the selected platform.
        3. Generate exactly 8 to 10 different User Stories.
        4. STRICTLY output a valid JSON object containing a single key "user_stories". No extra text or markdown.
        
        EXPECTED EXACT JSON FORMAT:
        {{
            "user_stories": [
                {{
                    "id": "US-101",
                    "feature": "Name of the feature", 
                    "title": "As a [Role], I want to [Action] so that [Benefit]",
                    "points": 5
                }}
            ]
        }}
        
        SOW Context:
        {context}
        """)

        try:
            # Simple, fail-safe invocation (just like generate_architecture)
            chain = prompt | self.llm
            response_text = chain.invoke({
                "context": context_str,
                "service_line": service_line,
                "sdlc_model": sdlc_model
            }).content
            
            # Clean and Parse JSON safely
            cleaned = response_text.replace("```json", "").replace("```", "").strip()
            result = json.loads(cleaned)
            
            if isinstance(result, dict) and "user_stories" in result:
                return result["user_stories"]
            return result 

        except Exception as e:
            print(f"[{self.project_id}] User Stories Error: {e}")
            return [
                {
                    "id": "ERR-500",
                    "feature": "Generation Failed",
                    "title": f"Error: AI failed to format JSON. Details: {str(e)[:100]}...",
                    "points": 0
                }
            ]
    # ---------------------------------------------------------
    # DESIGN STUDIO: 3. GENERATE ARCHITECTURE
    # ---------------------------------------------------------
    def generate_architecture(self):
        print(f"[{self.project_id}] Generating Architecture...")
        vector_db = self.get_vector_db()
        retriever = vector_db.as_retriever(search_kwargs={"k": 10, "filter": {"doc_type": "SOW"}})
        
        # Tech stack, APIs aur infrastructure dhoondho
        docs = retriever.invoke("technology stack infrastructure cloud database API integrations security hosting")
        context_str = "\n\n".join([d.page_content for d in docs])

        prompt = ChatPromptTemplate.from_template("""
        You are a Software Architect. Based on the SOW context, design a high-level technical architecture for the project.
        Extract explicit tech stack details if mentioned, otherwise suggest industry-standard modern alternatives suited for the context.
        
        RETURN ONLY A VALID JSON OBJECT. No markdown formatting.
        {{
            "frontend": "e.g., React.js, TailwindCSS",
            "backend": "e.g., Node.js, Python FastAPI",
            "database": "e.g., PostgreSQL, MongoDB",
            "integrations": ["Stripe API", "SendGrid", "AWS S3"],
            "flow_summary": "A 3-sentence summary of how data flows from the frontend to the backend and database."
        }}
        
        SOW Context:
        {context}
        """)
        
        try:
            chain = prompt | self.llm
            response_text = chain.invoke({"context": context_str}).content
            cleaned = response_text.replace("```json", "").replace("```", "").strip()
            return json.loads(cleaned)
        except Exception as e:
            print(f"Architecture Generation Error: {e}")
            return {}    