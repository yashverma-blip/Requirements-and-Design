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
import requests
import urllib3
from fastapi.responses import JSONResponse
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

# Suppress insecure request warnings if LLAMA_VERIFY_SSL is false
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

# --- NEW: GET MODELS API ---
@app.get("/models")
def get_available_models():
    base_url = os.getenv("LLAMA_BASE_URL", "http://localhost:11434/api")
    
    try:
        # Fetching models from your Ollama server tags endpoint
        verify_ssl = os.getenv("LLAMA_VERIFY_SSL", "true").lower() == "true"
        response = requests.get(f"{base_url}/tags", verify=verify_ssl, timeout=5)
        response.raise_for_status()
        
        models_data = response.json().get("models", [])
        return {"status": "success", "data": models_data}
    except Exception as e:
        print(f"Error fetching models: {e}")
        # Fallback if the server is unreachable
        return {"status": "error", "data": [{"name": "deepseek-coder:6.7b"}, {"name": "llama3.1:8b"}]}

# --- INGESTION TASK (Updated to pass model) ---
def task_ingest_documents(project_id: str, rfp_path: str, sow_path: str):
    db = SessionLocal()
    try:
        project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
        
        # Pass the selected model to the engine
        engine = RAGEngine(project_id, llm_model=project.llm_model) 
        engine.ingest_documents(rfp_path, sow_path)
        
        project.status = "indexed"
        db.commit()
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
    
    with open(rfp_path, "wb") as b: shutil.copyfileobj(rfp_file.file, b)
    with open(sow_path, "wb") as b: shutil.copyfileobj(sow_file.file, b)
    
    # Save selected model to DB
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
        engine = RAGEngine(project_id, llm_model=project.llm_model)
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
        # FIX: Pass llm_model here
        engine = RAGEngine(project_id, llm_model=project.llm_model)
        req_json = engine.generate_requirements_tab_data(
            sdlc_model=project.sdlc_model,
            service_line=project.service_line 
        )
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
        engine = RAGEngine(project_id, llm_model=project.llm_model)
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
        from app.services.rag_engine import RAGEngine
        engine = RAGEngine(project_id, llm_model=project.llm_model)
        service = project.service_line if project.service_line else "Enterprise Software"
        sdlc = project.sdlc_model if project.sdlc_model else "Agile"
        
        # --- THE FIX: GRAB THE CURATED REQUIREMENTS FROM DB ---
        req_data = project.requirements_data or {}
        
        # Pass the curated requirements directly into the execution plan generator
        execution_plan = engine.generate_execution_plan(
            service_line=service, 
            sdlc_model=sdlc,
            requirements_json=req_data # <--- NEW PARAMETER
        ) 
        
        design_data["stories"] = execution_plan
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
        engine = RAGEngine(project_id, llm_model=project.llm_model)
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

# --- EXPORT PROJECT DATA API ---
@app.get("/project/{project_id}/export")
def export_project_data(project_id: str, db: Session = Depends(get_db)):
    project = db.query(ComparisonProject).filter(ComparisonProject.id == project_id).first()
    
    if not project:
        raise HTTPException(404, "Project not found")

    # Aggregate all the data we want to evaluate
    export_data = {
        "project_context": {
            "project_id": project.id,
            "project_name": project.project_name,
            "service_line": project.service_line,
            "sdlc_model": project.sdlc_model,
            "llm_model": project.llm_model
        },
        "requirements_response": project.requirements_data,
        "execution_plan_response": project.design_data.get("stories") if project.design_data else None,
        "architecture_response": project.design_data.get("architecture") if project.design_data else None
    }

    # Force the browser to download it as a .json file
    filename = f"{project.project_name.replace(' ', '_')}_evaluation.json"
    
    return JSONResponse(
        content=export_data,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )