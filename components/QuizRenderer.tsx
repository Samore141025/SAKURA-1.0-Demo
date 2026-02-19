
import React, { useState } from 'react';
import { QuizQuestion } from '../types';

interface QuizRendererProps {
  quizData: { questions: QuizQuestion[] };
  onComplete: (score: number) => void;
}

const QuizRenderer: React.FC<QuizRendererProps> = ({ quizData, onComplete }) => {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [score, setScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);

  const handleSelect = (index: number) => {
    if (showFeedback) return;
    setSelectedOption(index);
  };

  const handleCheck = () => {
    if (selectedOption === null) return;
    const isCorrect = selectedOption === quizData.questions[currentQuestion].correctAnswer;
    if (isCorrect) setScore(s => s + 1);
    setShowFeedback(true);
  };

  const handleNext = () => {
    if (currentQuestion < quizData.questions.length - 1) {
      setCurrentQuestion(q => q + 1);
      setSelectedOption(null);
      setShowFeedback(false);
    } else {
      setIsFinished(true);
      onComplete(score + (selectedOption === quizData.questions[currentQuestion].correctAnswer ? 1 : 0));
    }
  };

  if (isFinished) {
    return (
      <div className="bg-gradient-to-br from-pink-50 to-indigo-50 p-6 rounded-2xl border border-pink-100 text-center space-y-4">
        <h3 className="text-2xl font-sakura font-bold text-pink-700">Quiz Complete! 🌸</h3>
        <p className="text-3xl font-bold text-slate-800">{score} / {quizData.questions.length}</p>
        <p className="text-slate-600">You've gained mastery points. Keep blooming!</p>
      </div>
    );
  }

  const q = quizData.questions[currentQuestion];

  return (
    <div className="bg-white p-6 rounded-2xl border-2 border-pink-100 shadow-lg space-y-6">
      <div className="flex justify-between items-center text-xs font-bold uppercase tracking-widest text-pink-400">
        <span>Question {currentQuestion + 1} of {quizData.questions.length}</span>
        <span>Score: {score}</span>
      </div>
      <h3 className="text-lg font-semibold text-slate-800 leading-snug">{q.question}</h3>
      <div className="space-y-3">
        {q.options.map((opt, i) => (
          <button
            key={i}
            onClick={() => handleSelect(i)}
            className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
              selectedOption === i 
                ? (showFeedback ? (i === q.correctAnswer ? 'bg-emerald-50 border-emerald-500' : 'bg-rose-50 border-rose-500') : 'bg-pink-50 border-pink-500')
                : (showFeedback && i === q.correctAnswer ? 'bg-emerald-50 border-emerald-500' : 'bg-slate-50 border-slate-200 hover:border-pink-200')
            }`}
          >
            <span className="flex items-center gap-3">
              <span className={`w-6 h-6 rounded-full border flex items-center justify-center text-xs ${selectedOption === i ? 'bg-pink-500 text-white border-pink-500' : 'bg-white border-slate-300'}`}>
                {String.fromCharCode(65 + i)}
              </span>
              {opt}
            </span>
          </button>
        ))}
      </div>
      {showFeedback && (
        <div className={`p-4 rounded-xl text-sm ${selectedOption === q.correctAnswer ? 'bg-emerald-50 text-emerald-800 border border-emerald-100' : 'bg-rose-50 text-rose-800 border border-rose-100'}`}>
          <p className="font-bold mb-1">{selectedOption === q.correctAnswer ? 'Correct!' : 'Not quite.'}</p>
          <p>{q.explanation}</p>
        </div>
      )}
      <div className="flex justify-end">
        {!showFeedback ? (
          <button 
            disabled={selectedOption === null}
            onClick={handleCheck}
            className="px-6 py-2 bg-pink-500 text-white rounded-lg font-bold disabled:bg-slate-200 shadow-md hover:bg-pink-600 transition-colors"
          >
            Check Answer
          </button>
        ) : (
          <button 
            onClick={handleNext}
            className="px-6 py-2 bg-slate-800 text-white rounded-lg font-bold shadow-md hover:bg-slate-700 transition-colors"
          >
            {currentQuestion === quizData.questions.length - 1 ? 'Finish' : 'Next Question'}
          </button>
        )}
      </div>
    </div>
  );
};

export default QuizRenderer;
