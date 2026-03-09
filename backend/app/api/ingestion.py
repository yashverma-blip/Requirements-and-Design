from fastapi import APIRouter, UploadFile, File, Form, HTTPException
import os
import shutil

router = APIRouter()
UPLOAD_DIR = "data/uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

@router.post("/upload")
async def upload_documents(
    sow: UploadFile = File(...),
    rfp: UploadFile = File(...),
    service_line: str = Form(...),  # <-- New Field from Step 2
    sdlc_model: str = Form(...)     # <-- New Field from Step 2
):
    try:
        # 1. Save Files
        sow_path = os.path.join(UPLOAD_DIR, f"sow_{sow.filename}")
        rfp_path = os.path.join(UPLOAD_DIR, f"rfp_{rfp.filename}")

        with open(sow_path, "wb") as buffer:
            shutil.copyfileobj(sow.file, buffer)
        with open(rfp_path, "wb") as buffer:
            shutil.copyfileobj(rfp.file, buffer)

        # 2. Log the Context (In a real app, save this to DB)
        print(f"--- New Project Initialization ---")
        print(f"Service Line: {service_line}")
        print(f"SDLC Model: {sdlc_model}")
        print(f"Ingesting: {sow.filename} & {rfp.filename}")

        return {
            "status": "success",
            "phase": "Phase 1 Complete",
            "next_step": "Phase 2: Intelligent Analysis",
            "data": {
                "service_line": service_line,
                "sdlc_model": sdlc_model,
                "files": [sow.filename, rfp.filename]
            }
        }

    except Exception as e:
        print(f"Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))