#!/bin/bash
# Optimized Full Dataset Training for Legal Mistral
# 0 examples from all legal research documents

echo "🏛️ Legal Mistral Full Dataset Training"
echo "====================================="
echo "📊 Dataset: 0 examples"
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
        python -m mlx_lm.convert \
            --hf-repo mistralai/Mistral-7B-Instruct-v0.2 \
            -q \
            --mlx-path ./models/mistral-7b-instruct
    fi
    
    # Train with MLX
    echo "🚀 Starting MLX training..."
    echo "⏱️ Estimated time: 4-8 hours"
    
    python -m mlx_lm.lora \
        --model ./models/mistral-7b-instruct \
        --train \
        --data ./data/training/mistral_full_legal_mlx.jsonl \
        --batch-size 8 \
        --lora-layers 32 \
        --iters 2000 \
        --val-batches 50 \
        --learning-rate 1e-4 \
        --warmup 200 \
        --save-every 100 \
        --steps-per-report 25 \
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
    echo "   python -m mlx_lm.generate \\"
    echo "     --model ./models/mistral-7b-instruct \\"
    echo "     --adapter-path ./models/legal-mistral-full \\"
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
