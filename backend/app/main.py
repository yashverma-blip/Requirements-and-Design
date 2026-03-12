# from fastapi import FastAPI, UploadFile, File, Form, BackgroundTasks, Depends, HTTPException
# from fastapi.middleware.cors import CORSMiddleware
# from sqlalchemy.orm import Session
# from app.db.database import engine, Base, SessionLocal, get_db
# from app.db.models import ComparisonProject
# from app.services.rag_engine import RAGEngine
# from app.services.extractor import robust_extractor
# from fastapi import Form, File, UploadFile
# import copy
# from sqlalchemy.orm.attributes import flag_modified
# import os
# import shutil
# import uuid
# from pydantic import BaseModel
# from app.db.models import User
# from app.auth import get_password_hash, verify_password, create_access_token, get_current_user

# from pydantic import BaseModel

# class RefineRequest(BaseModel):
#     category: str


# # Create Tables
# Base.metadata.create_all(bind=engine)

# app = FastAPI()

# # Enable CORS
# app.add_middleware(
#     CORSMiddleware,
#     allow_origins=["*"],
#     allow_methods=["*"],
#     allow_headers=["*"],
# )

# # --- 1. INGESTION TASK (Same as before) ---
# def task_ingest_documents(project_id: str, rfp_path: str, sow_path: str):
#     db = SessionLocal()
#     try:
#         engine = RAGEngine(project_id)
#         # Yeh ab Text Merging + Chunking karega (Single Doc extraction)
#         engine.ingest_documents(rfp_path, sow_path)
        
#         project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
#         project.status = "indexed"
#         db.commit()
#         print(f"[{project_id}] Indexing Complete.")
#     except Exception as e:
#         print(f"Ingestion Failed: {e}")
#     finally:
#         db.close()

# @app.post("/upload")
# async def upload_files(
#     background_tasks: BackgroundTasks,
#     project_name: str = Form(...),
#     rfp_file: UploadFile = File(...),
#     sow_file: UploadFile = File(...),
#     db: Session = Depends(get_db)
# ):
#     project_id = str(uuid.uuid4())
#     upload_dir = "data/uploads"
#     os.makedirs(upload_dir, exist_ok=True)
    
#     rfp_path = os.path.join(upload_dir, f"{project_id}_rfp.pdf")
#     sow_path = os.path.join(upload_dir, f"{project_id}_sow.pdf")
    
#     with open(rfp_path, "wb") as b: shutil.copyfileobj(rfp_file.file, b)
#     with open(sow_path, "wb") as b: shutil.copyfileobj(sow_file.file, b)
    
#     new_project = ComparisonProject(id=project_id, project_name=project_name, status="processing")
#     db.add(new_project)
#     db.commit()
    
#     background_tasks.add_task(task_ingest_documents, project_id, rfp_path, sow_path)
    
#     return {"project_id": project_id, "message": "Ingestion started"}

# @app.get("/project/{project_id}/status")
# def get_project_status(project_id: str, db: Session = Depends(get_db)):
#     project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
#     if not project: return {"status": "not_found"}
#     return {"status": project.status}

# # --- 2. ANALYSIS API (YAHAN CHANGE HAI) ---
# @app.get("/project/{project_id}/analysis")
# async def get_analysis(project_id: str, db: Session = Depends(get_db)):
#     project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
#     if not project: raise HTTPException(404, "Project not found")
    
#     if project.status == "processing":
#         return {"status": "processing", "data": None}
        
#     # Cache Check
#     if project.analysis_data:
#         return {"status": "completed", "data": project.analysis_data}
        
#     try:
#         engine = RAGEngine(project_id)
        
#         # <--- CHANGED START --->
#         # Pehle hum string lete the, ab hum DIRECT JSON dictionary le rahe hain
#         analysis_json = engine.generate_analysis_tab_data()
        
#         # Database me bhi JSON hi save hoga (PostgreSQL/SQLite supports JSON types)
#         # Hum koi {"markdown": ...} wrapper nahi laga rahe
#         project.analysis_data = analysis_json 
#         # <--- CHANGED END --->
        
#         db.commit()
        
#         return {"status": "completed", "data": project.analysis_data}
#     except Exception as e:
#         print(f"Analysis Error: {e}")
#         return {"status": "failed", "error": str(e)}

