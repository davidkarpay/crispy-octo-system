#!/usr/bin/env python3
"""
Full Dataset Training for Legal Mistral
Processes all 81 research documents and trains Mistral on complete legal knowledge base
"""

import json
import sys
from pathlib import Path
from typing import List, Dict, Any
import re
from datetime import datetime
import logging

sys.path.append('ai-backend')

from src.ingestion.research_processor import ResearchDocumentProcessor
from src.utils.enhanced_vector_store import LegalRAGPipeline

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(message)s')
logger = logging.getLogger(__name__)

def extract_legal_knowledge(doc: Dict[str, Any]) -> List[Dict[str, str]]:
    """Extract multiple training examples from a single document"""
    examples = []
    content = doc.get('content', '')
    category = doc.get('category', '')
    filename = doc.get('filename', '')
    
    if not content:
        return examples
    
    # Clean content
    content = ' '.join(content.split())
    
    # Category-specific extraction patterns
    extraction_patterns = {
        'Probation Violation Rehearing Bond': [
            {
                'pattern': r'(?:probation violation|VOP|violation of probation).*?(?:bond|bail|release).*?(?:\.|;|\n|$)',
                'question': 'What are the bond requirements for probation violations?'
            },
            {
                'pattern': r'(?:court|judge).*?(?:consider|factors?).*?(?:probation violation|VOP).*?(?:bond|bail)',
                'question': 'What factors does the court consider for VOP bond?'
            },
            {
                'pattern': r'(?:hearing|appearance).*?(?:probation violation|VOP).*?(?:procedures?|requirements?)',
                'question': 'What are the hearing procedures for probation violations?'
            }
        ],
        'Pretrial Detention': [
            {
                'pattern': r'(?:pretrial detention|preventive detention).*?(?:standards?|criteria|requirements?).*?(?:\.|;|\n|$)',
                'question': 'What are the standards for pretrial detention?'
            },
            {
                'pattern': r'(?:danger|dangerous).*?(?:community|public).*?(?:detention|hold without bail)',
                'question': 'When can someone be held as a danger to the community?'
            }
        ],
        'Odor': [
            {
                'pattern': r'(?:odor|smell).*?(?:marijuana|cannabis|hemp).*?(?:search|probable cause)',
                'question': 'Can the odor of marijuana justify a vehicle search?'
            },
            {
                'pattern': r'(?:hemp|CBD).*?(?:legalization|legal).*?(?:odor|smell).*?(?:search|probable cause)',
                'question': 'How does hemp legalization affect odor-based searches?'
            }
        ],
        'Entrapment': [
            {
                'pattern': r'(?:entrapment).*?(?:defense|elements?).*?(?:government|law enforcement).*?(?:inducement|encourage)',
                'question': 'What are the elements of entrapment defense?'
            },
            {
                'pattern': r'(?:predisposition|predisposed).*?(?:defendant|accused).*?(?:entrapment)',
                'question': 'How is predisposition evaluated in entrapment cases?'
            }
        ]
    }
    
    # Extract based on category
    patterns = extraction_patterns.get(category, [])
    
    for pattern_info in patterns:
        pattern = pattern_info['pattern']
        question = pattern_info['question']
        
        # Find all matches
        matches = re.findall(f'.{{0,100}}{pattern}.{{0,300}}', content, re.IGNORECASE | re.DOTALL)
        
        for match in matches[:2]:  # Limit to 2 examples per pattern
            # Clean and format the match
            answer = ' '.join(match.split())
            answer = re.sub(r'\s+', ' ', answer)
            
            if len(answer) > 50:  # Ensure meaningful content
                example = {
                    "instruction": question,
                    "input": f"Based on Florida law regarding {category}",
                    "output": answer,
                    "source": filename,
                    "category": category
                }
                examples.append(example)
    
    # Also extract general legal principles
    legal_principles = [
        (r'(?:Florida Statute|F\.S\.|Fla\. Stat\.).*?\d+\.?\d*.*?(?:\.|;|\n|$)', 'What does this Florida statute say?'),
        (r'(?:held|holding|court held).*?(?:that|:).*?(?:\.|;|\n|$)', 'What did the court hold in this case?'),
        (r'(?:rule|Rule \d+).*?(?:provides?|states?|requires?).*?(?:\.|;|\n|$)', 'What does this rule require?')
    ]
    
    for pattern, question_template in legal_principles:
        matches = re.findall(pattern, content, re.IGNORECASE)
        for match in matches[:1]:  # One example per principle
            if len(match) > 50:
                example = {
                    "instruction": question_template,
                    "input": match[:100] + "...",
                    "output": match,
                    "source": filename,
                    "category": category
                }
                examples.append(example)
    
    return examples

