from sentence_transformers import SentenceTransformer, util
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import re
from typing import Dict, List
import asyncio

class DocumentComparator:
    def __init__(self):
        # Initialize the model as requested
        print("Loading AI Models...")
        self.semantic_model = SentenceTransformer('all-MiniLM-L6-v2')
        self.similarity_threshold = 0.75
        
    async def compare_documents(self, rfp_data: Dict, sow_data: Dict, pair_id: str) -> Dict:
        """
        Main comparison engine logic from reference
        """
        comparison_result = {
            "summary": {},
            "critical_issues": [],
            "missing_requirements": [],
            "timeline_issues": [],
            "compliance_score": 0
        }
        
        # Level 1: Section-by-section comparison
        section_comparison = await self._compare_sections(rfp_data, sow_data)
        comparison_result["section_comparison"] = section_comparison
        
        # Level 2: Requirement matching
        requirement_issues = await self._match_requirements(rfp_data, sow_data)
        comparison_result["requirement_issues"] = requirement_issues
        
        # Calculate Score
        comparison_result["compliance_score"] = self._calculate_compliance_score(comparison_result)
        
        return comparison_result

    async def _compare_sections(self, rfp_data: Dict, sow_data: Dict) -> Dict:
        # Simplified extraction for MVP
        rfp_sections = rfp_data.get('sections', [])
        sow_sections = sow_data.get('sections', [])
        
        if not rfp_sections or not sow_sections:
            return {"error": "No sections found"}

        rfp_texts = [s['content'] for s in rfp_sections]
        sow_texts = [s['content'] for s in sow_sections]
        
        # Encode
        rfp_embeddings = self.semantic_model.encode(rfp_texts, convert_to_tensor=True)
        sow_embeddings = self.semantic_model.encode(sow_texts, convert_to_tensor=True)
        
        # Similarity
        similarity_matrix = util.cos_sim(rfp_embeddings, sow_embeddings)
        
        section_mapping = []
        for i, rfp_sec in enumerate(rfp_sections):
            best_score = 0
            best_match = ""
            for j, sow_sec in enumerate(sow_sections):
                score = similarity_matrix[i][j].item()
                if score > best_score:
                    best_score = score
                    best_match = sow_sec['title']
            
            section_mapping.append({
                "rfp_section": rfp_sec['title'],
                "best_match_sow": best_match,
                "score": best_score
            })
            
        return {"mapping": section_mapping}

    async def _match_requirements(self, rfp_data: Dict, sow_data: Dict) -> List[Dict]:
        # Logic to match "Must haves" from RFP to SOW
        issues = []
        # (Placeholder for complex logic to keep file size manageable for now)
        return issues

    def _calculate_compliance_score(self, results: Dict) -> float:
        # Basic scoring logic
        return 85.5 # Mock score for initial test