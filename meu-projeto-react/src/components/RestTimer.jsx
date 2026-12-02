import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Timer, Play, Pause, RotateCcw, Plus } from 'lucide-react';
import { formatTimer } from '../domain/workout';

const PRESETS = [60, 90, 120, 180];

function playBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Áudio pode ser bloqueado antes de interação do usuário
  }
}

function RestTimer({ autoStartTrigger = 0, autoStartSeconds = null }) {
  const [duration, setDuration] = useState(90);
  const [secondsLeft, setSecondsLeft] = useState(90);
  const [isRunning, setIsRunning] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const lastTriggerRef = useRef(autoStartTrigger);

  useEffect(() => {
    if (autoStartTrigger > 0 && autoStartTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = autoStartTrigger;
      const targetSeconds =
        Number.isInteger(autoStartSeconds) &&
        autoStartSeconds >= 10 &&
        autoStartSeconds <= 600
          ? autoStartSeconds
          : duration;
      setDuration(targetSeconds);
      setSecondsLeft(targetSeconds);
      setIsFinished(false);
      setIsRunning(true);
    }
  }, [autoStartTrigger, autoStartSeconds, duration]);

  useEffect(() => {
    if (!isRunning) return undefined;

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          setIsFinished(true);
          playBeep();
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate([200, 100, 200]);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning]);

  const selectPreset = useCallback((sec) => {
    setIsRunning(false);
    setIsFinished(false);
    setDuration(sec);
    setSecondsLeft(sec);
  }, []);

  const handleToggle = useCallback(() => {
    if (secondsLeft === 0) {
      setSecondsLeft(duration);
      setIsFinished(false);
      setIsRunning(true);
      return;
    }
    setIsFinished(false);
    setIsRunning((prev) => !prev);
  }, [secondsLeft, duration]);

  const handleReset = useCallback(() => {
    setIsRunning(false);
    setIsFinished(false);
    setSecondsLeft(duration);
  }, [duration]);

  const handleAdd15 = useCallback(() => {
    setIsFinished(false);
    setSecondsLeft((prev) => prev + 15);
    setDuration((prev) => Math.max(prev, secondsLeft + 15));
  }, [secondsLeft]);

  const progress = duration > 0 ? Math.min(100, Math.round((secondsLeft / duration) * 100)) : 0;

  return (
    <section
      className={`panel rest-timer ${isFinished ? 'is-finished' : ''}`}
      aria-label="Cronômetro de descanso"
    >
      <div className="rest-timer-header">
        <h2 className="panel-title">
          <Timer size={20} className="panel-title-icon" aria-hidden="true" />
          Descanso
        </h2>

        <div className="rest-presets" role="group" aria-label="Tempos predefinidos">
          {PRESETS.map((sec) => (
            <button
              key={sec}
              type="button"
              className={`segmented-btn ${duration === sec && !isFinished ? 'is-active' : ''}`}
              onClick={() => selectPreset(sec)}
            >
              {sec}s
            </button>
          ))}
        </div>
      </div>

      <div className="rest-timer-body">
        <div className="rest-timer-display tabular-nums" aria-live="off">
          {formatTimer(secondsLeft)}
        </div>

        <div className="rest-timer-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleToggle}
          >
            {isRunning ? (
              <>
                <Pause size={15} aria-hidden="true" />
                Pausar
              </>
            ) : (
              <>
                <Play size={15} aria-hidden="true" />
                {secondsLeft === 0 ? 'Reiniciar' : 'Iniciar'}
              </>
            )}
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleAdd15}
            aria-label="Adicionar 15 segundos"
          >
            <Plus size={14} aria-hidden="true" />
            15s
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={handleReset}
            aria-label="Resetar cronômetro"
            title="Resetar"
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>

      <div className="rest-progress-track" aria-hidden="true">
        <div className="rest-progress-bar" style={{ width: `${progress}%` }} />
      </div>

      {isFinished && (
        <p className="rest-finished-msg" role="status">
          Descanso concluído! Hora da próxima série.
        </p>
      )}
    </section>
  );
}

export default RestTimer;
