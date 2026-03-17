import React from 'react';
import { Activity, Dumbbell } from 'lucide-react';
import Dashboard from '../components/Dashboard';
import LogWorkoutForm from '../components/LogWorkoutForm';
import { useWorkoutController } from '../Controllers/WorkoutController';

function Home() {
  const { workouts, handleAddWorkout } = useWorkoutController();

  return (
    <div className="app-container">
      <header style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
        <Dumbbell size={40} color="var(--primary-color)" />
        <div>
          <h1>Gym Tracker</h1>
          <p style={{ color: 'var(--text-muted)' }}>Mensure sua evolução</p>
        </div>
      </header>

      <main className="dashboard-grid">
        <section className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.5rem' }}>
            <Activity size={24} color="var(--primary-color)" />
            <h2>Evolução de Cargas</h2>
          </div>
          <Dashboard workouts={workouts} />
        </section>

        <section className="glass-panel">
          <LogWorkoutForm onAdd={handleAddWorkout} />
        </section>
      </main>
    </div>
  );
}

export default Home;
