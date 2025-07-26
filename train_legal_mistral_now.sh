#!/bin/bash
# Simple Legal Mistral Training - One Command
echo "🏛️ Training Legal Mistral on 56 examples"

# Install MLX
pip install -q mlx mlx-lm

# Train directly (MLX auto-downloads base model)
python -m mlx_lm.lora \
    --model mistralai/Mistral-7B-Instruct-v0.2 \
    --train \
    --data ./data/training/legal_mistral_comprehensive.jsonl \
    --batch-size 4 \
    --lora-layers 16 \
    --iters 500 \
    --learning-rate 1e-4 \
    --adapter-path ./legal-mistral-trained

echo "✅ Training complete! Model: ./legal-mistral-trained"

# Test the model
echo "🧪 Testing trained model..."
python -m mlx_lm.generate \
    --model mistralai/Mistral-7B-Instruct-v0.2 \
    --adapter-path ./legal-mistral-trained \
    --prompt "What are the requirements for a probation violation bond hearing in Florida?" \
    --max-tokens 200

echo "🎯 To use with Ollama:"
echo "1. Create Modelfile:"
echo "   echo 'FROM ./legal-mistral-trained' > Modelfile"
echo "   echo 'SYSTEM You are a Florida legal AI assistant.' >> Modelfile"
echo "2. Create Ollama model:"
echo "   ollama create legal-mistral -f Modelfile"
echo "3. Run:"
echo "   ollama run legal-mistral"
