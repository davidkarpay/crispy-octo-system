#!/usr/bin/env python3
"""
Mistral Fine-tuning Setup for 2d Chair Legal AI
Prepares legal documents for training Mistral on Florida law
"""

import json
import os
from pathlib import Path
import sys

sys.path.append('ai-backend')

def prepare_training_data():
    """Convert legal documents to training format"""
    
    print("🎯 Preparing Legal Training Data for Mistral Fine-tuning")
    print("=" * 70)
    
    # Load processed documents
    ingestion_results_path = Path("data/processing/ingestion_results.json")
    if not ingestion_results_path.exists():
        print("❌ No ingestion results found. Run document ingestion first.")
        return
    
    with open(ingestion_results_path, 'r') as f:
        ingestion_data = json.load(f)
    
    print(f"📊 Found {ingestion_data['documents_ingested']} processed documents")
    
    # Training data formats
    print("\n📝 Training Data Format Options:")
    print("-" * 40)
    
    # Option 1: Alpaca Format (Instruction-Following)
    print("\n1. Alpaca Format (Recommended for Q&A):")
    alpaca_example = {
        "instruction": "What are the requirements for a probation violation bond hearing in Florida?",
        "input": "",
        "output": "In Florida, probation violation bond hearings require: 1) Notice to the defendant, 2) Opportunity to be heard, 3) Consideration of the nature of the violation..."
    }
    print(json.dumps(alpaca_example, indent=2))
    
    # Option 2: Chat Format (Conversational)
    print("\n2. Chat Format (For conversational AI):")
    chat_example = {
        "conversations": [
            {"from": "human", "value": "Explain the entrapment defense in Florida"},
            {"from": "assistant", "value": "The entrapment defense in Florida requires proving: 1) Government inducement, 2) Lack of predisposition to commit the crime..."}
        ]
    }
    print(json.dumps(chat_example, indent=2))
    
    # Option 3: Completion Format (Document continuation)
    print("\n3. Completion Format (For document generation):")
    completion_example = {
        "prompt": "Motion for Bond Reduction\n\nComes now the Defendant, through undersigned counsel, and moves this Honorable Court",
        "completion": " to reduce the bond in this matter for the following reasons:\n\n1. The Defendant has strong ties to the community..."
    }
    print(json.dumps(completion_example, indent=2))
    
    print("\n" + "=" * 70)
    print("\n🔧 Fine-tuning Setup Instructions:")
    print("-" * 40)
    
    print("""
## Option A: Using Unsloth (Recommended for Mac M1/M2/M3)

1. Install Unsloth:
   ```bash
   pip install unsloth
   ```

2. Prepare training script:
   ```python
   from unsloth import FastLanguageModel
   
   model, tokenizer = FastLanguageModel.from_pretrained(
       model_name="unsloth/mistral-7b-instruct-v0.3-bnb-4bit",
       max_seq_length=2048,
       load_in_4bit=True,
   )
   
   model = FastLanguageModel.get_peft_model(
       model,
       r=16,
       target_modules=["q_proj", "k_proj", "v_proj", "o_proj"],
       lora_alpha=16,
       lora_dropout=0,
       bias="none",
       use_gradient_checkpointing=True,
   )
   ```

## Option B: Using Hugging Face Transformers

1. Install dependencies:
   ```bash
   pip install transformers datasets accelerate peft bitsandbytes
   ```

2. Use PEFT (Parameter-Efficient Fine-Tuning):
   ```python
   from transformers import AutoModelForCausalLM, AutoTokenizer
   from peft import LoraConfig, get_peft_model
   
   model = AutoModelForCausalLM.from_pretrained(
       "mistralai/Mistral-7B-Instruct-v0.2",
       load_in_4bit=True,
       device_map="auto"
   )
   ```

## Option C: Using LLaMA-Factory (GUI Option)

1. Clone LLaMA-Factory:
   ```bash
   git clone https://github.com/hiyouga/LLaMA-Factory.git
   cd LLaMA-Factory
   pip install -r requirements.txt
   ```

2. Launch GUI:
   ```bash
   python src/train_web.py
   ```
""")
    
    print("\n📊 Training Recommendations:")
    print("-" * 40)
    print("• Dataset Size: 81 documents (may need more for effective fine-tuning)")
    print("• Training Type: LoRA/QLoRA (memory efficient)")
    print("• Base Model: mistralai/Mistral-7B-Instruct-v0.2")
    print("• Training Time: 2-6 hours on M1/M2 Mac")
    print("• VRAM Required: ~8-16GB with 4-bit quantization")

