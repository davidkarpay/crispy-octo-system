#!/usr/bin/env python3
"""
Train Legal Mistral using MLX (Apple Silicon Optimized)
Fine-tunes Mistral on 2d Chair legal documents
"""

import json
from pathlib import Path

def prepare_mlx_training_data():
    """Prepare training data in MLX format"""
    
    print("🏛️ Preparing Legal Training Data for MLX Fine-tuning")
    print("=" * 60)
    
    # Load existing Q&A data
    qa_file = Path("data/training/legal_qa_dataset.json")
    if not qa_file.exists():
        print("❌ No training data found. Creating sample data...")
        
        # Create sample legal Q&A data
        sample_qa = [
            {
                "instruction": "What are the requirements for a probation violation bond hearing in Florida?",
                "input": "",
                "output": "In Florida, probation violation bond hearings are governed by Florida Statute 948.06. The requirements include: (1) The defendant must be brought before the court without unnecessary delay, (2) The court must advise the defendant of the alleged violation, (3) The defendant has the right to counsel, (4) The court must consider factors such as the nature of the violation, the defendant's prior record, and the likelihood of appearing for future proceedings. Unlike initial bond hearings, there is no automatic right to bond for probation violations."
            },
            {
                "instruction": "Can police search a vehicle based solely on the odor of marijuana in Florida?",
                "input": "",
                "output": "The law on marijuana odor and vehicle searches in Florida has evolved. Traditionally, the odor of marijuana alone could establish probable cause for a search. However, with the legalization of hemp (which smells identical to marijuana), Florida courts have begun questioning whether odor alone is sufficient. Recent cases suggest that odor, combined with other factors, may still justify a search, but odor alone may not be enough. Officers should articulate additional observations or circumstances."
            },
            {
                "instruction": "What must be proven to establish an entrapment defense in Florida?",
                "input": "",
                "output": "In Florida, entrapment is an affirmative defense that requires proving two elements: (1) Government inducement of the crime, and (2) Lack of predisposition on the part of the defendant to engage in the criminal conduct. Florida follows the subjective test, focusing on the defendant's predisposition. The defendant must show that law enforcement induced or encouraged the crime and that they were not predisposed to commit it. Mere opportunity provided by law enforcement is not entrapment."
            },
            {
                "instruction": "What are the standards for pretrial detention in Florida?",
                "input": "",
                "output": "Florida's pretrial detention standards are governed by Florida Rule of Criminal Procedure 3.132 and the Florida Constitution. The court may order pretrial detention only if it finds: (1) The defendant poses a threat to the community, (2) The defendant is charged with a dangerous crime, (3) There is a substantial probability the defendant committed the offense, (4) There are no conditions of release that can reasonably protect the community. The detention hearing must be held within 5 days of the defendant's first appearance."
            },
            {
                "instruction": "How does civil asset forfeiture work in Florida?",
                "input": "",
                "output": "Civil asset forfeiture in Florida is governed by the Florida Contraband Forfeiture Act (Florida Statutes 932.701-932.7062). Law enforcement can seize property believed to be connected to criminal activity. The process requires: (1) Probable cause that the property is linked to criminal activity, (2) Notice to the property owner, (3) Opportunity for the owner to contest the forfeiture. The burden of proof is on the state to show by clear and convincing evidence that the property is subject to forfeiture. Innocent owners can assert a defense."
            }
        ]
        
        # Save sample data
        qa_file.parent.mkdir(parents=True, exist_ok=True)
        with open(qa_file, 'w') as f:
            json.dump(sample_qa, f, indent=2)
        print(f"✅ Created sample training data: {qa_file}")
    
    # Convert to MLX format
    with open(qa_file, 'r') as f:
        qa_data = json.load(f)
    
    mlx_data = []
    for item in qa_data:
        # MLX format for instruction tuning
        text = f"### Human: {item['instruction']}\n### Assistant: {item['output']}"
        mlx_data.append({"text": text})
    
    # Save MLX format data
    mlx_file = qa_file.parent / "legal_training_mlx.jsonl"
    with open(mlx_file, 'w') as f:
        for item in mlx_data:
            f.write(json.dumps(item) + '\n')
    
    print(f"✅ Converted {len(mlx_data)} examples to MLX format: {mlx_file}")
    
    # Create training script
    script_content = '''#!/bin/bash
# MLX Training Script for Legal Mistral

echo "🚀 Starting Legal Mistral Fine-tuning with MLX"
echo "============================================="

# Check if MLX is installed
if ! python -c "import mlx" 2>/dev/null; then
    echo "Installing MLX..."
    pip install mlx mlx-lm
fi

# Download and convert base Mistral model if not exists
if [ ! -d "./mlx_models/mistral-7b-instruct" ]; then
    echo "📥 Downloading Mistral-7B-Instruct..."
    python -m mlx_lm.convert \\
        --hf-repo mistralai/Mistral-7B-Instruct-v0.2 \\
        -q \\
        --mlx-path ./mlx_models/mistral-7b-instruct
fi

# Fine-tune with LoRA
echo "🎯 Starting LoRA fine-tuning..."
python -m mlx_lm.lora \\
    --model ./mlx_models/mistral-7b-instruct \\
    --train \\
    --data ./data/training \\
    --batch-size 2 \\
    --lora-layers 16 \\
    --iters 100 \\
    --learning-rate 1e-5 \\
    --save-every 50 \\
    --adapter-path ./mlx_models/legal-mistral-lora

echo "✅ Training complete! Model saved to ./mlx_models/legal-mistral-lora"

# Test the fine-tuned model
echo "🧪 Testing fine-tuned model..."
python -m mlx_lm.generate \\
    --model ./mlx_models/mistral-7b-instruct \\
    --adapter-path ./mlx_models/legal-mistral-lora \\
    --prompt "What are the requirements for a probation violation bond hearing in Florida?" \\
    --max-tokens 200
'''
    
    script_path = Path("train_with_mlx.sh")
    with open(script_path, 'w') as f:
        f.write(script_content)
    script_path.chmod(0o755)
    
    print(f"✅ Created training script: {script_path}")
    
    print("\n📋 Training Setup Complete!")
    print("-" * 40)
    print("To start training, run:")
    print("  ./train_with_mlx.sh")
    print("\nOr manually:")
    print("  1. Install MLX: pip install mlx mlx-lm")
    print("  2. Run training: python -m mlx_lm.lora --model mistral --train --data ./data/training")
    
    return mlx_file

if __name__ == "__main__":
    prepare_mlx_training_data()