
import os
import hashlib
import bcrypt # Hum seedha bcrypt use karenge
from datetime import datetime, timedelta
from jose import jwt, JWTError
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import User

# Security Settings
SECRET_KEY = "jade-orion-super-secret-key-change-me" 
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7 # 7 Days Token

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="auth/login")

def verify_password(plain_password: str, hashed_password: str):
    # 1. Plain password ko SHA-256 mein convert karein
    sha256_hash = hashlib.sha256(plain_password.encode('utf-8')).hexdigest()
    # 2. bcrypt.checkpw se verify karein (bcrypt ko bytes chahiye hote hain)
    return bcrypt.checkpw(sha256_hash.encode('utf-8'), hashed_password.encode('utf-8'))

def get_password_hash(password: str):
    # 1. Password ko SHA-256 se hash karein (limit cross na ho)
    sha256_hash = hashlib.sha256(password.encode('utf-8')).hexdigest()
    # 2. bcrypt se salt generate karke hash karein
    salt = bcrypt.gensalt()
    hashed_bytes = bcrypt.hashpw(sha256_hash.encode('utf-8'), salt)
    # 3. String format mein return karein taaki DB mein save ho sake
    return hashed_bytes.decode('utf-8')

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

# Yeh function har API pe "Tala" lagayega. Jo login hoga, sirf usko aage badhne dega.
def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
        
    user = db.query(User).filter(User.id == str(user_id)).first()
    if user is None:
        raise credentials_exception
    return user
