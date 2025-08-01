import { useState, useEffect, useRef } from 'react';
import { toast } from 'react-hot-toast';
import api from '../../services/api';

const TranscriptRecorder = ({ selectedCase, onTranscriptCreated }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [transcript, setTranscript] = useState(null);
  const [speakers, setSpeakers] = useState({
    judge: '',
    prosecutor: '',
    defense: '',
    defendant: ''
  });
  const [currentSpeaker, setCurrentSpeaker] = useState('');
  const [speakingTimes, setSpeakingTimes] = useState({});
  const [liveTranscript, setLiveTranscript] = useState('');
  const [caseData, setCaseData] = useState(null);
  const [hearingData, setHearingData] = useState(null);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerRef = useRef(null);
  const recognitionRef = useRef(null);
  const speakerStartTimeRef = useRef(null);

  // Load case data
  useEffect(() => {
    if (selectedCase) {
      setCaseData(selectedCase);
      loadHearings(selectedCase.id);
    }
  }, [selectedCase]);

  const loadHearings = async (caseId) => {
    try {
      const response = await api.get(`/hearings?caseId=${caseId}`);
      const upcomingHearings = response.data.filter(h => 
        new Date(h.hearing_date) >= new Date()
      );
      if (upcomingHearings.length > 0) {
        setHearingData(upcomingHearings[0]);
      }
    } catch (error) {
      console.error('Error loading hearings:', error);
    }
  };

  // Initialize speech recognition
  useEffect(() => {
    if ('webkitSpeechRecognition' in window) {
      const recognition = new window.webkitSpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript + ' ';
          } else {
            interimTranscript += transcript;
          }
        }

        setLiveTranscript(prev => prev + finalTranscript);
      };

      recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  // Timer effect
  useEffect(() => {
    if (isRecording && !isPaused) {
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }

    return () => clearInterval(timerRef.current);
  }, [isRecording, isPaused]);

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const startRecording = async () => {
    try {
      if (!caseData) {
        toast.error('Please select a case first');
        return;
      }

      // Create transcript record
      const transcriptResponse = await api.post('/court-reporter/transcripts/start', {
        hearingId: hearingData?.id,
        caseId: caseData.id,
        reporterId: null // Will be set based on user
      });

      setTranscript(transcriptResponse.data);

      // Request microphone permission
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100
        }
      });

      // Start recording
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });
      
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.start(1000); // Collect data every second

      // Start speech recognition
      if (recognitionRef.current) {
        recognitionRef.current.start();
      }

      setIsRecording(true);
      setRecordingTime(0);
      setSpeakingTimes({});
      
      toast.success('Recording started');
    } catch (error) {
      console.error('Error starting recording:', error);
      toast.error('Failed to start recording');
    }
  };

  const pauseRecording = async () => {
    try {
      if (mediaRecorderRef.current && isRecording) {
        mediaRecorderRef.current.pause();
        
        if (recognitionRef.current) {
          recognitionRef.current.stop();
        }

        // Track speaking time for current speaker
        if (currentSpeaker && speakerStartTimeRef.current) {
          const speakingDuration = Date.now() - speakerStartTimeRef.current;
          setSpeakingTimes(prev => ({
            ...prev,
            [currentSpeaker]: (prev[currentSpeaker] || 0) + speakingDuration
          }));
        }

        // Create pause segment
        if (transcript) {
          await api.post(`/court-reporter/transcripts/${transcript.id}/pause`, {
            notes: 'Recording paused'
          });
        }

        setIsPaused(true);
        toast.success('Recording paused');
      }
    } catch (error) {
      console.error('Error pausing recording:', error);
      toast.error('Failed to pause recording');
    }
  };

  const resumeRecording = async () => {
    try {
      if (mediaRecorderRef.current && isPaused) {
        mediaRecorderRef.current.resume();
        
        if (recognitionRef.current) {
          recognitionRef.current.start();
        }

        // Resume segment
        if (transcript) {
          await api.post(`/court-reporter/transcripts/${transcript.id}/resume`);
        }

        speakerStartTimeRef.current = Date.now();
        setIsPaused(false);
        toast.success('Recording resumed');
      }
    } catch (error) {
      console.error('Error resuming recording:', error);
      toast.error('Failed to resume recording');
    }
  };

  const stopRecording = async () => {
    try {
      if (mediaRecorderRef.current && isRecording) {
        mediaRecorderRef.current.stop();
        
        if (recognitionRef.current) {
          recognitionRef.current.stop();
        }

        // Track final speaking time
        if (currentSpeaker && speakerStartTimeRef.current) {
          const speakingDuration = Date.now() - speakerStartTimeRef.current;
          setSpeakingTimes(prev => ({
            ...prev,
            [currentSpeaker]: (prev[currentSpeaker] || 0) + speakingDuration
          }));
        }

        // Stop transcript
        if (transcript) {
          await api.post(`/court-reporter/transcripts/${transcript.id}/stop`);
          
          // Upload audio and update transcript
          const audioBlob = new Blob(audioChunksRef.current, { 
            type: 'audio/webm;codecs=opus' 
          });
          
          const formData = new FormData();
          formData.append('audio', audioBlob, `transcript-${transcript.id}.webm`);
          
          await api.post(`/court-reporter/transcripts/${transcript.id}/audio`, formData);
          
          // Update with transcript text and speaking times
          await api.put(`/court-reporter/transcripts/${transcript.id}`, {
            rawTranscript: liveTranscript,
            speakerIdentifications: speakers,
            speakingTimes: Object.fromEntries(
              Object.entries(speakingTimes).map(([speaker, time]) => [
                speaker, Math.floor(time / 1000)
              ])
            ),
            transcriptStatus: 'completed'
          });
        }

        setIsRecording(false);
        setIsPaused(false);
        setCurrentSpeaker('');
        
        toast.success('Recording stopped and saved');
        
        if (onTranscriptCreated && transcript) {
          onTranscriptCreated({ ...transcript, rawTranscript: liveTranscript });
        }
      }
    } catch (error) {
      console.error('Error stopping recording:', error);
      toast.error('Failed to stop recording');
    }
  };

  const changeSpeaker = (speaker) => {
    // Track speaking time for previous speaker
    if (currentSpeaker && speakerStartTimeRef.current) {
      const speakingDuration = Date.now() - speakerStartTimeRef.current;
      setSpeakingTimes(prev => ({
        ...prev,
        [currentSpeaker]: (prev[currentSpeaker] || 0) + speakingDuration
      }));
    }

    setCurrentSpeaker(speaker);
    speakerStartTimeRef.current = Date.now();
    
    // Add speaker change to transcript
    setLiveTranscript(prev => `${prev}\n\n[${speakers[speaker] || speaker.toUpperCase()}]: `);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Case Information */}
      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-xl font-semibold mb-4">Recording Session</h2>
        {caseData ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-600">Case Number</p>
              <p className="font-medium">{caseData.case_number}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600">Client</p>
              <p className="font-medium">{caseData.client_name}</p>
            </div>
            {hearingData && (
              <>
                <div>
                  <p className="text-sm text-gray-600">Hearing Type</p>
                  <p className="font-medium">{hearingData.hearing_type}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Date</p>
                  <p className="font-medium">
                    {new Date(hearingData.hearing_date).toLocaleDateString()}
                  </p>
                </div>
              </>
            )}
          </div>
        ) : (
          <p className="text-gray-500">No case selected</p>
        )}
      </div>

      {/* Speaker Setup */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">Speaker Identification</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.entries(speakers).map(([role, name]) => (
            <div key={role}>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {role.charAt(0).toUpperCase() + role.slice(1)}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setSpeakers(prev => ({ ...prev, [role]: e.target.value }))}
                placeholder={`Enter ${role} name`}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Recording Controls */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-lg font-semibold">Recording Controls</h3>
            <p className="text-2xl font-mono text-blue-600 mt-2">
              {formatTime(recordingTime)}
            </p>
          </div>
          
          <div className="flex space-x-4">
            {!isRecording ? (
              <button
                onClick={startRecording}
                disabled={!caseData}
                className="bg-red-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-red-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center"
              >
                <span className="mr-2">🎙️</span>
                Start Recording
              </button>
            ) : (
              <>
                {isPaused ? (
                  <button
                    onClick={resumeRecording}
                    className="bg-green-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-green-700 flex items-center"
                  >
                    <span className="mr-2">▶️</span>
                    Resume
                  </button>
                ) : (
                  <button
                    onClick={pauseRecording}
                    className="bg-yellow-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-yellow-700 flex items-center"
                  >
                    <span className="mr-2">⏸️</span>
                    Pause
                  </button>
                )}
                
                <button
                  onClick={stopRecording}
                  className="bg-gray-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-gray-700 flex items-center"
                >
                  <span className="mr-2">⏹️</span>
                  Stop
                </button>
              </>
            )}
          </div>
        </div>

        {/* Status Indicator */}
        <div className="flex items-center space-x-4 mb-4">
          <div className={`flex items-center space-x-2 ${
            isRecording ? (isPaused ? 'text-yellow-600' : 'text-red-600') : 'text-gray-500'
          }`}>
            <div className={`w-3 h-3 rounded-full ${
              isRecording ? (isPaused ? 'bg-yellow-600' : 'bg-red-600 animate-pulse') : 'bg-gray-400'
            }`}></div>
            <span className="font-medium">
              {isRecording ? (isPaused ? 'PAUSED' : 'RECORDING') : 'READY'}
            </span>
          </div>
          
          {currentSpeaker && (
            <div className="text-blue-600">
              Current Speaker: <span className="font-medium">{speakers[currentSpeaker] || currentSpeaker}</span>
            </div>
          )}
        </div>

        {/* Speaker Buttons */}
        {isRecording && (
          <div className="flex flex-wrap gap-2">
            {Object.entries(speakers).map(([role, name]) => (
              <button
                key={role}
                onClick={() => changeSpeaker(role)}
                disabled={!name.trim()}
                className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                  currentSpeaker === role
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                } disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed`}
              >
                {name || role.charAt(0).toUpperCase() + role.slice(1)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Live Transcript */}
      {isRecording && (
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-4">Live Transcript</h3>
          <div className="bg-gray-50 rounded-lg p-4 max-h-96 overflow-y-auto">
            <pre className="whitespace-pre-wrap text-sm leading-relaxed">
              {liveTranscript || 'Transcript will appear here as you speak...'}
            </pre>
          </div>
        </div>
      )}

      {/* Speaking Time Statistics */}
      {Object.keys(speakingTimes).length > 0 && (
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-semibold mb-4">Speaking Time Statistics</h3>
          <div className="space-y-3">
            {Object.entries(speakingTimes).map(([speaker, time]) => {
              const seconds = Math.floor(time / 1000);
              const percentage = recordingTime > 0 ? (seconds / recordingTime * 100).toFixed(1) : 0;
              
              return (
                <div key={speaker} className="flex items-center justify-between">
                  <span className="font-medium">
                    {speakers[speaker] || speaker.charAt(0).toUpperCase() + speaker.slice(1)}
                  </span>
                  <div className="flex items-center space-x-4">
                    <span className="text-sm text-gray-600">
                      {formatTime(seconds)} ({percentage}%)
                    </span>
                    <div className="w-32 bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full"
                        style={{ width: `${percentage}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default TranscriptRecorder;