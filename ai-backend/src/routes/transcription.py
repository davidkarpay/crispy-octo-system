from flask import Blueprint, request, jsonify
from werkzeug.utils import secure_filename
import os
import tempfile
import json
from typing import Dict, Any, Optional
import logging

from ..tools.transcript_processor import TranscriptProcessor
from ..utils.security import require_auth, validate_input

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

transcription_bp = Blueprint('transcription', __name__)
transcript_processor = TranscriptProcessor()

# Allowed file extensions
ALLOWED_EXTENSIONS = {'wav', 'mp3', 'mp4', 'mpeg', 'mpga', 'm4a', 'webm', 'flac', 'ogg'}

def allowed_file(filename):
    """Check if file extension is allowed."""
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@transcription_bp.route('/transcribe', methods=['POST'])
@require_auth
@validate_input(['case_id'])
def transcribe_audio():
    """
    Transcribe uploaded audio file.
    
    Expected form data:
    - audio: Audio file
    - case_id: Case ID string
    - hearing_id: Optional hearing ID
    - speaker_labels: JSON string of speaker labels
    - enable_speaker_diarization: Boolean string
    """
    try:
        # Check if audio file is present
        if 'audio' not in request.files:
            return jsonify({
                'success': False,
                'error': 'No audio file provided'
            }), 400
        
        audio_file = request.files['audio']
        if audio_file.filename == '':
            return jsonify({
                'success': False,
                'error': 'No audio file selected'
            }), 400
        
        if not allowed_file(audio_file.filename):
            return jsonify({
                'success': False,
                'error': f'Unsupported file type. Allowed: {", ".join(ALLOWED_EXTENSIONS)}'
            }), 400
        
        # Get form parameters
        case_id = request.form.get('case_id')
        hearing_id = request.form.get('hearing_id')
        speaker_labels_str = request.form.get('speaker_labels', '{}')
        enable_diarization = request.form.get('enable_speaker_diarization', 'true').lower() == 'true'
        
        # Parse speaker labels
        try:
            speaker_labels = json.loads(speaker_labels_str)
        except json.JSONDecodeError:
            speaker_labels = {}
        
        # Save uploaded file temporarily
        filename = secure_filename(audio_file.filename)
        temp_dir = tempfile.mkdtemp()
        temp_filepath = os.path.join(temp_dir, filename)
        audio_file.save(temp_filepath)
        
        try:
            logger.info(f"Starting transcription for case {case_id}, file: {filename}")
            
            # Process the audio file
            result = transcript_processor.transcribe_audio(
                audio_path=temp_filepath,
                case_id=case_id,
                hearing_id=hearing_id,
                speaker_labels=speaker_labels
            )
            
            if result['success']:
                logger.info(f"Transcription completed successfully for case {case_id}")
                
                # Add processing metadata
                result['processing_info'] = {
                    'filename': filename,
                    'file_size': os.path.getsize(temp_filepath),
                    'enable_diarization': enable_diarization,
                    'speaker_labels_provided': len(speaker_labels) > 0
                }
                
                return jsonify(result), 200
            else:
                logger.error(f"Transcription failed for case {case_id}: {result.get('error')}")
                return jsonify(result), 500
                
        finally:
            # Clean up temporary file
            try:
                os.remove(temp_filepath)
                os.rmdir(temp_dir)
            except OSError:
                pass
    
    except Exception as e:
        logger.error(f"Transcription endpoint error: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Server error: {str(e)}'
        }), 500

@transcription_bp.route('/summarize', methods=['POST'])
@require_auth
@validate_input(['text', 'case_id'])
def summarize_transcript():
    """
    Generate summary of transcript text.
    
    Expected JSON:
    - text: Transcript text to summarize
    - case_id: Case ID
    - transcript_id: Optional transcript ID
    - type: Type of content (default: 'court_hearing')
    """
    try:
        data = request.get_json()
        
        text = data.get('text', '').strip()
        case_id = data.get('case_id')
        transcript_id = data.get('transcript_id')
        content_type = data.get('type', 'court_hearing')
        
        if not text:
            return jsonify({
                'success': False,
                'error': 'No text provided for summarization'
            }), 400
        
        if len(text) < 100:
            return jsonify({
                'success': False,
                'error': 'Text too short for meaningful summarization'
            }), 400
        
        logger.info(f"Generating summary for case {case_id}, transcript {transcript_id}")
        
        # Generate summary using AI
        summary_result = _generate_ai_summary(text, content_type)
        
        if summary_result['success']:
            logger.info(f"Summary generated successfully for case {case_id}")
            return jsonify({
                'success': True,
                'summary': summary_result['summary'],
                'key_points': summary_result.get('key_points', []),
                'metadata': {
                    'case_id': case_id,
                    'transcript_id': transcript_id,
                    'content_type': content_type,
                    'text_length': len(text),
                    'summary_length': len(summary_result['summary'])
                }
            }), 200
        else:
            logger.error(f"Summary generation failed: {summary_result.get('error')}")
            return jsonify(summary_result), 500
    
    except Exception as e:
        logger.error(f"Summary endpoint error: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Server error: {str(e)}'
        }), 500

