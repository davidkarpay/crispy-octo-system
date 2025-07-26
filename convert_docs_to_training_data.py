#!/usr/bin/env python3
"""
Convert Legal Documents to Mistral Training Data
Extracts content from research documents and formats for fine-tuning
"""

import json
import sys
from pathlib import Path
from typing import List, Dict, Any
import re
from datetime import datetime

sys.path.append('ai-backend')

from src.ingestion.research_processor import ResearchDocumentProcessor
from src.utils.enhanced_vector_store import LegalRAGPipeline

def extract_qa_from_documents(documents: List[Dict[str, Any]]) -> List[Dict[str, str]]:
    """Extract Q&A pairs from legal documents"""
    qa_pairs = []
    
    # Legal question templates by category
    qa_templates = {
        'Probation Violation Rehearing Bond': [
            ("What are the requirements for obtaining bond on a probation violation in Florida?", 
             "bond.*probation.*violation|vop.*bond|probation.*violation.*bond"),
            ("Can a defendant be held without bond for a probation violation?",
             "no bond.*probation.*violation|held without bond.*vop"),
            ("What factors does the court consider when setting bond for VOP?",
             "factors.*bond.*probation.*violation|consider.*vop.*bond"),
        ],
        'Entrapment': [
            ("What are the elements of the entrapment defense in Florida?",
             "entrapment.*elements|elements.*entrapment.*defense"),
            ("How is government inducement proven in entrapment cases?",
             "government.*inducement|inducement.*entrapment"),
            ("What is the difference between objective and subjective entrapment?",
             "objective.*subjective.*entrapment"),
        ],
        'Odor': [
            ("Can the odor of marijuana alone establish probable cause for a search?",
             "odor.*marijuana.*probable cause|smell.*cannabis.*search"),
            ("How has hemp legalization affected odor-based searches in Florida?",
             "hemp.*odor.*search|hemp.*legalization.*smell"),
            ("What are the limits on vehicle searches based on odor?",
             "vehicle.*search.*odor|car.*smell.*marijuana"),
        ],
        'Pretrial Detention': [
            ("What are the standards for pretrial detention in Florida?",
             "pretrial detention.*standards|standards.*pretrial.*detention"),
            ("When can a defendant be held without bail?",
             "held without bail|no bond.*pretrial|preventive detention"),
            ("What constitutional rights apply to pretrial detention hearings?",
             "constitutional.*pretrial detention|rights.*detention hearing"),
        ]
    }
    
    for doc in documents:
        category = doc.get('category', '')
        content = doc.get('content', '')
        
        if category in qa_templates and content:
            # Clean content
            content_clean = ' '.join(content.split())
            
            for question, pattern in qa_templates[category]:
                # Search for relevant content
                matches = re.findall(f'.{{0,200}}{pattern}.{{0,500}}', content_clean, re.IGNORECASE)
                
                if matches:
                    # Use the best match as the answer
                    answer = matches[0].strip()
                    
                    # Clean up the answer
                    answer = re.sub(r'\s+', ' ', answer)
                    answer = answer.replace('\\n', ' ').replace('\\r', '')
                    
                    # Create Q&A pair
                    qa_pair = {
                        "instruction": question,
                        "input": "",
                        "output": answer,
                        "source": doc.get('filename', 'Unknown'),
                        "category": category
                    }
                    qa_pairs.append(qa_pair)
    
    return qa_pairs

