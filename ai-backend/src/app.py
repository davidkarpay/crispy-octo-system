import os
from datetime import datetime
from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv

from tools.legal_research import LegalResearchTool
from tools.document_processor import DocumentProcessor
from tools.transcript_processor import TranscriptProcessor
from tools.case_analyzer import CaseAnalyzer
from chains.qa_chain import QAChain
from utils.database import db_session
from utils.vector_store import VectorStore
from routes.transcription import transcription_bp

load_dotenv()

app = Flask(__name__)
CORS(app)

# Register blueprints
app.register_blueprint(transcription_bp, url_prefix='/api')

# Initialize tools and chains
legal_research = LegalResearchTool()
doc_processor = DocumentProcessor()
transcript_processor = TranscriptProcessor()
case_analyzer = CaseAnalyzer()
qa_chain = QAChain()
vector_store = VectorStore()

@app.route('/health', methods=['GET'])
def health_check():
    """Comprehensive health check endpoint"""
    health_status = {
        'status': 'healthy',
        'timestamp': datetime.now().isoformat(),
        'services': {
            'vector_store': vector_store.is_healthy(),
            'legal_research': legal_research.is_available(),
            'document_processor': doc_processor.is_available(),
            'transcript_processor': transcript_processor.is_available(),
            'case_analyzer': case_analyzer.is_available()
        },
        'database': False,
        'ollama': False
    }
    
    # Check database connection
    try:
        from utils.database import engine
        with engine.connect() as conn:
            conn.execute('SELECT 1')
        health_status['database'] = True
    except:
        health_status['status'] = 'degraded'
    
    # Check Ollama connection
    try:
        import requests
        ollama_url = os.getenv('OLLAMA_BASE_URL', 'http://ollama:11434')
        response = requests.get(f'{ollama_url}/api/tags', timeout=5)
        if response.status_code == 200:
            health_status['ollama'] = True
    except:
        health_status['status'] = 'degraded'
    
    # Set overall status
    if not all(health_status['services'].values()):
        health_status['status'] = 'degraded'
    
    status_code = 200 if health_status['status'] == 'healthy' else 503
    return jsonify(health_status), status_code

@app.route('/qa', methods=['POST'])
def qa_endpoint():
    try:
        data = request.get_json()
        question = data.get('question')
        case_id = data.get('case_id')
        context = data.get('context', '')
        
        if not question:
            return jsonify({'error': 'Question is required'}), 400
        
        # Get relevant context from vector store
        relevant_docs = vector_store.similarity_search(
            query=question,
            case_id=case_id,
            k=5
        )
        
        # Generate answer using QA chain
        response = qa_chain.run(
            question=question,
            context=context,
            relevant_documents=relevant_docs,
            case_id=case_id
        )
        
        return jsonify({
            'answer': response['answer'],
            'sources': response['sources'],
            'confidence': response.get('confidence', 0.8),
            'context_used': len(relevant_docs)
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/legal-research', methods=['POST'])
def legal_research_endpoint():
    try:
        data = request.get_json()
        query = data.get('query')
        jurisdiction = data.get('jurisdiction', 'FL')
        search_type = data.get('type', 'statutes')
        
        if not query:
            return jsonify({'error': 'Query is required'}), 400
        
        results = legal_research.search(
            query=query,
            jurisdiction=jurisdiction,
            search_type=search_type
        )
        
        return jsonify({
            'results': results,
            'query': query,
            'jurisdiction': jurisdiction,
            'type': search_type
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/document/process', methods=['POST'])
def process_document():
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No file provided'}), 400
        
        file = request.files['file']
        case_id = request.form.get('case_id')
        doc_type = request.form.get('type', 'general')
        
        if not case_id:
            return jsonify({'error': 'Case ID is required'}), 400
        
        # Process document
        result = doc_processor.process_file(
            file=file,
            case_id=case_id,
            doc_type=doc_type
        )
        
        # Store in vector database
        if result['success']:
            vector_store.add_document(
                text=result['content'],
                metadata={
                    'case_id': case_id,
                    'doc_type': doc_type,
                    'filename': file.filename,
                    'source': 'uploaded_document'
                }
            )
        
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/transcript/process', methods=['POST'])
def process_transcript():
    try:
        data = request.get_json()
        audio_path = data.get('audio_path')
        case_id = data.get('case_id')
        hearing_id = data.get('hearing_id')
        
        if not audio_path or not case_id:
            return jsonify({'error': 'Audio path and case ID are required'}), 400
        
        # Process transcript
        result = transcript_processor.transcribe_audio(
            audio_path=audio_path,
            case_id=case_id,
            hearing_id=hearing_id
        )
        
        # Store transcript in vector database
        if result['success']:
            vector_store.add_document(
                text=result['transcript'],
                metadata={
                    'case_id': case_id,
                    'hearing_id': hearing_id,
                    'doc_type': 'transcript',
                    'speakers': result.get('speakers', []),
                    'source': 'audio_transcript'
                }
            )
        
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/case/analyze', methods=['POST'])
def analyze_case():
    try:
        data = request.get_json()
        case_id = data.get('case_id')
        analysis_type = data.get('type', 'overview')
        
        if not case_id:
            return jsonify({'error': 'Case ID is required'}), 400
        
        # Get case documents from vector store
        case_docs = vector_store.get_case_documents(case_id)
        
        # Perform analysis
        analysis = case_analyzer.analyze(
            case_documents=case_docs,
            analysis_type=analysis_type,
            case_id=case_id
        )
        
        return jsonify(analysis)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/motion/generate', methods=['POST'])
def generate_motion():
    try:
        data = request.get_json()
        motion_type = data.get('type')
        case_id = data.get('case_id')
        arguments = data.get('arguments', [])
        template_id = data.get('template_id')
        
        if not motion_type or not case_id:
            return jsonify({'error': 'Motion type and case ID are required'}), 400
        
        # Get relevant case context
        case_context = vector_store.get_case_documents(case_id)
        
        # Generate motion
        motion = case_analyzer.generate_motion(
            motion_type=motion_type,
            case_context=case_context,
            arguments=arguments,
            template_id=template_id
        )
        
        return jsonify({
            'motion': motion,
            'type': motion_type,
            'case_id': case_id
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/embeddings/status', methods=['GET'])
def embeddings_status():
    try:
        stats = vector_store.get_stats()
        return jsonify(stats)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/embeddings/rebuild', methods=['POST'])
def rebuild_embeddings():
    try:
        case_id = request.get_json().get('case_id')
        
        if case_id:
            result = vector_store.rebuild_case_embeddings(case_id)
        else:
            result = vector_store.rebuild_all_embeddings()
        
        return jsonify(result)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.teardown_appcontext
def shutdown_session(exception=None):
    db_session.remove()

if __name__ == '__main__':
    app.run(
        host='0.0.0.0',
        port=int(os.environ.get('PORT', 5000)),
        debug=os.environ.get('FLASK_ENV') == 'development'
    )