@transcription_bp.route('/speaker-analysis', methods=['POST'])
@require_auth
@validate_input(['transcript_id'])
def analyze_speakers():
    """
    Analyze speaker patterns in transcript.
    
    Expected JSON:
    - transcript_id: Transcript ID
    - text: Optional transcript text (if not in database)
    """
    try:
        data = request.get_json()
        transcript_id = data.get('transcript_id')
        text = data.get('text', '')
        
        logger.info(f"Analyzing speakers for transcript {transcript_id}")
        
        # If no text provided, we'd need to fetch from database
        # For now, analyze provided text
        if not text:
            return jsonify({
                'success': False,
                'error': 'No transcript text provided for analysis'
            }), 400
        
        # Analyze speakers using transcript processor
        speakers = transcript_processor._identify_speakers(text)
        
        # Calculate speaking statistics
        speaking_stats = []
        total_lines = len(text.split('\n'))
        
        for speaker in speakers:
            speaking_stats.append({
                'speaker_id': speaker['id'],
                'speaker_label': speaker['label'],
                'role': speaker['role'],
                'line_count': speaker['line_count'],
                'percentage': (speaker['line_count'] / total_lines * 100) if total_lines > 0 else 0
            })
        
        # Sort by line count descending
        speaking_stats.sort(key=lambda x: x['line_count'], reverse=True)
        
        return jsonify({
            'success': True,
            'speakers': speaking_stats,
            'total_speakers': len(speakers),
            'total_lines': total_lines
        }), 200
    
    except Exception as e:
        logger.error(f"Speaker analysis error: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Server error: {str(e)}'
        }), 500

@transcription_bp.route('/legal-moments', methods=['POST'])
@require_auth
@validate_input(['text'])
def extract_legal_moments():
    """
    Extract legal moments from transcript text.
    
    Expected JSON:
    - text: Transcript text
    - case_id: Optional case ID
    """
    try:
        data = request.get_json()
        text = data.get('text', '').strip()
        case_id = data.get('case_id')
        
        if not text:
            return jsonify({
                'success': False,
                'error': 'No text provided'
            }), 400
        
        logger.info(f"Extracting legal moments from text (case: {case_id})")
        
        # Extract legal moments using transcript processor
        legal_moments = transcript_processor._extract_legal_moments(text)
        
        # Group by type for summary
        moment_summary = {}
        for moment in legal_moments:
            moment_type = moment['type']
            if moment_type not in moment_summary:
                moment_summary[moment_type] = 0
            moment_summary[moment_type] += 1
        
        return jsonify({
            'success': True,
            'legal_moments': legal_moments,
            'summary': moment_summary,
            'total_moments': len(legal_moments)
        }), 200
    
    except Exception as e:
        logger.error(f"Legal moments extraction error: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Server error: {str(e)}'
        }), 500

@transcription_bp.route('/export', methods=['POST'])
@require_auth
@validate_input(['transcript_data', 'format'])
def export_transcript():
    """
    Export transcript in various formats.
    
    Expected JSON:
    - transcript_data: Full transcript data object
    - format: Export format ('txt', 'json', 'html')
    - filename: Optional custom filename
    """
    try:
        data = request.get_json()
        transcript_data = data.get('transcript_data')
        export_format = data.get('format', 'txt')
        filename = data.get('filename')
        
        if not transcript_data:
            return jsonify({
                'success': False,
                'error': 'No transcript data provided'
            }), 400
        
        if export_format not in ['txt', 'json', 'html']:
            return jsonify({
                'success': False,
                'error': 'Unsupported export format. Use: txt, json, html'
            }), 400
        
        logger.info(f"Exporting transcript in {export_format} format")
        
        # Export using transcript processor
        exported_content = transcript_processor.export_transcript(
            transcript_data=transcript_data,
            format=export_format
        )
        
        # Determine filename if not provided
        if not filename:
            case_id = transcript_data.get('metadata', {}).get('case_id', 'unknown')
            timestamp = transcript_data.get('metadata', {}).get('transcribed_at', 'unknown')[:10]
            filename = f"transcript-{case_id}-{timestamp}.{export_format}"
        
        return jsonify({
            'success': True,
            'content': exported_content,
            'filename': filename,
            'format': export_format,
            'size': len(exported_content)
        }), 200
    
    except Exception as e:
        logger.error(f"Export error: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Server error: {str(e)}'
        }), 500

@transcription_bp.route('/status', methods=['GET'])
def transcription_status():
    """Check transcription service status."""
    try:
        # Check if transcript processor is available
        is_available = transcript_processor.is_available()
        
        return jsonify({
            'success': True,
            'service': 'transcription',
            'status': 'available' if is_available else 'unavailable',
            'whisper_available': transcript_processor.whisper_model is not None,
            'speech_recognition_available': hasattr(transcript_processor, '_transcribe_with_speech_recognition'),
            'supported_formats': transcript_processor.supported_formats
        }), 200
    
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

def _generate_ai_summary(text: str, content_type: str = 'court_hearing') -> Dict[str, Any]:
    """
    Generate AI summary of transcript text.
    This is a placeholder - in production you'd use a proper LLM.
    """
    try:
        # For demo purposes, create a simple extractive summary
        # In production, this would use a proper language model
        
        sentences = text.split('. ')
        if len(sentences) < 3:
            return {
                'success': False,
                'error': 'Text too short for summarization'
            }
        
        # Simple heuristic: take first, middle, and last sentences
        summary_sentences = []
        if len(sentences) > 0:
            summary_sentences.append(sentences[0])
        if len(sentences) > 2:
            middle_idx = len(sentences) // 2
            summary_sentences.append(sentences[middle_idx])
        if len(sentences) > 1:
            summary_sentences.append(sentences[-1])
        
        summary = '. '.join(summary_sentences) + '.'
        
        # Extract key points (simple keyword-based)
        key_points = []
        keywords = ['objection', 'sustained', 'overruled', 'exhibit', 'motion', 'guilty', 'not guilty']
        
        for keyword in keywords:
            if keyword.lower() in text.lower():
                key_points.append(f"Contains {keyword}")
        
        return {
            'success': True,
            'summary': summary,
            'key_points': key_points[:5]  # Limit to 5 key points
        }
    
    except Exception as e:
        return {
            'success': False,
            'error': f'Summary generation error: {str(e)}'
        }