def create_chat_conversations(documents: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Create chat-style conversations from documents"""
    conversations = []
    
    # Legal conversation starters
    conversation_templates = [
        {
            "human": "I need help understanding probation violation procedures in Florida.",
            "category": "Probation Violation Rehearing Bond",
            "follow_up": "What happens at a VOP hearing?"
        },
        {
            "human": "My client claims they were entrapped. How do we prove this?",
            "category": "Entrapment",
            "follow_up": "What evidence do we need for entrapment?"
        },
        {
            "human": "The police searched my client's car based on marijuana smell. Is this legal?",
            "category": "Odor",
            "follow_up": "Can they search without consent based on odor alone?"
        }
    ]
    
    for template in conversation_templates:
        # Find relevant documents
        relevant_docs = [d for d in documents if d.get('category') == template['category']]
        
        if relevant_docs:
            doc = relevant_docs[0]
            content_preview = doc.get('content', '')[:1000]
            
            conversation = {
                "conversations": [
                    {"from": "human", "value": template["human"]},
                    {"from": "assistant", "value": f"Based on Florida law regarding {template['category']}, {content_preview}..."},
                    {"from": "human", "value": template["follow_up"]},
                    {"from": "assistant", "value": "Let me explain the specific procedures..."}
                ],
                "source": doc.get('filename', 'Unknown')
            }
            conversations.append(conversation)
    
    return conversations

def create_completion_examples(documents: List[Dict[str, Any]]) -> List[Dict[str, str]]:
    """Create completion-style training examples"""
    completions = []
    
    # Motion templates
    motion_starters = [
        {
            "prompt": "MOTION FOR BOND REDUCTION\n\nComes now the Defendant, by and through undersigned counsel, and respectfully moves this Honorable Court",
            "category": "Bond"
        },
        {
            "prompt": "MOTION TO SUPPRESS EVIDENCE\n\nThe Defendant moves to suppress all evidence obtained as a result of the unlawful search, stating",
            "category": "Odor"
        },
        {
            "prompt": "MOTION TO DISMISS - ENTRAPMENT\n\nDefendant moves for dismissal based on the affirmative defense of entrapment, and in support states",
            "category": "Entrapment"
        }
    ]
    
    for starter in motion_starters:
        relevant_docs = [d for d in documents if starter['category'] in d.get('category', '')]
        
        if relevant_docs:
            doc = relevant_docs[0]
            content_snippet = doc.get('content', '')[:500]
            
            completion = {
                "prompt": starter["prompt"],
                "completion": f" to reduce the bond in this matter based on the following: {content_snippet}",
                "category": starter["category"]
            }
            completions.append(completion)
    
    return completions

def main():
    """Convert research documents to training datasets"""
    
    print("📚 Converting Legal Documents to Mistral Training Data")
    print("=" * 70)
    
    # Initialize processor
    processor = ResearchDocumentProcessor()
    
    # Discover categories
    categories = processor.discover_research_categories()
    print(f"\n✅ Found {len(categories)} legal research categories")
    
    # Extract documents
    print("\n📄 Extracting document content...")
    all_documents = []
    
    for category in categories[:5]:  # Process top 5 categories
        print(f"  Processing: {category.name}")
        extraction_results = processor.extract_and_categorize([category], limit_per_category=10)
        
        for cat_name, cat_data in extraction_results['categories'].items():
            all_documents.extend(cat_data['documents'])
    
    print(f"\n✅ Extracted {len(all_documents)} documents")
    
    # Create training datasets
    training_dir = Path("data/training")
    training_dir.mkdir(parents=True, exist_ok=True)
    
    # 1. Q&A Dataset
    print("\n🎯 Creating Q&A training dataset...")
    qa_pairs = extract_qa_from_documents(all_documents)
    
    if qa_pairs:
        qa_file = training_dir / "mistral_legal_qa.json"
        with open(qa_file, 'w') as f:
            json.dump(qa_pairs, f, indent=2)
        print(f"✅ Saved {len(qa_pairs)} Q&A pairs to {qa_file}")
    
    # 2. Chat Dataset
    print("\n💬 Creating chat conversation dataset...")
    conversations = create_chat_conversations(all_documents)
    
    if conversations:
        chat_file = training_dir / "mistral_legal_chat.json"
        with open(chat_file, 'w') as f:
            json.dump(conversations, f, indent=2)
        print(f"✅ Saved {len(conversations)} conversations to {chat_file}")
    
    # 3. Completion Dataset
    print("\n📝 Creating completion dataset...")
    completions = create_completion_examples(all_documents)
    
    if completions:
        completion_file = training_dir / "mistral_legal_completions.json"
        with open(completion_file, 'w') as f:
            json.dump(completions, f, indent=2)
        print(f"✅ Saved {len(completions)} completion examples to {completion_file}")
    
    # Create combined dataset
    print("\n🔄 Creating combined training dataset...")
    combined_data = []
    
    # Convert all to instruction format
    for qa in qa_pairs:
        combined_data.append({
            "text": f"### Instruction: {qa['instruction']}\n### Response: {qa['output']}"
        })
    
    combined_file = training_dir / "mistral_legal_combined.json"
    with open(combined_file, 'w') as f:
        json.dump(combined_data, f, indent=2)
    
    print(f"✅ Saved {len(combined_data)} combined examples to {combined_file}")
    
    # Training statistics
    print("\n📊 Training Data Statistics:")
    print("-" * 40)
    print(f"Total training examples: {len(combined_data)}")
    print(f"Categories covered: {len(set(doc['category'] for doc in all_documents))}")
    print(f"Average text length: {sum(len(ex['text']) for ex in combined_data) // len(combined_data) if combined_data else 0} chars")
    
    print("\n✅ Training data preparation complete!")
    print("\n🚀 Next step: Run fine-tuning with:")
    print("   python data/training/train_mistral.py")

if __name__ == "__main__":
    main()