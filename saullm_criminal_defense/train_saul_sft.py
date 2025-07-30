#!/usr/bin/env python3
"""
Supervised Fine-tuning (SFT) Training Script for SaulLM Criminal Defense
Fine-tunes SaulLM-7B-Instruct on criminal defense legal data using LoRA.
"""

import os
import yaml
import torch
import wandb
from pathlib import Path
from dataclasses import dataclass, field
from typing import Optional, Dict, Any
import jsonlines
from datasets import Dataset
from transformers import (
    AutoTokenizer,
    AutoModelForCausalLM,
    TrainingArguments,
    Trainer,
    DataCollatorForLanguageModeling,
    BitsAndBytesConfig
)
from peft import (
    LoraConfig,
    get_peft_model,
    prepare_model_for_kbit_training,
    TaskType
)
import argparse
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@dataclass 
class ModelArguments:
    model_name_or_path: str = field(default="Equall/Saul-Instruct-v1")
    trust_remote_code: bool = field(default=True)
    torch_dtype: str = field(default="bfloat16")
    model_max_length: int = field(default=4096)

@dataclass
class DataArguments:
    train_file: str = field(default="./data/criminal_defense_train.jsonl")
    validation_file: str = field(default="./data/criminal_defense_val.jsonl")
    max_samples: Optional[int] = field(default=None)

@dataclass
class LoRAArguments:
    use_lora: bool = field(default=True)
    lora_r: int = field(default=16)
    lora_alpha: int = field(default=32)
    lora_dropout: float = field(default=0.05)
    lora_target_modules: str = field(default="q_proj,v_proj,k_proj,o_proj,gate_proj,up_proj,down_proj")
    lora_bias: str = field(default="none")

