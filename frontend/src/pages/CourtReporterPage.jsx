import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import TranscriptRecorder from '../components/courtReporter/TranscriptRecorder';
import TranscriptList from '../components/courtReporter/TranscriptList';
import TranscriptViewer from '../components/courtReporter/TranscriptViewer';
import TranscriptSearch from '../components/courtReporter/TranscriptSearch';
import CourtReporterStats from '../components/courtReporter/CourtReporterStats';

const CourtReporterPage = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedTranscript, setSelectedTranscript] = useState(null);
  const [selectedCase, setSelectedCase] = useState(null);
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'record', label: 'Record', icon: '🎙️' },
    { id: 'transcripts', label: 'Transcripts', icon: '📄' },
    { id: 'search', label: 'Search', icon: '🔍' }
  ];

  const handleStartRecording = (caseData) => {
    setSelectedCase(caseData);
    setActiveTab('record');
  };

  const handleViewTranscript = (transcript) => {
    setSelectedTranscript(transcript);
    setActiveTab('view');
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <div className="space-y-6">
            <div className="bg-white shadow rounded-lg p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">
                Court Reporter Dashboard
              </h2>
              <p className="text-gray-600 mb-6">
                Manage court hearings, recordings, and transcripts with real-time speaker tracking.
              </p>
              
              <CourtReporterStats />
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
                <div className="bg-blue-50 rounded-lg p-6">
                  <h3 className="text-lg font-semibold text-blue-900 mb-2">
                    🎙️ Start Recording
                  </h3>
                  <p className="text-blue-700 mb-4">
                    Begin a new court hearing recording with automatic speaker identification.
                  </p>
                  <button
                    onClick={() => setActiveTab('record')}
                    className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors"
                  >
                    Start New Recording
                  </button>
                </div>
                
                <div className="bg-green-50 rounded-lg p-6">
                  <h3 className="text-lg font-semibold text-green-900 mb-2">
                    📄 Recent Transcripts
                  </h3>
                  <p className="text-green-700 mb-4">
                    View and manage your recent court transcripts and annotations.
                  </p>
                  <button
                    onClick={() => setActiveTab('transcripts')}
                    className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition-colors"
                  >
                    View Transcripts
                  </button>
                </div>
              </div>
            </div>
            
            {/* Quick Start Guide */}
            <div className="bg-white shadow rounded-lg p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Quick Start Guide
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center p-4 border rounded-lg">
                  <div className="text-2xl mb-2">1️⃣</div>
                  <h4 className="font-medium mb-2">Select Case</h4>
                  <p className="text-sm text-gray-600">
                    Choose the case and hearing you're recording
                  </p>
                </div>
                <div className="text-center p-4 border rounded-lg">
                  <div className="text-2xl mb-2">2️⃣</div>
                  <h4 className="font-medium mb-2">Start Recording</h4>
                  <p className="text-sm text-gray-600">
                    Begin audio recording with speaker tracking
                  </p>
                </div>
                <div className="text-center p-4 border rounded-lg">
                  <div className="text-2xl mb-2">3️⃣</div>
                  <h4 className="font-medium mb-2">Review & Export</h4>
                  <p className="text-sm text-gray-600">
                    Edit transcript and export final version
                  </p>
                </div>
              </div>
            </div>
          </div>
        );
        
      case 'record':
        return (
          <TranscriptRecorder 
            selectedCase={selectedCase}
            onTranscriptCreated={handleViewTranscript}
          />
        );
        
      case 'transcripts':
        return (
          <TranscriptList 
            onViewTranscript={handleViewTranscript}
            onStartRecording={handleStartRecording}
          />
        );
        
      case 'search':
        return (
          <TranscriptSearch 
            onViewTranscript={handleViewTranscript}
          />
        );
        
      case 'view':
        return selectedTranscript ? (
          <TranscriptViewer 
            transcript={selectedTranscript}
            onBack={() => setActiveTab('transcripts')}
          />
        ) : (
          <div className="text-center py-12">
            <p className="text-gray-500">No transcript selected</p>
            <button
              onClick={() => setActiveTab('transcripts')}
              className="mt-4 text-blue-600 hover:text-blue-700"
            >
              View Transcripts
            </button>
          </div>
        );
        
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                🎙️ Court Reporter
              </h1>
              <p className="mt-1 text-sm text-gray-600">
                Real-time court hearing transcription and management
              </p>
            </div>
            <div className="flex space-x-2">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                Connected
              </span>
              <span className="text-sm text-gray-500">
                {user?.email}
              </span>
            </div>
          </div>
          
          {/* Tab Navigation */}
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex space-x-8">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`
                    py-2 px-1 border-b-2 font-medium text-sm whitespace-nowrap
                    ${activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }
                  `}
                >
                  <span className="mr-2">{tab.icon}</span>
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {renderContent()}
      </div>
    </div>
  );
};

export default CourtReporterPage;