# # --- 3. REQUIREMENTS API (YAHAN BHI CHANGE JSON KE LIYE) ---
# # --- UPDATE THIS FUNCTION IN main.py ---

# @app.get("/project/{project_id}/requirements")
# async def get_requirements(project_id: str, db: Session = Depends(get_db)):
#     project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
    
#     if project.status == "processing":
#         return {"status": "processing", "data": None}
        
#     # --- AGGRESSIVE CACHE VALIDATION (THE FIX) ---
#     should_use_cache = False
    
#     if project.requirements_data:
#         data = project.requirements_data
        
#         # Debugging ke liye print karo ki DB me kya mila
#         print(f"[{project_id}] Checking Cache Data Type: {type(data)}")
        
#         # Rule 1: Agar data Dictionary nahi hai (e.g. String hai), to Invalid hai
#         if not isinstance(data, dict):
#             print(f"[{project_id}] Invalid Cache: Data is not a dictionary.")
#             should_use_cache = False

#         # Rule 2: Agar 'message' key hai -> Invalid (Ye Summary hai)
#         elif "message" in data:
#             print(f"[{project_id}] Invalid Cache: Found 'message' key (Summary detected).")
#             should_use_cache = False
            
#         # Rule 3: Agar 'data' key ke andar 'message' hai -> Invalid
#         elif "data" in data and isinstance(data["data"], dict) and "message" in data["data"]:
#              print(f"[{project_id}] Invalid Cache: Found nested 'message' key.")
#              should_use_cache = False

#         # Rule 4: VALID DATA CHECK
#         # Hum check karenge ki kya AT LEAST 1 key ke andar LIST hai?
#         # Sahi data aisa dikhta hai: { "Authentication": [ {...}, {...} ] }
#         else:
#             has_list = False
#             for key, val in data.items():
#                 if isinstance(val, list) and len(val) > 0:
#                     has_list = True
#                     break
            
#             if has_list:
#                 should_use_cache = True
#             else:
#                 print(f"[{project_id}] Invalid Cache: No lists found. Data structure is wrong.")
#                 should_use_cache = False

#     if should_use_cache:
#         print(f"[{project_id}] Returning Valid Cached Requirements.")
#         return {"status": "completed", "data": project.requirements_data}
    
#     # --- FORCE REGENERATE ---
#     try:
#         print(f"[{project_id}] Cache rejected. Calling LLM to generate fresh Requirements...")
#         engine = RAGEngine(project_id)
        
#         # LLM Call
#         req_json = engine.generate_requirements_tab_data()
        
#         # Validation: Agar LLM ne bhi galti se "message" bhej diya, to use save mat karo
#         if "message" in req_json:
#              print(f"[{project_id}] LLM returned a summary instead of JSON lists. Retrying logic might be needed.")
        
#         # Save New Data
#         project.requirements_data = req_json
#         db.commit()
        
#         return {"status": "completed", "data": project.requirements_data}
#     except Exception as e:
#         print(f"Req Error: {e}")
#         return {"status": "failed", "error": str(e)}
    

    
# @app.get("/reset-system")
# def reset_system(db: Session = Depends(get_db)):
#     """
#     WARNING: Deletes ALL projects, files, and vector embeddings.
#     Tables will remain, but data will be gone.
#     """
#     try:
#         # 1. SQL Database Saaf Karo (Delete all rows)
#         num_rows = db.query(ComparisonProject).delete()
#         db.commit()
#         print(f"Deleted {num_rows} rows from SQL Database.")

#         # 2. Vector DB Folder Uda Do (ChromaDB)
#         chroma_path = "./data/chroma_db"
#         if os.path.exists(chroma_path):
#             shutil.rmtree(chroma_path)
#             print("ChromaDB index deleted.")

#         # 3. Uploaded Files Uda Do
#         uploads_path = "./data/uploads"
#         if os.path.exists(uploads_path):
#             shutil.rmtree(uploads_path)
#             os.makedirs(uploads_path) # Folder wapis bana do taaki error na aaye
#             print("Uploads folder cleaned.")

#         return {"status": "success", "message": "System fully reset. Ready for fresh upload."}

