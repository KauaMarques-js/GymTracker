import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { CalendarDays } from 'lucide-react';
import { useAuth } from './hooks/useAuth';
import { useProfile } from './hooks/useProfile';
import { useCoaching } from './hooks/useCoaching';
import { useWorkouts } from './hooks/useWorkouts';
import { useRoutine } from './hooks/useRoutine';
import { usePwa } from './hooks/usePwa';
import { exportWorkoutsJSON, MAX_IMPORT_BYTES } from './services/workoutStorage';
import { exportRoutineToPdf } from './services/pdfExport';
import {
  DEFAULT_SET_METHOD,
  formatWeightLabel,
  getLocalDateString,
  getSetMethodLabel,
  getWorkoutsByDate,
} from './domain/workout';
import { USER_ROLES } from './domain/coaching';
import AuthScreen from './components/AuthScreen';
import Header from './components/Header';
import KpiGrid from './components/KpiGrid';
import RoutineBoard from './components/RoutineBoard';
import ProgressChart from './components/ProgressChart';
import WorkoutForm from './components/WorkoutForm';
import RestTimer from './components/RestTimer';
import WorkoutHistory from './components/WorkoutHistory';
import TrainerDashboard from './components/TrainerDashboard';
import StudentCoachingPanel, {
  PendingAssignmentBanner,
} from './components/StudentCoachingPanel';
import MobileNav from './components/MobileNav';
import Toast from './components/Toast';

