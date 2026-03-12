from sqlalchemy import Column, String, Float, Integer, JSON, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from .database import Base
import uuid

# Helper for IDs
def generate_uuid():
    return str(uuid.uuid4())

# --- 1. NEW: USERS TABLE ---
class User(Base):
    __tablename__ = "users"
    
    id = Column(String, primary_key=True, default=generate_uuid)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    name = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Ek user ke multiple projects ho sakte hain
    projects = relationship("ComparisonProject", back_populates="owner", cascade="all, delete-orphan")

# --- 2. UPDATED: COMPARISON PROJECTS TABLE ---
class ComparisonProject(Base):
    __tablename__ = "comparison_projects"
    id = Column(String, primary_key=True, default=generate_uuid)
    project_name = Column(String(500))
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    owner = relationship("User", back_populates="projects")
    service_line = Column(String(100), nullable=True)
    sdlc_model = Column(String(100), nullable=True)
    llm_model = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    status = Column(String(50), default='uploading') 
    analysis_data = Column(JSON, nullable=True)
    requirements_data = Column(JSON, nullable=True)
    design_data = Column(JSON, nullable=True)

    document_pairs = relationship("DocumentPair", back_populates="project", cascade="all, delete-orphan")

# --- 3. FILES TABLE ---
class DocumentPair(Base):
    __tablename__ = "document_pairs"
    
    id = Column(String, primary_key=True, default=generate_uuid)
    project_id = Column(String, ForeignKey("comparison_projects.id"))
    
    rfp_path = Column(String, nullable=True)
    sow_path = Column(String, nullable=True)
    
    comparison_score = Column(Float, nullable=True)
    
    project = relationship("ComparisonProject", back_populates="document_pairs")