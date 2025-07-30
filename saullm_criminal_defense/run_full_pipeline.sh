#!/bin/bash
# Complete SaulLM Criminal Defense Training Pipeline
# Run the full training pipeline from data preparation to final model

set -e  # Exit on any error

echo "🏛️  SaulLM Criminal Defense Training Pipeline"
echo "=============================================="

# Configuration
CONFIG_FILE="./configs/training_config.yaml"
DATA_DIR="./data"
MODELS_DIR="./models"
EVAL_DIR="./evaluation_results"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_step() {
    echo -e "${BLUE}📋 Step $1: $2${NC}"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Check dependencies
print_step 1 "Checking Dependencies"
python -c "import torch; print(f'PyTorch: {torch.__version__}')"
python -c "import transformers; print(f'Transformers: {transformers.__version__}')"
python -c "import peft; print(f'PEFT: {peft.__version__}')"
python -c "import trl; print(f'TRL: {trl.__version__}')"
print_success "All dependencies installed"

# Create directories
mkdir -p $DATA_DIR $MODELS_DIR $EVAL_DIR
print_success "Created directories"

# Step 1: Data Preparation
print_step 2 "Preparing Criminal Defense Dataset"
python dataset_preparation.py \
    --output_dir $DATA_DIR \
    --test_size 0.2 \
    --val_size 0.1

if [ $? -eq 0 ]; then
    print_success "Dataset preparation completed"
else
    print_error "Dataset preparation failed"
    exit 1
fi

# Step 2: Supervised Fine-tuning
print_step 3 "Starting Supervised Fine-tuning (SFT)"
python train_saul_sft.py \
    --config $CONFIG_FILE

if [ $? -eq 0 ]; then
    print_success "SFT training completed"
else
    print_error "SFT training failed"
    exit 1
fi

# Step 3: Reward Model Training
print_step 4 "Training Reward Model"
python reward_model.py \
    --config $CONFIG_FILE

if [ $? -eq 0 ]; then
    print_success "Reward model training completed"
else
    print_error "Reward model training failed"
    exit 1
fi

# Step 4: RLHF Training
print_step 5 "Starting RLHF Training with PPO"
python rlhf_trainer.py \
    --config $CONFIG_FILE

if [ $? -eq 0 ]; then
    print_success "RLHF training completed"
else
    print_error "RLHF training failed"
    exit 1
fi

# Step 5: Evaluation
print_step 6 "Evaluating Final Model"
python evaluation/evaluate_outputs.py \
    --config $CONFIG_FILE \
    --dataset $DATA_DIR/criminal_defense_test.jsonl \
    --model_path $MODELS_DIR/saul_rlhf/final \
    --output_path $EVAL_DIR

if [ $? -eq 0 ]; then
    print_success "Evaluation completed"
else
    print_warning "Evaluation failed, but training pipeline completed"
fi

# Summary
echo ""
echo "🎉 Training Pipeline Complete!"
echo "==============================="
echo "📁 Models saved in: $MODELS_DIR"
echo "📊 Evaluation results: $EVAL_DIR"
echo ""
echo "📋 Model Checkpoints:"
echo "  - SFT Model: $MODELS_DIR/saul_criminal_sft/"
echo "  - Reward Model: $MODELS_DIR/saul_reward_model/"
echo "  - Final RLHF Model: $MODELS_DIR/saul_rlhf/final/"
echo ""
echo "📈 Next Steps:"
echo "  1. Review evaluation results in $EVAL_DIR/evaluation_report.txt"
echo "  2. Test the model with: python -c \"from transformers import pipeline; model = pipeline('text-generation', '$MODELS_DIR/saul_rlhf/final'); print(model('Draft a motion to suppress...'))\""
echo "  3. Deploy using your preferred inference framework"
echo ""
print_success "All done! 🚀"