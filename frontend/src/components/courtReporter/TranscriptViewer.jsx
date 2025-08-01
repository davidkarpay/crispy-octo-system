import { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import api from '../../services/api';

const TranscriptViewer = ({ transcript, onBack }) => {
  const [transcriptData, setTranscriptData] = useState(null);
  const [annotations, setAnnotations] = useState([]);
  const [speakingStats, setSpeakingStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [aiProcessing, setAiProcessing] = useState(false);
  const [selectedText, setSelectedText] = useState('');
  const [showAnnotationModal, setShowAnnotationModal] = useState(false);
  const [newAnnotation, setNewAnnotation] = useState({
    timestampStart: '00:00:00',
    timestampEnd: '00:00:00',
    annotationType: 'note',
    content: '',
    tags: ''
  });

  useEffect(() => {
    if (transcript?.id) {
      loadTranscriptDetails();
    }
  }, [transcript]);

  const loadTranscriptDetails = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/court-reporter/transcripts/${transcript.id}`);
      setTranscriptData(response.data);
      setAnnotations(response.data.annotations || []);
      setSpeakingStats(response.data.speakingStats || []);
      
      // Check if there's already a summary in metadata
      if (response.data.metadata?.summary) {
        setSummary({
          summary: response.data.metadata.summary,
          keyPoints: response.data.metadata.key_points || []
        });
      }
    } catch (error) {
      console.error('Error loading transcript details:', error);
      toast.error('Failed to load transcript details');
    } finally {
      setLoading(false);
    }
  };

  const generateSummary = async () => {
    try {
      setLoadingSummary(true);
      const response = await api.post(`/court-reporter/transcripts/${transcript.id}/summary`);
      setSummary(response.data);
      toast.success('Summary generated successfully');
    } catch (error) {
      console.error('Error generating summary:', error);
      toast.error('Failed to generate summary');
    } finally {
      setLoadingSummary(false);
    }
  };

  const reprocessTranscript = async () => {
    try {
      setAiProcessing(true);
      const speakerLabels = transcriptData.speaker_identifications || {};
      
      const response = await api.post(`/court-reporter/transcripts/${transcript.id}/reprocess`, {
        speakerLabels
      });
      
      toast.success('Transcript reprocessed successfully');
      // Reload transcript details
      await loadTranscriptDetails();
    } catch (error) {
      console.error('Error reprocessing transcript:', error);
      toast.error('Failed to reprocess transcript. Admin access may be required.');
    } finally {
      setAiProcessing(false);
    }
  };

  const handleTextSelection = () => {
    const selection = window.getSelection();
    if (selection.toString().trim()) {
      setSelectedText(selection.toString());
      setShowAnnotationModal(true);
    }
  };

  const addAnnotation = async (e) => {
    e.preventDefault();
    try {
      const tags = newAnnotation.tags.split(',').map(tag => tag.trim()).filter(Boolean);
      
      await api.post(`/court-reporter/transcripts/${transcript.id}/annotations`, {
        ...newAnnotation,
        tags
      });
      
      toast.success('Annotation added successfully');
      setShowAnnotationModal(false);
      setNewAnnotation({
        timestampStart: '00:00:00',
        timestampEnd: '00:00:00',
        annotationType: 'note',
        content: '',
        tags: ''
      });
      setSelectedText('');
      
      // Reload annotations
      loadTranscriptDetails();
    } catch (error) {
      console.error('Error adding annotation:', error);
      toast.error('Failed to add annotation');
    }
  };

  const updateTranscriptStatus = async (status) => {
    try {
      await api.put(`/court-reporter/transcripts/${transcript.id}`, {
        transcriptStatus: status
      });
      
      toast.success(`Transcript marked as ${status}`);
      setTranscriptData(prev => ({ ...prev, transcript_status: status }));
    } catch (error) {
      console.error('Error updating transcript status:', error);
      toast.error('Failed to update transcript status');
    }
  };

  const exportTranscript = (format) => {
    const content = transcriptData?.formatted_transcript || transcriptData?.raw_transcript || '';
    const fileName = `transcript-${transcriptData?.case_number}-${new Date().toISOString().split('T')[0]}`;
    
    if (format === 'txt') {
      const element = document.createElement('a');
      const file = new Blob([content], { type: 'text/plain' });
      element.href = URL.createObjectURL(file);
      element.download = `${fileName}.txt`;
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
    } else if (format === 'pdf') {
      // For PDF export, you'd typically use a library like jsPDF
      toast.info('PDF export would be implemented with a PDF library');
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      'in_progress': 'bg-yellow-100 text-yellow-800',
      'completed': 'bg-blue-100 text-blue-800',
      'reviewed': 'bg-green-100 text-green-800',
      'final': 'bg-gray-100 text-gray-800'
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return '00:00:00';
    return timestamp.toString().padStart(8, '0');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2 text-gray-600">Loading transcript...</span>
      </div>
    );
  }

  if (!transcriptData) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Transcript not found</p>
        <button
          onClick={onBack}
          className="mt-4 text-blue-600 hover:text-blue-700"
        >
          Go Back
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <button
              onClick={onBack}
              className="text-blue-600 hover:text-blue-700 mb-4 flex items-center"
            >
              ← Back to Transcripts
            </button>
            
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              Case {transcriptData.case_number}
            </h1>
            <p className="text-gray-600 mb-4">
              {transcriptData.client_name} • {transcriptData.hearing_type || 'General Hearing'}
            </p>
            
            <div className="flex items-center space-x-4">
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(transcriptData.transcript_status)}`}>
                {transcriptData.transcript_status?.replace('_', ' ').toUpperCase()}
              </span>
              
              {transcriptData.start_time && (
                <span className="text-sm text-gray-600">
                  {new Date(transcriptData.start_time).toLocaleString()}
                </span>
              )}
            </div>
          </div>
          
          <div className="flex space-x-2">
            {/* AI Features Dropdown */}
            <div className="relative group">
              <button className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700">
                AI Tools ▼
              </button>
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-10">
                <button
                  onClick={generateSummary}
                  disabled={loadingSummary}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                >
                  {loadingSummary ? 'Generating...' : 'Generate Summary'}
                </button>
                <button
                  onClick={reprocessTranscript}
                  disabled={aiProcessing}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                >
                  {aiProcessing ? 'Processing...' : 'Reprocess with AI'}
                </button>
              </div>
            </div>

            <div className="relative group">
              <button className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700">
                Export ▼
              </button>
              <div className="absolute right-0 mt-2 w-32 bg-white rounded-md shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-10">
                <button
                  onClick={() => exportTranscript('txt')}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Text File
                </button>
                <button
                  onClick={() => exportTranscript('pdf')}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  PDF
                </button>
              </div>
            </div>
            
            {transcriptData.transcript_status !== 'final' && (
              <div className="relative group">
                <button className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
                  Mark as ▼
                </button>
                <div className="absolute right-0 mt-2 w-32 bg-white rounded-md shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-10">
                  <button
                    onClick={() => updateTranscriptStatus('reviewed')}
                    className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                  >
                    Reviewed
                  </button>
                  <button
                    onClick={() => updateTranscriptStatus('final')}
                    className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                  >
                    Final
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Transcript */}
        <div className="lg:col-span-2">
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-semibold mb-4">Transcript</h2>
            <div 
              className="bg-gray-50 rounded-lg p-6 max-h-96 overflow-y-auto cursor-text"
              onMouseUp={handleTextSelection}
            >
              <pre className="whitespace-pre-wrap text-sm leading-relaxed font-sans">
                {transcriptData.formatted_transcript || transcriptData.raw_transcript || 'No transcript content available.'}
              </pre>
            </div>
            
            {selectedText && (
              <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                <p className="text-sm text-blue-700 mb-2">
                  Selected text: "{selectedText.substring(0, 100)}..."
                </p>
                <button
                  onClick={() => setShowAnnotationModal(true)}
                  className="bg-blue-600 text-white px-3 py-1 rounded text-sm hover:bg-blue-700"
                >
                  Add Annotation
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* AI Summary */}
          {summary && (
            <div className="bg-white shadow rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-4">AI Summary</h3>
              <div className="space-y-4">
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Summary</h4>
                  <p className="text-sm text-gray-700 leading-relaxed">
                    {summary.summary}
                  </p>
                </div>
                
                {summary.keyPoints && summary.keyPoints.length > 0 && (
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Key Points</h4>
                    <ul className="space-y-1">
                      {summary.keyPoints.map((point, index) => (
                        <li key={index} className="text-sm text-gray-700 flex items-start">
                          <span className="text-blue-600 mr-2">•</span>
                          {point}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Speaking Time Statistics */}
          {speakingStats.length > 0 && (
            <div className="bg-white shadow rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-4">Speaking Time</h3>
              <div className="space-y-3">
                {speakingStats.map((stat, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <span className="font-medium">{stat.speaker}</span>
                    <div className="flex items-center space-x-2">
                      <span className="text-sm text-gray-600">
                        {Math.floor(stat.total_seconds / 60)}:{(stat.total_seconds % 60).toString().padStart(2, '0')}
                      </span>
                      <span className="text-xs text-gray-500">
                        ({stat.percentage}%)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Speaker Information */}
          {transcriptData.speaker_identifications && (
            <div className="bg-white shadow rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-4">Speakers</h3>
              <div className="space-y-2">
                {Object.entries(transcriptData.speaker_identifications).map(([role, name]) => (
                  <div key={role} className="flex justify-between">
                    <span className="text-gray-600 capitalize">{role}:</span>
                    <span className="font-medium">{name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Annotations */}
          <div className="bg-white shadow rounded-lg p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Annotations</h3>
              <button
                onClick={() => setShowAnnotationModal(true)}
                className="text-blue-600 hover:text-blue-700 text-sm"
              >
                + Add
              </button>
            </div>
            
            {annotations.length === 0 ? (
              <p className="text-gray-500 text-sm">No annotations yet</p>
            ) : (
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {annotations.map((annotation) => (
                  <div key={annotation.id} className="border-l-4 border-blue-500 pl-3 py-2">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="text-xs text-gray-500 mb-1">
                          {formatTimestamp(annotation.timestamp_start)} - {formatTimestamp(annotation.timestamp_end)}
                        </div>
                        <div className="text-sm font-medium mb-1 capitalize">
                          {annotation.annotation_type}
                        </div>
                        <div className="text-sm text-gray-700">
                          {annotation.content}
                        </div>
                        {annotation.tags && annotation.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {annotation.tags.map((tag, index) => (
                              <span
                                key={index}
                                className="px-2 py-1 bg-gray-100 text-xs rounded-full"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Annotation Modal */}
      {showAnnotationModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold mb-4">Add Annotation</h3>
            
            {selectedText && (
              <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600 mb-2">Selected text:</p>
                <p className="text-sm italic">"{selectedText.substring(0, 200)}..."</p>
              </div>
            )}
            
            <form onSubmit={addAnnotation} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Start Time
                  </label>
                  <input
                    type="time"
                    step="1"
                    value={newAnnotation.timestampStart}
                    onChange={(e) => setNewAnnotation(prev => ({ ...prev, timestampStart: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    End Time
                  </label>
                  <input
                    type="time"
                    step="1"
                    value={newAnnotation.timestampEnd}
                    onChange={(e) => setNewAnnotation(prev => ({ ...prev, timestampEnd: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Type
                </label>
                <select
                  value={newAnnotation.annotationType}
                  onChange={(e) => setNewAnnotation(prev => ({ ...prev, annotationType: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="note">Note</option>
                  <option value="objection">Objection</option>
                  <option value="ruling">Ruling</option>
                  <option value="key_testimony">Key Testimony</option>
                  <option value="important">Important</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Content
                </label>
                <textarea
                  value={newAnnotation.content}
                  onChange={(e) => setNewAnnotation(prev => ({ ...prev, content: e.target.value }))}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter annotation content..."
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={newAnnotation.tags}
                  onChange={(e) => setNewAnnotation(prev => ({ ...prev, tags: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="evidence, witness, key-point"
                />
              </div>
              
              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowAnnotationModal(false);
                    setSelectedText('');
                  }}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  Add Annotation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TranscriptViewer;