class CriminalDefenseSFTTrainer:
    """SFT Trainer for Criminal Defense Legal Model"""
    
    def __init__(self, config_path: str):
        with open(config_path, 'r') as f:
            self.config = yaml.safe_load(f)
        
        self.model_config = self.config['model']
        self.training_config = self.config['training']['sft']
        self.lora_config = self.config['lora']
        self.data_config = self.config['data']
        
    def load_and_prepare_data(self) -> tuple[Dataset, Dataset]:
        """Load and prepare training datasets"""
        
        def load_jsonl(file_path: str) -> list:
            data = []
            with jsonlines.open(file_path, 'r') as reader:
                for item in reader:
                    data.append(item)
            return data
        
        # Load data
        train_data = load_jsonl(self.data_config['train_file'])
        val_data = load_jsonl(self.data_config['validation_file'])
        
        if self.data_config.get('max_samples'):
            train_data = train_data[:self.data_config['max_samples']]
            val_data = val_data[:min(len(val_data), self.data_config['max_samples'] // 4)]
        
        logger.info(f"Loaded {len(train_data)} training samples, {len(val_data)} validation samples")
        
        # Convert to HuggingFace Dataset
        train_dataset = Dataset.from_list(train_data)
        val_dataset = Dataset.from_list(val_data)
        
        return train_dataset, val_dataset
    
    def format_prompt(self, sample: Dict[str, Any]) -> str:
        """Format legal prompt for training"""
        
        # Criminal defense specific prompt template
        system_prompt = \"\"\"You are SaulLM, a specialized legal AI assistant for criminal defense attorneys. You provide accurate, well-researched legal analysis and draft documents for criminal defense cases in US courts. Always cite relevant case law and statutes when applicable.\"\"\"\n        \n        user_prompt = sample['prompt']\n        assistant_response = sample['response']\n        \n        # Format as instruction-following conversation\n        formatted_text = f\"\"\"<s>[INST] <<SYS>>\n{system_prompt}\n<</SYS>>\n\n{user_prompt} [/INST] {assistant_response}</s>\"\"\"\n        \n        return formatted_text\n    \n    def preprocess_function(self, examples: Dict[str, list], tokenizer) -> Dict[str, list]:\n        \"\"\"Preprocess examples for training\"\"\"\n        \n        # Format prompts\n        formatted_texts = [self.format_prompt({\n            'prompt': prompt,\n            'response': response\n        }) for prompt, response in zip(examples['prompt'], examples['response'])]\n        \n        # Tokenize\n        tokenized = tokenizer(\n            formatted_texts,\n            truncation=True,\n            padding=False,\n            max_length=self.model_config['model_max_length'],\n            return_tensors=None\n        )\n        \n        # Set labels (for causal LM, labels = input_ids)\n        tokenized['labels'] = tokenized['input_ids'].copy()\n        \n        return tokenized\n    \n    def setup_model_and_tokenizer(self) -> tuple:\n        \"\"\"Setup model and tokenizer with LoRA configuration\"\"\"\n        \n        # Load tokenizer\n        tokenizer = AutoTokenizer.from_pretrained(\n            self.model_config['base_model'],\n            trust_remote_code=self.model_config.get('trust_remote_code', True)\n        )\n        \n        # Add padding token if not present\n        if tokenizer.pad_token is None:\n            tokenizer.pad_token = tokenizer.eos_token\n            tokenizer.pad_token_id = tokenizer.eos_token_id\n        \n        # Setup quantization for memory efficiency\n        bnb_config = BitsAndBytesConfig(\n            load_in_4bit=True,\n            bnb_4bit_quant_type=\"nf4\",\n            bnb_4bit_compute_dtype=torch.bfloat16,\n            bnb_4bit_use_double_quant=True\n        )\n        \n        # Load model\n        model = AutoModelForCausalLM.from_pretrained(\n            self.model_config['base_model'],\n            quantization_config=bnb_config,\n            torch_dtype=getattr(torch, self.model_config.get('torch_dtype', 'bfloat16')),\n            trust_remote_code=self.model_config.get('trust_remote_code', True),\n            device_map=\"auto\"\n        )\n        \n        # Prepare model for training\n        model = prepare_model_for_kbit_training(model)\n        \n        # Setup LoRA\n        if self.lora_config:\n            lora_config = LoraConfig(\n                r=self.lora_config['r'],\n                lora_alpha=self.lora_config['lora_alpha'],\n                target_modules=self.lora_config['target_modules'],\n                lora_dropout=self.lora_config['lora_dropout'],\n                bias=self.lora_config['bias'],\n                task_type=TaskType.CAUSAL_LM\n            )\n            \n            model = get_peft_model(model, lora_config)\n            model.print_trainable_parameters()\n        \n        return model, tokenizer\n    \n    def train(self):\n        \"\"\"Execute SFT training\"\"\"\n        \n        logger.info(\"Starting SaulLM Criminal Defense SFT Training\")\n        \n        # Initialize wandb\n        if self.training_config.get('report_to') == 'wandb':\n            wandb.init(\n                project=self.config.get('logging', {}).get('wandb_project', 'saul_criminal_defense'),\n                name=self.training_config.get('run_name', 'saul_sft'),\n                config=self.config\n            )\n        \n        # Load data\n        train_dataset, val_dataset = self.load_and_prepare_data()\n        \n        # Setup model and tokenizer\n        model, tokenizer = self.setup_model_and_tokenizer()\n        \n        # Preprocess datasets\n        train_dataset = train_dataset.map(\n            lambda examples: self.preprocess_function(examples, tokenizer),\n            batched=True,\n            remove_columns=train_dataset.column_names\n        )\n        \n        val_dataset = val_dataset.map(\n            lambda examples: self.preprocess_function(examples, tokenizer),\n            batched=True,\n            remove_columns=val_dataset.column_names\n        )\n        \n        # Data collator\n        data_collator = DataCollatorForLanguageModeling(\n            tokenizer=tokenizer,\n            mlm=False,  # Causal LM, not masked LM\n            pad_to_multiple_of=8\n        )\n        \n        # Training arguments\n        training_args = TrainingArguments(\n            output_dir=self.training_config['output_dir'],\n            num_train_epochs=self.training_config['num_train_epochs'],\n            per_device_train_batch_size=self.training_config['per_device_train_batch_size'],\n            per_device_eval_batch_size=self.training_config['per_device_eval_batch_size'],\n            gradient_accumulation_steps=self.training_config['gradient_accumulation_steps'],\n            learning_rate=self.training_config['learning_rate'],\n            weight_decay=self.training_config['weight_decay'],\n            warmup_ratio=self.training_config['warmup_ratio'],\n            lr_scheduler_type=self.training_config['lr_scheduler_type'],\n            logging_steps=self.training_config['logging_steps'],\n            eval_steps=self.training_config['eval_steps'],\n            save_steps=self.training_config['save_steps'],\n            save_total_limit=self.training_config['save_total_limit'],\n            evaluation_strategy=\"steps\",\n            save_strategy=\"steps\",\n            load_best_model_at_end=self.training_config['load_best_model_at_end'],\n            metric_for_best_model=self.training_config['metric_for_best_model'],\n            greater_is_better=self.training_config['greater_is_better'],\n            report_to=self.training_config.get('report_to', []),\n            remove_unused_columns=False,\n            dataloader_pin_memory=False,\n            bf16=True,\n            gradient_checkpointing=True\n        )\n        \n        # Initialize trainer\n        trainer = Trainer(\n            model=model,\n            args=training_args,\n            train_dataset=train_dataset,\n            eval_dataset=val_dataset,\n            data_collator=data_collator,\n            tokenizer=tokenizer\n        )\n        \n        # Train\n        logger.info(\"Starting training...\")\n        trainer.train()\n        \n        # Save final model\n        trainer.save_model()\n        tokenizer.save_pretrained(self.training_config['output_dir'])\n        \n        logger.info(f\"Training completed. Model saved to {self.training_config['output_dir']}\")\n        \n        return trainer\n\ndef main():\n    parser = argparse.ArgumentParser(description=\"SaulLM Criminal Defense SFT Training\")\n    parser.add_argument(\"--config\", type=str, default=\"./configs/training_config.yaml\",\n                       help=\"Path to training configuration file\")\n    parser.add_argument(\"--output_dir\", type=str, default=None,\n                       help=\"Override output directory\")\n    \n    args = parser.parse_args()\n    \n    # Initialize trainer\n    trainer = CriminalDefenseSFTTrainer(args.config)\n    \n    # Override output dir if specified\n    if args.output_dir:\n        trainer.training_config['output_dir'] = args.output_dir\n    \n    # Run training\n    trainer.train()\n\nif __name__ == \"__main__\":\n    main()