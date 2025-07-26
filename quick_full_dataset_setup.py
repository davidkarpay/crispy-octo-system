#!/usr/bin/env python3
"""
Quick Full Dataset Setup for Mistral Training
Uses already-ingested ChromaDB data to create comprehensive training dataset
"""

import json
import sys
from pathlib import Path
from typing import List, Dict, Any
import logging

sys.path.append('ai-backend')

from src.utils.enhanced_vector_store import LegalRAGPipeline

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(message)s')
logger = logging.getLogger(__name__)

def create_training_data_from_rag():
    """Create training data from existing RAG embeddings"""
    
    logger.info("🚀 Creating Full Training Dataset from RAG System")
    logger.info("=" * 60)
    
    # Initialize RAG pipeline
    rag = LegalRAGPipeline()
    
    # Get all documents from all collections
    all_docs = []
    
    logger.info("📚 Extracting documents from ChromaDB collections...")
    
    # Sample queries to retrieve diverse content
    diverse_queries = [
        "probation violation bond hearing requirements",
        "marijuana odor search probable cause",
        "entrapment defense elements Florida",
        "pretrial detention standards",
        "civil asset forfeiture procedures",
        "assault charges elements",
        "criminal procedure rules",
        "Fourth Amendment search seizure",
        "bond reduction motion",
        "violation of probation hearing",
        "drug possession charges",
        "traffic stop searches",
        "constitutional rights criminal",
        "plea bargaining procedures",
        "sentencing guidelines Florida"
    ]
    
    retrieved_docs = set()  # Track unique documents
    
    for query in diverse_queries:
        results = rag.legal_similarity_search(
            query=query,
            collection_types=None,  # All collections
            k=50  # Get many results
        )
        
        for doc in results:
            # Create unique identifier
            doc_id = (doc.page_content[:100], doc.metadata.get('filename', ''))
            if doc_id not in retrieved_docs:
                retrieved_docs.add(doc_id)
                all_docs.append(doc)
    
    logger.info(f"✅ Extracted {len(all_docs)} unique document chunks")
    
    # Create Q&A pairs from the document chunks
    training_examples = []
    
    # Legal Q&A templates based on document content
    qa_generators = [
        {
            "keywords": ["probation", "violation", "bond", "vop"],
            "questions": [
                "What are the requirements for a probation violation bond hearing?",
                "Can a defendant get bond during a probation violation?",
                "What factors does the court consider for VOP bond?"
            ]
        },
        {
            "keywords": ["odor", "marijuana", "search", "probable cause"],
            "questions": [
                "Can the odor of marijuana justify a vehicle search?",
                "What constitutes probable cause based on smell?",
                "How has hemp legalization affected odor searches?"
            ]
        },
        {
            "keywords": ["entrapment", "defense", "government", "inducement"],
            "questions": [
                "What are the elements of entrapment defense?",
                "How is government inducement proven?",
                "What is predisposition in entrapment cases?"
            ]
        },
        {
            "keywords": ["pretrial", "detention", "bail", "release"],
            "questions": [
                "What are the standards for pretrial detention?",
                "When can someone be held without bail?",
                "What rights apply at detention hearings?"
            ]
        },
        {
            "keywords": ["asset", "forfeiture", "seizure", "property"],
            "questions": [
                "How does civil asset forfeiture work?",
                "What are innocent owner defenses?",
                "What property can be seized?"
            ]
        }
    ]
    
    logger.info("🎯 Generating Q&A pairs from document content...")
    
    for doc in all_docs:
        content = doc.page_content
        metadata = doc.metadata
        
        # Match content to appropriate questions
        for generator in qa_generators:
            keywords = generator["keywords"]
            questions = generator["questions"]
            
            # Check if document content matches keywords
            content_lower = content.lower()
            keyword_matches = sum(1 for kw in keywords if kw in content_lower)
            
            if keyword_matches >= 2:  # At least 2 keyword matches
                # Create Q&A pairs
                for question in questions:
                    # Clean content for answer
                    answer = ' '.join(content.split())[:500]  # Limit length
                    
                    if len(answer) > 100:  # Ensure substantial content
                        training_example = {
                            "instruction": question,
                            "input": "",
                            "output": answer,
                            "source": metadata.get('filename', 'Unknown'),
                            "category": metadata.get('category', 'General'),
                            "collection": metadata.get('collection', 'Unknown')
                        }
                        training_examples.append(training_example)
    
    # Add general legal knowledge examples
    general_examples = []
    for doc in all_docs[:50]:  # Sample from first 50 docs
        content = doc.page_content
        if len(content) > 200:
            # Create general knowledge Q&A
            general_example = {
                "instruction": "Explain this legal concept or procedure",
                "input": content[:200] + "...",
                "output": content,
                "source": doc.metadata.get('filename', 'Unknown'),
                "category": doc.metadata.get('category', 'General'),
                "collection": doc.metadata.get('collection', 'Unknown')
            }
            general_examples.append(general_example)
    
    training_examples.extend(general_examples)
    
    logger.info(f"✅ Generated {len(training_examples)} training examples")
    
    # Save training data
    training_dir = Path("data/training")
    training_dir.mkdir(parents=True, exist_ok=True)
    
    # 1. Full dataset in multiple formats
    full_qa_file = training_dir / "mistral_full_legal_dataset.json"
    with open(full_qa_file, 'w') as f:
        json.dump(training_examples, f, indent=2)
    
    # 2. MLX format
    mlx_examples = []
    for ex in training_examples:
        text = f"### Human: {ex['instruction']}\n### Assistant: {ex['output']}"
        mlx_examples.append({"text": text})
    
    mlx_file = training_dir / "mistral_full_legal_mlx.jsonl"
    with open(mlx_file, 'w') as f:
        for item in mlx_examples:
            f.write(json.dumps(item) + '\n')
    
    # 3. Create optimized training script
    create_optimized_training_script(len(training_examples))
    
    logger.info("=" * 60)
    logger.info("✅ FULL DATASET READY FOR TRAINING")
    logger.info("=" * 60)
    logger.info(f"📊 Dataset Statistics:")
    logger.info(f"   - Training Examples: {len(training_examples)}")
    logger.info(f"   - Source Documents: {len(all_docs)} chunks")
    logger.info(f"   - Collections: All legal collections")
    
    # Category breakdown
    categories = {}
    for ex in training_examples:
        cat = ex['category']
        categories[cat] = categories.get(cat, 0) + 1
    
    logger.info(f"\n📋 Categories:")
    for cat, count in sorted(categories.items()):
        logger.info(f"   - {cat}: {count} examples")
    
    logger.info(f"\n🚀 To Start Training:")
    logger.info("   ./train_mistral_full_optimized.sh")
    
    return training_examples

