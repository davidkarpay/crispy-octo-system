#!/usr/bin/env python3
"""
Create Robust Training Data for Legal Mistral
Extracts all legal content and creates comprehensive training dataset
"""

import json
import sys
from pathlib import Path
from typing import List, Dict, Any
import re
import random

sys.path.append('ai-backend')

from src.utils.enhanced_vector_store import LegalRAGPipeline

def create_legal_training_data():
    """Create comprehensive legal training data from all sources"""
    
    print("🏛️ Creating Robust Legal Training Dataset")
    print("=" * 60)
    
    # Initialize RAG pipeline
    rag = LegalRAGPipeline()
    
    # Get ALL documents from RAG system
    print("📚 Extracting ALL documents from knowledge base...")
    
    # Use broad queries to get maximum coverage
    broad_queries = [
        "Florida law criminal procedure",
        "probation violation",
        "search and seizure",
        "court hearing",
        "legal defense",
        "criminal charges",
        "motion practice",
        "evidence rules",
        "constitutional rights",
        "bond hearing",
        "statute",
        "case law",
        "legal precedent"
    ]
    
    all_docs = []
    seen_content = set()
    
    for query in broad_queries:
        results = rag.legal_similarity_search(
            query=query,
            collection_types=None,
            k=100  # Get many results
        )
        
        for doc in results:
            # Use first 200 chars as unique identifier
            content_id = doc.page_content[:200]
            if content_id not in seen_content:
                seen_content.add(content_id)
                all_docs.append(doc)
    
    print(f"✅ Collected {len(all_docs)} unique document chunks")
    
    # Create training examples
    training_examples = []
    
    # Predefined legal Q&A pairs based on common legal questions
    legal_qa_templates = [
        ("What are the requirements for a probation violation bond hearing in Florida?", 
         ["probation", "violation", "bond", "hearing"]),
        ("Can police search a vehicle based on the odor of marijuana?", 
         ["search", "vehicle", "odor", "marijuana"]),
        ("What constitutes entrapment in Florida criminal law?", 
         ["entrapment", "defense", "criminal"]),
        ("What are the standards for pretrial detention?", 
         ["pretrial", "detention", "standards"]),
        ("How does civil asset forfeiture work in Florida?", 
         ["asset", "forfeiture", "property"]),
        ("What are the elements of assault in Florida?", 
         ["assault", "elements", "crime"]),
        ("What rights does a defendant have at a first appearance?", 
         ["defendant", "rights", "appearance"]),
        ("When can evidence be suppressed in a criminal case?", 
         ["evidence", "suppress", "motion"]),
        ("What is the procedure for filing a motion in criminal court?", 
         ["motion", "procedure", "filing"]),
        ("How are sentencing guidelines applied in Florida?", 
         ["sentence", "guidelines", "punishment"])
    ]
    
    print("🎯 Matching documents to legal questions...")
    
    # Match documents to questions
    for question, keywords in legal_qa_templates:
        matched_docs = []
        
        for doc in all_docs:
            content_lower = doc.page_content.lower()
            # Check if any keywords appear in content
            keyword_count = sum(1 for kw in keywords if kw in content_lower)
            
            if keyword_count > 0:  # At least one keyword match
                matched_docs.append(doc)
        
        # Create training examples from best matches
        for doc in matched_docs[:5]:  # Top 5 matches per question
            content = doc.page_content
            
            # Clean and format content
            answer = ' '.join(content.split())
            answer = re.sub(r'\s+', ' ', answer)
            
            # Limit answer length but ensure substantial content
            if len(answer) > 50:
                if len(answer) > 800:
                    answer = answer[:800] + "..."
                
                training_example = {
                    "instruction": question,
                    "input": "",
                    "output": answer,
                    "source": doc.metadata.get('filename', 'Unknown'),
                    "category": doc.metadata.get('category', 'General')
                }
                training_examples.append(training_example)
    
    print(f"✅ Created {len(training_examples)} Q&A pairs")
    
    # Add completion-style examples (for legal document generation)
    print("📝 Creating completion examples...")
    
    completion_starters = [
        "MOTION FOR BOND REDUCTION\n\nComes now the Defendant, through undersigned counsel, and respectfully moves this Honorable Court",
        "MOTION TO SUPPRESS EVIDENCE\n\nThe Defendant moves to suppress all evidence obtained from",
        "MOTION TO DISMISS\n\nDefendant respectfully moves this Court to dismiss the charges because",
        "MEMORANDUM OF LAW\n\nThis matter comes before the Court on",
        "ORDER GRANTING MOTION\n\nThis matter having come before the Court on"
    ]
    
    # Create completion examples
    for starter in completion_starters:
        # Find relevant documents
        for doc in all_docs[:10]:  # Use first 10 docs
            content = doc.page_content[:300]  # First 300 chars
            
            completion_example = {
                "instruction": "Complete this legal document",
                "input": starter,
                "output": starter + " " + content,
                "source": doc.metadata.get('filename', 'Unknown'),
                "category": "Legal Writing"
            }
            training_examples.append(completion_example)
    
    # Add explanation examples
    print("💡 Creating explanation examples...")
    
    for doc in all_docs:
        content = doc.page_content
        if len(content) > 100:
            # Create explanation Q&A
            explanation_example = {
                "instruction": "Explain this legal concept or case law",
                "input": "",
                "output": content,
                "source": doc.metadata.get('filename', 'Unknown'),
                "category": doc.metadata.get('category', 'Legal Explanation')
            }
            training_examples.append(explanation_example)
    
    print(f"✅ Total training examples: {len(training_examples)}")
    
    # Shuffle and limit if too many
    random.shuffle(training_examples)
    if len(training_examples) > 2000:  # Limit to 2000 for efficient training
        training_examples = training_examples[:2000]
        print(f"📊 Limited to {len(training_examples)} examples for optimal training")
    
    # Save training data
    training_dir = Path("data/training")
    training_dir.mkdir(parents=True, exist_ok=True)
    
    # 1. Standard format
    qa_file = training_dir / "legal_mistral_comprehensive.json"
    with open(qa_file, 'w') as f:
        json.dump(training_examples, f, indent=2)
    
    # 2. MLX format
    mlx_examples = []
    for ex in training_examples:
        if ex['input']:
            text = f"### Human: {ex['instruction']}\nContext: {ex['input']}\n### Assistant: {ex['output']}"
        else:
            text = f"### Human: {ex['instruction']}\n### Assistant: {ex['output']}"
        mlx_examples.append({"text": text})
    
    mlx_file = training_dir / "legal_mistral_comprehensive.jsonl"
    with open(mlx_file, 'w') as f:
        for item in mlx_examples:
            f.write(json.dumps(item) + '\n')
    
    # 3. Create simple training command
    create_simple_training_commands(len(training_examples))
    
    print("\n" + "=" * 60)
    print("✅ COMPREHENSIVE TRAINING DATASET READY")
    print("=" * 60)
    print(f"📊 Final Dataset:")
    print(f"   - {len(training_examples)} training examples")
    print(f"   - Covers all legal categories")
    print(f"   - Q&A, completions, and explanations")
    
    # Show category breakdown
    categories = {}
    for ex in training_examples:
        cat = ex.get('category', 'Unknown')
        categories[cat] = categories.get(cat, 0) + 1
    
    print(f"\n📋 Categories:")
    for cat, count in sorted(categories.items()):
        print(f"   - {cat}: {count} examples")
    
    print(f"\n🚀 Ready to Train:")
    print("   ./train_legal_mistral_now.sh")
    
    return training_examples

