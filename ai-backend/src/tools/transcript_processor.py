import os
import json
import wave
import subprocess
from typing import Dict, Any, List, Optional, Tuple
from datetime import datetime, timedelta
import re
from pathlib import Path

# Audio processing libraries
try:
    import whisper
    WHISPER_AVAILABLE = True
except ImportError:
    WHISPER_AVAILABLE = False

try:
    import speech_recognition as sr
    SPEECH_RECOGNITION_AVAILABLE = True
except ImportError:
    SPEECH_RECOGNITION_AVAILABLE = False

try:
    from pydub import AudioSegment
    from pydub.silence import split_on_silence
    PYDUB_AVAILABLE = True
except ImportError:
    PYDUB_AVAILABLE = False

try:
    import webrtcvad
    VAD_AVAILABLE = True
except ImportError:
    VAD_AVAILABLE = False


class TranscriptProcessor:
    """
    Processes audio recordings for legal transcription.
    Handles court recordings, depositions, client interviews, etc.
    """
    
    def __init__(self):
        self.supported_formats = ['wav', 'mp3', 'mp4', 'mpeg', 'mpga', 'm4a', 'webm', 'flac']
        
        # Initialize Whisper model if available
        if WHISPER_AVAILABLE:
            # Use base model by default (balance between speed and accuracy)
            self.whisper_model = whisper.load_model("base")
        else:
            self.whisper_model = None
        
        # Legal terminology for better recognition
        self.legal_vocabulary = [
            "objection", "sustained", "overruled", "hearsay", "relevance",
            "motion", "counsel", "defendant", "plaintiff", "prosecution",
            "defense", "witness", "exhibit", "stipulate", "sidebar",
            "chambers", "recess", "contempt", "perjury", "testimony",
            "cross-examination", "direct examination", "redirect",
            "voir dire", "arraignment", "plea", "guilty", "not guilty",
            "no contest", "nolo contendere", "miranda", "probable cause"
        ]
        
        # Speaker identification patterns
        self.speaker_patterns = {
            'judge': r'(?:the court|judge|your honor|court):\s*',
            'prosecutor': r'(?:prosecutor|state|government|ada|asa|commonwealth):\s*',
            'defense': r'(?:defense|counsel|attorney|defender):\s*',
            'witness': r'(?:witness|deponent):\s*',
            'clerk': r'(?:clerk|bailiff):\s*',
            'defendant': r'(?:defendant|accused):\s*'
        }
    
    def transcribe_audio(self, audio_path: str, case_id: str, 
                        hearing_id: Optional[str] = None,
                        speaker_labels: Optional[Dict[str, str]] = None) -> Dict[str, Any]:
        """
        Main entry point for audio transcription.
        
        Args:
            audio_path: Path to audio file
            case_id: Associated case ID
            hearing_id: Optional hearing ID
            speaker_labels: Optional mapping of speaker IDs to names
            
        Returns:
            Transcription result with text, timestamps, and metadata
        """
        try:
            # Validate audio file
            if not os.path.exists(audio_path):
                return {
                    'success': False,
                    'error': f'Audio file not found: {audio_path}'
                }
            
            # Get file info
            file_info = self._get_audio_info(audio_path)
            if not file_info['success']:
                return file_info
            
            # Choose transcription method based on availability
            if WHISPER_AVAILABLE and self.whisper_model:
                result = self._transcribe_with_whisper(audio_path)
            elif SPEECH_RECOGNITION_AVAILABLE:
                result = self._transcribe_with_speech_recognition(audio_path)
            else:
                return {
                    'success': False,
                    'error': 'No transcription engine available. Install whisper or speech_recognition.'
                }
            
            if result['success']:
                # Post-process transcript
                result['transcript'] = self._post_process_transcript(result['transcript'])
                
                # Identify speakers
                result['speakers'] = self._identify_speakers(result['transcript'], speaker_labels)
                
                # Extract legal moments
                result['legal_moments'] = self._extract_legal_moments(result['transcript'])
                
                # Add metadata
                result['metadata'] = {
                    **file_info['metadata'],
                    'case_id': case_id,
                    'hearing_id': hearing_id,
                    'transcribed_at': datetime.now().isoformat(),
                    'transcription_engine': result.get('engine', 'unknown'),
                    'confidence': result.get('confidence', 0.0)
                }
                
                # Generate structured transcript
                result['structured_transcript'] = self._create_structured_transcript(
                    result['transcript'],
                    result.get('timestamps', []),
                    result['speakers']
                )
            
            return result
            
        except Exception as e:
            return {
                'success': False,
                'error': f'Transcription error: {str(e)}'
            }
    
    def _get_audio_info(self, audio_path: str) -> Dict[str, Any]:
        """Extract audio file metadata."""
        try:
            metadata = {
                'filename': os.path.basename(audio_path),
                'file_size': os.path.getsize(audio_path),
                'format': audio_path.split('.')[-1].lower()
            }
            
            # Check format support
            if metadata['format'] not in self.supported_formats:
                return {
                    'success': False,
                    'error': f'Unsupported audio format: {metadata["format"]}'
                }
            
            # Get duration using ffprobe if available
            try:
                cmd = [
                    'ffprobe', '-v', 'error', '-show_entries',
                    'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1',
                    audio_path
                ]
                duration = float(subprocess.check_output(cmd).decode().strip())
                metadata['duration'] = duration
                metadata['duration_formatted'] = str(timedelta(seconds=int(duration)))
            except:
                metadata['duration'] = None
            
            return {
                'success': True,
                'metadata': metadata
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': f'Audio info extraction error: {str(e)}'
            }
    
    def _transcribe_with_whisper(self, audio_path: str) -> Dict[str, Any]:
        """Transcribe using OpenAI Whisper."""
        try:
            # Transcribe with timestamps
            result = self.whisper_model.transcribe(
                audio_path,
                language='en',
                task='transcribe',
                verbose=False
            )
            
            # Extract segments with timestamps
            segments = []
            for segment in result.get('segments', []):
                segments.append({
                    'start': segment['start'],
                    'end': segment['end'],
                    'text': segment['text'].strip(),
                    'confidence': segment.get('confidence', 0.0)
                })
            
            # Calculate average confidence
            if segments:
                avg_confidence = sum(s.get('confidence', 0.5) for s in segments) / len(segments)
            else:
                avg_confidence = 0.0
            
            return {
                'success': True,
                'transcript': result['text'],
                'segments': segments,
                'timestamps': segments,
                'language': result.get('language', 'en'),
                'confidence': avg_confidence,
                'engine': 'whisper'
            }
            
        except Exception as e:
            return {
                'success': False,
                'error': f'Whisper transcription error: {str(e)}'
            }
    
    def _transcribe_with_speech_recognition(self, audio_path: str) -> Dict[str, Any]:
        """Fallback transcription using speech_recognition library."""
        try:
            recognizer = sr.Recognizer()
            
            # Convert to WAV if needed
            if not audio_path.endswith('.wav'):
                wav_path = self._convert_to_wav(audio_path)
                if not wav_path:
                    return {
                        'success': False,
                        'error': 'Failed to convert audio to WAV format'
                    }
            else:
                wav_path = audio_path
            
            # Read audio file
            with sr.AudioFile(wav_path) as source:
                audio = recognizer.record(source)
            
            # Try different recognition engines
            transcript = None
            engine = None
            
            # Try Google Speech Recognition (free)
            try:
                transcript = recognizer.recognize_google(audio)
                engine = 'google'
            except sr.UnknownValueError:
                pass
            except sr.RequestError as e:
                pass
            
            # Try other engines if available...
            
            if transcript:
                return {
                    'success': True,
                    'transcript': transcript,
                    'segments': [],  # Basic recognition doesn't provide segments
                    'timestamps': [],
                    'confidence': 0.5,  # Default confidence
                    'engine': engine
                }
            else:
                return {
                    'success': False,
                    'error': 'Speech recognition failed - audio unclear or no speech detected'
                }
                
        except Exception as e:
            return {
                'success': False,
                'error': f'Speech recognition error: {str(e)}'
            }
    
    def _convert_to_wav(self, audio_path: str) -> Optional[str]:
        """Convert audio to WAV format using ffmpeg."""
        try:
            wav_path = audio_path.rsplit('.', 1)[0] + '_converted.wav'
            cmd = [
                'ffmpeg', '-i', audio_path,
                '-acodec', 'pcm_s16le',
                '-ar', '16000',
                '-ac', '1',
                wav_path,
                '-y'
            ]
            subprocess.run(cmd, check=True, capture_output=True)
            return wav_path
        except:
            return None
    
    def _post_process_transcript(self, transcript: str) -> str:
        """Clean and format transcript text."""
        # Remove extra whitespace
        transcript = re.sub(r'\s+', ' ', transcript)
        
        # Fix common transcription errors in legal context
        corrections = {
            r'\bobjection your honor\b': 'Objection, Your Honor',
            r'\bsustained\b': 'Sustained.',
            r'\boverruled\b': 'Overruled.',
            r'\byour honor\b': 'Your Honor',
            r'\bthe court\b': 'The Court',
            r'\bcounsel\b': 'Counsel',
            r'\bdefendant\b': 'Defendant',
            r'\bplaintiff\b': 'Plaintiff',
            r'\bprosecution\b': 'Prosecution',
            r'\bdefense\b': 'Defense',
            r'\bexhibit\s+([a-z])\b': lambda m: f'Exhibit {m.group(1).upper()}',
            r'\bexhibit\s+(\d+)\b': r'Exhibit \1',
        }
        
        for pattern, replacement in corrections.items():
            transcript = re.sub(pattern, replacement, transcript, flags=re.IGNORECASE)
        
        # Add punctuation after common phrases
        transcript = re.sub(r'(Sustained|Overruled|Objection)(?![.,!?])', r'\1.', transcript)
        
        # Format speaker labels if present
        for role, pattern in self.speaker_patterns.items():
            transcript = re.sub(
                pattern,
                lambda m: f"\n{role.upper()}: ",
                transcript,
                flags=re.IGNORECASE
            )
        
        return transcript.strip()
    
    def _identify_speakers(self, transcript: str, 
                          speaker_labels: Optional[Dict[str, str]] = None) -> List[Dict[str, Any]]:
        """Identify and label speakers in the transcript."""
        speakers = []
        
        # Look for explicit speaker labels
        speaker_regex = r'^([A-Z\s]+):\s*'
        lines = transcript.split('\n')
        
        current_speaker = 'UNKNOWN'
        speaker_counts = {}
        
        for line in lines:
            match = re.match(speaker_regex, line)
            if match:
                speaker = match.group(1).strip()
                current_speaker = speaker
                
                if speaker not in speaker_counts:
                    speaker_counts[speaker] = 0
                speaker_counts[speaker] += 1
        
        # Create speaker list
        for speaker, count in speaker_counts.items():
            speaker_info = {
                'id': speaker.lower().replace(' ', '_'),
                'label': speaker,
                'role': self._identify_speaker_role(speaker),
                'line_count': count
            }
            
            # Apply custom labels if provided
            if speaker_labels and speaker_info['id'] in speaker_labels:
                speaker_info['name'] = speaker_labels[speaker_info['id']]
            
            speakers.append(speaker_info)
        
        return speakers
    
    def _identify_speaker_role(self, speaker_label: str) -> str:
        """Identify the role of a speaker based on their label."""
        label_lower = speaker_label.lower()
        
        if any(term in label_lower for term in ['judge', 'court', 'honor']):
            return 'judge'
        elif any(term in label_lower for term in ['prosecutor', 'state', 'ada', 'asa']):
            return 'prosecutor'
        elif any(term in label_lower for term in ['defense', 'counsel', 'attorney']):
            return 'defense_attorney'
        elif any(term in label_lower for term in ['witness', 'deponent']):
            return 'witness'
        elif any(term in label_lower for term in ['defendant', 'accused']):
            return 'defendant'
        elif any(term in label_lower for term in ['clerk', 'bailiff']):
            return 'court_staff'
        else:
            return 'other'
    
    def _extract_legal_moments(self, transcript: str) -> List[Dict[str, Any]]:
        """Extract important legal moments from the transcript."""
        moments = []
        
        # Patterns for legal moments
        moment_patterns = {
            'objection': {
                'pattern': r'(?i)(objection)[,.]?\s*([^.]+)?',
                'type': 'objection'
            },
            'ruling': {
                'pattern': r'(?i)(sustained|overruled)',
                'type': 'ruling'
            },
            'motion': {
                'pattern': r'(?i)motion\s+(to|for)\s+([^.]+)',
                'type': 'motion'
            },
            'exhibit': {
                'pattern': r'(?i)exhibit\s+([a-zA-Z0-9]+)\s+(?:is\s+)?(admitted|offered|marked)',
                'type': 'exhibit'
            },
            'plea': {
                'pattern': r'(?i)plea(?:d|ds)?\s+(guilty|not guilty|no contest|nolo contendere)',
                'type': 'plea'
            },
            'sidebar': {
                'pattern': r'(?i)(approach\s+the\s+bench|sidebar|bench\s+conference)',
                'type': 'sidebar'
            },
            'recess': {
                'pattern': r'(?i)(court\s+is\s+in\s+recess|take\s+a\s+recess|reconvene)',
                'type': 'recess'
            }
        }
        
        # Search for each pattern
        for moment_name, config in moment_patterns.items():
            for match in re.finditer(config['pattern'], transcript):
                moment = {
                    'type': config['type'],
                    'text': match.group(0),
                    'position': match.start(),
                    'context': transcript[max(0, match.start()-50):min(len(transcript), match.end()+50)]
                }
                
                # Extract additional info based on type
                if config['type'] == 'objection' and match.group(2):
                    moment['grounds'] = match.group(2).strip()
                elif config['type'] == 'motion' and match.group(2):
                    moment['motion_type'] = match.group(2).strip()
                elif config['type'] == 'exhibit' and match.group(1):
                    moment['exhibit_id'] = match.group(1)
                    moment['action'] = match.group(2)
                
                moments.append(moment)
        
        # Sort by position in transcript
        moments.sort(key=lambda x: x['position'])
        
        return moments
    
    def _create_structured_transcript(self, transcript: str, 
                                    timestamps: List[Dict], 
                                    speakers: List[Dict]) -> List[Dict[str, Any]]:
        """Create a structured version of the transcript with metadata."""
        structured = []
        
        # If we have timestamps from Whisper
        if timestamps:
            for segment in timestamps:
                entry = {
                    'start_time': segment['start'],
                    'end_time': segment['end'],
                    'duration': segment['end'] - segment['start'],
                    'text': segment['text'],
                    'speaker': 'UNKNOWN'  # Would need speaker diarization for this
                }
                
                # Try to identify speaker from text
                for role, pattern in self.speaker_patterns.items():
                    if re.match(pattern, segment['text'], re.IGNORECASE):
                        entry['speaker'] = role.upper()
                        break
                
                structured.append(entry)
        else:
            # Create line-based structure
            lines = transcript.split('\n')
            current_speaker = 'UNKNOWN'
            
            for i, line in enumerate(lines):
                if not line.strip():
                    continue
                
                # Check for speaker change
                speaker_match = re.match(r'^([A-Z\s]+):\s*(.+)$', line)
                if speaker_match:
                    current_speaker = speaker_match.group(1)
                    text = speaker_match.group(2)
                else:
                    text = line
                
                entry = {
                    'line_number': i + 1,
                    'speaker': current_speaker,
                    'text': text.strip()
                }
                
                structured.append(entry)
        
        return structured
    
    def create_hearing_summary(self, transcript_data: Dict[str, Any]) -> Dict[str, Any]:
        """Generate a summary of the hearing from the transcript."""
        summary = {
            'duration': transcript_data['metadata'].get('duration_formatted', 'Unknown'),
            'speakers': len(transcript_data.get('speakers', [])),
            'total_words': len(transcript_data.get('transcript', '').split()),
            'legal_moments': {}
        }
        
        # Count legal moments by type
        moments = transcript_data.get('legal_moments', [])
        for moment in moments:
            moment_type = moment['type']
            if moment_type not in summary['legal_moments']:
                summary['legal_moments'][moment_type] = 0
            summary['legal_moments'][moment_type] += 1
        
        # Extract key information
        summary['objections'] = summary['legal_moments'].get('objection', 0)
        summary['rulings'] = summary['legal_moments'].get('ruling', 0)
        summary['exhibits'] = summary['legal_moments'].get('exhibit', 0)
        summary['motions'] = summary['legal_moments'].get('motion', 0)
        
        # Speaker breakdown
        summary['speaker_breakdown'] = []
        for speaker in transcript_data.get('speakers', []):
            summary['speaker_breakdown'].append({
                'role': speaker['role'],
                'label': speaker['label'],
                'line_count': speaker['line_count']
            })
        
        return summary
    
    def export_transcript(self, transcript_data: Dict[str, Any], 
                         format: str = 'txt', 
                         output_path: Optional[str] = None) -> str:
        """Export transcript in various formats."""
        if format == 'txt':
            content = self._export_as_text(transcript_data)
        elif format == 'json':
            content = json.dumps(transcript_data, indent=2)
        elif format == 'html':
            content = self._export_as_html(transcript_data)
        else:
            raise ValueError(f"Unsupported export format: {format}")
        
        if output_path:
            with open(output_path, 'w', encoding='utf-8') as f:
                f.write(content)
            return output_path
        else:
            return content
    
    def _export_as_text(self, transcript_data: Dict[str, Any]) -> str:
        """Export transcript as formatted text."""
        lines = []
        
        # Header
        lines.append("=" * 80)
        lines.append("LEGAL TRANSCRIPT")
        lines.append("=" * 80)
        lines.append(f"Case ID: {transcript_data['metadata'].get('case_id', 'Unknown')}")
        lines.append(f"Date: {transcript_data['metadata'].get('transcribed_at', 'Unknown')}")
        lines.append(f"Duration: {transcript_data['metadata'].get('duration_formatted', 'Unknown')}")
        lines.append("=" * 80)
        lines.append("")
        
        # Structured transcript
        if transcript_data.get('structured_transcript'):
            for entry in transcript_data['structured_transcript']:
                if 'start_time' in entry:
                    timestamp = f"[{self._format_timestamp(entry['start_time'])}]"
                    lines.append(f"{timestamp} {entry['speaker']}: {entry['text']}")
                else:
                    lines.append(f"{entry['speaker']}: {entry['text']}")
        else:
            lines.append(transcript_data.get('transcript', ''))
        
        # Footer with summary
        lines.append("")
        lines.append("=" * 80)
        lines.append("SUMMARY")
        lines.append("=" * 80)
        
        summary = self.create_hearing_summary(transcript_data)
        lines.append(f"Total Words: {summary['total_words']}")
        lines.append(f"Speakers: {summary['speakers']}")
        lines.append(f"Objections: {summary['objections']}")
        lines.append(f"Rulings: {summary['rulings']}")
        lines.append(f"Exhibits: {summary['exhibits']}")
        lines.append(f"Motions: {summary['motions']}")
        
        return '\n'.join(lines)
    
    def _export_as_html(self, transcript_data: Dict[str, Any]) -> str:
        """Export transcript as HTML."""
        # Basic HTML template
        html = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <title>Legal Transcript - Case {transcript_data['metadata'].get('case_id', 'Unknown')}</title>
            <style>
                body {{ font-family: Arial, sans-serif; margin: 40px; }}
                .speaker {{ font-weight: bold; color: #2c3e50; }}
                .timestamp {{ color: #7f8c8d; font-size: 0.9em; }}
                .legal-moment {{ background-color: #fffacd; padding: 2px 5px; }}
                .metadata {{ background-color: #f8f9fa; padding: 15px; margin-bottom: 20px; }}
            </style>
        </head>
        <body>
            <h1>Legal Transcript</h1>
            <div class="metadata">
                <p><strong>Case ID:</strong> {transcript_data['metadata'].get('case_id', 'Unknown')}</p>
                <p><strong>Date:</strong> {transcript_data['metadata'].get('transcribed_at', 'Unknown')}</p>
                <p><strong>Duration:</strong> {transcript_data['metadata'].get('duration_formatted', 'Unknown')}</p>
            </div>
            <div class="transcript">
        """
        
        # Add transcript content
        if transcript_data.get('structured_transcript'):
            for entry in transcript_data['structured_transcript']:
                timestamp = ""
                if 'start_time' in entry:
                    timestamp = f'<span class="timestamp">[{self._format_timestamp(entry["start_time"])}]</span> '
                
                html += f'<p>{timestamp}<span class="speaker">{entry["speaker"]}:</span> {entry["text"]}</p>\n'
        else:
            html += f'<p>{transcript_data.get("transcript", "")}</p>'
        
        html += """
            </div>
        </body>
        </html>
        """
        
        return html
    
    def _format_timestamp(self, seconds: float) -> str:
        """Format seconds into HH:MM:SS."""
        hours = int(seconds // 3600)
        minutes = int((seconds % 3600) // 60)
        seconds = int(seconds % 60)
        
        if hours > 0:
            return f"{hours:02d}:{minutes:02d}:{seconds:02d}"
        else:
            return f"{minutes:02d}:{seconds:02d}"
    
    def is_available(self) -> bool:
        """Check if transcript processor is available."""
        return WHISPER_AVAILABLE or SPEECH_RECOGNITION_AVAILABLE