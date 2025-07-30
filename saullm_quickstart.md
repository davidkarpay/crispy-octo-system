# SaulLM Quick Start Guide

## How I Tested SaulLM

Here's the exact Python code I used to test the model:

```python
import requests

response = requests.post(
    'http://localhost:11434/api/generate', 
    json={
        'model': 'initium/law_model',
        'prompt': 'What is the difference between common law and civil law systems?',
        'stream': False
    }
)

print(response.json()['response'])
```

## How to Try It Yourself

### Method 1: Command Line (Easiest)

```bash
# Make sure Ollama is running
ollama serve

# In another terminal, chat with SaulLM
ollama run initium/law_model

# Then type your legal questions!
```

### Method 2: Use the Demo Script

```bash
# Navigate to the project directory
cd /Users/davidkarpay/1054377/2d_Chair/crispy-octo-system

# Run the interactive demo
python3 saullm_demo.py
```

### Method 3: Use curl (Quick API Test)

```bash
# Basic query
curl http://localhost:11434/api/generate -d '{
  "model": "initium/law_model",
  "prompt": "What are the elements of a valid contract?",
  "stream": false
}'

# More complex query with parameters
curl http://localhost:11434/api/generate -d '{
  "model": "initium/law_model",
  "prompt": "Analyze this clause: The party of the first part shall indemnify...",
  "stream": false,
  "options": {
    "temperature": 0.7,
    "num_ctx": 32768
  }
}'
```

### Method 4: Python Script

```python
import requests
import json

def ask_saullm(question):
    response = requests.post(
        'http://localhost:11434/api/generate',
        json={
            'model': 'initium/law_model',
            'prompt': question,
            'stream': False,
            'options': {
                'temperature': 0.7,
                'num_ctx': 32768  # Full context window
            }
        }
    )
    return response.json()['response']

# Example usage
print(ask_saullm("What is attorney-client privilege?"))
```

## Example Legal Queries to Try

1. **Contract Law**
   - "What makes a contract legally binding?"
   - "Explain the concept of breach of contract and remedies"

2. **Corporate Law**
   - "What are the fiduciary duties of corporate directors?"
   - "Explain the business judgment rule"

3. **Legal Procedures**
   - "What is the difference between arbitration and mediation?"
   - "Explain the stages of a civil lawsuit"

4. **Compliance**
   - "What are the key requirements for CCPA compliance?"
   - "Explain HIPAA privacy rules for healthcare providers"

5. **Legal Analysis**
   - "Analyze this non-compete clause: [insert clause]"
   - "Review this indemnification provision: [insert provision]"

## API Parameters

- **model**: `"initium/law_model"` (required)
- **prompt**: Your legal question or text (required)
- **stream**: `false` for complete response, `true` for streaming
- **options**:
  - `temperature`: 0.0-1.0 (creativity level, 0.7 recommended)
  - `num_ctx`: Context window size (up to 32768)
  - `top_k`: Number of tokens to consider (default 40)
  - `top_p`: Cumulative probability for token selection

## Tips for Best Results

1. **Be Specific**: Instead of "tell me about contracts", ask "what are the essential elements of a valid contract under common law?"

2. **Provide Context**: When analyzing text, include the full clause or section

3. **Use Legal Terminology**: The model understands legal jargon and technical terms

4. **Follow-up Questions**: Build on previous responses for deeper analysis

## Troubleshooting

If you get connection errors:
```bash
# Check if Ollama is running
ps aux | grep ollama

# Start Ollama if needed
ollama serve

# Verify the model is installed
ollama list
```

## Full Legal Assistant

For a complete legal AI assistant with contract analysis, memo drafting, and more:
```bash
python3 legal_assistant.py
```