import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Question } from '@/types/index';

interface QuestionPanelProps {
  question: Question | null | undefined;
}

export default function QuestionPanel({ question }: QuestionPanelProps) {
  const [expanded, setExpanded] = useState(true);
  
  // Handle null or undefined question
  if (!question) {
    return (
      <div className="glass-panel overflow-hidden p-4">
        <div className="flex items-center justify-center h-32">
          <p className="text-gray-400">Loading question...</p>
        </div>
      </div>
    );
  }
  
  return (
    <div className="glass-panel overflow-hidden">
      <div 
        className="p-4 border-b border-gray-800/30 flex items-center justify-between cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-medium">{question.title}</h2>
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
            question.difficulty === 'easy' 
              ? 'bg-green-600/20 text-green-400'
              : question.difficulty === 'medium'
                ? 'bg-yellow-600/20 text-yellow-400' 
                : 'bg-red-600/20 text-red-400'
          }`}>
            {question.difficulty}
          </span>
        </div>
        {expanded ? 
          <ChevronUp className="h-5 w-5 text-gray-400" /> : 
          <ChevronDown className="h-5 w-5 text-gray-400" />
        }
      </div>
      
      {expanded && (
        <div className="p-4 overflow-y-auto max-h-[400px]">
          <div className="prose prose-invert max-w-none">
            <p className="whitespace-pre-line">{question.description}</p>
          </div>
          
          {/* Display category as a tag since tags are not in the Question type */}
          <div className="mt-4 flex flex-wrap gap-2">
            <span 
              className="bg-dark-400/40 text-gray-300 text-xs px-2 py-1 rounded-full"
            >
              {question.category}
            </span>
          </div>
        </div>
      )}
    </div>
  );
} 