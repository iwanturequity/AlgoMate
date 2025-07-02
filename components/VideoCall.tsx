import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Loader2, AlertCircle, HelpCircle, Video, RefreshCw } from 'lucide-react';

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
  const [showHelp, setShowHelp] = useState(false);
  const [connectionAttempts, setConnectionAttempts] = useState(0);
  const maxRetries = 3;

  // Use secure default Jitsi URL and ensure it's HTTPS for production
  const jitsiUrl = process.env.NEXT_PUBLIC_JITSI_URL || 'https://meet.jit.si';
  // Sanitize room ID to avoid issues with special characters
  const sanitizedRoomId = roomId.replace(/[^a-zA-Z0-9]/g, '');
  const jitsiRoomName = `algomate-room-${sanitizedRoomId}`;
  const jitsiSrc = `${jitsiUrl}/${jitsiRoomName}`;

  // Check for browser compatibility
  const [browserSupported, setBrowserSupported] = useState(true);

  // Track analytics event
  const trackEvent = useCallback((eventName: string, properties?: Record<string, any>) => {
    try {
      // This is a placeholder for your analytics implementation
      // Replace with your actual analytics tracking code
      console.log(`[Analytics] ${eventName}`, properties);
      
      // Example implementation for common analytics libraries:
      // if (window.gtag) window.gtag('event', eventName, properties);
      // if (window.mixpanel) window.mixpanel.track(eventName, properties);
      // if (window.amplitude) window.amplitude.getInstance().logEvent(eventName, properties);
    } catch (e) {
      console.error('Error tracking event:', e);
    }
  }, []);

  // Check browser support for WebRTC
  useEffect(() => {
    const checkBrowserSupport = () => {
      try {
        const isWebRTCSupported = 
          navigator.mediaDevices && 
          typeof navigator.mediaDevices.getUserMedia === 'function' && 
          typeof window.RTCPeerConnection === 'function';

        if (!isWebRTCSupported) {
          setBrowserSupported(false);
          setError("Your browser doesn't fully support video calls. Please use Chrome, Firefox, or Edge.");
          trackEvent('video_call_browser_unsupported', { browser: navigator.userAgent });
          return false;
        }
        
        return true;
      } catch (err) {
        console.error('Error checking browser support:', err);
        setBrowserSupported(false);
        setError("Unable to verify video call compatibility. Please use Chrome, Firefox, or Edge.");
        trackEvent('video_call_browser_check_error', { error: String(err) });
        return false;
      }
    };

    if (isOpen) {
      const supported = checkBrowserSupport();
      if (supported) {
        trackEvent('video_call_opened', { roomId: sanitizedRoomId });
      }
      
      if (!supported) {
        setIsLoading(false);
        setConnectionStatus('error');
      }
    } else {
      // Track when call is closed
      if (connectionStatus === 'connected') {
        trackEvent('video_call_closed', { roomId: sanitizedRoomId });
      }
    }
    
    // Cleanup when component unmounts
    return () => {
      if (connectionStatus === 'connected') {
        trackEvent('video_call_component_unmounted', { roomId: sanitizedRoomId });
      }
    };
  }, [isOpen, connectionStatus, sanitizedRoomId, trackEvent]);

  // Handle iframe loading and errors
  useEffect(() => {
    if (!isOpen) {
      setConnectionStatus('closed');
      return;
    }

    setConnectionStatus('connecting');
    setIsLoading(true);
    setError(null);

    // Add event listeners for iframe load and error
    const iframe = iframeRef.current;
    if (iframe) {
      const handleLoad = () => {
        setIsLoading(false);
        setConnectionStatus('connected');
        setConnectionAttempts(0); // Reset attempts on successful connection
        trackEvent('video_call_connected', { roomId: sanitizedRoomId });
      };

      const handleError = () => {
        setIsLoading(false);
        setConnectionStatus('error');
        setError('Failed to load video call interface');
        trackEvent('video_call_error', { 
          roomId: sanitizedRoomId, 
          attempt: connectionAttempts + 1,
          error: 'iframe_load_error'
        });
      };

      iframe.addEventListener('load', handleLoad);
      iframe.addEventListener('error', handleError);

      // Set a timeout to detect if connection is taking too long
      const timeoutId = setTimeout(() => {
        if (connectionStatus === 'connecting') {
          setError('Connection is taking longer than expected. Please check your internet connection.');
          trackEvent('video_call_timeout', { roomId: sanitizedRoomId });
        }
      }, 10000); // 10 seconds timeout

      return () => {
        iframe.removeEventListener('load', handleLoad);
        iframe.removeEventListener('error', handleError);
        clearTimeout(timeoutId);
      };
    }
  }, [isOpen, connectionAttempts, connectionStatus, sanitizedRoomId, trackEvent]);

  // Handle retry logic
  const handleRetry = useCallback(() => {
    if (connectionAttempts >= maxRetries) {
      setError(`Failed after ${maxRetries} attempts. Please try opening in a new tab.`);
      trackEvent('video_call_max_retries_reached', { roomId: sanitizedRoomId });
      return;
    }
    
    setConnectionAttempts(prev => prev + 1);
    setIsLoading(true);
    setConnectionStatus('connecting');
    setError(null);
    
    trackEvent('video_call_retry', { 
      roomId: sanitizedRoomId, 
      attempt: connectionAttempts + 1 
    });
    
    // Force iframe to reload
    if (iframeRef.current) {
      iframeRef.current.src = `${jitsiSrc}?retry=${Date.now()}`;
    }
  }, [connectionAttempts, maxRetries, jitsiSrc, sanitizedRoomId, trackEvent]);

  // Open in new tab
  const openInNewTab = useCallback(() => {
    trackEvent('video_call_open_new_tab', { roomId: sanitizedRoomId });
    window.open(jitsiSrc, '_blank');
  }, [jitsiSrc, sanitizedRoomId, trackEvent]);

  if (!isOpen) return null;

  const renderHelpContent = () => (
    <div className="bg-dark-800 p-4 rounded-lg shadow-lg max-w-md">
      <h3 className="text-lg font-semibold mb-2">Video Call Help</h3>
      <ul className="space-y-2 text-sm">
        <li>• Make sure your camera and microphone are connected</li>
        <li>• Allow browser permissions when prompted</li>
        <li>• Use Chrome, Firefox, or Edge for best compatibility</li>
        <li>• Check your internet connection</li>
        <li>• Try refreshing the page if issues persist</li>
        <li>• Consider using the "Join in new tab" option</li>
      </ul>
      <button
        onClick={openInNewTab}
        className="mt-4 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md text-sm w-full"
      >
        Join in new tab
      </button>
    </div>
  );

  return (
    <div className="relative">
      <div className="flex items-center justify-between p-2 bg-dark-900">
        <div className="flex items-center space-x-2">
          <span className="text-sm font-medium">
            {connectionStatus === 'connected' ? 'Connected' : 'Connecting...'}
          </span>
          {connectionStatus === 'connecting' && (
            <Loader2 className="animate-spin h-4 w-4" />
          )}
          {connectionStatus === 'connected' && (
            <Video className="h-4 w-4 text-green-500" />
          )}
        </div>
        <div className="flex items-center space-x-2">
          {connectionStatus === 'error' && (
            <button
              onClick={handleRetry}
              className="text-gray-400 hover:text-white mr-2"
              title="Retry connection"
              disabled={connectionAttempts >= maxRetries}
            >
              <RefreshCw className={`h-4 w-4 ${connectionAttempts >= maxRetries ? 'opacity-50 cursor-not-allowed' : ''}`} />
            </button>
          )}
          <button
            onClick={() => setShowHelp(!showHelp)}
            className="text-gray-400 hover:text-white"
            title="Help"
          >
            <HelpCircle className="h-5 w-5" />
          </button>
        </div>
      </div>

      {showHelp && (
        <div className="absolute right-0 top-12 z-50">
          {renderHelpContent()}
        </div>
      )}

      {error ? (
        <div className="p-4 bg-red-900/20 rounded-lg">
          <div className="flex items-start space-x-2">
            <AlertCircle className="h-5 w-5 text-red-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-red-500 font-medium">{error}</p>
              <p className="text-sm text-gray-400 mt-1">
                Try joining in a new tab or check the help section for troubleshooting.
              </p>
              <div className="flex space-x-2 mt-2">
                {connectionAttempts < maxRetries && (
                  <button
                    onClick={handleRetry}
                    className="bg-gray-700 hover:bg-gray-600 text-white px-3 py-1 rounded text-sm"
                  >
                    Retry Connection
                  </button>
                )}
                <button
                  onClick={openInNewTab}
                  className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm"
                >
                  Join in new tab
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="relative" style={{ height: '300px' }}>
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-dark-900">
              <div className="flex flex-col items-center">
                <Loader2 className="animate-spin h-8 w-8 text-blue-500" />
                <p className="mt-2 text-sm text-gray-400">
                  {connectionAttempts > 0 ? `Connection attempt ${connectionAttempts + 1}/${maxRetries + 1}...` : 'Connecting to video call...'}
                </p>
              </div>
            </div>
          )}
          <iframe
            ref={iframeRef}
            src={jitsiSrc}
            allow="camera; microphone; fullscreen; display-capture; autoplay"
            className="w-full h-full border-0"
            style={{ height: '300px' }}
            title="AlgoMate Video Call"
          />
        </div>
      )}
    </div>
  );
};

export default VideoCall; 