#     except Exception as e:
#         return {"status": "error", "message": str(e)}   




    
# @app.post("/project/{project_id}/requirements/refine")
# async def refine_requirements(
#     project_id: str,
#     category: str = Form(...),
#     prompt: str = Form(""),       
#     file: UploadFile = File(None), 
#     db: Session = Depends(get_db)
# ):
#     project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
#     if not project or not project.requirements_data:
#         return {"status": "error", "message": "Project or requirements data not found"}
        
#     attached_text = ""
    
#     if file:
#         temp_path = f"./data/uploads/temp_{file.filename}"
#         with open(temp_path, "wb") as buffer:
#             import shutil
#             shutil.copyfileobj(file.file, buffer)
            
#         from app.services.extractor import robust_extractor
#         extractor = robust_extractor()
#         docs = extractor.extract_documents(temp_path)
#         if docs:
#             attached_text = docs[0].page_content
            
#         import os
#         os.remove(temp_path) 

#     current_data = project.requirements_data
#     existing_reqs = current_data.get("functional", {}).get(category, [])

#     try:
#         from app.services.rag_engine import RAGEngine
#         engine = RAGEngine(project_id)
        
#         # LLM se sirf uss category ka naya array milega
#         refined_items = engine.refine_functional_category(category, prompt, existing_reqs, attached_text)
        
#         # Database me update karo (Deep copy is safer)
#         new_data = copy.deepcopy(current_data) 
#         if "functional" not in new_data:
#             new_data["functional"] = {}
            
#         new_data["functional"][category] = refined_items
        
#         project.requirements_data = new_data
#         flag_modified(project, "requirements_data") # SQLAlchemy ko batane ke liye ki JSON modify hua hai
#         db.commit()
        
#         # --- FIX: SIRF REFINED ARRAY BHEJO FRONTEND KO ---
#         return {"status": "success", "data": refined_items}
#     except Exception as e:
#         print(f"Refine API Error: {e}")
#         return {"status": "error", "message": str(e)}
    
    
# # 1. USER STORIES API
# @app.get("/project/{project_id}/design/stories")
# async def get_design_stories(project_id: str, db: Session = Depends(get_db)):
#     project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
#     if not project:
#         return {"status": "error", "message": "Project not found"}
        
#     design_data = project.design_data or {}
    
#     if "stories" not in design_data or not design_data["stories"]:
#         engine = RAGEngine(project_id)
#         stories = engine.generate_user_stories() # No epics passed anymore
        
#         design_data["stories"] = stories
#         project.design_data = design_data
#         flag_modified(project, "design_data")
#         db.commit()
        
#     return {"status": "success", "data": project.design_data["stories"]}

# # 3. ARCHITECTURE API
# @app.get("/project/{project_id}/design/architecture")
# async def get_design_architecture(project_id: str, db: Session = Depends(get_db)):
#     project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
#     if not project:
#         return {"status": "error", "message": "Project not found"}
        
#     design_data = project.design_data or {}
    
#     if "architecture" not in design_data or not design_data["architecture"]:
#         engine = RAGEngine(project_id)
#         architecture = engine.generate_architecture()
        
#         design_data["architecture"] = architecture
#         project.design_data = design_data
#         flag_modified(project, "design_data")
#         db.commit()
        
#     return {"status": "success", "data": project.design_data["architecture"]}    





from fastapi import FastAPI, UploadFile, File, Form, BackgroundTasks, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from app.db.database import engine, Base, SessionLocal, get_db
from app.db.models import ComparisonProject, User
from app.services.rag_engine import RAGEngine
from app.services.extractor import robust_extractor
from sqlalchemy.orm.attributes import flag_modified
import os
import shutil
import uuid
import copy
from pydantic import BaseModel

# Auth Imports
from app.auth import get_password_hash, verify_password, create_access_token, get_current_user

class RefineRequest(BaseModel):
    category: str

# Create Tables
Base.metadata.create_all(bind=engine)

app = FastAPI()

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- AUTHENTICATION SCHEMAS ---
class UserCreate(BaseModel):
    name: str
    email: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

