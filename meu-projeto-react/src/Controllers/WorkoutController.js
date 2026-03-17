import { useState, useEffect } from 'react';
import { WorkoutModel } from '../Models/WorkoutModel';

export const useWorkoutController = () => {
  const [workouts, setWorkouts] = useState([]);

  // Inicializa os dados puxando do Model
  useEffect(() => {
    setWorkouts(WorkoutModel.getWorkouts());
  }, []);

  // Controla a lógica de adicionar novo treino e atualiza Model e State
  const handleAddWorkout = (newWorkout) => {
    const updated = [...workouts, { ...newWorkout, id: Date.now() }];
    setWorkouts(updated);
    WorkoutModel.saveWorkouts(updated);
  };

  return {
    workouts,
    handleAddWorkout
  };
};
