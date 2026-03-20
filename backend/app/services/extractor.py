# import pdfplumber
# from pypdf import PdfReader
# # --- FIXED IMPORT ---
# from langchain_core.documents import Document 
# # --------------------
# from typing import List

# class robust_extractor:
    
#     def extract_documents(self, file_path: str) -> List[Document]:
#         """
#         Performs 3 types of extraction and returns a list of LangChain Documents.
#         """
#         print(f"--- Starting 3-Way Extraction for {file_path} ---")
#         docs = []

#         # 1. Strategy A: Fast Raw Text (pypdf)
#         raw_text = self._extract_pypdf(file_path)
#         if raw_text:
#             docs.append(Document(page_content=raw_text, metadata={"source": file_path, "method": "raw_pypdf"}))

#         # 2. Strategy B: Layout & Tables (pdfplumber)
#         table_text = self._extract_pdfplumber(file_path)
#         if table_text:
#             docs.append(Document(page_content=table_text, metadata={"source": file_path, "method": "layout_tables"}))
        
#         return docs

#     def _extract_pypdf(self, path):
#         try:
#             reader = PdfReader(path)
#             return "\n".join([page.extract_text() for page in reader.pages if page.extract_text()])
#         except Exception as e:
#             print(f"pypdf failed: {e}")
#             return ""

#     def _extract_pdfplumber(self, path):
#         try:
#             text = ""
#             with pdfplumber.open(path) as pdf:
#                 for page in pdf.pages:
#                     # Extract text preserving layout
#                     text += page.extract_text(x_tolerance=1, y_tolerance=1) + "\n"
#                     # Extract tables explicitly
#                     tables = page.extract_tables()
#                     for table in tables:
#                         for row in table:
#                             # Convert None to empty string and join
#                             clean_row = [str(cell) if cell else "" for cell in row]
#                             text += " | ".join(clean_row) + "\n"
#             return text
#         except Exception as e:
#             print(f"pdfplumber failed: {e}")
#             return ""



# import os
# import pdfplumber
# from langchain_core.documents import Document 

# class robust_extractor:
#     def extract_documents(self, file_path: str):
#         """
#         Reads the ENTIRE file and returns ONE single Document object.
#         This ensures text flow is maintained across pages.
#         """
#         if not os.path.exists(file_path):
#             print(f"Error: File not found at {file_path}")
#             return []
            
#         ext = os.path.splitext(file_path)[1].lower()
#         full_text = ""

#         try:
#             print(f"   ...Reading full content from: {os.path.basename(file_path)}")
            
#             if ext == ".pdf":
#                 with pdfplumber.open(file_path) as pdf:
#                     for page in pdf.pages:
#                         text = page.extract_text()
#                         if text:
#                             full_text += text + "\n"
            
#             elif ext == ".docx":
#                 from langchain_community.document_loaders import Docx2txtLoader
#                 loader = Docx2txtLoader(file_path)
#                 docs = loader.load()
#                 full_text = "\n".join([d.page_content for d in docs])

#             # RETURN ONE BIG DOCUMENT
#             return [Document(page_content=full_text, metadata={"source": file_path})]

#         except Exception as e:
#             print(f"CRITICAL ERROR reading {file_path}: {e}")
#             return []


# import os
# import pdfplumber
# from langchain_core.documents import Document 

# class robust_extractor:
#     def extract_documents(self, file_path: str):
#         """
#         Reads the ENTIRE file and returns ONE single Document object.
#         Preserves text flow AND explicitly formats tables for LLM readability.
#         """
#         if not os.path.exists(file_path):
#             print(f"Error: File not found at {file_path}")
#             return []
            
#         ext = os.path.splitext(file_path)[1].lower()
#         full_text = ""

#         try:
#             print(f"    ...Reading full content from: {os.path.basename(file_path)}")
            
#             if ext == ".pdf":
#                 with pdfplumber.open(file_path) as pdf:
#                     for page in pdf.pages:
#                         # 1. Extract standard text
#                         text = page.extract_text(x_tolerance=1, y_tolerance=1)
#                         if text:
#                             full_text += text + "\n\n"
                        
#                         # 2. Extract and format tables specifically
#                         tables = page.extract_tables()
#                         if tables:
#                             full_text += "--- EXTRACTED TABLE DATA ---\n"
#                             for table in tables:
#                                 for row in table:
#                                     # Clean up newlines inside individual cells and handle None values
#                                     clean_row = [str(cell).replace('\n', ' ').strip() if cell else "" for cell in row]
#                                     full_text += " | ".join(clean_row) + "\n"
#                             full_text += "----------------------------\n\n"
            
#             elif ext == ".docx":
#                 from langchain_community.document_loaders import Docx2txtLoader
#                 loader = Docx2txtLoader(file_path)
#                 docs = loader.load()
#                 full_text = "\n".join([d.page_content for d in docs])

#             # RETURN ONE BIG DOCUMENT
#             return [Document(page_content=full_text, metadata={"source": file_path})]

#         except Exception as e:
#             print(f"CRITICAL ERROR reading {file_path}: {e}")
#             return []

import os
import pdfplumber
from langchain_core.documents import Document 

class robust_extractor:
    def extract_documents(self, file_path: str):
        """
        Reads the ENTIRE file and returns ONE single Document object.
        Preserves text flow AND explicitly formats tables for LLM readability.
        """
        if not os.path.exists(file_path):
            print(f"Error: File not found at {file_path}")
            return []
            
        ext = os.path.splitext(file_path)[1].lower()
        full_text = ""

        try:
            print(f"    ...Reading full content from: {os.path.basename(file_path)}")
            
            if ext == ".pdf":
                with pdfplumber.open(file_path) as pdf:
                    for page in pdf.pages:
                        text = page.extract_text(x_tolerance=1, y_tolerance=1)
                        if text:
                            full_text += text + "\n\n"
                        
                        tables = page.extract_tables()
                        if tables:
                            full_text += "--- EXTRACTED TABLE DATA ---\n"
                            for table in tables:
                                for row in table:
                                    clean_row = [str(cell).replace('\n', ' ').strip() if cell else "" for cell in row]
                                    full_text += " | ".join(clean_row) + "\n"
                            full_text += "----------------------------\n\n"
            
            elif ext == ".docx":
                from langchain_community.document_loaders import Docx2txtLoader
                loader = Docx2txtLoader(file_path)
                docs = loader.load()
                full_text = "\n".join([d.page_content for d in docs])

            # --- NEW: TERMINAL LOGGING BLOCK ---
            print(f"\n{'='*60}")
            print(f"📄 EXTRACTED TEXT PREVIEW: {os.path.basename(file_path)}")
            print(f"Total Length: {len(full_text)} characters")
            print(f"Preview (First 500 chars):\n{full_text[:500]}...")
            print(f"{'='*60}\n")
            # -----------------------------------

            return [Document(page_content=full_text, metadata={"source": file_path})]

        except Exception as e:
            print(f"CRITICAL ERROR reading {file_path}: {e}")
            return []