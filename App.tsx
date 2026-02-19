
import React, { useState, useRef, useEffect } from 'react';
import { gemini } from './services/geminiService';
import { Message, FileData, TutorLevel, TutoringContext, MasteryStats } from './types';
import MarkdownRenderer from './components/MarkdownRenderer';
import { SAKURA_ICON } from './constants';

const PetalBackground = () => {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 opacity-40">
      {[...Array(12)].map((_, i) => (
        <div
          key={i}
          className="petal"
          style={{
            left: `${Math.random() * 100}%`,
            width: `${10 + Math.random() * 15}px`,
            height: `${10 + Math.random() * 15}px`,
            animation: `falling-petals ${10 + Math.random() * 10}s linear infinite`,
            animationDelay: `${-Math.random() * 20}s`,
          }}
        />
      ))}
    </div>
  );
};

const App: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = localStorage.getItem('sakura_messages');
    return saved ? JSON.parse(saved) : [];
  });

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const [currentFile, setCurrentFile] = useState<FileData | null>(() => {
    const saved = localStorage.getItem('sakura_current_file');
    return saved ? JSON.parse(saved) : null;
  });

  const [showWelcome, setShowWelcome] = useState(() => {
    const saved = localStorage.getItem('sakura_messages');
    return !saved || JSON.parse(saved).length === 0;
  });

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  const [context, setContext] = useState<TutoringContext>(() => {
    const saved = localStorage.getItem('sakura_context');
    const defaultMastery: MasteryStats = { score: 0, quizzesTaken: 0, topicsMastered: [], lastStudyDate: Date.now() };
    const defaultContext: TutoringContext = {
      level: TutorLevel.INTERMEDIATE,
      goal: '',
      mastery: defaultMastery,
      theme: 'light'
    };
    return saved ? JSON.parse(saved) : defaultContext;
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    localStorage.setItem('sakura_messages', JSON.stringify(messages));
    localStorage.setItem('sakura_context', JSON.stringify(context));
    localStorage.setItem('sakura_current_file', JSON.stringify(currentFile));
    
    if (context.theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [messages, context, currentFile]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages, isTyping]);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
        setIsListening(false);
      };

      recognitionRef.current.onerror = () => setIsListening(false);
      recognitionRef.current.onend = () => setIsListening(false);
    }
  }, []);

  const toggleTheme = () => {
    setContext(prev => ({ ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' }));
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      setIsListening(true);
      recognitionRef.current?.start();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    const isImageOrPdf = file.type.startsWith('image/') || file.type === 'application/pdf';
    reader.onload = (event) => {
      const fileData = { name: file.name, type: file.type, data: event.target?.result as string, isImageOrPdf };
      setCurrentFile(fileData);
      setShowWelcome(false);
      handleSendMessage(undefined, `Please explain the core concepts found within "${file.name}". Start with the most important topic for a ${context.level} student.`, fileData);
    };
    if (isImageOrPdf) reader.readAsDataURL(file);
    else reader.readAsText(file);
  };

  const speakMessage = async (text: string) => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') await ctx.resume();
      
      const pcmData = await gemini.generateSpeech(text);
      const audioBuffer = await gemini.decodeAudioData(pcmData, ctx, 24000, 1);
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(ctx.destination);
      source.start();
    } catch (err) {
      console.error("Audio playback error:", err);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent, customPrompt?: string, fileToUse?: FileData | null) => {
    e?.preventDefault();
    const userPrompt = customPrompt || input;
    const activeFile = fileToUse !== undefined ? fileToUse : currentFile;
    
    if (!userPrompt.trim() && !activeFile) return;

    const userMessage: Message = { id: Date.now().toString(), role: 'user', content: userPrompt, timestamp: Date.now() };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);
    setShowWelcome(false);

    const botMessageId = (Date.now() + 1).toString();
    setMessages(prev => [...prev, { id: botMessageId, role: 'assistant', content: '', timestamp: Date.now() }]);

    try {
      const history = messages.map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content }]
      }));

      await gemini.sendMessage(userPrompt, activeFile || undefined, (text) => {
        setMessages(prev => prev.map(m => m.id === botMessageId ? { ...m, content: text } : m));
      }, history);
    } catch (error) {
      console.error("Chat Session Error:", error);
      setMessages(prev => prev.map(m => m.id === botMessageId ? { ...m, content: "My apologies, I've encountered a connection issue. Shall we try again?" } : m));
    } finally {
      setIsTyping(false);
    }
  };

  const handleQuizComplete = (score: number) => {
    setContext(prev => ({
      ...prev,
      mastery: {
        ...prev.mastery,
        score: prev.mastery.score + score,
        quizzesTaken: prev.mastery.quizzesTaken + 1,
        lastStudyDate: Date.now()
      }
    }));
  };

  const resetAll = () => {
    if (window.confirm("Are you sure you want to reset all progress and history? This cannot be undone.")) {
      localStorage.clear();
      window.location.reload();
    }
  };

  return (
    <div className={`flex h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-300 relative`}>
      {showWelcome && <PetalBackground />}
      
      {/* Navigation Sidebar */}
      <aside className={`${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 fixed lg:relative z-40 w-80 h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-transform duration-300 shadow-xl lg:shadow-none flex flex-col`}>
        <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            {SAKURA_ICON}
            <h1 className="text-xl font-bold font-sakura tracking-tight bg-gradient-to-r from-pink-600 to-indigo-600 bg-clip-text text-transparent">Sakura Explain</h1>
          </div>
          <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg">
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
          <section>
            <h2 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4">Topic Context</h2>
            {currentFile ? (
              <div className="p-3 bg-pink-50/50 dark:bg-pink-900/10 border border-pink-100 dark:border-pink-900/30 rounded-xl flex items-center gap-3 animate-fade-in">
                <div className="w-10 h-10 bg-pink-500 text-white rounded-lg flex items-center justify-center font-bold text-xs">
                  {currentFile.type.includes('image') ? 'IMG' : currentFile.type.includes('pdf') ? 'PDF' : 'DOC'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate">{currentFile.name}</p>
                  <button onClick={() => setCurrentFile(null)} className="text-[10px] text-pink-600 font-bold hover:underline">Remove Context</button>
                </div>
              </div>
            ) : (
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="w-full p-6 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl hover:border-pink-300 dark:hover:border-pink-900 transition-all group"
              >
                <div className="text-slate-400 dark:text-slate-600 group-hover:text-pink-500 transition-colors text-center">
                  <svg className="w-8 h-8 mx-auto mb-2 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  <p className="text-sm font-semibold">Upload Source</p>
                  <p className="text-[10px] mt-1">PDF, Images, or Text</p>
                </div>
              </button>
            )}
            <input type="file" ref={fileInputRef} onChange={handleFileUpload} className="hidden" accept="image/*,.pdf,.txt,.md" />
          </section>

          <section>
            <h2 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-4">Session Control</h2>
            <div className="space-y-2">
              <button onClick={toggleTheme} className="w-full p-3 rounded-xl flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                <span className="text-sm">Appearance</span>
                <span className="text-xs font-bold uppercase tracking-wider">{context.theme} Mode</span>
              </button>
              <div className="w-full p-3 rounded-xl flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
                <span className="text-sm">Explanation Depth</span>
                <select 
                  value={context.level} 
                  onChange={(e) => setContext(prev => ({ ...prev, level: e.target.value as TutorLevel }))}
                  className="bg-transparent text-xs font-bold uppercase focus:outline-none text-pink-600 cursor-pointer"
                >
                  {Object.values(TutorLevel).map(l => <option key={l} value={l} className="bg-white dark:bg-slate-900">{l}</option>)}
                </select>
              </div>
              <button onClick={resetAll} className="w-full p-3 rounded-xl flex items-center justify-between bg-rose-50 dark:bg-rose-900/10 text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-900/20 transition-colors mt-4">
                <span className="text-sm font-medium">Reset Session</span>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          </section>
        </div>
      </aside>

      {/* Primary Chat Viewport */}
      <main className="flex-1 flex flex-col relative min-w-0 bg-white/50 dark:bg-slate-950/50 backdrop-blur-sm">
        <header className="h-16 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-6 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-30">
          <button onClick={() => setIsSidebarOpen(true)} className="lg:hidden p-2 -ml-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="flex-1 flex justify-center lg:justify-start lg:ml-4">
             <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-pink-500 animate-pulse"></span>
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Concept Explanation Live</span>
             </div>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => setMessages([])} className="text-xs font-bold text-pink-600 hover:bg-pink-50 dark:hover:bg-pink-900/20 px-4 py-2 rounded-full transition-all">Clear Chat</button>
          </div>
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-8 lg:px-12 custom-scrollbar z-10">
          {showWelcome ? (
            <div className="max-w-3xl mx-auto text-center space-y-12 mt-12 animate-fade-in">
              <div className="w-32 h-32 bg-gradient-to-br from-pink-500 to-indigo-500 rounded-[2.5rem] mx-auto flex items-center justify-center shadow-2xl shadow-pink-500/20 rotate-12 transition-transform hover:rotate-0 duration-500">
                <div className="-rotate-12 transform scale-[2.2]">
                  {SAKURA_ICON}
                </div>
              </div>
              <div className="space-y-4">
                <h1 className="text-5xl lg:text-7xl font-sakura font-bold text-slate-950 dark:text-white tracking-tight">Elegance in Insight.</h1>
                <p className="text-xl text-slate-500 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed font-medium">
                  Welcome. I am Sakura, your dedicated concept architect. Upload a document or type a topic, and I will explain it with surgical precision.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-12">
                {[
                  { title: "Theoretical Breakdown", desc: "Explain the 'Why' and 'How' behind complex logic", icon: "💡" },
                  { title: "Architecture Flow", icon: "🗺️", desc: "Visual and textual walkthrough of technical systems" },
                  { title: "Technical Deep Dive", icon: "🔍", desc: "Detailed explanations for advanced engineering concepts" },
                  { title: "Audio Insight", icon: "🔊", desc: "Listen to a crystal-clear narration of the topic" }
                ].map((item, idx) => (
                  <button 
                    key={idx}
                    onClick={() => handleSendMessage(undefined, `Explain this topic to me: ${item.title}`)}
                    className="p-6 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-3xl hover:border-pink-400 dark:hover:border-pink-600 transition-all text-left group shadow-lg shadow-pink-500/5 hover:translate-y-[-4px]"
                  >
                    <span className="text-3xl mb-3 block">{item.icon}</span>
                    <h3 className="font-bold text-lg group-hover:text-pink-600 transition-colors">{item.title}</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">{item.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto space-y-16">
              {messages.map((m) => (
                <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'} animate-fade-in`}>
                  <div className={`group relative max-w-[95%] lg:max-w-[85%] ${m.role === 'user' ? 'bg-indigo-600 text-white p-6 rounded-[2rem] rounded-tr-none shadow-xl shadow-indigo-600/10' : 'w-full'}`}>
                    {m.role === 'assistant' ? (
                      <div className="space-y-4">
                        <MarkdownRenderer content={m.content} onQuizComplete={handleQuizComplete} />
                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity pt-6 border-t border-slate-100 dark:border-slate-800">
                           <button 
                             onClick={() => speakMessage(m.content)}
                             className="p-3 bg-slate-50 dark:bg-slate-800 hover:bg-pink-50 dark:hover:bg-pink-900/30 text-slate-400 hover:text-pink-500 rounded-xl transition-all shadow-sm"
                             title="Listen to Insight"
                           >
                             <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                             </svg>
                           </button>
                        </div>
                      </div>
                    ) : (
                      <p className="leading-relaxed font-semibold text-lg">{m.content}</p>
                    )}
                  </div>
                </div>
              ))}
              {isTyping && (
                <div className="flex items-center gap-3 text-pink-500 font-black text-xs uppercase tracking-[0.3em] animate-pulse">
                  <span className="w-2 h-2 rounded-full bg-pink-500"></span>
                  Sakura is constructing clarity...
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-4 lg:p-8 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 z-20">
          <form onSubmit={(e) => handleSendMessage(e)} className="max-w-4xl mx-auto">
            <div className="relative flex items-end gap-3 bg-slate-50 dark:bg-slate-800 p-2 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-inner focus-within:ring-4 focus-within:ring-pink-500/10 focus-within:border-pink-500/30 transition-all duration-300">
              <button 
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-4 text-slate-400 hover:text-pink-500 transition-colors mb-1 rounded-full hover:bg-white dark:hover:bg-slate-700 shadow-sm"
                title="Attach Source Material"
              >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                </svg>
              </button>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="Topic to explain..."
                className="flex-1 bg-transparent border-none focus:ring-0 resize-none py-4 px-2 max-h-48 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 text-lg font-medium"
                rows={1}
              />
              <div className="flex items-center gap-2 mb-1 pr-2">
                <button 
                  type="button"
                  onClick={toggleListening}
                  className={`p-4 rounded-full transition-all ${isListening ? 'bg-rose-500 text-white animate-pulse shadow-lg shadow-rose-500/40' : 'text-slate-400 hover:bg-white dark:hover:bg-slate-700'}`}
                  title="Speak Topic"
                >
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                </button>
                <button 
                  type="submit"
                  disabled={!input.trim() && !currentFile}
                  className="p-4 bg-gradient-to-br from-pink-500 to-indigo-600 text-white rounded-full shadow-xl shadow-pink-500/20 hover:scale-105 active:scale-95 disabled:opacity-30 disabled:grayscale transition-all"
                  title="Explain Topic"
                >
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </button>
              </div>
            </div>
            <p className="text-[9px] text-center mt-4 text-slate-400 dark:text-slate-600 font-black uppercase tracking-[0.4em]">Wisdom • Clarity • Explanation • Sakura</p>
          </form>
        </div>
      </main>
    </div>
  );
};

export default App;
