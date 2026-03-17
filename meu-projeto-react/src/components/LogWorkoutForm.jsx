import React, { useState } from 'react';
import { PlusCircle } from 'lucide-react';

function LogWorkoutForm({ onAdd }) {
  const [exercise, setExercise] = useState('');
  const [isCustomExercise, setIsCustomExercise] = useState(false);
  const [weight, setWeight] = useState('');
  const [reps, setReps] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  
  const [suggestions, setSuggestions] = useState([
    'Supino', 'Agachamento', 'Levantamento Terra', 'Desenvolvimento', 'Puxada Frontal'
  ]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!exercise.trim() || !weight || !reps || !date) return;

    const finalExercise = exercise.trim();

    onAdd({
      exercise: finalExercise,
      weight: parseFloat(weight),
      reps: parseInt(reps, 10),
      date: date
    });

    if (isCustomExercise && !suggestions.some(s => s.toLowerCase() === finalExercise.toLowerCase())) {
      setSuggestions(prev => [...prev, finalExercise]);
    }

    // Reset fields except date
    setExercise('');
    setIsCustomExercise(false);
    setWeight('');
    setReps('');
  };

  const handleExerciseChange = (e) => {
    const value = e.target.value;
    if (value === 'Outro') {
      setIsCustomExercise(true);
      setExercise('');
    } else {
      setIsCustomExercise(false);
      setExercise(value);
    }
  };

  return (
    <div>
      <h2 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <PlusCircle size={24} color="var(--primary-color)" />
        Registrar Treino
      </h2>
      
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div>
          <label htmlFor="date">Data</label>
          <input 
            type="date" 
            id="date" 
            value={date} 
            onChange={(e) => setDate(e.target.value)} 
            required 
          />
        </div>

        <div>
          <label htmlFor="exercise-select">Exercício</label>
          <select 
            id="exercise-select" 
            value={isCustomExercise ? 'Outro' : exercise} 
            onChange={handleExerciseChange} 
            required={!isCustomExercise}
          >
            <option value="" disabled>Selecione um exercício</option>
            {suggestions.map(s => <option key={s} value={s}>{s}</option>)}
            <option value="Outro">Outro...</option>
          </select>
          
          {isCustomExercise && (
            <input 
              type="text" 
              id="custom-exercise" 
              value={exercise} 
              onChange={(e) => setExercise(e.target.value)} 
              placeholder="Digite o nome do novo exercício" 
              required 
              style={{ marginTop: '0.5rem' }}
            />
          )}
        </div>

        <div style={{ display: 'flex', gap: '1rem' }}>
          <div style={{ flex: 1 }}>
            <label htmlFor="weight">Carga (kg)</label>
            <input 
              type="number" 
              id="weight" 
              value={weight} 
              onChange={(e) => setWeight(e.target.value)} 
              placeholder="Ex: 60" 
              step="0.5"
              min="0"
              required 
            />
          </div>
          <div style={{ flex: 1 }}>
            <label htmlFor="reps">Repetições</label>
            <input 
              type="number" 
              id="reps" 
              value={reps} 
              onChange={(e) => setReps(e.target.value)} 
              placeholder="Ex: 10" 
              min="1"
              required 
            />
          </div>
        </div>

        <button type="submit" style={{ marginTop: '0.5rem' }}>
          Adicionar Carga
        </button>
      </form>
    </div>
  );
}

export default LogWorkoutForm;