def create_optimized_training_script(num_examples: int):
    """Create optimized training script for full dataset"""
    
    script_content = f'''#!/bin/bash
# Optimized Full Dataset Training for Legal Mistral
# {num_examples} examples from all legal research documents

echo "🏛️ Legal Mistral Full Dataset Training"
echo "====================================="
echo "📊 Dataset: {num_examples} examples"
echo "🎯 Target: Fine-tuned Florida legal AI"
echo ""

# Check system
echo "🔍 System Check..."
if [[ $(uname -m) == "arm64" ]]; then
    echo "✅ Apple Silicon detected - using MLX"
    TRAINING_METHOD="mlx"
else
    echo "ℹ️ Intel/AMD detected - using Transformers"
    TRAINING_METHOD="transformers"
fi

# Install dependencies
echo "📦 Installing dependencies..."
if [[ "$TRAINING_METHOD" == "mlx" ]]; then
    pip install -q mlx mlx-lm
    
    # Download base model
    if [ ! -d "./models/mistral-7b-instruct" ]; then
        echo "📥 Downloading Mistral-7B-Instruct for MLX..."
        python -m mlx_lm.convert \\
            --hf-repo mistralai/Mistral-7B-Instruct-v0.2 \\
            -q \\
            --mlx-path ./models/mistral-7b-instruct
    fi
    
    # Train with MLX
    echo "🚀 Starting MLX training..."
    echo "⏱️ Estimated time: 4-8 hours"
    
    python -m mlx_lm.lora \\
        --model ./models/mistral-7b-instruct \\
        --train \\
        --data ./data/training/mistral_full_legal_mlx.jsonl \\
        --batch-size 8 \\
        --lora-layers 32 \\
        --iters 2000 \\
        --val-batches 50 \\
        --learning-rate 1e-4 \\
        --warmup 200 \\
        --save-every 100 \\
        --steps-per-report 25 \\
        --adapter-path ./models/legal-mistral-full
        
else
    pip install -q transformers datasets accelerate peft bitsandbytes
    
    echo "🚀 Starting Transformers training..."
    python ./data/training/train_full_transformers.py
fi

echo ""
echo "✅ Training Complete!"
echo "📁 Model Location:"
if [[ "$TRAINING_METHOD" == "mlx" ]]; then
    echo "   ./models/legal-mistral-full"
    echo ""
    echo "🧪 Test the model:"
    echo "   python -m mlx_lm.generate \\\\"
    echo "     --model ./models/mistral-7b-instruct \\\\"
    echo "     --adapter-path ./models/legal-mistral-full \\\\"
    echo "     --prompt 'What are the requirements for a probation violation bond hearing in Florida?'"
else
    echo "   ./legal-mistral-full-final"
fi

echo ""
echo "🔄 To convert to Ollama:"
echo "   # Create Modelfile"
echo "   echo 'FROM ./models/legal-mistral-full' > Modelfile"
echo "   echo 'SYSTEM You are a Florida legal AI assistant.' >> Modelfile"
echo "   ollama create legal-mistral -f Modelfile"
echo "   ollama run legal-mistral"
'''
    
    with open("train_mistral_full_optimized.sh", "w") as f:
        f.write(script_content)
    Path("train_mistral_full_optimized.sh").chmod(0o755)
    
    logger.info("✅ Created optimized training script")

if __name__ == "__main__":
    create_training_data_from_rag()