def create_comprehensive_training_data():
    """Process all documents and create comprehensive training dataset"""
    
    logger.info("🏛️ Creating Comprehensive Legal Training Dataset")
    logger.info("=" * 70)
    
    # Initialize processor
    processor = ResearchDocumentProcessor()
    
    # Discover all categories
    categories = processor.discover_research_categories()
    logger.info(f"Found {len(categories)} legal research categories")
    
    # Process ALL documents
    all_training_examples = []
    document_count = 0
    
    for category in categories:
        logger.info(f"\n📁 Processing: {category.name} ({category.document_count} docs)")
        
        # Extract all documents from category
        extraction_results = processor.extract_and_categorize(
            [category], 
            limit_per_category=None  # No limit - process all
        )
        
        category_examples = 0
        for cat_name, cat_data in extraction_results['categories'].items():
            for doc in cat_data['documents']:
                document_count += 1
                
                # Extract multiple training examples from each document
                examples = extract_legal_knowledge(doc)
                all_training_examples.extend(examples)
                category_examples += len(examples)
                
                if document_count % 10 == 0:
                    logger.info(f"  Processed {document_count} documents, {len(all_training_examples)} examples")
        
        logger.info(f"  ✅ Extracted {category_examples} training examples from {category.name}")
    
    logger.info(f"\n📊 Total: {document_count} documents → {len(all_training_examples)} training examples")
    
    # Deduplicate while preserving order
    seen = set()
    unique_examples = []
    for example in all_training_examples:
        # Create unique key from instruction + output
        key = (example['instruction'], example['output'][:100])
        if key not in seen:
            seen.add(key)
            unique_examples.append(example)
    
    logger.info(f"✅ After deduplication: {len(unique_examples)} unique examples")
    
    # Save datasets in multiple formats
    training_dir = Path("data/training")
    training_dir.mkdir(parents=True, exist_ok=True)
    
    # 1. Full Q&A Dataset (Alpaca format)
    qa_file = training_dir / "legal_full_qa_dataset.json"
    with open(qa_file, 'w') as f:
        json.dump(unique_examples, f, indent=2)
    logger.info(f"💾 Saved Q&A dataset: {qa_file}")
    
    # 2. MLX Format (for Apple Silicon)
    mlx_examples = []
    for ex in unique_examples:
        text = f"### Human: {ex['instruction']}\n"
        if ex['input']:
            text += f"Context: {ex['input']}\n"
        text += f"### Assistant: {ex['output']}"
        mlx_examples.append({"text": text})
    
    mlx_file = training_dir / "legal_full_mlx.jsonl"
    with open(mlx_file, 'w') as f:
        for item in mlx_examples:
            f.write(json.dumps(item) + '\n')
    logger.info(f"💾 Saved MLX format: {mlx_file}")
    
    # 3. Conversational Format
    conversations = []
    for i in range(0, len(unique_examples)-1, 2):
        conv = {
            "conversations": [
                {"from": "human", "value": unique_examples[i]['instruction']},
                {"from": "assistant", "value": unique_examples[i]['output']},
                {"from": "human", "value": unique_examples[i+1]['instruction']},
                {"from": "assistant", "value": unique_examples[i+1]['output']}
            ]
        }
        conversations.append(conv)
    
    conv_file = training_dir / "legal_full_conversations.json"
    with open(conv_file, 'w') as f:
        json.dump(conversations, f, indent=2)
    logger.info(f"💾 Saved conversation format: {conv_file}")
    
    # 4. Create category statistics
    category_stats = {}
    for ex in unique_examples:
        cat = ex.get('category', 'Unknown')
        category_stats[cat] = category_stats.get(cat, 0) + 1
    
    # 5. Create comprehensive training script
    create_training_scripts(len(unique_examples), category_stats)
    
    return unique_examples

