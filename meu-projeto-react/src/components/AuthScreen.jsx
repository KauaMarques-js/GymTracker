import React, { useState } from 'react';
import { Dumbbell, Eye, EyeOff, LogIn, UserPlus, Mail, ArrowLeft } from 'lucide-react';

function AuthScreen({ onSignIn, onSignUp, onResetPassword }) {
  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const isSignup = mode === 'signup';
  const isForgot = mode === 'forgot';

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setInfoMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Informe um e-mail válido.');
      return;
    }

    if (isForgot) {
      setSubmitting(true);
      try {
        const res = await onResetPassword(cleanEmail);
        if (!res.ok) {
          setError(res.error);
        } else {
          setInfoMessage(
            'Se o e-mail estiver cadastrado, enviamos um link para redefinir sua senha.'
          );
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    if (isSignup && password !== confirmPassword) {
      setError('As senhas não conferem.');
      return;
    }

    setSubmitting(true);
    try {
      if (isSignup) {
        const res = await onSignUp(cleanEmail, password);
        if (!res.ok) {
          setError(res.error);
        } else if (res.needsConfirmation) {
          setInfoMessage(
            'Conta criada! Verifique seu e-mail para confirmar o cadastro e depois faça login.'
          );
          setMode('login');
          setPassword('');
          setConfirmPassword('');
        }
      } else {
        const res = await onSignIn(cleanEmail, password);
        if (!res.ok) {
          setError(res.error);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="panel auth-card" aria-label="Autenticação Gym Tracker">
        <div className="auth-brand">
          <div className="brand-icon" aria-hidden="true">
            <Dumbbell size={26} />
          </div>
          <div>
            <h1 className="brand-title">Gym Tracker</h1>
            <p className="brand-subtitle">
              Entre para salvar sua rotina e evolução na nuvem
            </p>
          </div>
        </div>

        {!isForgot && (
          <div className="segmented-control auth-mode-switch" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={!isSignup}
              className={`segmented-btn ${!isSignup ? 'is-active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => switchMode('login')}
            >
              Entrar
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isSignup}
              className={`segmented-btn ${isSignup ? 'is-active' : ''}`}
              style={{ flex: 1 }}
              onClick={() => switchMode('signup')}
            >
              Criar Conta
            </button>
          </div>
        )}

        {infoMessage && (
          <div className="auth-info-banner" role="status">
            {infoMessage}
          </div>
        )}

        {error && (
          <div className="alert-banner" role="alert">
            {error}
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <div className="field-group">
            <label className="field-label" htmlFor="auth-email">
              E-mail
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              className="input-control"
              placeholder="voce@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          {!isForgot && (
            <div className="field-group">
              <div className="auth-password-header">
                <label className="field-label" htmlFor="auth-password">
                  Senha
                </label>
                {!isSignup && (
                  <button
                    type="button"
                    className="auth-link-btn"
                    onClick={() => switchMode('forgot')}
                  >
                    Esqueci minha senha
                  </button>
                )}
              </div>
              <div className="password-wrap">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  className="input-control"
                  placeholder="Mínimo 6 caracteres"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
          )}

          {isSignup && (
            <div className="field-group">
              <label className="field-label" htmlFor="auth-confirm-password">
                Confirmar Senha
              </label>
              <input
                id="auth-confirm-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                className="input-control"
                placeholder="Repita a senha"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
            style={{ marginTop: '0.25rem' }}
          >
            {isForgot ? (
              <>
                <Mail size={16} aria-hidden="true" />
                {submitting ? 'Enviando...' : 'Enviar link de recuperação'}
              </>
            ) : isSignup ? (
              <>
                <UserPlus size={16} aria-hidden="true" />
                {submitting ? 'Criando conta...' : 'Criar Conta'}
              </>
            ) : (
              <>
                <LogIn size={16} aria-hidden="true" />
                {submitting ? 'Entrando...' : 'Entrar'}
              </>
            )}
          </button>

          {isForgot && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => switchMode('login')}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Voltar para o login
            </button>
          )}
        </form>
      </section>
    </main>
  );
}

export default AuthScreen;