function App() {
  const {
    user,
    loading: authLoading,
    isConfigured,
    signIn,
    signUp,
    resetPassword,
    signOut,
  } = useAuth();

  const activeUserId = user?.id ?? null;

  const {
    profile,
    updateProfile,
    regenerateInviteCode,
  } = useProfile(user);

  const coaching = useCoaching(user, profile);

  const {
    workouts,
    storageError,
    syncStatus,
    initialLoading: workoutsLoading,
    addWorkout,
    updateWorkout,
    deleteWorkout,
    importWorkouts,
  } = useWorkouts(activeUserId);

  const {
    routine,
    routineStorageError,
    setDayTitle,
    addRoutineExercise,
    updateRoutineExercise,
    removeRoutineExercise,
    moveRoutineExercise,
    copyDayRoutine,
    loadStarterTemplate,
    replaceRoutine,
  } = useRoutine(activeUserId);

  const { canInstall, isOnline, promptInstall } = usePwa();

  const [editingWorkout, setEditingWorkout] = useState(null);
  const [activeTab, setActiveTab] = useState('routine');
  const [appView, setAppView] = useState('workout'); // 'workout' | 'trainer' | 'coaching'
  const [toast, setToast] = useState(null);
  const [restTrigger, setRestTrigger] = useState({ id: 0, seconds: null });
  const initializedViewKeyRef = useRef(null);

  useEffect(() => {
    if (!activeUserId) {
      initializedViewKeyRef.current = null;
      setAppView('workout');
      return;
    }

    if (!profile?.role) return;

    const key = `${activeUserId}:${profile.role}`;
    if (initializedViewKeyRef.current !== key) {
      initializedViewKeyRef.current = key;
      setAppView(profile.role === USER_ROLES.TRAINER ? 'trainer' : 'workout');
    }
  }, [activeUserId, profile?.role]);

  const todayIso = getLocalDateString();
  const todayWorkouts = useMemo(
    () => getWorkoutsByDate(workouts, todayIso),
    [workouts, todayIso]
  );

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  const handleStartRestTimer = useCallback(
    (seconds) => {
      setRestTrigger((prev) => ({ id: prev.id + 1, seconds }));
      showToast(`Descanso de ${seconds}s iniciado!`);
    },
    [showToast]
  );

  const handleApplyAssignedRoutine = useCallback(
    async (assignment) => {
      if (!assignment) return;
      replaceRoutine(assignment.routine);
      await coaching.markAssignmentApplied(assignment.id);
      setAppView('workout');
      setActiveTab('routine');
      showToast(`Ficha "${assignment.title}" aplicada na sua rotina!`);
    },
    [replaceRoutine, coaching, showToast]
  );

  const pendingCoachingCount =
    profile?.role === USER_ROLES.TRAINER
      ? coaching.pendingStudentRequests.length
      : coaching.pendingAssignments.length;

  const handleInstall = useCallback(async () => {
    const accepted = await promptInstall();
    if (accepted) {
      showToast('Gym Tracker instalado!');
    }
  }, [promptInstall, showToast]);

  const handleLogFromRoutine = useCallback(
    (payload) => {
      const res = addWorkout(payload);
      if (res.ok) {
        const methodSuffix =
          payload.setMethod && payload.setMethod !== DEFAULT_SET_METHOD
            ? ` · ${getSetMethodLabel(payload.setMethod, { short: true })}`
            : '';
        showToast(
          `${payload.exercise} (${formatWeightLabel(payload.weight)}${methodSuffix}) salvo no histórico!`
        );
      }
      return res;
    },
    [addWorkout, showToast]
  );

  const handleFormSubmit = useCallback(
    (payload) => {
      if (editingWorkout) {
        const res = updateWorkout(editingWorkout.id, payload);
        if (res.ok) {
          setEditingWorkout(null);
          showToast('Treino atualizado com sucesso.');
        }
        return res;
      }

      const res = addWorkout(payload);
      if (res.ok) {
        showToast('Treino registrado com sucesso.');
      }
      return res;
    },
    [editingWorkout, addWorkout, updateWorkout, showToast]
  );

  const handleEdit = useCallback((workout) => {
    setEditingWorkout(workout);
    setActiveTab('train');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleDelete = useCallback(
    (id) => {
      deleteWorkout(id);
      if (editingWorkout?.id === id) {
        setEditingWorkout(null);
      }
      showToast('Treino removido.');
    },
    [deleteWorkout, editingWorkout, showToast]
  );

  const handleExport = useCallback(() => {
    const json = exportWorkoutsJSON(workouts, routine);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `gym-tracker-backup-${getLocalDateString()}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    showToast('Backup (treinos + rotina) exportado em JSON.');
  }, [workouts, routine, showToast]);

  const handleImportFile = useCallback(
    async (file) => {
      if (file.size > MAX_IMPORT_BYTES) {
        showToast('Arquivo muito grande (máximo permitido: 2 MB).', 'error');
        return;
      }

      try {
        const text = await file.text();
        const res = importWorkouts(text);
        if (!res.ok) {
          showToast(res.error, 'error');
          return;
        }
        if (res.routine) {
          replaceRoutine(res.routine);
        }
        const skippedNote =
          res.skippedCount > 0 ? ` (${res.skippedCount} inválidos ignorados)` : '';
        const routineNote = res.routine ? ' e rotina restaurada' : '';
        showToast(`${res.addedCount} treino(s) importado(s)${routineNote}${skippedNote}.`);
      } catch {
        showToast('Não foi possível ler o arquivo selecionado.', 'error');
      }
    },
    [importWorkouts, replaceRoutine, showToast]
  );

  if (authLoading) {
    return (
      <main className="auth-page">
        <p style={{ color: 'var(--text-muted)' }}>Carregando sua conta...</p>
      </main>
    );
  }

  if (isConfigured && !user) {
    return (
      <AuthScreen
        onSignIn={signIn}
        onSignUp={signUp}
        onResetPassword={resetPassword}
      />
    );
  }

  const combinedError = storageError || routineStorageError;

  return (
    <>
      <div className="app-container">
        <Header
          workoutsCount={workouts.length}
          onExport={handleExport}
          onImportFile={handleImportFile}
          canInstall={canInstall}
          onInstall={handleInstall}
          isOnline={isOnline}
          user={user}
          isCloudConfigured={isConfigured}
          syncStatus={syncStatus}
          profile={profile}
          appView={appView}
          onChangeAppView={setAppView}
          pendingCoachingCount={pendingCoachingCount}
          onSignOut={async () => {
            setEditingWorkout(null);
            await signOut();
            showToast('Você saiu da sua conta.');
          }}
        />

        {combinedError && (
          <div className="alert-banner" role="alert">
            Aviso de armazenamento: {combinedError}
          </div>
        )}

        {workoutsLoading && workouts.length === 0 ? (
          <section className="panel" aria-live="polite">
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '1.5rem 0' }}>
              Sincronizando seus treinos...
            </p>
          </section>
        ) : appView === 'trainer' && profile?.role === USER_ROLES.TRAINER ? (
          <TrainerDashboard
            profile={profile}
            activeStudents={coaching.activeStudents}
            pendingRequests={coaching.pendingStudentRequests}
            trainerAssignments={coaching.trainerAssignments}
            templates={coaching.templates}
            loading={coaching.loading}
            onRegenerateCode={regenerateInviteCode}
            onApproveStudent={coaching.approveStudent}
            onRevokeStudent={coaching.revokeLink}
            onLoadStudentDetail={coaching.loadStudentDetail}
            onSendAssignment={coaching.sendAssignment}
            onUpdateAssignment={coaching.updateAssignment}
            onCancelAssignment={coaching.cancelAssignment}
            onSaveTemplate={coaching.saveTemplate}
            onDeleteTemplate={coaching.deleteTemplate}
            onRefresh={coaching.refreshCoaching}
            onNotify={showToast}
          />
        ) : appView === 'coaching' && user ? (
          <StudentCoachingPanel
            profile={profile}
            trainerLinks={coaching.trainerLinks}
            assignments={coaching.assignments}
            loading={coaching.loading}
            onRequestLink={coaching.requestLink}
            onRevokeLink={coaching.revokeLink}
            onApplyAssignment={handleApplyAssignedRoutine}
            onArchiveAssignment={coaching.archiveAssignment}
            onSwitchToTrainer={async () => {
              const res = await updateProfile({ role: USER_ROLES.TRAINER });
              if (res.ok) {
                setAppView('trainer');
                showToast('Modo Personal Trainer ativado!');
              }
            }}
            onNotify={showToast}
          />
        ) : (
          <>
            {profile?.role === USER_ROLES.STUDENT && (
              <PendingAssignmentBanner
                pendingAssignments={coaching.pendingAssignments}
                onOpenCoaching={() => setAppView('coaching')}
                onApply={handleApplyAssignedRoutine}
              />
            )}

            <div className={`mobile-section ${activeTab === 'progress' ? 'is-active' : ''}`}>
              <KpiGrid workouts={workouts} />
            </div>

            <main className="dashboard-grid">
              <div className="main-column">
                <div
                  className={`mobile-only-block mobile-section ${
                    activeTab === 'routine' ? 'is-active' : ''
                  }`}
                >
                  <RestTimer
                    autoStartTrigger={restTrigger.id}
                    autoStartSeconds={restTrigger.seconds}
                  />
                </div>

                <div className={`mobile-section ${activeTab === 'routine' ? 'is-active' : ''}`}>
                  <RoutineBoard
                    routine={routine}
                    workouts={workouts}
                    onLogWorkout={handleLogFromRoutine}
                    onSetDayTitle={setDayTitle}
                    onAddExercise={addRoutineExercise}
                    onUpdateExercise={updateRoutineExercise}
                    onRemoveExercise={removeRoutineExercise}
                    onMoveExercise={moveRoutineExercise}
                    onCopyDay={copyDayRoutine}
                    onLoadStarter={() => {
                      loadStarterTemplate();
                      showToast('Modelo ABC (Seg–Sex) carregado!');
                    }}
                    onExportPdf={() => {
                      const res = exportRoutineToPdf({
                        title: 'Minha Rotina de Treino',
                        studentName: profile?.displayName || user?.email || '',
                        routine,
                      });
                      if (!res.ok) showToast(res.error, 'error');
                    }}
                    onStartRestTimer={handleStartRestTimer}
                  />
                </div>

                <div className={`mobile-section ${activeTab === 'progress' ? 'is-active' : ''}`}>
                  <ProgressChart workouts={workouts} />
                </div>
              </div>

              <div className="side-column">
                <div className={`mobile-section ${activeTab === 'train' ? 'is-active' : ''}`}>
                  <WorkoutForm
                    workouts={workouts}
                    editingWorkout={editingWorkout}
                    onSubmit={handleFormSubmit}
                    onCancelEdit={() => setEditingWorkout(null)}
                  />
                </div>

                <div className={`desktop-only-block mobile-section ${activeTab === 'train' ? 'is-active' : ''}`}>
                  <RestTimer
                    autoStartTrigger={restTrigger.id}
                    autoStartSeconds={restTrigger.seconds}
                  />
                </div>

                {todayWorkouts.length > 0 && (
                  <div className={`mobile-section ${activeTab === 'train' ? 'is-active' : ''}`}>
                    <section className="panel today-card" aria-label="Registrados hoje">
                      <div className="today-card-header">
                        <h2 className="panel-title" style={{ fontSize: '1rem' }}>
                          <CalendarDays size={18} className="panel-title-icon" aria-hidden="true" />
                          Registrados Hoje ({todayWorkouts.length})
                        </h2>
                      </div>
                      <ul className="today-list">
                        {todayWorkouts.map((item) => (
                          <li key={item.id} className="today-item tabular-nums">
                            <span className="today-item-name">
                              {item.exercise}
                              {item.setMethod && item.setMethod !== DEFAULT_SET_METHOD && (
                                <span
                                  className="method-badge"
                                  style={{ marginLeft: '0.4rem' }}
                                >
                                  {getSetMethodLabel(item.setMethod, { short: true })}
                                </span>
                              )}
                            </span>
                            <span className="today-item-load">
                              {formatWeightLabel(item.weight)} · {item.sets}×{item.reps}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  </div>
                )}
              </div>
            </main>

            <div className={`mobile-section ${activeTab === 'history' ? 'is-active' : ''}`}>
              <WorkoutHistory
                workouts={workouts}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            </div>
          </>
        )}
      </div>

      {appView === 'workout' && (
        <MobileNav activeTab={activeTab} onChangeTab={setActiveTab} />
      )}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}

export default App;