def create_training_scripts(num_examples: int, category_stats: Dict[str, int]):
    """Create training scripts for different platforms"""
    
    # MLX training script for full dataset
    mlx_script = f'''#!/bin/bash
# Full Dataset MLX Training Script for Legal Mistral
# Dataset: {num_examples} examples from {len(category_stats)} categories

echo "🚀 Training Legal Mistral on Full Dataset"
echo "========================================"
echo "📊 Dataset Statistics:"
echo "   - Total Examples: {num_examples}"
echo "   - Categories: {len(category_stats)}"
echo ""

# Install MLX if needed
pip install -q mlx mlx-lm

# Download base model if needed
if [ ! -d "./mlx_models/mistral-7b-instruct" ]; then
    echo "📥 Downloading Mistral-7B-Instruct..."
    python -m mlx_lm.convert \\
        --hf-repo mistralai/Mistral-7B-Instruct-v0.2 \\
        -q \\
        --mlx-path ./mlx_models/mistral-7b-instruct
fi

# Fine-tune on full dataset
echo "🎯 Starting full dataset fine-tuning..."
echo "⏱️  Estimated time: 3-6 hours on M1/M2/M3"

python -m mlx_lm.lora \\
    --model ./mlx_models/mistral-7b-instruct \\
    --train \\
    --data ./data/training/legal_full_mlx.jsonl \\
    --batch-size 4 \\
    --lora-layers 16 \\
    --iters 1000 \\
    --val-batches 25 \\
    --learning-rate 2e-5 \\
    --warmup 100 \\
    --save-every 100 \\
    --adapter-path ./mlx_models/legal-mistral-full

echo "✅ Training complete!"
echo "📁 Model saved to: ./mlx_models/legal-mistral-full"
'''
    
    with open("train_full_dataset_mlx.sh", "w") as f:
        f.write(mlx_script)
    Path("train_full_dataset_mlx.sh").chmod(0o755)
    
    # Transformers training script
    transformers_script = f'''#!/usr/bin/env python3
"""
Full Dataset Training with Transformers + PEFT
Using QLoRA for memory efficiency
"""

from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    TrainingArguments,
    Trainer,
    DataCollatorForLanguageModeling,
    BitsAndBytesConfig
)
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
from datasets import load_dataset
import torch

print("🏛️ Legal Mistral Full Dataset Training")
print("=" * 50)
print(f"Dataset: {num_examples} examples")
print(f"Categories: {', '.join(category_stats.keys())}")

# Model configuration
model_name = "mistralai/Mistral-7B-Instruct-v0.2"

# Quantization config
bnb_config = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",
    bnb_4bit_compute_dtype=torch.float16,
    bnb_4bit_use_double_quant=True,
)

# Load model
print("Loading model in 4-bit...")
model = AutoModelForCausalLM.from_pretrained(
    model_name,
    quantization_config=bnb_config,
    device_map="auto",
    trust_remote_code=True,
)

# Prepare model for training
model = prepare_model_for_kbit_training(model)

# LoRA configuration
lora_config = LoraConfig(
    r=32,  # Increased for full dataset
    lora_alpha=64,
    target_modules=["q_proj", "v_proj", "k_proj", "o_proj"],
    lora_dropout=0.1,
    bias="none",
    task_type="CAUSAL_LM"
)

# Apply LoRA
model = get_peft_model(model, lora_config)
model.print_trainable_parameters()

# Load tokenizer
tokenizer = AutoTokenizer.from_pretrained(model_name)
tokenizer.pad_token = tokenizer.eos_token

# Load dataset
dataset = load_dataset("json", data_files="data/training/legal_full_qa_dataset.json")

# Tokenize function
def tokenize_function(examples):
    texts = []
    for i in range(len(examples["instruction"])):
        text = f"### Human: {{examples['instruction'][i]}}\\n### Assistant: {{examples['output'][i]}}"
        texts.append(text)
    
    model_inputs = tokenizer(
        texts,
        max_length=512,
        padding="max_length",
        truncation=True,
        return_tensors="pt"
    )
    model_inputs["labels"] = model_inputs["input_ids"].copy()
    return model_inputs

# Tokenize dataset
tokenized_dataset = dataset.map(tokenize_function, batched=True)

# Training arguments
training_args = TrainingArguments(
    output_dir="./legal-mistral-full",
    num_train_epochs=3,
    per_device_train_batch_size=4,
    gradient_accumulation_steps=4,
    warmup_steps=100,
    max_steps=1000,
    learning_rate=2e-4,
    fp16=True,
    logging_steps=25,
    save_steps=100,
    evaluation_strategy="steps",
    eval_steps=100,
    save_strategy="steps",
    load_best_model_at_end=True,
    report_to="none",
)

# Create trainer
trainer = Trainer(
    model=model,
    args=training_args,
    train_dataset=tokenized_dataset["train"],
    eval_dataset=tokenized_dataset["train"].select(range(100)),  # Small eval set
    tokenizer=tokenizer,
    data_collator=DataCollatorForLanguageModeling(tokenizer, mlm=False),
)

# Train
print("🚀 Starting training...")
trainer.train()

# Save the final model
print("💾 Saving model...")
trainer.save_model("./legal-mistral-full-final")
tokenizer.save_pretrained("./legal-mistral-full-final")

print("✅ Training complete!")
'''
    
    with open("data/training/train_full_transformers.py", "w") as f:
        f.write(transformers_script)
    
    logger.info("✅ Created training scripts")
    logger.info(f"   - MLX: ./train_full_dataset_mlx.sh")
    logger.info(f"   - Transformers: ./data/training/train_full_transformers.py")

def main():
    """Main execution"""
    start_time = datetime.now()
    
    # Create comprehensive training data
    training_examples = create_comprehensive_training_data()
    
    # Summary
    logger.info("\n" + "=" * 70)
    logger.info("✅ FULL DATASET PREPARATION COMPLETE")
    logger.info("=" * 70)
    logger.info(f"📊 Final Statistics:")
    logger.info(f"   - Total Training Examples: {len(training_examples)}")
    logger.info(f"   - Processing Time: {datetime.now() - start_time}")
    logger.info(f"   - Ready for Training: YES")
    
    logger.info("\n🚀 To Start Training:")
    logger.info("-" * 40)
    logger.info("Option 1 (MLX - Recommended for Mac):")
    logger.info("   ./train_full_dataset_mlx.sh")
    logger.info("\nOption 2 (Transformers):")
    logger.info("   pip install transformers datasets accelerate peft bitsandbytes")
    logger.info("   python data/training/train_full_transformers.py")
    
    logger.info("\n⏱️  Estimated Training Time:")
    logger.info("   - MLX on M1/M2/M3: 3-6 hours")
    logger.info("   - With GPU: 1-3 hours")
    logger.info("   - CPU only: 8-12 hours")

if __name__ == "__main__":
    main()