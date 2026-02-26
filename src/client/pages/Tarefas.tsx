import React, { useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  defaultDropAnimationSideEffects,
  DragStartEvent,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CheckCircle2, GripVertical, Plus } from 'lucide-react';

interface Task {
  id: string;
  title: string;
  status: 'todo' | 'done';
}

const initialTasks: Task[] = [
  { id: '1', title: 'Analisar balanço da Empresa X', status: 'todo' },
  { id: '2', title: 'Verificar pendências de CPF do sócio Y', status: 'todo' },
  { id: '3', title: 'Revisar relatório de risco mensal', status: 'done' },
  { id: '4', title: 'Atualizar taxas Selic no sistema', status: 'todo' },
  { id: '5', title: 'Enviar proposta comercial para Cliente Z', status: 'todo' },
];

function SortableItem({ task, id, onToggle }: { task: Task; id: string; onToggle: (id: string) => void }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : 1,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`bg-slate-800 p-4 rounded-xl border border-slate-700 flex items-center gap-3 group hover:border-slate-600 transition-colors ${
        task.status === 'done' ? 'opacity-60' : ''
      }`}
    >
      <div {...attributes} {...listeners} className="cursor-grab text-slate-500 hover:text-slate-300">
        <GripVertical size={20} />
      </div>
      <div className={`flex-1 text-white ${task.status === 'done' ? 'line-through text-slate-400' : ''}`}>
        {task.title}
      </div>
      <div 
        onClick={() => onToggle(task.id)}
        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center cursor-pointer transition-colors ${
        task.status === 'done' ? 'border-emerald-500 bg-emerald-500/20' : 'border-slate-600 hover:border-emerald-500'
      }`}>
        {task.status === 'done' && <CheckCircle2 size={14} className="text-emerald-500" />}
      </div>
    </div>
  );
}

function TaskItemOverlay({ task }: { task: Task }) {
  return (
    <div className="bg-slate-800 p-4 rounded-xl border border-emerald-500 shadow-2xl flex items-center gap-3 scale-105 cursor-grabbing">
      <div className="text-emerald-500">
        <GripVertical size={20} />
      </div>
      <div className={`flex-1 text-white ${task.status === 'done' ? 'line-through text-slate-400' : ''}`}>
        {task.title}
      </div>
      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
        task.status === 'done' ? 'border-emerald-500 bg-emerald-500/20' : 'border-slate-600'
      }`}>
        {task.status === 'done' && <CheckCircle2 size={14} className="text-emerald-500" />}
      </div>
    </div>
  );
}

export function Tarefas() {
  const [tasks, setTasks] = useState(initialTasks);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id as string);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setTasks((items) => {
        const oldIndex = items.findIndex((item) => item.id === active.id);
        const newIndex = items.findIndex((item) => item.id === over.id);

        return arrayMove(items, oldIndex, newIndex);
      });
    }

    setActiveId(null);
  }

  const handleCreateTask = () => {
    if (!newTaskTitle.trim()) return;
    const newTask: Task = {
      id: Date.now().toString(),
      title: newTaskTitle.trim(),
      status: 'todo',
    };
    setTasks(prev => [newTask, ...prev]);
    setNewTaskTitle("");
    setShowModal(false);
  };

  const handleToggleTask = (id: string) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, status: t.status === 'done' ? 'todo' : 'done' } : t));
  };

  const activeTask = tasks.find(t => t.id === activeId);

  const dropAnimation = {
    sideEffects: defaultDropAnimationSideEffects({
      styles: {
        active: {
          opacity: '0.5',
        },
      },
    }),
  };

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-white">Minhas Tarefas</h1>
        <button 
          onClick={() => setShowModal(true)}
          className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors"
        >
          <Plus size={16} /> Nova Tarefa
        </button>
      </div>

      <div className="bg-slate-900/50 p-6 rounded-2xl border border-slate-800">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={tasks}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-3">
              {tasks.map((task) => (
                <SortableItem key={task.id} id={task.id} task={task} onToggle={handleToggleTask} />
              ))}
            </div>
          </SortableContext>

          <DragOverlay dropAnimation={dropAnimation}>
            {activeId && activeTask ? (
              <TaskItemOverlay task={activeTask} />
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>
      
      <p className="text-center text-slate-500 text-sm">
        Arraste os itens para reordenar a prioridade.
      </p>

      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-white font-bold text-lg mb-4">Nova Tarefa</h2>
            <input
              autoFocus
              value={newTaskTitle}
              onChange={e => setNewTaskTitle(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCreateTask()}
              placeholder="Descrição da tarefa..."
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-white outline-none focus:ring-2 focus:ring-emerald-500 mb-4"
            />
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-slate-400 hover:text-white rounded-lg"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreateTask}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg font-medium"
              >
                Criar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
