#!/bin/bash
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
    python -m mlx_lm.convert \
        --hf-repo mistralai/Mistral-7B-Instruct-v0.2 \
        -q \
        --mlx-path ./mlx_models/mistral-7b-instruct
fi

# Fine-tune with LoRA
echo "🎯 Starting LoRA fine-tuning..."
python -m mlx_lm.lora \
    --model ./mlx_models/mistral-7b-instruct \
    --train \
    --data ./data/training \
    --batch-size 2 \
    --lora-layers 16 \
    --iters 100 \
    --learning-rate 1e-5 \
    --save-every 50 \
    --adapter-path ./mlx_models/legal-mistral-lora

echo "✅ Training complete! Model saved to ./mlx_models/legal-mistral-lora"

# Test the fine-tuned model
echo "🧪 Testing fine-tuned model..."
python -m mlx_lm.generate \
    --model ./mlx_models/mistral-7b-instruct \
    --adapter-path ./mlx_models/legal-mistral-lora \
    --prompt "What are the requirements for a probation violation bond hearing in Florida?" \
    --max-tokens 200