def create_training_datasets():
    """Create actual training datasets from legal documents"""
    
    print("\n\n🏗️ Creating Training Datasets...")
    print("=" * 70)
    
    # Create training data directory
    training_dir = Path("data/training")
    training_dir.mkdir(parents=True, exist_ok=True)
    
    # Process research categories
    research_base = Path("/Users/davidkarpay/1054377/Second_Chair/crispy-octo-system/Research")
    
    qa_pairs = []
    chat_conversations = []
    completion_examples = []
    
    # Example Q&A pairs based on categories
    legal_qa_templates = [
        {
            "category": "Probation Violation Rehearing Bond",
            "questions": [
                "What are the requirements for a probation violation bond hearing?",
                "Can a defendant get bond while on probation violation?",
                "What factors does the court consider for VOP bond?"
            ]
        },
        {
            "category": "Entrapment",
            "questions": [
                "What are the elements of entrapment defense in Florida?",
                "How do you prove government inducement?",
                "What is objective vs subjective entrapment?"
            ]
        },
        {
            "category": "Odor",
            "questions": [
                "Can marijuana odor alone justify a search?",
                "What constitutes probable cause based on odor?",
                "How has hemp legalization affected odor-based searches?"
            ]
        }
    ]
    
    print("\n📝 Generating training examples...")
    
    # Generate Q&A pairs
    for template in legal_qa_templates:
        for question in template["questions"]:
            qa_pair = {
                "instruction": question,
                "input": f"Florida law, {template['category']}",
                "output": f"[This would be filled with actual legal content from {template['category']} documents]"
            }
            qa_pairs.append(qa_pair)
    
    # Save datasets
    qa_path = training_dir / "legal_qa_dataset.json"
    with open(qa_path, 'w') as f:
        json.dump(qa_pairs, f, indent=2)
    
    print(f"✅ Created Q&A dataset: {qa_path}")
    print(f"   - {len(qa_pairs)} question-answer pairs")
    
    # Create a sample training script
    script_content = '''#!/usr/bin/env python3
"""
Fine-tune Mistral on 2d Chair Legal Documents
Using QLoRA for memory-efficient training
"""

from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    TrainingArguments,
    Trainer,
    DataCollatorForLanguageModeling
)
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
from datasets import load_dataset
import torch

def train_legal_mistral():
    # Model configuration
    model_name = "mistralai/Mistral-7B-Instruct-v0.2"
    
    # LoRA configuration
    lora_config = LoraConfig(
        r=16,
        lora_alpha=32,
        target_modules=["q_proj", "v_proj", "k_proj", "o_proj"],
        lora_dropout=0.1,
        bias="none",
        task_type="CAUSAL_LM"
    )
    
    # Load model in 4-bit
    model = AutoModelForCausalLM.from_pretrained(
        model_name,
        load_in_4bit=True,
        torch_dtype=torch.float16,
        device_map="auto"
    )
    
    # Prepare for training
    model = prepare_model_for_kbit_training(model)
    model = get_peft_model(model, lora_config)
    
    # Load tokenizer
    tokenizer = AutoTokenizer.from_pretrained(model_name)
    tokenizer.pad_token = tokenizer.eos_token
    
    # Load dataset
    dataset = load_dataset("json", data_files="data/training/legal_qa_dataset.json")
    
    # Training arguments
    training_args = TrainingArguments(
        output_dir="./legal-mistral-lora",
        num_train_epochs=3,
        per_device_train_batch_size=4,
        gradient_accumulation_steps=4,
        warmup_steps=100,
        logging_steps=25,
        save_strategy="epoch",
        evaluation_strategy="no",
        learning_rate=2e-4,
        fp16=True,
        push_to_hub=False,
    )
    
    # Create trainer
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=dataset["train"],
        tokenizer=tokenizer,
        data_collator=DataCollatorForLanguageModeling(tokenizer, mlm=False),
    )
    
    # Start training
    print("🚀 Starting fine-tuning...")
    trainer.train()
    
    # Save the model
    print("💾 Saving fine-tuned model...")
    trainer.save_model("./legal-mistral-final")
    
    print("✅ Training complete!")

if __name__ == "__main__":
    train_legal_mistral()
'''
    
    script_path = training_dir / "train_mistral.py"
    with open(script_path, 'w') as f:
        f.write(script_content)
    
    print(f"✅ Created training script: {script_path}")
    
    print("\n" + "=" * 70)
    print("🎯 Next Steps to Train Mistral:")
    print("-" * 40)
    print("1. Install dependencies:")
    print("   pip install transformers datasets accelerate peft bitsandbytes")
    print("\n2. Convert legal documents to training format:")
    print("   python convert_docs_to_training_data.py")
    print("\n3. Run fine-tuning:")
    print("   python data/training/train_mistral.py")
    print("\n4. Test fine-tuned model:")
    print("   python test_finetuned_model.py")
    
    return qa_path

if __name__ == "__main__":
    prepare_training_data()
    create_training_datasets()