export const WorkoutModel = {
  getWorkouts: () => {
    const saved = localStorage.getItem('gym-tracker-data');
    return saved ? JSON.parse(saved) : [];
  },
  saveWorkouts: (workouts) => {
    localStorage.setItem('gym-tracker-data', JSON.stringify(workouts));
  }
};
