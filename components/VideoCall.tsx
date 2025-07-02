import React, { useEffect, useRef, useState } from 'react';

interface VideoCallProps {
  roomId: string;
  userName?: string;
  userEmail?: string;
  isOpen: boolean;
}

const VideoCall: React.FC<VideoCallProps> = ({
  roomId,
  userName = 'AlgoMate User',
  userEmail,
  isOpen
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'error' | 'closed'>('connecting');
  
  // Use secure default Jitsi URL and ensure it's HTTPS for production
  const jitsiUrl = process.env.NEXT_PUBLIC_JITSI_URL || 'https://meet.jit.si';
  // Sanitize room ID to avoid issues with special characters
  const sanitizedRoomId = roomId.replace(/[^a-zA-Z0-9]/g, '');
  const jitsiRoomName = `algomate-room-${sanitizedRoomId}`;
  const jitsiSrc = `${jitsiUrl}/${jitsiRoomName}`;
  
  // Check for browser compatibility
  const [browserSupported, setBrowserSupported] = useState(true);
  
  useEffect(() => {
    // Check if browser supports required features for video calls
    const checkBrowserSupport = () => {
      const isWebRTCSupported = 
        navigator.mediaDevices && 
        typeof navigator.mediaDevices.getUserMedia === 'function' && 
        typeof window.RTCPeerConnection === 'function';
      
      if (!isWebRTCSupported) {
        setBrowserSupported(false);
        setError("Your browser doesn't fully support video calls. Please use Chrome, Firefox, or Edge.");
        return false;
      }
      
      return true;
    };
    
    if (isOpen) {
      const supported = checkBrowserSupport();
      if (!supported) {
        setIsLoading(false);
        setConnectionStatus('error');
      }
    }
  }, [isOpen]);

  // Handle message events from Jitsi iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // Only process messages we expect from Jitsi
      if (event.data && event.data.type) {
        switch (event.data.type) {
          case 'video-conference-joined':
            setConnectionStatus('connected');
            setIsLoading(false);
            break;
          case 'video-conference-left':
            setConnectionStatus('closed');
            break;
          case 'error':
            setConnectionStatus('error');
            setError(event.data.message || "Error in video call");
            setIsLoading(false);
            break;
        }
      }
    };
    
    if (isOpen) {
      window.addEventListener('message', handleMessage);
    }
    
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, [isOpen]);

  // Construct URL with user info if available
  useEffect(() => {
    if (!browserSupported || !iframeRef.current || !isOpen) return;
    
    setIsLoading(true);
    setConnectionStatus('connecting');
    setError(null);
    
    try {
      // Create API options for Jitsi
      const domain = jitsiUrl.replace(/^https?:\/\//, '');
      const options = {
        roomName: jitsiRoomName,
        width: '100%',
        height: '100%',
        parentNode: iframeRef.current,
        userInfo: {
          displayName: userName,
          email: userEmail || undefined
        },
        configOverwrite: {
          prejoinPageEnabled: false,
          startWithAudioMuted: true,
          startWithVideoMuted: false,
          disableDeepLinking: true,
          disableInviteFunctions: true
        },
        interfaceConfigOverwrite: {
          TOOLBAR_BUTTONS: [
            'microphone', 'camera', 'fullscreen',
            'fodeviceselection', 'hangup', 'profile', 'settings'
          ],
          SHOW_JITSI_WATERMARK: false,
          SHOW_WATERMARK_FOR_GUESTS: false,
          SHOW_BRAND_WATERMARK: false,
          MOBILE_APP_PROMO: false,
        }
      };
      
      // Set iframe src with params
      const params = new URLSearchParams();
      if (userName) params.append('userInfo.displayName', userName);
      if (userEmail) params.append('userInfo.email', userEmail);
      
      const finalSrc = `${jitsiSrc}${params.toString() ? '?' + params.toString() : ''}`;
      iframeRef.current.src = finalSrc;
      
      // Add load event listener
      const handleLoad = () => {
        setIsLoading(false);
        // Note: We'll rely on the message event for actual connection status
      };
      
      const handleError = () => {
        setError("Failed to load video call. Please check your internet connection and try again.");
        setIsLoading(false);
        setConnectionStatus('error');
      };
      
      iframeRef.current.addEventListener('load', handleLoad);
      iframeRef.current.addEventListener('error', handleError);
      
      // Set a timeout to detect if the connection is taking too long
      const timeoutId = setTimeout(() => {
        if (connectionStatus === 'connecting') {
          setError("Connection is taking longer than expected. Please check your internet connection.");
        }
      }, 15000);
      
      return () => {
        if (iframeRef.current) {
          iframeRef.current.removeEventListener('load', handleLoad);
          iframeRef.current.removeEventListener('error', handleError);
        }
        clearTimeout(timeoutId);
      };
    } catch (err) {
      console.error("Error setting up video call:", err);
      setError("Failed to set up video call. Please refresh and try again.");
      setIsLoading(false);
      setConnectionStatus('error');
    }
  }, [isOpen, jitsiSrc, userName, userEmail, browserSupported, connectionStatus, jitsiRoomName]);

  // Reset iframe when closed
  useEffect(() => {
    if (!isOpen && iframeRef.current) {
      iframeRef.current.src = '';
      setIsLoading(false);
      setError(null);
      setConnectionStatus('closed');
    }
  }, [isOpen]);

  // Handle component unmount
  useEffect(() => {
    return () => {
      if (iframeRef.current) {
        iframeRef.current.src = '';
      }
    };
  }, []);

  if (!isOpen) return null;

  return (
    <div className="w-full transition-all duration-300 ease-in-out p-4">
      <div className="relative w-full h-[400px] rounded-xl shadow-lg overflow-hidden bg-dark-200/50 backdrop-blur-sm border border-dark-100">
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-dark-300/80 z-10">
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 border-4 border-t-blue-500 border-r-transparent border-b-blue-500 border-l-transparent rounded-full animate-spin"></div>
              <p className="mt-4 text-gray-300">Connecting to video call...</p>
              <p className="mt-2 text-xs text-gray-400">You may need to allow camera/microphone permissions</p>
            </div>
          </div>
        )}
        
        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-dark-300/80 z-10">
            <div className="bg-red-900/30 border border-red-800 rounded-lg p-4 max-w-md">
              <p className="text-red-300 mb-3">{error}</p>
              <div className="flex gap-3">
                <button 
                  onClick={() => {
                    setError(null);
                    setIsLoading(true);
                    setConnectionStatus('connecting');
                    if (iframeRef.current) iframeRef.current.src = jitsiSrc;
                  }}
                  className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white rounded-md"
                >
                  Retry Connection
                </button>
                <button
                  onClick={() => {
                    window.open('https://meet.jit.si/algomate-room-' + sanitizedRoomId, '_blank');
                  }}
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-md"
                >
                  Open in New Tab
                </button>
              </div>
            </div>
          </div>
        )}
        
        <iframe
          ref={iframeRef}
          className="w-full h-full"
          allow="camera; microphone; fullscreen; display-capture; autoplay"
          allowFullScreen
          title="AlgoMate Video Call"
        />
        
        <div className="absolute bottom-3 left-3 text-xs text-gray-300 bg-black/50 px-2 py-1 rounded flex items-center">
          <div className={`w-2 h-2 rounded-full mr-2 ${
            connectionStatus === 'connected' ? 'bg-green-500 animate-pulse' : 
            connectionStatus === 'connecting' ? 'bg-yellow-500 animate-pulse' : 
            'bg-red-500'
          }`}></div>
          Room: {sanitizedRoomId} {connectionStatus === 'connected' ? '(Connected)' : ''}
        </div>
        
        {/* Help button */}
        <div className="absolute top-3 right-3">
          <button 
            onClick={() => {
              alert(
                "Video Call Help:\n\n" +
                "1. Allow camera and microphone permissions when prompted\n" +
                "2. If you can't see or hear the other person, check your device settings\n" +
                "3. For better performance, use Chrome or Firefox\n" +
                "4. If issues persist, try the 'Open in New Tab' option"
              );
            }}
            className="bg-dark-300/70 hover:bg-dark-300 text-gray-300 rounded-full p-1"
            title="Video Call Help"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
              <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default VideoCall; 