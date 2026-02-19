
import React from 'react';
import MermaidRenderer from './MermaidRenderer';
import QuizRenderer from './QuizRenderer';

interface MarkdownRendererProps {
  content: string;
  onQuizComplete?: (score: number) => void;
}

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, onQuizComplete }) => {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  
  let currentMermaid: string[] = [];
  let isMermaid = false;
  
  let currentQuiz: string[] = [];
  let isQuiz = false;

  const parseInline = (text: string, key: string | number) => {
    let parts: (string | React.ReactNode)[] = [text];
    
    // Bold: **text**
    parts = parts.flatMap((p, idx) => {
      if (typeof p !== 'string') return p;
      const fragments = p.split(/(\*\*.*?\*\*)/g);
      return fragments.map((f, i) => f.startsWith('**') && f.endsWith('**') ? 
        <strong key={`${key}-b-${idx}-${i}`} className="font-bold text-slate-900 dark:text-white">{f.slice(2, -2)}</strong> : f);
    });

    // Code: `code`
    parts = parts.flatMap((p, idx) => {
      if (typeof p !== 'string') return p;
      const fragments = p.split(/(`.*?`)/g);
      return fragments.map((f, i) => f.startsWith('`') && f.endsWith('`') ? 
        <code key={`${key}-c-${idx}-${i}`} className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-pink-600 dark:text-pink-400 font-mono text-sm border border-slate-200 dark:border-slate-700">{f.slice(1, -1)}</code> : f);
    });

    return parts;
  };

  lines.forEach((line, i) => {
    const trimmed = line.trim();

    if (trimmed.startsWith('```mermaid')) {
      isMermaid = true;
      return;
    }
    if (isMermaid && trimmed.startsWith('```')) {
      elements.push(<MermaidRenderer key={`mermaid-${i}`} chart={currentMermaid.join('\n')} />);
      currentMermaid = [];
      isMermaid = false;
      return;
    }
    if (isMermaid) {
      currentMermaid.push(line);
      return;
    }

    if (trimmed.startsWith('```quiz')) {
      isQuiz = true;
      return;
    }
    if (isQuiz && trimmed.startsWith('```')) {
      try {
        const quizObj = JSON.parse(currentQuiz.join('\n'));
        elements.push(<QuizRenderer key={`quiz-${i}`} quizData={quizObj} onComplete={onQuizComplete || (() => {})} />);
      } catch (e) {
        elements.push(<p key={`err-${i}`} className="text-rose-500 text-xs py-2 italic">Output format error in assessment module.</p>);
      }
      currentQuiz = [];
      isQuiz = false;
      return;
    }
    if (isQuiz) {
      currentQuiz.push(line);
      return;
    }

    // Standard Markdown Headers with improved spacing
    if (trimmed.startsWith('# ')) {
      elements.push(<h1 key={i} className="text-3xl font-sakura font-bold text-slate-950 dark:text-white mt-12 mb-6 border-b border-slate-200 dark:border-slate-800 pb-4 leading-tight">{parseInline(trimmed.slice(2), i)}</h1>);
    } else if (trimmed.startsWith('## ')) {
      elements.push(<h2 key={i} className="text-2xl font-sakura font-bold text-slate-900 dark:text-slate-100 mt-10 mb-4 flex items-center gap-3">
        <span className="w-1.5 h-6 bg-pink-500 rounded-full hidden sm:block"></span>
        {parseInline(trimmed.slice(3), i)}
      </h2>);
    } else if (trimmed.startsWith('### ')) {
      elements.push(<h3 key={i} className="text-xl font-bold text-slate-800 dark:text-slate-200 mt-8 mb-3">{parseInline(trimmed.slice(4), i)}</h3>);
    } 
    // Blockquotes with elegant styling
    else if (trimmed.startsWith('>')) {
      elements.push(<blockquote key={i} className="border-l-4 border-pink-500 pl-6 py-4 my-8 bg-pink-50/30 dark:bg-pink-900/10 rounded-r-2xl text-slate-700 dark:text-slate-300 italic text-lg shadow-sm border border-slate-100 dark:border-slate-800 border-l-4">
        {parseInline(trimmed.slice(1).trim(), i)}
      </blockquote>);
    }
    // Lists with perfect bullet alignment
    else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      elements.push(<div key={i} className="flex gap-4 mb-3 ml-4">
        <span className="text-pink-500 font-black mt-1 flex-shrink-0">/</span>
        <span className="text-slate-700 dark:text-slate-300 leading-relaxed">{parseInline(trimmed.slice(2), i)}</span>
      </div>);
    }
    else if (/^\d+\./.test(trimmed)) {
      const parts = trimmed.split('.');
      elements.push(<div key={i} className="flex gap-4 mb-4 ml-0">
        <span className="text-slate-400 dark:text-slate-500 font-bold min-w-[1.5rem] mt-1 text-sm">{parts[0]}.</span>
        <span className="text-slate-700 dark:text-slate-300 flex-1 leading-relaxed">{parseInline(parts.slice(1).join('.').trim(), i)}</span>
      </div>);
    }
    // Paragraphs
    else if (trimmed.length > 0) {
      elements.push(<p key={i} className="mb-6 text-slate-700 dark:text-slate-300 leading-relaxed text-lg font-normal">{parseInline(line, i)}</p>);
    } else {
      elements.push(<div key={i} className="h-4" />);
    }
  });
  
  return <div className="prose-layout selection:bg-pink-100 dark:selection:bg-pink-900/30">{elements}</div>;
};

export default MarkdownRenderer;
