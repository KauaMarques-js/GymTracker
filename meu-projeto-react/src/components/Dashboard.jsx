import React, { useMemo, useState } from 'react';
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';

function Dashboard({ workouts }) {
  const [selectedExercise, setSelectedExercise] = useState('Supino');

  // Obter lista única de exercícios para o filtro
  const uniqueExercises = useMemo(() => {
    const exercises = workouts.map(w => w.exercise);
    return Array.from(new Set(exercises));
  }, [workouts]);

  // Filtrar dados para o gráfico
  const chartData = useMemo(() => {
    return workouts
      .filter(w => w.exercise.toLowerCase() === selectedExercise.toLowerCase())
      .map(w => ({
        ...w,
        // Usado para exibição no tooltip, mantendo os valores de peso e repetições numéricos
        weight: Number(w.weight),
        reps: Number(w.reps)
      }));
  }, [workouts, selectedExercise]);

  if (workouts.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
        Nenhum treino registrado ainda. Adicione seu primeiro treino ao lado!
      </div>
    );
  }

  // Se não houver o exercício selecionado atualmente na lista (ou ele for apagado), seleciona o primeiro disponível
  if (uniqueExercises.length > 0 && !uniqueExercises.includes(selectedExercise) && workouts.some(w => w.exercise.toLowerCase() === selectedExercise.toLowerCase()) === false) {
    setSelectedExercise(uniqueExercises[0]);
  }

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div style={{ backgroundColor: 'var(--surface-light)', border: '1px solid rgba(255,255,255,0.1)', padding: '10px', borderRadius: '8px' }}>
          <p style={{ margin: 0, color: 'var(--primary-color)' }}>{new Date(data.date).toLocaleDateString('pt-BR')}</p>
          <p style={{ margin: 0 }}>Carga: {data.weight} kg</p>
          <p style={{ margin: 0 }}>Repetições: {data.reps}</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div style={{ width: '100%', height: '400px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ marginBottom: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
        <select 
          value={selectedExercise} 
          onChange={(e) => setSelectedExercise(e.target.value)}
          style={{ width: 'auto', minWidth: '150px' }}
        >
          {uniqueExercises.length === 0 && <option value="Supino">Supino</option>}
          {uniqueExercises.map(ex => (
            <option key={ex} value={ex}>{ex}</option>
          ))}
        </select>
      </div>
      
      <div style={{ flex: 1, minHeight: 0 }}>
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
              <XAxis 
                type="number"
                dataKey="reps" 
                name="Repetições"
                unit=" reps"
                stroke="var(--text-muted)" 
                tick={{ fill: 'var(--text-muted)' }} 
                domain={['dataMin - 1', 'dataMax + 1']}
              />
              <YAxis 
                type="number"
                dataKey="weight"
                name="Carga"
                unit=" kg"
                stroke="var(--text-muted)" 
                tick={{ fill: 'var(--text-muted)' }}
                domain={['dataMin - 5', 'dataMax + 5']}
              />
              <Tooltip cursor={{ strokeDasharray: '3 3' }} content={<CustomTooltip />} />
              <Legend wrapperStyle={{ paddingTop: '20px' }} />
              <Scatter 
                name={`Progressão no ${selectedExercise}`} 
                data={chartData} 
                fill="var(--primary-color)"
                line={{ stroke: 'var(--primary-color)', strokeWidth: 2 }} // Liga os pontos com uma linha
                lineType="joint"
              />
            </ScatterChart>
          </ResponsiveContainer>
        ) : (
          <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
            Sem dados para {selectedExercise}.
          </div>
        )}
      </div>
    </div>
  );
}

export default Dashboard;
