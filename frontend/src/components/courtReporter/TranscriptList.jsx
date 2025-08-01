import { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import api from '../../services/api';

const TranscriptList = ({ onViewTranscript, onStartRecording }) => {
  const [transcripts, setTranscripts] = useState([]);
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCase, setSelectedCase] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    loadCases();
    loadTranscripts();
  }, []);

  useEffect(() => {
    loadTranscripts();
  }, [selectedCase, statusFilter]);

  const loadCases = async () => {
    try {
      const response = await api.get('/cases');
      setCases(response.data);
    } catch (error) {
      console.error('Error loading cases:', error);
      toast.error('Failed to load cases');
    }
  };

  const loadTranscripts = async () => {
    try {
      setLoading(true);
      let url = '/court-reporter/search';
      const params = new URLSearchParams();
      
      if (selectedCase) {
        params.append('caseId', selectedCase);
      }
      if (statusFilter !== 'all') {
        params.append('status', statusFilter);
      }
      
      if (params.toString()) {
        url += '?' + params.toString();
      }

      const response = await api.get(url);
      setTranscripts(response.data);
    } catch (error) {
      console.error('Error loading transcripts:', error);
      toast.error('Failed to load transcripts');
    } finally {
      setLoading(false);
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

  const formatDuration = (startTime, endTime) => {
    if (!startTime || !endTime) return 'In Progress';
    
    const start = new Date(startTime);
    const end = new Date(endTime);
    const duration = Math.floor((end - start) / 1000 / 60); // minutes
    
    if (duration < 60) {
      return `${duration} min`;
    } else {
      const hours = Math.floor(duration / 60);
      const mins = duration % 60;
      return `${hours}h ${mins}m`;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2 text-gray-600">Loading transcripts...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Court Transcripts</h2>
            <p className="text-gray-600 mt-1">
              Manage your court hearing transcripts and recordings
            </p>
          </div>
          <button
            onClick={() => onStartRecording && onStartRecording()}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center"
          >
            <span className="mr-2">🎙️</span>
            New Recording
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-48">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Filter by Case
            </label>
            <select
              value={selectedCase}
              onChange={(e) => setSelectedCase(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Cases</option>
              {cases.map(case_ => (
                <option key={case_.id} value={case_.id}>
                  {case_.case_number} - {case_.client_name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-w-32">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Filter by Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Status</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="reviewed">Reviewed</option>
              <option value="final">Final</option>
            </select>
          </div>
        </div>
      </div>

      {/* Transcripts List */}
      <div className="bg-white shadow rounded-lg">
        {transcripts.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-4xl mb-4">📄</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              No transcripts found
            </h3>
            <p className="text-gray-600 mb-6">
              {selectedCase || statusFilter !== 'all' 
                ? 'Try adjusting your filters or create a new recording.'
                : 'Get started by creating your first court recording.'
              }
            </p>
            <button
              onClick={() => onStartRecording && onStartRecording()}
              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
            >
              Create First Recording
            </button>
          </div>
        ) : (
          <div className="overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Case & Hearing
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Duration
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {transcripts.map((transcript) => (
                  <tr key={transcript.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {transcript.case_number}
                        </div>
                        <div className="text-sm text-gray-600">
                          {transcript.hearing_type || 'General Hearing'}
                          {transcript.hearing_date && (
                            <span className="ml-2">
                              • {new Date(transcript.hearing_date).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    
                    <td className="px-6 py-4">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(transcript.transcript_status)}`}>
                        {transcript.transcript_status?.replace('_', ' ').toUpperCase()}
                      </span>
                    </td>
                    
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {formatDuration(transcript.start_time, transcript.end_time)}
                    </td>
                    
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {new Date(transcript.created_at).toLocaleDateString()}
                    </td>
                    
                    <td className="px-6 py-4 text-sm font-medium space-x-2">
                      <button
                        onClick={() => onViewTranscript(transcript)}
                        className="text-blue-600 hover:text-blue-900"
                      >
                        View
                      </button>
                      
                      {transcript.audio_file_path && (
                        <button
                          onClick={() => {
                            // Download audio file
                            const link = document.createElement('a');
                            link.href = `/api/files/audio/${transcript.audio_file_path}`;
                            link.download = `transcript-${transcript.id}-audio.webm`;
                            link.click();
                          }}
                          className="text-green-600 hover:text-green-900"
                        >
                          Audio
                        </button>
                      )}
                      
                      {transcript.transcript_status === 'final' && (
                        <button
                          onClick={() => {
                            // Export transcript
                            const element = document.createElement('a');
                            const file = new Blob([transcript.formatted_transcript || transcript.raw_transcript], {
                              type: 'text/plain'
                            });
                            element.href = URL.createObjectURL(file);
                            element.download = `transcript-${transcript.case_number}-${new Date(transcript.created_at).toLocaleDateString()}.txt`;
                            document.body.appendChild(element);
                            element.click();
                            document.body.removeChild(element);
                          }}
                          className="text-purple-600 hover:text-purple-900"
                        >
                          Export
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick Stats */}
      {transcripts.length > 0 && (
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-4">Quick Statistics</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">
                {transcripts.length}
              </div>
              <div className="text-sm text-gray-600">Total Transcripts</div>
            </div>
            
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">
                {transcripts.filter(t => t.transcript_status === 'final').length}
              </div>
              <div className="text-sm text-gray-600">Final Transcripts</div>
            </div>
            
            <div className="text-center">
              <div className="text-2xl font-bold text-yellow-600">
                {transcripts.filter(t => t.transcript_status === 'in_progress').length}
              </div>
              <div className="text-sm text-gray-600">In Progress</div>
            </div>
            
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">
                {transcripts.filter(t => t.annotation_count > 0).length}
              </div>
              <div className="text-sm text-gray-600">With Annotations</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TranscriptList;