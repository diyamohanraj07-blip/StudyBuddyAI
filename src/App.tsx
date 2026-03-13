import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  CheckSquare, 
  Brain, 
  Layers, 
  BarChart3, 
  Plus, 
  ChevronRight,
  Loader2,
  Trash2,
  CheckCircle2,
  Circle,
  HelpCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

import { Lecture, Task, Flashcard, QuizItem, KeyConcept, ChartDataItem } from './types';
import { processLecture, generateMindGame } from './services/gemini';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import Markdown from 'react-markdown';

export default function App() {
  const [activeTab, setActiveTab] = useState<'lectures' | 'tasks' | 'games' | 'flashcards'>('lectures');
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchLectures();
    fetchTasks();
  }, []);

  const fetchLectures = async () => {
    const res = await fetch('/api/lectures');
    const data = await res.json();
    setLectures(data);
  };

  const fetchTasks = async () => {
    const res = await fetch('/api/tasks');
    const data = await res.json();
    setTasks(data);
  };

  return (
    <div className="min-h-screen bg-[#F5F5F5] text-[#1A1A1A] font-sans">
      {/* Sidebar */}
      <div className="fixed left-0 top-0 h-full w-64 bg-white border-r border-black/5 flex flex-col p-6 z-20">
        <div className="flex items-center gap-3 mb-12">
          <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center text-white">
            <BookOpen size={24} />
          </div>
          <h1 className="text-xl font-bold tracking-tight">StudyBuddy AI</h1>
        </div>

        <nav className="space-y-2 flex-1">
          <NavButton 
            active={activeTab === 'lectures'} 
            onClick={() => setActiveTab('lectures')}
            icon={<BarChart3 size={20} />}
            label="Lectures"
          />
          <NavButton 
            active={activeTab === 'tasks'} 
            onClick={() => setActiveTab('tasks')}
            icon={<CheckSquare size={20} />}
            label="Daily Tasks"
          />
          <NavButton 
            active={activeTab === 'games'} 
            onClick={() => setActiveTab('games')}
            icon={<Brain size={20} />}
            label="Mind Games"
          />
          <NavButton 
            active={activeTab === 'flashcards'} 
            onClick={() => setActiveTab('flashcards')}
            icon={<Layers size={20} />}
            label="Flashcards"
          />
        </nav>

        <div className="mt-auto pt-6 border-t border-black/5">
          <p className="text-xs text-black/40 font-medium uppercase tracking-wider">Powered by Gemini</p>
        </div>
      </div>

      {/* Main Content */}
      <main className="ml-64 p-10 max-w-6xl mx-auto">
        <AnimatePresence mode="wait">
          {activeTab === 'lectures' && (
            <motion.div 
              key="lectures"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <LecturesView lectures={lectures} onRefresh={fetchLectures} onTaskAdded={fetchTasks} />
            </motion.div>
          )}
          {activeTab === 'tasks' && (
            <motion.div 
              key="tasks"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <TasksView tasks={tasks} onRefresh={fetchTasks} />
            </motion.div>
          )}
          {activeTab === 'games' && (
            <motion.div 
              key="games"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <MindGamesView />
            </motion.div>
          )}
          {activeTab === 'flashcards' && (
            <motion.div 
              key="flashcards"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <FlashcardsView lectures={lectures} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200",
        active 
          ? "bg-emerald-50 text-emerald-600 font-semibold" 
          : "text-black/60 hover:bg-black/5 hover:text-black"
      )}
    >
      {icon}
      <span>{label}</span>
      {active && <motion.div layoutId="active-pill" className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-500" />}
    </button>
  );
}

// --- Sub-Views ---

