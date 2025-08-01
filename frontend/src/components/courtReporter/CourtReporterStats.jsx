import { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import api from '../../services/api';

const CourtReporterStats = () => {
  const [stats, setStats] = useState({
    totalTranscripts: 0,
    completedTranscripts: 0,
    totalRecordingTime: 0,
    averageSessionLength: 0,
    recentActivity: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      setLoading(true);
      
      // Load transcript statistics
      const transcriptResponse = await api.get('/court-reporter/search');
      const transcripts = transcriptResponse.data;
      
      // Calculate statistics
      const totalTranscripts = transcripts.length;
      const completedTranscripts = transcripts.filter(t => 
        t.transcript_status === 'completed' || t.transcript_status === 'final'
      ).length;
      
      // Calculate total recording time from transcript durations
      let totalSeconds = 0;
      let sessionsWithTime = 0;
      
      transcripts.forEach(transcript => {
        if (transcript.start_time && transcript.end_time) {
          const duration = (new Date(transcript.end_time) - new Date(transcript.start_time)) / 1000;
          totalSeconds += duration;
          sessionsWithTime++;
        }
      });
      
      const averageSessionLength = sessionsWithTime > 0 ? totalSeconds / sessionsWithTime : 0;
      
      // Get recent activity (last 5 transcripts)
      const recentActivity = transcripts
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 5);
      
      setStats({
        totalTranscripts,
        completedTranscripts,
        totalRecordingTime: totalSeconds,
        averageSessionLength,
        recentActivity
      });
    } catch (error) {
      console.error('Error loading stats:', error);
      toast.error('Failed to load statistics');
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else {
      return `${minutes}m`;
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      'in_progress': 'text-yellow-600',
      'completed': 'text-blue-600',
      'reviewed': 'text-green-600',
      'final': 'text-gray-600'
    };
    return colors[status] || 'text-gray-600';
  };

  if (loading) {
    return (
      <div className="animate-pulse">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-gray-200 rounded-lg h-24"></div>
          ))}
        </div>
        <div className="bg-gray-200 rounded-lg h-48"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-blue-50 rounded-lg p-6 text-center">
          <div className="text-3xl font-bold text-blue-600 mb-2">
            {stats.totalTranscripts}
          </div>
          <div className="text-sm text-blue-700">
            Total Transcripts
          </div>
        </div>
        
        <div className="bg-green-50 rounded-lg p-6 text-center">
          <div className="text-3xl font-bold text-green-600 mb-2">
            {stats.completedTranscripts}
          </div>
          <div className="text-sm text-green-700">
            Completed
          </div>
        </div>
        
        <div className="bg-purple-50 rounded-lg p-6 text-center">
          <div className="text-3xl font-bold text-purple-600 mb-2">
            {formatTime(stats.totalRecordingTime)}
          </div>
          <div className="text-sm text-purple-700">
            Total Recording Time
          </div>
        </div>
        
        <div className="bg-orange-50 rounded-lg p-6 text-center">
          <div className="text-3xl font-bold text-orange-600 mb-2">
            {formatTime(stats.averageSessionLength)}
          </div>
          <div className="text-sm text-orange-700">
            Average Session
          </div>
        </div>
      </div>
      
      {/* Recent Activity */}
      {stats.recentActivity.length > 0 && (
        <div className="bg-white rounded-lg border p-6">
          <h3 className="text-lg font-semibold mb-4">Recent Activity</h3>
          <div className="space-y-3">
            {stats.recentActivity.map((transcript) => (
              <div key={transcript.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-b-0">
                <div className="flex-1">
                  <div className="font-medium text-gray-900">
                    {transcript.case_number}
                  </div>
                  <div className="text-sm text-gray-600">
                    {new Date(transcript.created_at).toLocaleDateString()} • 
                    {transcript.hearing_type || 'General Hearing'}
                  </div>
                </div>
                
                <div className="flex items-center space-x-4">
                  <span className={`text-sm font-medium ${getStatusColor(transcript.transcript_status)}`}>
                    {transcript.transcript_status?.replace('_', ' ').toUpperCase()}
                  </span>
                  
                  {transcript.start_time && transcript.end_time && (
                    <span className="text-sm text-gray-500">
                      {formatTime((new Date(transcript.end_time) - new Date(transcript.start_time)) / 1000)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      
      {/* Completion Rate Chart */}
      {stats.totalTranscripts > 0 && (
        <div className="bg-white rounded-lg border p-6">
          <h3 className="text-lg font-semibold mb-4">Completion Rate</h3>
          <div className="flex items-center space-x-4">
            <div className="flex-1">
              <div className="w-full bg-gray-200 rounded-full h-4">
                <div 
                  className="bg-green-600 h-4 rounded-full"
                  style={{ 
                    width: `${(stats.completedTranscripts / stats.totalTranscripts) * 100}%` 
                  }}
                ></div>
              </div>
            </div>
            <div className="text-lg font-semibold text-green-600">
              {Math.round((stats.completedTranscripts / stats.totalTranscripts) * 100)}%
            </div>
          </div>
          <div className="flex justify-between text-sm text-gray-600 mt-2">
            <span>{stats.completedTranscripts} completed</span>
            <span>{stats.totalTranscripts - stats.completedTranscripts} in progress</span>
          </div>
        </div>
      )}
      
      {/* No Data State */}
      {stats.totalTranscripts === 0 && (
        <div className="text-center py-8">
          <div className="text-4xl mb-4">📊</div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            No transcripts yet
          </h3>
          <p className="text-gray-600">
            Start your first recording to see statistics here.
          </p>
        </div>
      )}
    </div>
  );
};

export default CourtReporterStats;