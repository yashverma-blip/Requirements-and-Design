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
from app.services.prompts import (
    WATERFALL_REQ_PROMPT, AGILE_REQ_PROMPT, VMODEL_REQ_PROMPT,
    WATERFALL_EXECUTION_PROMPT, AGILE_EXECUTION_PROMPT, VMODEL_EXECUTION_PROMPT, SERVICE_LINE_RULES,
)

load_dotenv()

class RAGEngine:
    def __init__(self, project_id: str, llm_model: str = None):
        self.project_id = project_id
        self.persist_directory = f"./data/chroma_db/{project_id}"
        
        # LLM Setup
        base_url = os.getenv("LLAMA_BASE_URL")
        if base_url and base_url.endswith("/api"): 
            base_url = base_url[:-4]
        
        # Use the passed model or fallback to env variable
        selected_model = llm_model if llm_model else os.getenv("LLAMA_MODEL", "deepseek-coder:6.7b")
        
        print(f"[{self.project_id}] Initializing RAGEngine with model: {selected_model}")
        
        self.llm = ChatOllama(
            base_url=base_url,
            model=selected_model,
            temperature=0.1,
            num_ctx=16384,
            format="json"
        )
        
        self.embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
        self.text_splitter = RecursiveCharacterTextSplitter(chunk_size=2500, chunk_overlap=500)
        self.extractor = robust_extractor()

    def ingest_documents(self, rfp_path: str, sow_path: str):
        print(f"[{self.project_id}] 1. Reading Full Files...")
        rfp_docs = self.extractor.extract_documents(rfp_path)
        sow_docs = self.extractor.extract_documents(sow_path)
        
        if not rfp_docs or not sow_docs: 
            return False
            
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
        if not os.path.exists(self.persist_directory): 
            raise ValueError("Index missing")
        return Chroma(persist_directory=self.persist_directory, embedding_function=self.embeddings)

    def generate_analysis_tab_data(self):
        vector_db = self.get_vector_db()
        retriever = vector_db.as_retriever(search_kwargs={"k": 7}) 

        print(f"[{self.project_id}] 3. Targeted Retrieval (Analysis)...")
        
        financial_docs = retriever.invoke("total cost price recurring fee payment terms MRF implementation cost")
        risk_docs = retriever.invoke("risk penalty liability delay termination SLA breach")
        scope_docs = retriever.invoke("project scope deliverables inclusions exclusions summary")

        context_str = "--- FINANCIAL DATA ---\n" + "\n".join([d.page_content for d in financial_docs])
        context_str += "\n\n--- RISK DATA ---\n" + "\n".join([d.page_content for d in risk_docs])
        context_str += "\n\n--- SCOPE DATA ---\n" + "\n".join([d.page_content for d in scope_docs])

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
            
            llm_result = json.loads(clean_json)
            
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
            
            if "financials" in llm_result and isinstance(llm_result["financials"], dict):
                f_data = llm_result["financials"]
                final_data["financials"]["implementation_cost"] = str(f_data.get("implementation_cost", "Not found"))
                final_data["financials"]["recurring_cost"] = str(f_data.get("recurring_cost", "Not found"))
                final_data["financials"]["payment_terms"] = str(f_data.get("payment_terms", "Not found"))
                
                if final_data["financials"]["recurring_cost"] == "Not found" and "recurring_costs" in f_data:
                    final_data["financials"]["recurring_cost"] = "See detailed report (Array format detected)"

            raw_risks = llm_result.get("risks", [])
            if isinstance(raw_risks, list):
                for r in raw_risks:
                    if isinstance(r, str):
                        final_data["risks"].append(r)
                    elif isinstance(r, dict):
                        final_data["risks"].append(str(r.get("risk", r.get("description", "Unknown Risk"))))
            
            return final_data
            
        except Exception as e:
            return {"error": str(e)}

    def generate_requirements_tab_data(self, sdlc_model: str = "Agile", service_line: str = "Generic"):
        vector_db = self.get_vector_db()
        retriever = vector_db.as_retriever(search_kwargs={"k": 20, "filter": {"doc_type": "SOW"}})
        
        guidelines_path = "./data/master_requirements.txt"
        dynamic_queries = []
        master_guidelines_str = "No master guidelines provided."
        
        import os
        if os.path.exists(guidelines_path):
            with open(guidelines_path, "r", encoding="utf-8") as f:
                master_guidelines_str = f.read()
                blocks = master_guidelines_str.split('#')
                for block in blocks:
                    clean_block = block.strip()
                    if len(clean_block) > 20:
                        dynamic_queries.append(clean_block[:500])
        
        dynamic_queries.append("Configuration Scope Object Functional Area Key Activities Deliverables Out of Scope Assumptions Constraints Dependencies")
        
        if not dynamic_queries:
            dynamic_queries = [
                "project scope features requirements deliverables", 
                "setup configuration integration middleware database", 
                "security roles access permissions logging"
            ]
            
        print(f"[{self.project_id}] Loaded {len(dynamic_queries)} dynamic query blocks from master file.")

        context_parts = []
        for q in dynamic_queries:
            docs = retriever.invoke(q)
            context_parts.extend([d.page_content for d in docs])
            
        context_str = "\n\n".join(set(context_parts))

        model_name = (sdlc_model or "").lower()
        if "agile" in model_name: prompt = AGILE_REQ_PROMPT
        elif "v-model" in model_name or "v model" in model_name: prompt = VMODEL_REQ_PROMPT
        else: prompt = WATERFALL_REQ_PROMPT

        sl_rules_text = SERVICE_LINE_RULES.get(service_line, SERVICE_LINE_RULES["Generic"])

        print(f"\n{'='*60}")
        print(f"🧠 SENDING TO LLM: [REQUIREMENTS GENERATION]")
        print(f"Model: {self.llm.model} | Service Line: {service_line}")
        print(f"Dynamic Queries Used: {len(dynamic_queries)}")
        print(f"SOW Context Retrieved: {len(context_str)} characters")
        print(f"{'='*60}\n")

        with open("debug_context.txt", "w", encoding="utf-8") as f:
            f.write("=== EXACT CONTEXT SENT TO LLM ===\n\n")
            f.write(context_str)

        try:
            chain = prompt | self.llm
            response_text = chain.invoke({
                "context": context_str, 
                "master_guidelines": master_guidelines_str,
                "service_line_rules": sl_rules_text
            }).content
            
            print(f"\n{'='*60}")
            print(f"🤖 RAW LLM RESPONSE (REQUIREMENTS):")
            print(response_text)
            print(f"{'='*60}\n")
            
            clean_json = response_text.replace("```json", "").replace("```", "").strip()
            return json.loads(clean_json)
            
        except Exception as e:
            print(f"[{self.project_id}] Error generating requirements: {e}")
            raise e
        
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
            
            if isinstance(result_json, dict):
                for key, val in result_json.items():
                    if isinstance(val, list):
                        return val
                return existing_reqs 
                
            return result_json
            
        except Exception as e:
            print(f"Refinement Error: {e}")
            raise e
        
    def generate_execution_plan(self, service_line="Enterprise Software", sdlc_model="Agile", requirements_json=None):
        if requirements_json and ("functional" in requirements_json or "epics" in requirements_json):
            print(f"[{self.project_id}] ⚡ Using curated Requirements JSON for Design Studio context!")
            context_str = json.dumps(requirements_json, indent=2)
        else:
            print(f"[{self.project_id}] ⚠️ No requirements JSON found. Falling back to Vector DB...")
            vector_db = self.get_vector_db()
            retriever = vector_db.as_retriever(search_kwargs={"k": 20, "filter": {"doc_type": "SOW"}})
            docs = retriever.invoke(f"{service_line} {sdlc_model} implementation execution plan phases sprints testing")
            context_str = "\n\n".join([d.page_content for d in docs])

        # Normalize the SDLC string for our prompt routing
        model_name = (sdlc_model or "").lower()
        if "agile" in model_name: 
            prompt = AGILE_EXECUTION_PROMPT
        elif "v-model" in model_name or "v model" in model_name: 
            prompt = VMODEL_EXECUTION_PROMPT
        else: 
            prompt = WATERFALL_EXECUTION_PROMPT

        # --- THE FIX: Dictionary lookup removed! ---

        print(f"\n{'='*60}")
        print(f"🧠 SENDING TO LLM: [EXECUTION PLAN GENERATION / DESIGN STUDIO]")
        print(f"Model: {self.llm.model}")
        print(f"Service Line: {service_line} | SDLC: {sdlc_model}")
        print(f"Context Sent: {len(context_str)} characters (JSON Mode: {bool(requirements_json)})")
        print(f"{'='*60}\n")

        try:
            chain = prompt | self.llm
            
            # Pass an empty string just in case the {design_service_line_rules} bracket 
            # is still lingering in your prompt templates!
            response_text = chain.invoke({
                "context": context_str, 
                "service_line": service_line,
                "design_service_line_rules": "" 
            }).content

            print(f"\n{'='*60}")
            print(f"🤖 RAW LLM RESPONSE (DESIGN STUDIO):")
            print(response_text) 
            print(f"{'='*60}\n")
            
            with open("debug_design_studio.json", "w", encoding="utf-8") as f:
                f.write(response_text)
            print("💾 Saved full Design Studio response to debug_design_studio.json!")

            return json.loads(response_text.replace("```json", "").replace("```", "").strip())
        except Exception as e:
            return {"type": "error", "message": str(e)}

    def generate_architecture(self):
        print(f"[{self.project_id}] Generating Architecture...")
        vector_db = self.get_vector_db()
        retriever = vector_db.as_retriever(search_kwargs={"k": 10, "filter": {"doc_type": "SOW"}})
        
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