def create_simple_training_commands(num_examples: int):
    """Create simple one-command training"""
    
    # MLX command
    mlx_command = f'''#!/bin/bash
# Simple Legal Mistral Training - One Command
echo "🏛️ Training Legal Mistral on {num_examples} examples"

# Install MLX
pip install -q mlx mlx-lm

# Train directly (MLX auto-downloads base model)
python -m mlx_lm.lora \\
    --model mistralai/Mistral-7B-Instruct-v0.2 \\
    --train \\
    --data ./data/training/legal_mistral_comprehensive.jsonl \\
    --batch-size 4 \\
    --lora-layers 16 \\
    --iters 500 \\
    --learning-rate 1e-4 \\
    --adapter-path ./legal-mistral-trained

echo "✅ Training complete! Model: ./legal-mistral-trained"

# Test the model
echo "🧪 Testing trained model..."
python -m mlx_lm.generate \\
    --model mistralai/Mistral-7B-Instruct-v0.2 \\
    --adapter-path ./legal-mistral-trained \\
    --prompt "What are the requirements for a probation violation bond hearing in Florida?" \\
    --max-tokens 200

echo "🎯 To use with Ollama:"
echo "1. Create Modelfile:"
echo "   echo 'FROM ./legal-mistral-trained' > Modelfile"
echo "   echo 'SYSTEM You are a Florida legal AI assistant.' >> Modelfile"
echo "2. Create Ollama model:"
echo "   ollama create legal-mistral -f Modelfile"
echo "3. Run:"
echo "   ollama run legal-mistral"
'''
    
    with open("train_legal_mistral_now.sh", "w") as f:
        f.write(mlx_command)
    Path("train_legal_mistral_now.sh").chmod(0o755)
    
    print("✅ Created simple training command: ./train_legal_mistral_now.sh")

if __name__ == "__main__":
    create_legal_training_data()