function LecturesView({ lectures, onRefresh, onTaskAdded }: { lectures: Lecture[], onRefresh: () => void, onTaskAdded: () => void }) {
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedLecture, setSelectedLecture] = useState<Lecture | null>(null);

  const handleProcess = async () => {
    if (!title || !content) return;
    setLoading(true);
    try {
      const result = await processLecture(content);
      
      // Save to DB
      const res = await fetch('/api/lectures', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          content,
          summary: result.summary,
          notes: JSON.stringify({
            notes: result.notes,
            keyConcepts: result.keyConcepts,
            chartData: result.chartData,
            quiz: result.quiz
          })
        })
      });
      
      const { id } = await res.json();

      // Save flashcards
      for (const concept of result.keyConcepts) {
        await fetch('/api/flashcards', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lecture_id: id,
            front: concept.concept,
            back: concept.definition
          })
        });
      }

      // Save suggested tasks
      for (const taskTitle of result.suggestedTasks) {
        await fetch('/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: taskTitle,
            due_date: new Date().toISOString().split('T')[0]
          })
        });
      }

      onRefresh();
      onTaskAdded();
      setIsAdding(false);
      setTitle('');
      setContent('');
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  if (selectedLecture) {
    const data = JSON.parse(selectedLecture.notes);
    return (
      <div className="space-y-8">
        <button 
          onClick={() => setSelectedLecture(null)}
          className="text-sm font-medium text-black/40 hover:text-black flex items-center gap-2"
        >
          <ChevronRight size={16} className="rotate-180" />
          Back to Lectures
        </button>

        <div className="flex justify-between items-end">
          <div>
            <h2 className="text-3xl font-bold tracking-tight mb-2">{selectedLecture.title}</h2>
            <p className="text-black/40 text-sm">{new Date(selectedLecture.created_at).toLocaleDateString()}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <section className="bg-white p-8 rounded-2xl shadow-sm border border-black/5">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <BookOpen size={20} className="text-emerald-500" />
                Summary
              </h3>
              <div className="prose prose-sm max-w-none text-black/80">
                <Markdown>{selectedLecture.summary}</Markdown>
              </div>
            </section>

            <section className="bg-white p-8 rounded-2xl shadow-sm border border-black/5">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <Layers size={20} className="text-emerald-500" />
                Study Notes
              </h3>
              <ul className="space-y-3">
                {data.notes.map((note: string, i: number) => (
                  <li key={i} className="flex gap-3 text-black/80">
                    <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                    {note}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="space-y-8">
            <section className="bg-white p-8 rounded-2xl shadow-sm border border-black/5">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <BarChart3 size={20} className="text-emerald-500" />
                Topic Analysis
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                    <XAxis dataKey="name" hide />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                      {data.chartData.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={['#10b981', '#3b82f6', '#f59e0b', '#ef4444'][index % 4]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="bg-white p-8 rounded-2xl shadow-sm border border-black/5">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                <HelpCircle size={20} className="text-emerald-500" />
                Quick Quiz
              </h3>
              <div className="space-y-6">
                {data.quiz.map((q: QuizItem, i: number) => (
                  <div key={i} className="space-y-3">
                    <p className="text-sm font-semibold">{i + 1}. {q.question}</p>
                    <div className="grid grid-cols-1 gap-2">
                      {q.options.map((opt, j) => (
                        <button 
                          key={j}
                          className="text-left text-xs p-3 rounded-lg border border-black/5 hover:bg-emerald-50 hover:border-emerald-200 transition-colors"
                          onClick={() => alert(opt === q.answer ? "Correct!" : `Incorrect. The answer is: ${q.answer}`)}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Lectures</h2>
          <p className="text-black/40">Summarize and analyze your study material</p>
        </div>
        <button 
          onClick={() => setIsAdding(true)}
          className="bg-emerald-500 text-white px-6 py-3 rounded-xl font-semibold flex items-center gap-2 hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/20"
        >
          <Plus size={20} />
          New Lecture
        </button>
      </div>

      {isAdding && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white p-8 rounded-2xl shadow-sm border border-black/5 space-y-4"
        >
          <input 
            type="text" 
            placeholder="Lecture Title (e.g., Intro to Quantum Physics)"
            className="w-full text-xl font-bold outline-none border-b border-black/5 pb-2 focus:border-emerald-500 transition-colors"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <textarea 
            placeholder="Paste your lecture notes or transcript here..."
            className="w-full h-64 outline-none resize-none text-black/70 leading-relaxed"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          <div className="flex justify-end gap-3 pt-4">
            <button 
              onClick={() => setIsAdding(false)}
              className="px-6 py-3 rounded-xl font-semibold text-black/40 hover:text-black transition-colors"
            >
              Cancel
            </button>
            <button 
              onClick={handleProcess}
              disabled={loading || !title || !content}
              className="bg-emerald-500 text-white px-8 py-3 rounded-xl font-semibold flex items-center gap-2 hover:bg-emerald-600 transition-colors disabled:opacity-50"
            >
              {loading ? <Loader2 className="animate-spin" size={20} /> : <Plus size={20} />}
              Process with AI
            </button>
          </div>
        </motion.div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {lectures.map((lecture) => (
          <button 
            key={lecture.id}
            onClick={() => setSelectedLecture(lecture)}
            className="bg-white p-6 rounded-2xl shadow-sm border border-black/5 text-left hover:border-emerald-500/30 transition-all group"
          >
            <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-500 mb-4 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
              <BookOpen size={24} />
            </div>
            <h3 className="font-bold text-lg mb-2 line-clamp-1">{lecture.title}</h3>
            <p className="text-black/40 text-xs mb-4">{new Date(lecture.created_at).toLocaleDateString()}</p>
            <p className="text-black/60 text-sm line-clamp-3 mb-6">{lecture.summary}</p>
            <div className="flex items-center text-emerald-600 text-xs font-bold uppercase tracking-wider">
              View Analysis
              <ChevronRight size={14} className="ml-1" />
            </div>
          </button>
        ))}
        {lectures.length === 0 && !isAdding && (
          <div className="col-span-full py-20 text-center">
            <div className="w-20 h-20 bg-black/5 rounded-full flex items-center justify-center mx-auto mb-6 text-black/20">
              <BookOpen size={40} />
            </div>
            <h3 className="text-lg font-bold text-black/40">No lectures yet</h3>
            <p className="text-black/30 text-sm">Add your first lecture to start learning</p>
          </div>
        )}
      </div>
    </div>
  );
}

function TasksView({ tasks, onRefresh }: { tasks: Task[], onRefresh: () => void }) {
  const [newTask, setNewTask] = useState('');

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask) return;
    await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: newTask, due_date: new Date().toISOString().split('T')[0] })
    });
    setNewTask('');
    onRefresh();
  };

  const toggleTask = async (id: number, completed: number) => {
    await fetch(`/api/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ completed: !completed })
    });
    onRefresh();
  };

  const deleteTask = async (id: number) => {
    await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
    onRefresh();
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Daily Tasks</h2>
        <p className="text-black/40">Keep track of your study goals</p>
      </div>

      <form onSubmit={handleAddTask} className="flex gap-3">
        <input 
          type="text" 
          placeholder="Add a new task..."
          className="flex-1 bg-white px-6 py-4 rounded-2xl border border-black/5 outline-none focus:border-emerald-500 transition-colors"
          value={newTask}
          onChange={(e) => setNewTask(e.target.value)}
        />
        <button 
          type="submit"
          className="bg-emerald-500 text-white px-8 py-4 rounded-2xl font-semibold hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/20"
        >
          Add
        </button>
      </form>

      <div className="space-y-3">
        {tasks.map((task) => (
          <div 
            key={task.id}
            className="bg-white p-5 rounded-2xl border border-black/5 flex items-center gap-4 group"
          >
            <button 
              onClick={() => toggleTask(task.id, task.completed)}
              className={cn(
                "transition-colors",
                task.completed ? "text-emerald-500" : "text-black/10 hover:text-black/20"
              )}
            >
              {task.completed ? <CheckCircle2 size={24} /> : <Circle size={24} />}
            </button>
            <span className={cn(
              "flex-1 font-medium",
              task.completed && "text-black/30 line-through"
            )}>
              {task.title}
            </span>
            <button 
              onClick={() => deleteTask(task.id)}
              className="text-black/0 group-hover:text-black/20 hover:text-red-500 transition-all"
            >
              <Trash2 size={20} />
            </button>
          </div>
        ))}
        {tasks.length === 0 && (
          <div className="py-20 text-center">
            <p className="text-black/30">All caught up! No tasks for today.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function MindGamesView() {
  const [game, setGame] = useState<{ question: string; answer: string; hint: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const loadGame = async () => {
    setLoading(true);
    setShowAnswer(false);
    setShowHint(false);
    try {
      const data = await generateMindGame();
      setGame(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGame();
  }, []);

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Mind Games</h2>
        <p className="text-black/40">Sharpen your thinking with logic puzzles</p>
      </div>

      <div className="bg-white p-10 rounded-3xl shadow-sm border border-black/5 min-h-[400px] flex flex-col items-center justify-center text-center space-y-8">
        {loading ? (
          <Loader2 className="animate-spin text-emerald-500" size={48} />
        ) : game ? (
          <>
            <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-500">
              <Brain size={32} />
            </div>
            <p className="text-xl font-medium leading-relaxed">{game.question}</p>
            
            <div className="w-full space-y-4 pt-8">
              <AnimatePresence>
                {showHint && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="p-4 bg-amber-50 text-amber-700 rounded-xl text-sm font-medium"
                  >
                    💡 Hint: {game.hint}
                  </motion.div>
                )}
                {showAnswer && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="p-6 bg-emerald-50 text-emerald-700 rounded-2xl font-bold"
                  >
                    Answer: {game.answer}
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex gap-3 justify-center">
                {!showHint && !showAnswer && (
                  <button 
                    onClick={() => setShowHint(true)}
                    className="px-6 py-3 rounded-xl font-bold text-amber-600 hover:bg-amber-50 transition-colors"
                  >
                    Need a Hint?
                  </button>
                )}
                {!showAnswer && (
                  <button 
                    onClick={() => setShowAnswer(true)}
                    className="bg-emerald-500 text-white px-8 py-3 rounded-xl font-bold hover:bg-emerald-600 transition-colors"
                  >
                    Show Answer
                  </button>
                )}
                <button 
                  onClick={loadGame}
                  className="px-6 py-3 rounded-xl font-bold text-black/40 hover:text-black transition-colors"
                >
                  Next Puzzle
                </button>
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

function FlashcardsView({ lectures }: { lectures: Lecture[] }) {
  const [view, setView] = useState<'select' | 'study' | 'manage'>('select');
  const [selectedLectureId, setSelectedLectureId] = useState<number | null>(null);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');

  const fetchCards = async (lectureId: number) => {
    const res = await fetch(`/api/flashcards/${lectureId}`);
    const data = await res.json();
    setFlashcards(data);
  };

  const fetchDueCards = async () => {
    const res = await fetch('/api/flashcards/due');
    const data = await res.json();
    setFlashcards(data);
    setView('study');
    setSelectedLectureId(-1); // Special ID for "All Due"
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const handleAddCard = async () => {
    if (!selectedLectureId || !newFront || !newBack) return;
    await fetch('/api/flashcards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lecture_id: selectedLectureId, front: newFront, back: newBack })
    });
    setNewFront('');
    setNewBack('');
    setIsAdding(false);
    fetchCards(selectedLectureId);
  };

  const handleReview = async (quality: number) => {
    const currentCard = flashcards[currentIndex];
    await fetch(`/api/flashcards/${currentCard.id}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quality })
    });

    if (currentIndex < flashcards.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setIsFlipped(false);
    } else {
      alert("Study session complete!");
      setView('select');
      setSelectedLectureId(null);
    }
  };

  if (view === 'select') {
    return (
      <div className="space-y-8">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Flashcards</h2>
            <p className="text-black/40">Master your material with spaced repetition</p>
          </div>
          <button 
            onClick={fetchDueCards}
            className="bg-black text-white px-6 py-3 rounded-xl font-bold hover:bg-black/80 transition-colors flex items-center gap-2"
          >
            <Brain size={20} />
            Study Due Cards
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {lectures.map(lecture => (
            <div 
              key={lecture.id}
              className="bg-white p-8 rounded-2xl border border-black/5 flex flex-col hover:border-emerald-500 transition-all group"
            >
              <h3 className="font-bold text-lg mb-4">{lecture.title}</h3>
              <div className="mt-auto flex gap-2">
                <button 
                  onClick={() => {
                    setSelectedLectureId(lecture.id);
                    fetchCards(lecture.id);
                    setView('study');
                  }}
                  className="flex-1 bg-emerald-500 text-white py-2 rounded-lg text-sm font-bold hover:bg-emerald-600 transition-colors"
                >
                  Study
                </button>
                <button 
                  onClick={() => {
                    setSelectedLectureId(lecture.id);
                    fetchCards(lecture.id);
                    setView('manage');
                  }}
                  className="flex-1 border border-black/5 py-2 rounded-lg text-sm font-bold hover:bg-black/5 transition-colors"
                >
                  Manage
                </button>
              </div>
            </div>
          ))}
          {lectures.length === 0 && (
            <div className="col-span-full py-20 text-center">
              <p className="text-black/30">Process a lecture first to generate flashcards.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (view === 'manage') {
    return (
      <div className="space-y-8">
        <button 
          onClick={() => { setView('select'); setSelectedLectureId(null); }}
          className="text-sm font-medium text-black/40 hover:text-black flex items-center gap-2"
        >
          <ChevronRight size={16} className="rotate-180" />
          Back to Selection
        </button>

        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold">Manage Flashcards</h2>
          <button 
            onClick={() => setIsAdding(true)}
            className="bg-emerald-500 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2"
          >
            <Plus size={18} />
            Add Card
          </button>
        </div>

        {isAdding && (
          <div className="bg-white p-6 rounded-2xl border border-black/5 space-y-4">
            <input 
              type="text" 
              placeholder="Front (Question/Term)"
              className="w-full p-3 rounded-xl border border-black/5 outline-none focus:border-emerald-500"
              value={newFront}
              onChange={(e) => setNewFront(e.target.value)}
            />
            <textarea 
              placeholder="Back (Answer/Definition)"
              className="w-full p-3 rounded-xl border border-black/5 outline-none focus:border-emerald-500 h-24"
              value={newBack}
              onChange={(e) => setNewBack(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setIsAdding(false)} className="px-4 py-2 text-black/40 font-bold">Cancel</button>
              <button onClick={handleAddCard} className="bg-emerald-500 text-white px-6 py-2 rounded-lg font-bold">Save Card</button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4">
          {flashcards.map(card => (
            <div key={card.id} className="bg-white p-6 rounded-2xl border border-black/5 flex justify-between items-center">
              <div>
                <p className="font-bold">{card.front}</p>
                <p className="text-sm text-black/40">{card.back}</p>
              </div>
              <div className="text-xs font-bold text-black/20 uppercase tracking-widest">
                Next: {new Date(card.next_review).toLocaleDateString()}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const currentCard = flashcards[currentIndex];

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <button 
        onClick={() => { setView('select'); setSelectedLectureId(null); }}
        className="text-sm font-medium text-black/40 hover:text-black flex items-center gap-2"
      >
        <ChevronRight size={16} className="rotate-180" />
        Exit Study Session
      </button>

      {flashcards.length > 0 ? (
        <div className="space-y-8">
          <div className="flex justify-between items-center">
            <span className="text-sm font-bold text-black/40 uppercase tracking-widest">
              Card {currentIndex + 1} of {flashcards.length}
            </span>
          </div>

          <div 
            className="perspective-1000 h-96 w-full cursor-pointer"
            onClick={() => setIsFlipped(!isFlipped)}
          >
            <motion.div 
              className="relative w-full h-full transition-all duration-500 preserve-3d"
              animate={{ rotateY: isFlipped ? 180 : 0 }}
            >
              <div className="absolute inset-0 backface-hidden bg-white rounded-3xl border border-black/5 shadow-sm flex items-center justify-center p-12 text-center">
                <h3 className="text-2xl font-bold">{currentCard.front}</h3>
                <p className="absolute bottom-8 text-xs font-bold text-black/20 uppercase tracking-widest">Click to flip</p>
              </div>
              <div className="absolute inset-0 backface-hidden bg-emerald-500 rounded-3xl border border-emerald-400 shadow-lg flex items-center justify-center p-12 text-center text-white rotate-y-180">
                <p className="text-xl font-medium leading-relaxed">{currentCard.back}</p>
                <p className="absolute bottom-8 text-xs font-bold text-white/40 uppercase tracking-widest">Click to flip back</p>
              </div>
            </motion.div>
          </div>

          {isFlipped ? (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-4 gap-2"
            >
              <RatingButton label="Again" sub="<1m" color="bg-red-500" onClick={() => handleReview(1)} />
              <RatingButton label="Hard" sub="2d" color="bg-orange-500" onClick={() => handleReview(3)} />
              <RatingButton label="Good" sub="4d" color="bg-emerald-500" onClick={() => handleReview(4)} />
              <RatingButton label="Easy" sub="7d" color="bg-blue-500" onClick={() => handleReview(5)} />
            </motion.div>
          ) : (
            <div className="text-center text-black/40 font-bold animate-pulse">
              Flip the card to rate your memory
            </div>
          )}
        </div>
      ) : (
        <div className="py-20 text-center">
          <p className="text-black/30">No cards due for review! Great job.</p>
        </div>
      )}
    </div>
  );
}

function RatingButton({ label, sub, color, onClick }: { label: string, sub: string, color: string, onClick: () => void }) {
  return (
    <button 
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      className={cn(
        "flex flex-col items-center py-3 rounded-xl text-white font-bold transition-transform hover:scale-105 active:scale-95",
        color
      )}
    >
      <span className="text-sm">{label}</span>
      <span className="text-[10px] opacity-60">{sub}</span>
    </button>
  );
}