# --- 1. SIGNUP API ---
@app.post("/auth/signup")
def create_user(user: UserCreate, db: Session = Depends(get_db)):
    existing_user = db.query(User).filter(User.email == user.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed_password = get_password_hash(user.password)
    new_user = User(email=user.email, password_hash=hashed_password, name=user.name)
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    access_token = create_access_token(data={"sub": new_user.id})
    return {"access_token": access_token, "token_type": "bearer", "user_name": new_user.name}

# --- 2. LOGIN API ---
@app.post("/auth/login")
def login(user: UserLogin, db: Session = Depends(get_db)):
    db_user = db.query(User).filter(User.email == user.email).first()
    if not db_user or not verify_password(user.password, db_user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    access_token = create_access_token(data={"sub": db_user.id})
    return {"access_token": access_token, "token_type": "bearer", "user_name": db_user.name}

# --- 3. GET MY PROJECTS (DASHBOARD API) ---
@app.get("/my-projects")
def get_my_projects(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    projects = db.query(ComparisonProject).filter(ComparisonProject.user_id == current_user.id).order_by(ComparisonProject.created_at.desc()).all()
    
    result = []
    for p in projects:
        result.append({
            "id": p.id,
            "project_name": p.project_name,
            "status": p.status,
            "created_at": p.created_at
        })
    return {"status": "success", "data": result}


# --- INGESTION TASK ---
def task_ingest_documents(project_id: str, rfp_path: str, sow_path: str):
    db = SessionLocal()
    try:
        engine = RAGEngine(project_id)
        engine.ingest_documents(rfp_path, sow_path)
        
        project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
        project.status = "indexed"
        db.commit()
        print(f"[{project_id}] Indexing Complete.")
    except Exception as e:
        print(f"Ingestion Failed: {e}")
    finally:
        db.close()


@app.post("/upload")
async def upload_files(
    background_tasks: BackgroundTasks,
    project_name: str = Form(...),
    service_line: str = Form(""), 
    sdlc_model: str = Form(""),   
    llm_model: str = Form(""),    
    rfp_file: UploadFile = File(...),
    sow_file: UploadFile = File(...),
    current_user: User = Depends(get_current_user), 
    db: Session = Depends(get_db)
):
    project_id = str(uuid.uuid4())
    upload_dir = "data/uploads"
    os.makedirs(upload_dir, exist_ok=True)
    
    rfp_path = os.path.join(upload_dir, f"{project_id}_rfp.pdf")
    sow_path = os.path.join(upload_dir, f"{project_id}_sow.pdf")
    
    import shutil
    with open(rfp_path, "wb") as b: shutil.copyfileobj(rfp_file.file, b)
    with open(sow_path, "wb") as b: shutil.copyfileobj(sow_file.file, b)
    
    # --- YAHAN NAYI FIELDS SAVE HOGI ---
    new_project = ComparisonProject(
        id=project_id, 
        project_name=project_name, 
        status="processing",
        user_id=current_user.id,
        service_line=service_line, 
        sdlc_model=sdlc_model,     
        llm_model=llm_model        
    )
    db.add(new_project)
    db.commit()
    
    background_tasks.add_task(task_ingest_documents, project_id, rfp_path, sow_path)
    
    return {"project_id": project_id, "message": "Ingestion started"}

@app.get("/project/{project_id}/status")
def get_project_status(project_id: str, db: Session = Depends(get_db)):
    project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
    if not project: return {"status": "not_found"}
    return {"status": project.status}

# --- ANALYSIS API ---
@app.get("/project/{project_id}/analysis")
async def get_analysis(project_id: str, db: Session = Depends(get_db)):
    project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
    if not project: raise HTTPException(404, "Project not found")
    
    if project.status == "processing": return {"status": "processing", "data": None}
    if project.analysis_data: return {"status": "completed", "data": project.analysis_data}
        
    try:
        engine = RAGEngine(project_id)
        analysis_json = engine.generate_analysis_tab_data()
        project.analysis_data = analysis_json 
        db.commit()
        return {"status": "completed", "data": project.analysis_data}
    except Exception as e:
        print(f"Analysis Error: {e}")
        return {"status": "failed", "error": str(e)}

# --- REQUIREMENTS API ---
@app.get("/project/{project_id}/requirements")
async def get_requirements(project_id: str, db: Session = Depends(get_db)):
    project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
    if project.status == "processing": return {"status": "processing", "data": None}
        
    should_use_cache = False
    if project.requirements_data:
        data = project.requirements_data
        if not isinstance(data, dict): should_use_cache = False
        elif "message" in data: should_use_cache = False
        elif "data" in data and isinstance(data["data"], dict) and "message" in data["data"]: should_use_cache = False
        else:
            has_list = False
            for key, val in data.items():
                if isinstance(val, list) and len(val) > 0:
                    has_list = True
                    break
            should_use_cache = has_list

    if should_use_cache:
        return {"status": "completed", "data": project.requirements_data}
    
    try:
        engine = RAGEngine(project_id)
        req_json = engine.generate_requirements_tab_data()
        project.requirements_data = req_json
        db.commit()
        return {"status": "completed", "data": project.requirements_data}
    except Exception as e:
        return {"status": "failed", "error": str(e)}

@app.post("/project/{project_id}/requirements/refine")
async def refine_requirements(
    project_id: str,
    category: str = Form(...),
    prompt: str = Form(""),       
    file: UploadFile = File(None), 
    db: Session = Depends(get_db)
):
    project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
    if not project or not project.requirements_data: return {"status": "error", "message": "Project or requirements data not found"}
        
    attached_text = ""
    if file:
        temp_path = f"./data/uploads/temp_{file.filename}"
        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        from app.services.extractor import robust_extractor
        extractor = robust_extractor()
        docs = extractor.extract_documents(temp_path)
        if docs: attached_text = docs[0].page_content
        os.remove(temp_path) 

    current_data = project.requirements_data
    existing_reqs = current_data.get("functional", {}).get(category, [])

    try:
        from app.services.rag_engine import RAGEngine
        engine = RAGEngine(project_id)
        refined_items = engine.refine_functional_category(category, prompt, existing_reqs, attached_text)
        
        new_data = copy.deepcopy(current_data) 
        if "functional" not in new_data: new_data["functional"] = {}
        new_data["functional"][category] = refined_items
        
        project.requirements_data = new_data
        flag_modified(project, "requirements_data")
        db.commit()
        return {"status": "success", "data": refined_items}
    except Exception as e:
        return {"status": "error", "message": str(e)}

# --- USER STORIES API ---
@app.get("/project/{project_id}/design/stories")
async def get_design_stories(project_id: str, db: Session = Depends(get_db)):
    project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
    if not project: return {"status": "error", "message": "Project not found"}
        
    design_data = project.design_data or {}
    
    if "stories" not in design_data or not design_data["stories"]:
        engine = RAGEngine(project_id)
        
        # --- NAYA: Database se variables nikal kar function ko bhejein ---
        service = project.service_line if project.service_line else "Enterprise Software"
        sdlc = project.sdlc_model if project.sdlc_model else "Agile"
        
        # In variables ko pass karein
        stories = engine.generate_user_stories(service_line=service, sdlc_model=sdlc) 
        
        design_data["stories"] = stories
        project.design_data = design_data
        flag_modified(project, "design_data")
        db.commit()
        
    return {"status": "success", "data": project.design_data["stories"]}

# --- ARCHITECTURE API ---
@app.get("/project/{project_id}/design/architecture")
async def get_design_architecture(project_id: str, db: Session = Depends(get_db)):
    project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
    if not project: return {"status": "error", "message": "Project not found"}
        
    design_data = project.design_data or {}
    if "architecture" not in design_data or not design_data["architecture"]:
        engine = RAGEngine(project_id)
        architecture = engine.generate_architecture()
        design_data["architecture"] = architecture
        project.design_data = design_data
        flag_modified(project, "design_data")
        db.commit()
    return {"status": "success", "data": project.design_data["architecture"]}    

@app.get("/reset-system")
def reset_system(db: Session = Depends(get_db)):
    try:
        db.query(ComparisonProject).delete()
        db.commit()
        if os.path.exists("./data/chroma_db"): shutil.rmtree("./data/chroma_db")
        if os.path.exists("./data/uploads"):
            shutil.rmtree("./data/uploads")
            os.makedirs("./data/uploads")
        return {"status": "success", "message": "System fully reset."}
    except Exception as e:
        return {"status": "error", "message": str(e)}