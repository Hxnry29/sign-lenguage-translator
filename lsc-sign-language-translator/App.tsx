
import React, { useState, useRef, useCallback } from 'react';
import { Camera, Play, StopCircle, Trash2, Loader, Bot } from 'lucide-react';
import { getGlossFromImage, getSentenceFromGlosses } from './services/geminiService';

const App: React.FC = () => {
  const [isDetecting, setIsDetecting] = useState<boolean>(false);
  const [recognizedGlosses, setRecognizedGlosses] = useState<string[]>([]);
  const [finalSentence, setFinalSentence] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // Fix: Use 'number' for interval ID in browser environments instead of 'NodeJS.Timeout'.
  const detectionIntervalRef = useRef<number | null>(null);

  const startCamera = useCallback(async () => {
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720, facingMode: 'user' },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      streamRef.current = stream;
      setIsStreaming(true);
      setError(null);
    } catch (err) {
      console.error('Error accessing camera:', err);
      setError('No se pudo acceder a la cámara. Por favor, revisa los permisos en tu navegador.');
      setIsStreaming(false);
    }
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
        videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
  };

  const captureAndProcessFrame = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current) return;

    setIsLoading(true);

    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');
    if (context) {
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = canvas.toDataURL('image/jpeg');
      const base64Data = imageData.split(',')[1];
      
      try {
        const gloss = await getGlossFromImage(base64Data);
        if (gloss && gloss.toLowerCase() !== '[no se reconoce]' && gloss.toLowerCase() !== 'no se reconoce') {
          setRecognizedGlosses(prev => {
            if (prev.length === 0 || prev[prev.length - 1] !== gloss) {
              return [...prev, gloss];
            }
            return prev;
          });
        }
      } catch (e) {
        console.error('Error processing frame:', e);
        setError('Hubo un error al procesar la seña.');
      }
    }
    setIsLoading(false);
  }, []);

  const startDetection = () => {
    if (!isStreaming) {
        startCamera().then(() => {
            setIsDetecting(true);
            setFinalSentence('');
            detectionIntervalRef.current = setInterval(captureAndProcessFrame, 3000);
        });
    } else {
        setIsDetecting(true);
        setFinalSentence('');
        detectionIntervalRef.current = setInterval(captureAndProcessFrame, 3000);
    }
  };

  const stopDetection = useCallback(async () => {
    setIsDetecting(false);
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = null;
    }
    stopCamera();

    if (recognizedGlosses.length > 0) {
      setIsLoading(true);
      try {
        const sentence = await getSentenceFromGlosses(recognizedGlosses);
        setFinalSentence(sentence);
      } catch (e) {
        console.error('Error constructing sentence:', e);
        setError('Hubo un error al construir la frase final.');
      }
      setIsLoading(false);
    }
  }, [recognizedGlosses, stopCamera]);

  const handleClear = () => {
    setRecognizedGlosses([]);
    setFinalSentence('');
    setError(null);
    if (isDetecting) {
        stopDetection();
    }
    if(!isStreaming){
        startCamera();
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 flex flex-col p-4 md:p-8 font-sans">
      <header className="w-full max-w-7xl mx-auto text-center mb-8">
        <h1 className="text-4xl md:text-5xl font-bold text-cyan-400">Traductor de LSC</h1>
        <p className="text-lg text-gray-400 mt-2">Intérprete de Lengua de Señas Colombiana a texto en tiempo real</p>
      </header>

      <main className="w-full max-w-7xl mx-auto flex-grow flex flex-col lg:flex-row gap-8">
        {/* Left Column: Video and Controls */}
        <div className="lg:w-1/2 flex flex-col bg-gray-800 rounded-xl shadow-2xl p-6">
          <div className="relative w-full aspect-video bg-gray-900 rounded-lg overflow-hidden flex items-center justify-center mb-4">
            <video ref={videoRef} className={`w-full h-full object-cover transform -scale-x-100 ${!isStreaming && 'hidden'}`} playsInline autoPlay muted />
            {!isStreaming && (
                <div className="flex flex-col items-center text-gray-500">
                    <Camera size={64} />
                    <p className="mt-2">La cámara está apagada</p>
                </div>
            )}
            {isLoading && isDetecting && (
                <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
                    <Loader className="animate-spin text-cyan-400" size={48} />
                </div>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
             {!isDetecting ? (
                 <button 
                    onClick={startDetection} 
                    className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 bg-cyan-500 hover:bg-cyan-600 text-white font-semibold rounded-lg shadow-md transition-all duration-300 transform hover:scale-105 disabled:bg-gray-600 disabled:cursor-not-allowed"
                 >
                     <Play size={20} />
                     Iniciar Detección
                 </button>
             ) : (
                 <button 
                    onClick={stopDetection} 
                    className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-lg shadow-md transition-all duration-300 transform hover:scale-105"
                 >
                     <StopCircle size={20} />
                     Detener Detección
                 </button>
             )}
            <button 
                onClick={handleClear}
                className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 bg-gray-600 hover:bg-gray-700 text-white font-semibold rounded-lg shadow-md transition-all duration-300 transform hover:scale-105"
            >
                <Trash2 size={20} />
                Limpiar
            </button>
          </div>
        </div>

        {/* Right Column: Results */}
        <div className="lg:w-1/2 flex flex-col bg-gray-800 rounded-xl shadow-2xl p-6">
          <div className="flex-grow flex flex-col gap-6">
            <div>
              <h2 className="text-xl font-semibold text-cyan-400 mb-3">Glosas Reconocidas</h2>
              <div className="bg-gray-900 rounded-lg p-4 min-h-[120px] flex flex-wrap gap-2 items-start">
                {recognizedGlosses.length > 0 ? (
                  recognizedGlosses.map((gloss, index) => (
                    <span key={index} className="bg-cyan-800 text-cyan-100 text-sm font-medium px-3 py-1 rounded-full animate-fade-in">
                      {gloss}
                    </span>
                  ))
                ) : (
                  <p className="text-gray-500">Esperando señas...</p>
                )}
              </div>
            </div>
            <div className="flex-1 flex flex-col">
              <h2 className="text-xl font-semibold text-cyan-400 mb-3">Frase Construida</h2>
              <div className="bg-gray-900 rounded-lg p-4 flex-grow flex items-center justify-center relative">
                 {isLoading && !isDetecting && (
                    <div className="absolute inset-0 bg-gray-900 bg-opacity-80 flex flex-col items-center justify-center rounded-lg">
                        <Bot size={40} className="text-cyan-400 mb-2"/>
                        <p className="text-cyan-400">Construyendo frase...</p>
                    </div>
                 )}
                 {finalSentence ? (
                    <p className="text-2xl text-center font-medium text-white">{finalSentence}</p>
                 ) : (
                    <p className="text-gray-500 text-center">Aquí aparecerá la traducción final.</p>
                 )}
              </div>
            </div>
          </div>
        </div>
      </main>

      <canvas ref={canvasRef} className="hidden"></canvas>
      
      {error && (
        <div className="fixed bottom-4 right-4 bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg animate-fade-in">
            {error}
        </div>
      )}
    </div>
  );
};

export default App;
