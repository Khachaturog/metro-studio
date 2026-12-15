import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Download,
  FolderOpen,
  History,
  Lock,
  LogOut,
  Mail,
  Plus,
  Save,
  Trash2,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { MetroMapData } from '../types/metro';
import {
  completePasswordResetByToken,
  createPasswordResetLink,
  loginWithEmailPassword,
  MAX_PROJECT_VERSIONS,
  ProjectVersion,
  registerWithEmailPassword,
  UserProfile,
  UserProject,
  validatePasswordResetToken,
} from '../utils/accountStore';
import { UiLang } from '../utils/i18n';

interface AccountModalProps {
  open: boolean;
  uiLang: UiLang;
  userEmail: string | null;
  userProfile?: UserProfile;
  projects: UserProject[];
  activeProjectId: string | null;
  currentMap: MetroMapData;
  themeNameById: Record<string, string>;
  onClose: () => void;
  initialResetToken?: string | null;
  onResetTokenConsumed?: () => void;
  onAuthSuccess: (email: string) => void;
  onSignOut: () => void;
  onUpdateProfile?: (profile: UserProfile) => void;
  onSaveNewProject: (name: string, note: string) => void;
  onSaveNewVersion: (projectId: string, note: string) => void;
  onOpenProject: (project: UserProject) => void;
  onRestoreVersion: (project: UserProject, version: ProjectVersion) => void;
  onDeleteProject: (projectId: string) => void;
  onExportProject: (project: UserProject) => void;
  onImportProjectFile: (file: File) => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  uiLang,
  userEmail,
  userProfile,
  projects,
  activeProjectId,
  currentMap,
  themeNameById,
  onClose,
  initialResetToken,
  onResetTokenConsumed,
  onAuthSuccess,
  onSignOut,
  onUpdateProfile,
  onSaveNewProject,
  onSaveNewVersion,
  onOpenProject,
  onRestoreVersion,
  onDeleteProject,
  onExportProject,
  onImportProjectFile,
}) => {
  const isRu = uiLang === 'ru';
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'reset' | 'reset-confirm'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [resetSentInfo, setResetSentInfo] = useState<{ email: string; resetUrl: string; token: string } | null>(null);
  const [activeResetToken, setActiveResetToken] = useState<string | null>(null);
  const [resetTargetEmail, setResetTargetEmail] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || !initialResetToken) return;
    const valid = validatePasswordResetToken(initialResetToken);
    if (valid.ok) {
      setActiveResetToken(initialResetToken);
      setResetTargetEmail(valid.email);
      setAuthTab('reset-confirm');
      setPasswordInput('');
      setConfirmPasswordInput('');
      setAuthError(null);
    } else {
      setAuthTab('login');
      setAuthError(
        isRu
          ? 'Ссылка для сброса пароля недействительна или устарела'
          : 'Password reset link is invalid or expired'
      );
      onResetTokenConsumed?.();
    }
  }, [open, initialResetToken, isRu]);
  const [profileName, setProfileName] = useState(userProfile?.displayName || '');
  const [profileNick, setProfileNick] = useState(userProfile?.nickname || '');
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    setProfileName(userProfile?.displayName || '');
    setProfileNick(userProfile?.nickname || '');
    setProfileSaved(false);
  }, [userProfile, open]);

  const [newName, setNewName] = useState('');
  const [versionNote, setVersionNote] = useState('');
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(activeProjectId);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setAuthError(null);
    try {
      if (authTab === 'register') {
        if (passwordInput !== confirmPasswordInput) {
          setAuthError(isRu ? 'Пароли не совпадают' : 'Passwords do not match');
          return;
        }
        const res = await registerWithEmailPassword(emailInput, passwordInput);
        if (!res.ok) {
          setAuthError(
            res.error === 'invalid_email'
              ? isRu ? 'Введите корректный email' : 'Enter a valid email address'
              : res.error === 'short_password'
              ? isRu ? 'Пароль должен быть не короче 4 символов' : 'Password must be at least 4 characters'
              : isRu ? 'Этот email уже зарегистрирован — переключитесь на «Вход»' : 'Email already registered — switch to Sign in'
          );
          return;
        }
        onAuthSuccess(res.email);
      } else if (authTab === 'reset') {
        const res = createPasswordResetLink(emailInput);
        if (!res.ok) {
          setAuthError(
            res.error === 'invalid_email'
              ? isRu ? 'Введите корректный email' : 'Enter a valid email address'
              : isRu ? 'Аккаунт с этим email не найден' : 'Account with this email not found'
          );
          return;
        }
        setResetSentInfo({ email: res.email, resetUrl: res.resetUrl, token: res.token });
        return;
      } else if (authTab === 'reset-confirm') {
        if (passwordInput !== confirmPasswordInput) {
          setAuthError(isRu ? 'Пароли не совпадают' : 'Passwords do not match');
          return;
        }
        const res = await completePasswordResetByToken(activeResetToken || '', passwordInput);
        if (!res.ok) {
          setAuthError(
            res.error === 'short_password'
              ? isRu ? 'Пароль должен быть не короче 4 символов' : 'Password must be at least 4 characters'
              : isRu ? 'Ссылка сброса устарела — запросите новую' : 'Reset link expired — request a new one'
          );
          return;
        }
        setActiveResetToken(null);
        setResetTargetEmail(null);
        setResetSentInfo(null);
        onResetTokenConsumed?.();
        onAuthSuccess(res.email);
      } else {
        const res = await loginWithEmailPassword(emailInput, passwordInput);
        if (!res.ok) {
          setAuthError(
            res.error === 'invalid_email'
              ? isRu ? 'Введите корректный email' : 'Enter a valid email address'
              : res.error === 'not_found'
              ? isRu ? 'Аккаунт не найден — зарегистрируйтесь' : 'Account not found — please sign up'
              : isRu ? 'Неверный пароль' : 'Incorrect password'
          );
          return;
        }
        onAuthSuccess(res.email);
      }
      setEmailInput('');
      setPasswordInput('');
      setConfirmPasswordInput('');
    } finally {
      setSubmitting(false);
    }
  };

  const fmtDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString(isRu ? 'ru-RU' : 'en-US', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.58)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 120,
        padding: 20,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: 'var(--ui-panel)',
          borderRadius: 14,
          width: userEmail ? 'min(780px, 94vw)' : 'min(420px, 92vw)',
          height: userEmail ? 'min(640px, 86vh)' : undefined,
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 24px 64px rgba(15, 23, 42, 0.28)',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: '1px solid var(--ui-border)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                background: '#E42313',
                color: '#FFFFFF',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {userEmail ? <Mail size={15} /> : <Lock size={15} />}
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ui-text)' }}>
                {userEmail
                  ? isRu
                    ? 'Личный кабинет'
                    : 'Personal Account'
                  : authTab === 'login'
                  ? isRu
                    ? 'Вход в аккаунт'
                    : 'Sign in'
                  : authTab === 'reset'
                  ? isRu
                    ? 'Сброс пароля'
                    : 'Reset password'
                  : authTab === 'reset-confirm'
                  ? isRu
                    ? 'Новый пароль'
                    : 'Create new password'
                  : isRu
                  ? 'Регистрация'
                  : 'Create account'}
              </div>
              {userEmail && (
                <div style={{ fontSize: 12, color: 'var(--ui-text-muted)' }}>{userEmail}</div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {userEmail && (
              <button className="btn" onClick={onSignOut} style={{ height: 28, fontSize: 12 }}>
                <LogOut size={13} /> {isRu ? 'Выйти' : 'Sign out'}
              </button>
            )}
            <button className="btn btn-icon" onClick={onClose} title={isRu ? 'Закрыть' : 'Close'}>
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Body */}
        {!userEmail ? (
          <form onSubmit={handleAuthSubmit} style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {(authTab === 'login' || authTab === 'register') && (
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={`chip ${authTab === 'login' ? 'active' : ''}`}
                  style={{ flex: 1, textAlign: 'center', padding: '6px 10px' }}
                  onClick={() => {
                    setAuthTab('login');
                    setAuthError(null);
                    setResetSentInfo(null);
                  }}
                >
                  {isRu ? 'Вход' : 'Sign in'}
                </button>
                <button
                  type="button"
                  className={`chip ${authTab === 'register' ? 'active' : ''}`}
                  style={{ flex: 1, textAlign: 'center', padding: '6px 10px' }}
                  onClick={() => {
                    setAuthTab('register');
                    setAuthError(null);
                    setResetSentInfo(null);
                  }}
                >
                  {isRu ? 'Регистрация' : 'Sign up'}
                </button>
              </div>
            )}

            {authTab === 'reset-confirm' ? (
              <>
                <div style={{ fontSize: 12, color: 'var(--ui-text-muted)', background: 'var(--ui-panel-subtle)', border: '1px solid var(--ui-border)', borderRadius: 8, padding: '8px 10px' }}>
                  {isRu ? 'Создание нового пароля для' : 'Creating new password for'}{' '}
                  <strong style={{ color: 'var(--ui-text)' }}>{resetTargetEmail}</strong>
                </div>
                <div>
                  <label className="field-label">{isRu ? 'Новый пароль' : 'New password'}</label>
                  <input
                    type="password"
                    autoFocus
                    required
                    minLength={4}
                    className="text-input full-width"
                    placeholder={isRu ? 'Минимум 4 символа' : 'At least 4 characters'}
                    value={passwordInput}
                    onChange={(e) => {
                      setPasswordInput(e.target.value);
                      if (authError) setAuthError(null);
                    }}
                  />
                </div>
                <div>
                  <label className="field-label">{isRu ? 'Подтвердите пароль' : 'Confirm password'}</label>
                  <input
                    type="password"
                    required
                    minLength={4}
                    className="text-input full-width"
                    placeholder={isRu ? 'Повторите пароль' : 'Repeat password'}
                    value={confirmPasswordInput}
                    onChange={(e) => {
                      setConfirmPasswordInput(e.target.value);
                      if (authError) setAuthError(null);
                    }}
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="field-label">Email</label>
                  <input
                    type="email"
                    autoFocus
                    required
                    className="text-input full-width"
                    placeholder="name@example.com"
                    value={emailInput}
                    onChange={(e) => {
                      setEmailInput(e.target.value);
                      if (authError) setAuthError(null);
                      if (resetSentInfo) setResetSentInfo(null);
                    }}
                  />
                </div>

                {authTab !== 'reset' && (
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                      <label className="field-label" style={{ marginBottom: 0 }}>
                        {isRu ? 'Пароль' : 'Password'}
                      </label>
                      {authTab === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setAuthTab('reset');
                            setPasswordInput('');
                            setConfirmPasswordInput('');
                            setResetSentInfo(null);
                            setAuthError(null);
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            fontSize: 12,
                            color: '#E42313',
                            cursor: 'pointer',
                            fontWeight: 500,
                          }}
                        >
                          {isRu ? 'Сбросить пароль' : 'Reset password'}
                        </button>
                      )}
                    </div>
                    <input
                      type="password"
                      required
                      minLength={4}
                      className="text-input full-width"
                      placeholder={isRu ? 'Минимум 4 символа' : 'At least 4 characters'}
                      value={passwordInput}
                      onChange={(e) => {
                        setPasswordInput(e.target.value);
                        if (authError) setAuthError(null);
                      }}
                    />
                  </div>
                )}

                {authTab === 'register' && (
                  <div>
                    <label className="field-label">{isRu ? 'Подтвердите пароль' : 'Confirm password'}</label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      className="text-input full-width"
                      placeholder={isRu ? 'Повторите пароль' : 'Repeat password'}
                      value={confirmPasswordInput}
                      onChange={(e) => {
                        setConfirmPasswordInput(e.target.value);
                        if (authError) setAuthError(null);
                      }}
                    />
                  </div>
                )}

                {authTab === 'reset' && resetSentInfo && (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: '#F0FDF4',
                      border: '1px solid #BBF7D0',
                      fontSize: 12,
                      color: '#166534',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <div>
                      {isRu
                        ? `Ссылка для сброса пароля подготовлена для ${resetSentInfo.email}. Перейдите по ней, чтобы задать новый пароль:`
                        : `Password reset link is ready for ${resetSentInfo.email}. Follow it to set a new password:`}
                    </div>
                    <a
                      href={resetSentInfo.resetUrl}
                      onClick={(e) => {
                        e.preventDefault();
                        setActiveResetToken(resetSentInfo.token);
                        setResetTargetEmail(resetSentInfo.email);
                        setAuthTab('reset-confirm');
                        setPasswordInput('');
                        setConfirmPasswordInput('');
                        setAuthError(null);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '7px 10px',
                        borderRadius: 8,
                        background: '#16A34A',
                        color: '#FFFFFF',
                        fontWeight: 600,
                        textDecoration: 'none',
                      }}
                    >
                      {isRu ? 'Открыть ссылку сброса пароля →' : 'Open password reset link →'}
                    </a>
                  </div>
                )}
              </>
            )}

            {authError && (
              <div style={{ fontSize: 12, color: '#DC2626' }}>{authError}</div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary"
              style={{ height: 34, justifyContent: 'center', marginTop: 2 }}
            >
              <Lock size={14} />{' '}
              {authTab === 'login'
                ? isRu
                  ? 'Войти'
                  : 'Sign in'
                : authTab === 'reset'
                ? isRu
                  ? 'Отправить ссылку на почту'
                  : 'Send reset link'
                : authTab === 'reset-confirm'
                ? isRu
                  ? 'Сохранить пароль и войти'
                  : 'Save password & sign in'
                : isRu
                ? 'Создать аккаунт'
                : 'Create account'}
            </button>

            {(authTab === 'reset' || authTab === 'reset-confirm') && (
              <button
                type="button"
                className="btn"
                style={{ height: 32, justifyContent: 'center', fontSize: 12 }}
                onClick={() => {
                  setAuthTab('login');
                  setResetSentInfo(null);
                  setAuthError(null);
                }}
              >
                {isRu ? '← Вернуться ко входу' : '← Back to sign in'}
              </button>
            )}
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            {/* Compact Profile Section: Display Name + @Nickname */}
            <div
              style={{
                padding: '10px 18px',
                background: 'var(--ui-panel)',
                borderBottom: '1px solid var(--ui-border)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 12,
                  fontWeight: 600,
                  color: 'var(--ui-text-muted)',
                }}
              >
                <UserIcon size={13} /> {isRu ? 'Профиль:' : 'Profile:'}
              </span>
              <input
                className="text-input"
                style={{ flex: 1, minWidth: 130, height: 28, fontSize: 12 }}
                placeholder={isRu ? 'Имя' : 'Name'}
                value={profileName}
                onChange={(e) => {
                  setProfileName(e.target.value);
                  setProfileSaved(false);
                }}
              />
              <div style={{ position: 'relative', flex: 1, minWidth: 130 }}>
                <span
                  style={{
                    position: 'absolute',
                    left: 8,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    fontSize: 12,
                    color: '#94A3B8',
                    pointerEvents: 'none',
                  }}
                >
                  @
                </span>
                <input
                  className="text-input full-width"
                  style={{ paddingLeft: 22, height: 28, fontSize: 12 }}
                  placeholder={isRu ? 'никнейм' : 'nickname'}
                  value={profileNick}
                  onChange={(e) => {
                    setProfileNick(e.target.value.replace(/^@+/, ''));
                    setProfileSaved(false);
                  }}
                />
              </div>
              <button
                type="button"
                className="btn"
                style={{ height: 28, fontSize: 12, padding: '0 10px' }}
                onClick={() => {
                  onUpdateProfile?.({ displayName: profileName, nickname: profileNick });
                  setProfileSaved(true);
                }}
              >
                {profileSaved ? (isRu ? '✓ Сохранено' : '✓ Saved') : isRu ? 'Сохранить' : 'Save'}
              </button>
            </div>

            <div
              style={{
                padding: '12px 18px',
                background: 'var(--ui-panel-subtle)',
                borderBottom: '1px solid var(--ui-border)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <input
                className="text-input"
                style={{ flex: '1 1 180px', height: 30, fontSize: 12 }}
                placeholder={
                  isRu
                    ? `Название проекта (${currentMap.title || currentMap.city})`
                    : `Project name (${currentMap.title || currentMap.city})`
                }
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
              <input
                className="text-input"
                style={{ flex: '0 1 140px', height: 30, fontSize: 12 }}
                placeholder={isRu ? 'Комментарий версии' : 'Version note'}
                value={versionNote}
                onChange={(e) => setVersionNote(e.target.value)}
              />
              <button
                className="btn btn-primary"
                style={{ height: 30, fontSize: 12 }}
                onClick={() => {
                  onSaveNewProject(
                    newName.trim() || `${currentMap.title || currentMap.city}`,
                    versionNote.trim()
                  );
                  setNewName('');
                  setVersionNote('');
                }}
              >
                <Plus size={13} /> {isRu ? 'Сохранить как новый' : 'Save as new'}
              </button>

              <input
                ref={importRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportProjectFile(file);
                  e.target.value = '';
                }}
              />
              <button
                className="btn"
                style={{ height: 30, fontSize: 12 }}
                onClick={() => importRef.current?.click()}
              >
                <Upload size={13} /> {isRu ? 'Импорт JSON' : 'Import JSON'}
              </button>
            </div>

            <div
              style={{
                padding: '14px 18px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                flex: 1,
              }}
            >
              {projects.length === 0 ? (
                <div
                  style={{
                    padding: '32px 16px',
                    textAlign: 'center',
                    color: 'var(--ui-text-muted)',
                    fontSize: 12.5,
                    border: '1px dashed #CBD5E1',
                    borderRadius: 10,
                  }}
                >
                  {isRu
                    ? 'В вашем личном кабинете пока нет сохранённых карт. Нажмите «Сохранить как новый» выше или «Импорт JSON».'
                    : 'No saved maps yet. Click "Save as new" above or "Import JSON".'}
                </div>
              ) : (
                projects.map((proj) => {
                  const isActive = proj.id === activeProjectId;
                  const isExpanded = expandedProjectId === proj.id;
                  return (
                    <div
                      key={proj.id}
                      style={{
                        border: isActive ? '1.5px solid #E42313' : '1px solid #E2E8F0',
                        borderRadius: 10,
                        background: 'var(--ui-panel)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          padding: '10px 12px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          flexWrap: 'wrap',
                        }}
                      >
                        <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--ui-text)' }}>
                              {proj.name}
                            </span>
                            {isActive && (
                              <span
                                style={{
                                  fontSize: 12,
                                  fontWeight: 600,
                                  padding: '1px 6px',
                                  borderRadius: 999,
                                  background: '#E42313',
                                  color: '#FFFFFF',
                                }}
                              >
                                {isRu ? 'Открыт' : 'Active'}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--ui-text-muted)', marginTop: 2, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
                            <span>
                              {proj.city} · {proj.linesCount} {isRu ? 'лин' : 'ln'} ·{' '}
                              {proj.stationsCount} {isRu ? 'ст' : 'st'} · {fmtDate(proj.updatedAt)}
                            </span>
                            <span
                              style={{
                                fontSize: 12,
                                fontWeight: 600,
                                padding: '1px 6px',
                                borderRadius: 6,
                                background: 'var(--ui-panel-subtle)',
                                color: 'var(--ui-text)',
                                border: '1px solid var(--ui-border)',
                              }}
                            >
                              {isRu ? 'Стиль:' : 'Style:'} {themeNameById[proj.themeId] || proj.themeId}
                            </span>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                          <button
                            className="btn btn-primary"
                            style={{ height: 27, padding: '0 9px', fontSize: 12 }}
                            onClick={() => {
                              onOpenProject(proj);
                              onClose();
                            }}
                          >
                            <FolderOpen size={12} /> {isRu ? 'Продолжить' : 'Continue'}
                          </button>
                          <button
                            className="btn"
                            style={{ height: 27, padding: '0 8px', fontSize: 12 }}
                            onClick={() => {
                              onSaveNewVersion(proj.id, versionNote.trim());
                              setVersionNote('');
                              setExpandedProjectId(proj.id);
                            }}
                          >
                            <Save size={12} /> {isRu ? '+ Версия' : '+ Version'}
                          </button>
                          <button
                            className="btn"
                            style={{ height: 27, padding: '0 8px', fontSize: 12 }}
                            onClick={() => setExpandedProjectId(isExpanded ? null : proj.id)}
                          >
                            <History size={12} /> {proj.versions.length}/{MAX_PROJECT_VERSIONS}
                          </button>
                          <button
                            className="btn btn-icon"
                            style={{ width: 27, height: 27 }}
                            title={isRu ? 'Экспорт JSON' : 'Export JSON'}
                            onClick={() => onExportProject(proj)}
                          >
                            <Download size={13} />
                          </button>
                          {confirmDeleteId === proj.id ? (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <button
                                className="btn btn-primary"
                                style={{ height: 27, padding: '0 8px', fontSize: 12 }}
                                onClick={() => {
                                  onDeleteProject(proj.id);
                                  setConfirmDeleteId(null);
                                }}
                              >
                                {isRu ? 'Удалить?' : 'Delete?'}
                              </button>
                              <button
                                className="btn"
                                style={{ height: 27, padding: '0 7px', fontSize: 12 }}
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                {isRu ? 'Отмена' : 'Cancel'}
                              </button>
                            </div>
                          ) : (
                            <button
                              className="btn btn-icon"
                              style={{ width: 27, height: 27, color: '#DC2626' }}
                              title={isRu ? 'Удалить проект' : 'Delete project'}
                              onClick={() => setConfirmDeleteId(proj.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>

                      {isExpanded && (
                        <div
                          style={{
                            borderTop: '1px solid #F1F5F9',
                            background: 'var(--ui-panel-subtle)',
                            padding: '8px 12px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 5,
                          }}
                        >
                          <div
                            style={{
                              fontSize: 12,
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              letterSpacing: 0.5,
                              color: 'var(--ui-text-muted)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 5,
                            }}
                          >
                            <Clock size={11} />
                            {isRu
                              ? `История версий (последние ${MAX_PROJECT_VERSIONS})`
                              : `Version history (latest ${MAX_PROJECT_VERSIONS})`}
                          </div>
                          {proj.versions.map((ver, vIdx) => (
                            <div
                              key={ver.id}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                                padding: '5px 8px',
                                borderRadius: 6,
                                background: 'var(--ui-panel)',
                                border: '1px solid var(--ui-border)',
                                fontSize: 12,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span
                                  style={{
                                    fontWeight: 700,
                                    color: vIdx === 0 ? '#E42313' : '#64748B',
                                  }}
                                >
                                  {ver.note}
                                </span>
                                <span style={{ color: 'var(--ui-text-muted)' }}>{fmtDate(ver.savedAt)}</span>
                                <span style={{ color: '#94A3B8', fontSize: 12 }}>
                                  {ver.linesCount} {isRu ? 'лин' : 'ln'} · {ver.stationsCount}{' '}
                                  {isRu ? 'ст' : 'st'}
                                </span>
                              </div>
                              <button
                                className="btn"
                                style={{ height: 22, padding: '0 8px', fontSize: 12 }}
                                onClick={() => {
                                  onRestoreVersion(proj, ver);
                                  onClose();
                                }}
                              >
                                {isRu ? 'Открыть' : 'Restore'}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
