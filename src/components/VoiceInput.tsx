import React, { useState, useEffect } from 'react';
import { correctTone } from '../utils/toneAgent';

interface VoiceInputProps {
  onTranscript: (text: string) => void;
}

// Simple Tamil to English word translations
const tamilToEnglish: Record<string, string> = {
  'நான்': 'I',
  'நாங்கள்': 'We',
  'வேண்டும்': 'need',
  'இருக்கிறது': 'is',
  'இல்லை': 'no',
  'நல்ல': 'good',
  'கெட்ட': 'bad',
  'சாப்பாடு': 'food',
  'தண்ணீர்': 'water',
  'பஸ்': 'bus',
  'கழிவறை': 'toilet',
  'சுத்தம்': 'cleanliness',
  'வகுப்பு': 'class',
  'ஆசிரியர்': 'teacher',
  'மாணவர்': 'student',
  'கல்லூரி': 'college',
  'பிரச்சனை': 'problem',
  'தீர்வு': 'solution',
  'உதவி': 'help',
  'நன்றி': 'thanks',
};

const VoiceInput: React.FC<VoiceInputProps> = ({ onTranscript }) => {
  const [isListening, setIsListening] = useState(false);
  const [language, setLanguage] = useState<'ta-IN' | 'en-US'>('en-US');
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    // Check if speech recognition is supported
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      setSupported(false);
    }
  }, []);

  const translateTamilToEnglish = (text: string): string => {
    let translated = text;
    Object.entries(tamilToEnglish).forEach(([tamil, english]) => {
      translated = translated.replace(new RegExp(tamil, 'g'), english);
    });
    return translated;
  };

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      alert('Voice input is not supported in this browser. Please use Chrome.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = language;
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: any) => {
      let transcript = event.results[0][0].transcript;
      
      // If Tamil, translate to English
      if (language === 'ta-IN') {
        transcript = translateTamilToEnglish(transcript);
      }

      // 🤖 Run Jigsaw Tone Agent on voice input before passing up
      const toneResult = correctTone(transcript);
      onTranscript(toneResult.correctedText);
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  };

  if (!supported) {
    return null;
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => setLanguage(language === 'en-US' ? 'ta-IN' : 'en-US')}
        className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 transition-all"
        title="Toggle language"
      >
        {language === 'ta-IN' ? 'தமிழ்' : 'EN'}
      </button>
      <button
        type="button"
        onClick={startListening}
        disabled={isListening}
        className={`p-2 rounded-xl transition-all ${
          isListening
            ? 'bg-red-500 text-white animate-pulse'
            : 'bg-amber-100 text-amber-600 hover:bg-amber-200'
        }`}
        title={isListening ? 'Listening...' : 'Click to speak'}
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
        </svg>
      </button>
    </div>
  );
};

export default VoiceInput;
