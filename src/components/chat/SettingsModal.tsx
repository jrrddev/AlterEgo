'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Play,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Square,
  Trash2,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  clearAllOwnChatHistory,
  logout,
  updateOwnPassword,
  updateOwnProfile,
} from '@/app/actions';
import { PersonaSigil } from '@/components/PersonaAvatar';
import { PERSONA_MATRIX_CONFIG } from '@/components/PersonaDotMatrix';
import { DailyResetText } from '@/components/DailyResetText';
import { personaPreviewMeta } from '@/components/home/personaShowcaseData';
import { modelList } from '@/lib/models';
import { personas, personaList, type PersonaId } from '@/lib/personas';
import {
  AI_VOICE_OPTIONS,
  AI_VOICE_UNLOCKED,
  GROQ_VOICE_OPTIONS,
  isValidAiVoiceName,
  isValidGroqVoiceId,
  personaVoiceProfiles,
  type VoiceQuota,
} from '@/lib/personaVoices';
import { speechService, type VoiceNotice } from '@/lib/speech';
import type { UserPreferences, VoiceMode } from '@/lib/userPreferences';

export type SettingsTab = 'account' | 'voice' | 'chat';

interface SettingsModalProps {
  isOpen: boolean;
  initialTab?: SettingsTab;
  onClose: () => void;
  username: string;
  userRole: 'admin' | 'user';
  createdAt?: string;
  usage: { sent: number; limit: number };
  activePersonaId: PersonaId;
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onResetVoicePreferences: () => void;
  voiceQuota: VoiceQuota;
  onVoiceQuotaUpdate: (quota: VoiceQuota) => void;
  externalVoiceNotice?: VoiceNotice | null;
  onClearExternalVoiceNotice?: () => void;
  currentChatMessageCount: number;
  historyLimit: number;
  onClearCurrentChat: () => Promise<void>;
  onAllHistoryCleared: () => void;
  onUsernameUpdated: (nextUsername: string) => void;
}

function formatJoinDate(dateString?: string): string | null {
  if (!dateString) return null;
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function ToggleSwitch({
  checked,
  onToggle,
  label,
  accentRgb,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
  accentRgb: [number, number, number];
}) {
  const [r, g, b] = accentRgb;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
        checked ? 'border-white/20' : 'bg-white/[0.06] border-white/10'
      }`}
      style={
        checked
          ? { backgroundColor: `rgba(${r}, ${g}, ${b}, 0.85)` }
          : undefined
      }
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export function SettingsModal({
  isOpen,
  initialTab = 'account',
  onClose,
  username,
  userRole,
  createdAt,
  usage,
  activePersonaId,
  selectedModelId,
  onSelectModel,
  isMuted,
  onToggleMute,
  preferences,
  onUpdatePreferences,
  onResetVoicePreferences,
  voiceQuota,
  onVoiceQuotaUpdate,
  externalVoiceNotice = null,
  onClearExternalVoiceNotice,
  currentChatMessageCount,
  historyLimit,
  onClearCurrentChat,
  onAllHistoryCleared,
  onUsernameUpdated,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);

  // Profile state
  const [draftUsername, setDraftUsername] = useState(username);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Voice state
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() =>
    speechService.getAvailableVoices()
  );
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isPreviewSpeaking, setIsPreviewSpeaking] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<VoiceNotice | null>(null);
  const speechSupported = speechService.isSupported();

  // History clear state
  const [confirmClearCurrent, setConfirmClearCurrent] = useState(false);
  const [isClearingCurrent, setIsClearingCurrent] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [isClearingAll, setIsClearingAll] = useState(false);
  const [historyNotice, setHistoryNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const activePersona = personas[activePersonaId];
  const accentRgb = PERSONA_MATRIX_CONFIG[activePersonaId].rgb;
  const [r, g, b] = accentRgb;
  const joinDate = formatJoinDate(createdAt);
  const remainingQuota = Math.max(0, usage.limit - usage.sent);
  const quotaPct =
    usage.limit > 0
      ? Math.min(100, Math.round((remainingQuota / usage.limit) * 100))
      : 0;
  const isVoiceV1Unlimited = userRole === 'admin';
  const remainingVoiceV1 = Math.max(0, voiceQuota.limit - voiceQuota.used);
  const voiceV1Pct =
    voiceQuota.limit > 0
      ? Math.min(100, Math.round((remainingVoiceV1 / voiceQuota.limit) * 100))
      : 0;
  const activeVoiceNotice = voiceNotice ?? externalVoiceNotice;

  const stopPreview = useCallback(() => {
    speechService.stop();
    setIsPreviewLoading(false);
    setIsPreviewSpeaking(false);
  }, []);

  const handleClose = useCallback(() => {
    stopPreview();
    onClose();
  }, [onClose, stopPreview]);

  useEffect(() => {
    if (!isOpen) return;
    return speechService.onVoicesChanged(() => {
      setVoices(speechService.getAvailableVoices());
    });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleClose]);

  useEffect(() => {
    return () => {
      speechService.stop();
    };
  }, []);

  const sortedVoices = useMemo(() => {
    return [...voices].sort((a, bVoice) => {
      const aEn = a.lang.toLowerCase().startsWith('en') ? 0 : 1;
      const bEn = bVoice.lang.toLowerCase().startsWith('en') ? 0 : 1;
      if (aEn !== bEn) return aEn - bEn;
      return a.name.localeCompare(bVoice.name);
    });
  }, [voices]);

  if (!isOpen) return null;

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draftUsername.trim();
    if (!trimmed || trimmed.length > 64) {
      setProfileNotice({
        type: 'error',
        message: 'Username must be between 1 and 64 characters.',
      });
      return;
    }

    setIsSavingProfile(true);
    setProfileNotice(null);
    try {
      const res = await updateOwnProfile(trimmed);
      if (res.error) {
        setProfileNotice({ type: 'error', message: res.error });
        return;
      }
      if (res.username) {
        setDraftUsername(res.username);
        onUsernameUpdated(res.username);
      }
      setProfileNotice({ type: 'success', message: 'Username updated.' });
    } catch {
      setProfileNotice({
        type: 'error',
        message: 'Could not update username. Please try again.',
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSavePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordNotice(null);

    if (!currentPassword) {
      setPasswordNotice({
        type: 'error',
        message: 'Enter your current password.',
      });
      return;
    }
    if (newPassword.trim().length < 8 || newPassword.length > 128) {
      setPasswordNotice({
        type: 'error',
        message: 'New password must be between 8 and 128 characters.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordNotice({
        type: 'error',
        message: 'New passwords do not match.',
      });
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await updateOwnPassword({ currentPassword, newPassword });
      if (res.error) {
        setPasswordNotice({ type: 'error', message: res.error });
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordNotice({
        type: 'success',
        message: 'Password updated successfully.',
      });
    } catch {
      setPasswordNotice({
        type: 'error',
        message: 'Could not update password. Please try again.',
      });
    } finally {
      setIsSavingPassword(false);
    }
  };

  const personaMeta = personaPreviewMeta[activePersonaId];
  const voiceProfile = personaVoiceProfiles[activePersonaId];
  const effectiveVoiceMode: VoiceMode =
    preferences.voiceMode === 'ai' && !AI_VOICE_UNLOCKED
      ? 'groq'
      : preferences.voiceMode;
  const effectiveRate = Number(
    (personaMeta.rate * preferences.voiceRateMultiplier).toFixed(2)
  );
  const effectivePitch = Number(
    (personaMeta.pitch * preferences.voicePitchMultiplier).toFixed(2)
  );

  const handleTogglePreview = () => {
    if (isPreviewSpeaking || isPreviewLoading) {
      stopPreview();
      return;
    }

    setVoiceNotice(null);
    onClearExternalVoiceNotice?.();
    speechService.speak(voiceProfile.previewLine, {
      personaId: activePersonaId,
      mode: effectiveVoiceMode,
      groqVoiceId: preferences.groqVoiceId,
      aiVoiceName: preferences.aiVoiceName,
      rateMultiplier: preferences.voiceRateMultiplier,
      pitchMultiplier: preferences.voicePitchMultiplier,
      voiceURI: preferences.voiceURI,
      ignoreMute: true,
      onLoadingChange: (loading) => setIsPreviewLoading(loading),
      onStart: () => {
        setIsPreviewLoading(false);
        setIsPreviewSpeaking(true);
      },
      onEnd: () => {
        setIsPreviewLoading(false);
        setIsPreviewSpeaking(false);
      },
      onNotice: (notice) => setVoiceNotice(notice),
      onQuotaUpdate: (quota) => onVoiceQuotaUpdate(quota),
    });
  };

  const handleConfirmClearCurrent = async () => {
    setIsClearingCurrent(true);
    setHistoryNotice(null);
    try {
      await onClearCurrentChat();
      setConfirmClearCurrent(false);
      setHistoryNotice({
        type: 'success',
        message: `Cleared ${activePersona.name} conversation.`,
      });
    } catch {
      setHistoryNotice({
        type: 'error',
        message: 'Failed to clear current conversation.',
      });
    } finally {
      setIsClearingCurrent(false);
    }
  };

  const handleConfirmClearAll = async () => {
    setIsClearingAll(true);
    setHistoryNotice(null);
    try {
      const res = await clearAllOwnChatHistory();
      if (res.error) {
        setHistoryNotice({ type: 'error', message: res.error });
        return;
      }
      setConfirmClearAll(false);
      onAllHistoryCleared();
      setHistoryNotice({
        type: 'success',
        message: 'All saved conversations have been cleared.',
      });
    } catch {
      setHistoryNotice({
        type: 'error',
        message: 'Failed to clear all chat history.',
      });
    } finally {
      setIsClearingAll(false);
    }
  };

  const tabs: { id: SettingsTab; label: string; icon: typeof User }[] = [
    { id: 'account', label: 'Account', icon: User },
    { id: 'voice', label: 'Voice', icon: Volume2 },
    { id: 'chat', label: 'Chat & Display', icon: SlidersHorizontal },
  ];

  const userInitial = (username?.trim()?.[0] || 'A').toUpperCase();

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5 animate-fade-in"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl pixel-panel rounded-2xl border border-white/15 shadow-2xl overflow-hidden max-h-[90dvh] sm:max-h-[88dvh] flex flex-col"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Settings size={18} className="text-zinc-400 shrink-0" />
            <div className="min-w-0">
              <h2
                id="settings-modal-title"
                className="text-sm sm:text-base font-semibold text-white truncate"
              >
                Settings
              </h2>
              <p className="text-[11px] text-zinc-400 truncate">
                Manage your profile, voice output, and chat preferences
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close settings"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body: Responsive Navigation + Content */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden">
          {/* Mobile Horizontal Tab Bar */}
          <div
            role="tablist"
            aria-label="Settings sections"
            className="sm:hidden flex items-center gap-1 px-3 py-2 border-b border-white/[0.08] bg-black/25 overflow-x-auto no-scrollbar shrink-0"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-auto inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white/[0.1] text-white border border-white/10'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon size={13} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Desktop Left Rail */}
          <aside className="hidden sm:flex flex-col justify-between w-[200px] shrink-0 border-r border-white/[0.08] bg-black/20 p-3">
            <div
              role="tablist"
              aria-label="Settings sections"
              className="space-y-1"
            >
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-left transition-colors cursor-pointer border ${
                      isActive
                        ? 'bg-white/[0.08] text-white border-white/10'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04] border-transparent'
                    }`}
                  >
                    <Icon
                      size={14}
                      style={isActive ? { color: `rgb(${r}, ${g}, ${b})` } : undefined}
                    />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 mt-3 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => logout()}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-red-300 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-colors cursor-pointer"
              >
                <LogOut size={14} className="shrink-0" />
                <span>Log out</span>
              </button>
            </div>
          </aside>

          {/* Active Tab Panel */}
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 space-y-4 sm:space-y-5">
            {activeTab === 'account' && (
              <div className="space-y-5 animate-fade-in">
                {/* Account Summary Card */}
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold text-white border border-white/15 shrink-0"
                        style={{
                          backgroundColor: `rgba(${r}, ${g}, ${b}, 0.2)`,
                        }}
                      >
                        {userInitial}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white truncate">
                            {username || 'Signed in'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                              userRole === 'admin'
                                ? 'bg-white/[0.08] text-white border-white/15'
                                : 'bg-white/[0.04] text-zinc-300 border-white/10'
                            }`}
                          >
                            {userRole === 'admin' ? 'Admin' : 'Standard'}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-500 mt-0.5">
                          {joinDate ? `Joined ${joinDate}` : 'Active workspace account'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/[0.06] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        Daily quotas
                      </span>
                      <DailyResetText
                        variant="short"
                        className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/[0.04] border border-white/10 text-zinc-300"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-400">Message quota</span>
                        <span className="font-mono text-[11px] text-zinc-200">
                          {userRole === 'admin'
                            ? 'Unlimited'
                            : `${remainingQuota} / ${usage.limit} left today`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: userRole === 'admin' ? '100%' : `${quotaPct}%`,
                            backgroundColor:
                              userRole !== 'admin' && remainingQuota <= 0
                                ? '#f87171'
                                : userRole !== 'admin' && remainingQuota <= 3
                                  ? '#fbbf24'
                                  : `rgb(${r}, ${g}, ${b})`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-400">Voice V1 quota</span>
                        <span className="font-mono text-[11px] text-zinc-200">
                          {isVoiceV1Unlimited
                            ? 'Unlimited'
                            : `${remainingVoiceV1} / ${voiceQuota.limit} left today`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: isVoiceV1Unlimited ? '100%' : `${voiceV1Pct}%`,
                            backgroundColor:
                              !isVoiceV1Unlimited && remainingVoiceV1 <= 0
                                ? '#f87171'
                                : !isVoiceV1Unlimited && remainingVoiceV1 <= 2
                                  ? '#fbbf24'
                                  : `rgb(${r}, ${g}, ${b})`,
                          }}
                        />
                      </div>
                    </div>

                    <p className="text-[11px] text-zinc-500">
                      <DailyResetText variant="full" />
                    </p>
                  </div>
                </div>

                {/* Profile Form */}
                <form
                  onSubmit={handleSaveProfile}
                  className="rounded-xl bg-white/[0.02] border border-white/[0.08] p-4 space-y-3"
                >
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                      Profile
                    </h3>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Update the username you use to sign in.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id="settings-username"
                      type="text"
                      value={draftUsername}
                      onChange={(e) => setDraftUsername(e.target.value)}
                      maxLength={64}
                      required
                      aria-label="Username"
                      className="flex-1 bg-white/[0.04] border border-white/10 rounded-xl px-3.5 py-2 text-sm text-white outline-none focus:border-white/30"
                    />
                    <button
                      type="submit"
                      disabled={isSavingProfile}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-all hover:brightness-110 cursor-pointer disabled:opacity-50 shrink-0"
                      style={{ backgroundColor: activePersona.secondaryColor }}
                    >
                      {isSavingProfile ? (
                        <>
                          <Loader2 size={13} className="animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <Check size={13} />
                          <span>Save Name</span>
                        </>
                      )}
                    </button>
                  </div>

                  {profileNotice && (
                    <div
                      role={profileNotice.type === 'error' ? 'alert' : 'status'}
                      className={`rounded-xl px-3 py-2 text-xs flex items-center gap-2 border ${
                        profileNotice.type === 'error'
                          ? 'bg-red-500/10 border-red-500/25 text-red-300'
                          : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                      }`}
                    >
                      {profileNotice.type === 'error' ? (
                        <AlertCircle size={13} className="shrink-0 text-red-400" />
                      ) : (
                        <CheckCircle2 size={13} className="shrink-0 text-emerald-400" />
                      )}
                      <span>{profileNotice.message}</span>
                    </div>
                  )}
                </form>

                {/* Change Password Form */}
                <form
                  onSubmit={handleSavePassword}
                  className="rounded-xl bg-white/[0.02] border border-white/[0.08] p-4 space-y-3"
                >
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                      Password
                    </h3>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Choose a password with at least 8 characters.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <div className="relative">
                      <input
                        type={showCurrentPassword ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="Current password"
                        aria-label="Current password"
                        className="w-full bg-white/[0.04] border border-white/10 rounded-xl pl-3.5 pr-10 py-2 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-white/30"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword((prev) => !prev)}
                        aria-label={
                          showCurrentPassword
                            ? 'Hide current password'
                            : 'Show current password'
                        }
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        {showCurrentPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="relative">
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="New password"
                          aria-label="New password"
                          className="w-full bg-white/[0.04] border border-white/10 rounded-xl pl-3.5 pr-10 py-2 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-white/30"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={
                            showNewPassword ? 'Hide new password' : 'Show new password'
                          }
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          {showNewPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>

                      <div className="relative">
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Confirm new password"
                          aria-label="Confirm new password"
                          className="w-full bg-white/[0.04] border border-white/10 rounded-xl pl-3.5 pr-10 py-2 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-white/30"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((prev) => !prev)}
                          aria-label={
                            showConfirmPassword
                              ? 'Hide confirm password'
                              : 'Show confirm password'
                          }
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                        >
                          {showConfirmPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {passwordNotice && (
                    <div
                      role={passwordNotice.type === 'error' ? 'alert' : 'status'}
                      className={`rounded-xl px-3 py-2 text-xs flex items-center gap-2 border ${
                        passwordNotice.type === 'error'
                          ? 'bg-red-500/10 border-red-500/25 text-red-300'
                          : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                      }`}
                    >
                      {passwordNotice.type === 'error' ? (
                        <AlertCircle size={13} className="shrink-0 text-red-400" />
                      ) : (
                        <CheckCircle2 size={13} className="shrink-0 text-emerald-400" />
                      )}
                      <span>{passwordNotice.message}</span>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingPassword}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isSavingPassword ? (
                        <>
                          <Loader2 size={13} className="animate-spin" />
                          <span>Updating...</span>
                        </>
                      ) : (
                        <span>Update Password</span>
                      )}
                    </button>
                  </div>
                </form>

                {/* Sign Out (Mobile) */}
                <div className="sm:hidden pt-1">
                  <button
                    type="button"
                    onClick={() => logout()}
                    className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.03] hover:bg-red-500/15 border border-white/[0.08] hover:border-red-500/30 text-xs font-medium text-zinc-300 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    <LogOut size={14} />
                    <span>Log out</span>
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'voice' && (
              <div className="space-y-3.5 sm:space-y-4 animate-fade-in">
                {/* Auto-Read Toggle */}
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5 sm:p-4 flex items-center justify-between gap-3 sm:gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    {isMuted ? (
                      <VolumeX size={18} className="text-zinc-400 shrink-0 mt-0.5" />
                    ) : (
                      <Volume2
                        size={18}
                        className="shrink-0 mt-0.5"
                        style={{ color: `rgb(${r}, ${g}, ${b})` }}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className="text-xs font-semibold text-white">
                          Auto-read replies
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                            isMuted
                              ? 'bg-white/[0.04] text-zinc-400 border-white/10'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          }`}
                        >
                          {isMuted ? 'Muted' : 'Voice On'}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-0.5 leading-relaxed">
                        Automatically speak new replies aloud. Saved to your account.
                      </p>
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={!isMuted}
                    onToggle={onToggleMute}
                    label={isMuted ? 'Turn voice on' : 'Mute voice'}
                    accentRgb={accentRgb}
                  />
                </div>

                {!speechSupported ? (
                  <div className="rounded-xl bg-amber-950/25 border border-amber-500/25 p-4 text-xs text-amber-200">
                    Speech output is not supported in this browser. You can still adjust
                    auto-read mute status for supported devices.
                  </div>
                ) : (
                  <div className="rounded-xl bg-white/[0.02] border border-white/[0.08] p-3 sm:p-4 space-y-3.5 sm:space-y-4">
                    {/* Voice Quality Mode */}
                    <div className="space-y-2">
                      <span className="text-xs font-medium text-zinc-200 block">
                        Voice engine
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {(
                          [
                            {
                              id: 'groq' as VoiceMode,
                              title: 'Voice V1',
                              desc: 'Fast expressive voices',
                              badge: isVoiceV1Unlimited
                                ? 'Unlimited'
                                : `${remainingVoiceV1}/${voiceQuota.limit} left`,
                              locked: false,
                            },
                            {
                              id: 'browser' as VoiceMode,
                              title: 'Device Voice',
                              desc: 'Free built-in speech',
                              badge: null,
                              locked: false,
                            },
                            {
                              id: 'ai' as VoiceMode,
                              title: 'Voice V2',
                              desc: 'Ultra neural voices',
                              badge: null,
                              locked: !AI_VOICE_UNLOCKED,
                            },
                          ] as const
                        ).map((option) => {
                          const selected =
                            !option.locked && effectiveVoiceMode === option.id;
                          const badge = option.locked ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[10px] font-medium text-zinc-400 shrink-0">
                              <Lock size={10} />
                              <span>Locked</span>
                            </span>
                          ) : option.badge ? (
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono border shrink-0 ${
                                !isVoiceV1Unlimited && remainingVoiceV1 <= 0
                                  ? 'bg-red-500/15 border-red-500/30 text-red-300'
                                  : !isVoiceV1Unlimited && remainingVoiceV1 <= 2
                                    ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                                    : 'bg-white/[0.05] border-white/10 text-zinc-300'
                              }`}
                            >
                              {option.badge}
                            </span>
                          ) : null;

                          return (
                            <button
                              key={option.id}
                              type="button"
                              disabled={option.locked}
                              aria-disabled={option.locked}
                              title={
                                option.locked
                                  ? 'Voice V2 is currently locked'
                                  : undefined
                              }
                              onClick={() => {
                                if (option.locked) return;
                                stopPreview();
                                setVoiceNotice(null);
                                onClearExternalVoiceNotice?.();
                                onUpdatePreferences({ voiceMode: option.id });
                              }}
                              className={`text-left px-3 py-2.5 rounded-xl border transition-all ${
                                option.locked
                                  ? 'bg-white/[0.015] border-white/[0.06] text-zinc-500 opacity-75 cursor-not-allowed'
                                  : selected
                                    ? 'text-white cursor-pointer'
                                    : 'bg-white/[0.02] border-white/[0.08] text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200 cursor-pointer'
                              }`}
                              style={
                                selected
                                  ? {
                                      backgroundColor: `rgba(${r}, ${g}, ${b}, 0.14)`,
                                      borderColor: `rgba(${r}, ${g}, ${b}, 0.45)`,
                                    }
                                  : undefined
                              }
                            >
                              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 sm:gap-x-1.5">
                                <span className="text-xs font-semibold truncate">
                                  {option.title}
                                </span>
                                {badge && (
                                  <div className="row-span-2 sm:row-span-1 shrink-0 flex items-center justify-end">
                                    {badge}
                                  </div>
                                )}
                                <div className="col-start-1 sm:col-span-2 text-[11px] text-zinc-400">
                                  {option.desc}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Active Persona Tone Card */}
                    <div
                      className="rounded-xl p-3 sm:px-3.5 sm:py-2.5 border flex items-start gap-2.5"
                      style={{
                        backgroundColor: `rgba(${r}, ${g}, ${b}, 0.08)`,
                        borderColor: `rgba(${r}, ${g}, ${b}, 0.25)`,
                      }}
                    >
                      <PersonaSigil personaId={activePersonaId} size={18} className="mt-0.5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <span className="text-xs font-semibold text-white">
                            {activePersona.name}
                          </span>
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-medium border"
                            style={{
                              backgroundColor: `rgba(${r}, ${g}, ${b}, 0.16)`,
                              borderColor: `rgba(${r}, ${g}, ${b}, 0.35)`,
                              color: `rgb(${r}, ${g}, ${b})`,
                            }}
                          >
                            {voiceProfile.toneLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                          {voiceProfile.toneDescription}
                        </p>
                      </div>
                    </div>

                    {effectiveVoiceMode === 'groq' && (
                      <div className="rounded-xl bg-white/[0.025] border border-white/[0.08] p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-medium text-zinc-200">
                              Voice V1 daily quota
                            </span>
                            <DailyResetText
                              variant="short"
                              className="text-[10px] text-zinc-400 hidden sm:inline"
                            />
                          </div>
                          <span
                            className={`font-mono text-[11px] shrink-0 ${
                              !isVoiceV1Unlimited && remainingVoiceV1 <= 0
                                ? 'text-red-400'
                                : !isVoiceV1Unlimited && remainingVoiceV1 <= 2
                                  ? 'text-amber-400'
                                  : 'text-zinc-200'
                            }`}
                          >
                            {isVoiceV1Unlimited
                              ? 'Unlimited'
                              : `${remainingVoiceV1} / ${voiceQuota.limit} left today`}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: isVoiceV1Unlimited ? '100%' : `${voiceV1Pct}%`,
                              backgroundColor:
                                !isVoiceV1Unlimited && remainingVoiceV1 <= 0
                                  ? '#f87171'
                                  : !isVoiceV1Unlimited && remainingVoiceV1 <= 2
                                    ? '#fbbf24'
                                    : `rgb(${r}, ${g}, ${b})`,
                            }}
                          />
                        </div>
                        <p className="text-[11px] text-zinc-500 leading-relaxed">
                          <DailyResetText variant="short" /> · Automatically falls back to Device Voice if today&apos;s limit is reached.
                        </p>
                      </div>
                    )}

                    {effectiveVoiceMode === 'groq' &&
                      !isVoiceV1Unlimited &&
                      remainingVoiceV1 <= 0 &&
                      !activeVoiceNotice && (
                        <div
                          role="status"
                          className="rounded-xl px-3.5 py-2.5 bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div className="flex items-start sm:items-center gap-2 min-w-0">
                            <AlertCircle size={14} className="shrink-0 text-amber-400 mt-0.5 sm:mt-0" />
                            <span>
                              You have used all {voiceQuota.limit} Voice V1 plays for today. Spoken replies will use Device Voice until tomorrow&apos;s reset.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              stopPreview();
                              onUpdatePreferences({ voiceMode: 'browser' });
                            }}
                            className="w-full sm:w-auto text-center px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-medium transition-colors cursor-pointer shrink-0"
                          >
                            Switch to Device Voice
                          </button>
                        </div>
                      )}

                    {activeVoiceNotice && (
                      <div
                        role="alert"
                        className="rounded-xl p-3 sm:px-3.5 sm:py-2.5 bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-start gap-2"
                      >
                        <AlertCircle size={14} className="shrink-0 text-amber-400 mt-0.5" />
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <p>{activeVoiceNotice.message}</p>
                          <div className="flex flex-wrap items-center gap-2">
                            {activeVoiceNotice.termsUrl &&
                              activeVoiceNotice.termsUrl.startsWith('https://') && (
                              <a
                                href={activeVoiceNotice.termsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline underline-offset-2 font-medium text-amber-300 hover:text-white"
                              >
                                Complete one-time activation
                              </a>
                            )}
                            {effectiveVoiceMode === 'groq' && (
                              <button
                                type="button"
                                onClick={() => {
                                  stopPreview();
                                  setVoiceNotice(null);
                                  onClearExternalVoiceNotice?.();
                                  onUpdatePreferences({ voiceMode: 'browser' });
                                }}
                                className="px-2.5 py-1.5 sm:px-2 sm:py-0.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-medium transition-colors cursor-pointer"
                              >
                                Switch to Device Voice
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {effectiveVoiceMode === 'groq' ? (
                      <div>
                        <label
                          htmlFor="settings-groq-voice-select"
                          className="text-xs font-medium text-zinc-200 block mb-1.5"
                        >
                          Voice character
                        </label>
                        <select
                          id="settings-groq-voice-select"
                          value={preferences.groqVoiceId ?? ''}
                          onChange={(e) => {
                            stopPreview();
                            const val = e.target.value;
                            onUpdatePreferences({
                              groqVoiceId: isValidGroqVoiceId(val) ? val : null,
                            });
                          }}
                          className="w-full bg-[#111116] border border-white/10 rounded-xl px-3 py-2.5 sm:py-2 text-xs sm:text-sm text-white outline-none focus:border-white/30 cursor-pointer"
                        >
                          <option value="">
                            Persona Signature — {voiceProfile.groqVoiceId.charAt(0).toUpperCase() + voiceProfile.groqVoiceId.slice(1)} (Recommended)
                          </option>
                          {GROQ_VOICE_OPTIONS.map((voice) => (
                            <option key={voice.id} value={voice.id}>
                              {voice.label} — {voice.character}
                            </option>
                          ))}
                        </select>
                        <p className="text-[11px] text-zinc-500 mt-1.5 leading-relaxed">
                          Persona Signature automatically picks each personality&apos;s voice and vocal tone direction.
                        </p>
                      </div>
                    ) : effectiveVoiceMode === 'ai' ? (
                      <div>
                        <label
                          htmlFor="settings-ai-voice-select"
                          className="text-xs font-medium text-zinc-200 block mb-1.5"
                        >
                          Voice character
                        </label>
                        <select
                          id="settings-ai-voice-select"
                          value={preferences.aiVoiceName ?? ''}
                          onChange={(e) => {
                            stopPreview();
                            const val = e.target.value;
                            onUpdatePreferences({
                              aiVoiceName: isValidAiVoiceName(val) ? val : null,
                            });
                          }}
                          className="w-full bg-[#111116] border border-white/10 rounded-xl px-3 py-2.5 sm:py-2 text-xs sm:text-sm text-white outline-none focus:border-white/30 cursor-pointer"
                        >
                          <option value="">
                            Persona Signature — {voiceProfile.aiVoiceName} (Recommended)
                          </option>
                          {AI_VOICE_OPTIONS.map((voice) => (
                            <option key={voice.id} value={voice.id}>
                              {voice.label} — {voice.character}
                            </option>
                          ))}
                        </select>
                        <p className="text-[11px] text-zinc-500 mt-1.5 leading-relaxed">
                          Persona Signature automatically switches voice, accent, and vocal tone for each personality.
                        </p>
                      </div>
                    ) : (
                      <div>
                        <label
                          htmlFor="settings-voice-select"
                          className="text-xs font-medium text-zinc-200 block mb-1.5"
                        >
                          Preferred device voice
                        </label>
                        <select
                          id="settings-voice-select"
                          value={preferences.voiceURI ?? ''}
                          onChange={(e) => {
                            stopPreview();
                            onUpdatePreferences({
                              voiceURI: e.target.value ? e.target.value : null,
                            });
                          }}
                          className="w-full bg-[#111116] border border-white/10 rounded-xl px-3 py-2.5 sm:py-2 text-xs sm:text-sm text-white outline-none focus:border-white/30 cursor-pointer"
                        >
                          <option value="">Auto — Match Persona (Recommended)</option>
                          {sortedVoices.map((voice) => (
                            <option key={voice.voiceURI} value={voice.voiceURI}>
                              {voice.name} ({voice.lang})
                            </option>
                          ))}
                        </select>
                        <p className="text-[11px] text-zinc-500 mt-1.5 leading-relaxed">
                          Auto selects the closest built-in voice, accent, pitch, and pace for each persona.
                        </p>
                      </div>
                    )}

                    {/* Speech Speed */}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs">
                        <label htmlFor="settings-voice-rate" className="font-medium text-zinc-200">
                          Speech speed
                        </label>
                        <span className="font-mono text-[11px] text-zinc-300">
                          {preferences.voiceRateMultiplier.toFixed(2)}x
                          {effectiveVoiceMode === 'browser' && (
                            <span className="text-zinc-500 ml-1.5">
                              ({effectiveRate}x for {activePersona.name})
                            </span>
                          )}
                        </span>
                      </div>
                      <input
                        id="settings-voice-rate"
                        type="range"
                        min={0.7}
                        max={1.4}
                        step={0.05}
                        value={preferences.voiceRateMultiplier}
                        onChange={(e) =>
                          onUpdatePreferences({
                            voiceRateMultiplier: Number.parseFloat(e.target.value),
                          })
                        }
                        className="w-full h-6 sm:h-5 accent-white cursor-pointer"
                        style={{ accentColor: `rgb(${r}, ${g}, ${b})` }}
                      />
                    </div>

                    {/* Voice Pitch (Browser mode) */}
                    {effectiveVoiceMode === 'browser' && (
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-xs">
                          <label htmlFor="settings-voice-pitch" className="font-medium text-zinc-200">
                            Voice pitch
                          </label>
                          <span className="font-mono text-[11px] text-zinc-300">
                            {preferences.voicePitchMultiplier.toFixed(2)}x
                            <span className="text-zinc-500 ml-1.5">
                              ({effectivePitch}x for {activePersona.name})
                            </span>
                          </span>
                        </div>
                        <input
                          id="settings-voice-pitch"
                          type="range"
                          min={0.7}
                          max={1.3}
                          step={0.05}
                          value={preferences.voicePitchMultiplier}
                          onChange={(e) =>
                            onUpdatePreferences({
                              voicePitchMultiplier: Number.parseFloat(e.target.value),
                            })
                          }
                          className="w-full h-6 sm:h-5 accent-white cursor-pointer"
                          style={{ accentColor: `rgb(${r}, ${g}, ${b})` }}
                        />
                      </div>
                    )}

                    {/* Preview & Reset */}
                    <div className="pt-3 border-t border-white/[0.06] grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleTogglePreview}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-xl text-xs font-semibold text-white transition-all hover:brightness-110 cursor-pointer"
                        style={{ backgroundColor: activePersona.secondaryColor }}
                      >
                        {isPreviewLoading ? (
                          <>
                            <Loader2 size={12} className="animate-spin" />
                            <span>Generating...</span>
                          </>
                        ) : isPreviewSpeaking ? (
                          <>
                            <Square size={12} />
                            <span>Stop Preview</span>
                          </>
                        ) : (
                          <>
                            <Play size={12} />
                            <span>Test Voice</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          stopPreview();
                          onResetVoicePreferences();
                        }}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-zinc-300 transition-colors cursor-pointer"
                      >
                        <RotateCcw size={12} />
                        <span>Reset Defaults</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'chat' && (
              <div className="space-y-4 animate-fade-in">
                {/* Default Server */}
                <div className="rounded-xl bg-white/[0.02] border border-white/[0.08] p-4 space-y-2.5">
                  <div>
                    <p className="text-xs font-semibold text-zinc-200">
                      Default server
                    </p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Choose which server handles your messages. Switch anytime if replies stall.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {modelList.map((model) => {
                      const isActive = model.id === selectedModelId;
                      return (
                        <button
                          key={model.id}
                          type="button"
                          onClick={() => onSelectModel(model.id)}
                          className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-white/[0.09] border-white/20 text-white'
                              : 'bg-white/[0.02] border-white/[0.07] text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]'
                          }`}
                        >
                          <span>{model.name}</span>
                          {isActive && (
                            <Check
                              size={13}
                              style={{ color: `rgb(${r}, ${g}, ${b})` }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Starting Persona */}
                <div className="rounded-xl bg-white/[0.02] border border-white/[0.08] p-4 space-y-2.5">
                  <div>
                    <p className="text-xs font-semibold text-zinc-200">
                      Starting persona
                    </p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Which AlterEgo personality opens when you launch chat.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {personaList.map((persona) => {
                      const isDefault = preferences.defaultPersonaId === persona.id;
                      const [pr, pg, pb] = PERSONA_MATRIX_CONFIG[persona.id].rgb;
                      return (
                        <button
                          key={persona.id}
                          type="button"
                          onClick={() =>
                            onUpdatePreferences({ defaultPersonaId: persona.id })
                          }
                          className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                            isDefault
                              ? 'bg-white/[0.08] text-white'
                              : 'bg-white/[0.02] border-white/[0.06] text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]'
                          }`}
                          style={
                            isDefault
                              ? { borderColor: `rgba(${pr}, ${pg}, ${pb}, 0.5)` }
                              : undefined
                          }
                        >
                          <PersonaSigil
                            personaId={persona.id}
                            size={18}
                            intensity={isDefault ? 1 : 0.65}
                          />
                          <span className="text-xs font-medium truncate flex-1">
                            {persona.name}
                          </span>
                          {isDefault && (
                            <Check
                              size={13}
                              style={{ color: `rgb(${pr}, ${pg}, ${pb})` }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Display & Composer Toggles */}
                <div className="rounded-xl bg-white/[0.02] border border-white/[0.08] divide-y divide-white/[0.06]">
                  <div className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-zinc-200">
                        Animated LED background
                      </p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Show reactive glowing pixel tiles behind the chat stream.
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={preferences.animatedBackdrop}
                      onToggle={() =>
                        onUpdatePreferences({
                          animatedBackdrop: !preferences.animatedBackdrop,
                        })
                      }
                      label="Toggle animated LED background"
                      accentRgb={accentRgb}
                    />
                  </div>

                  <div className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-zinc-200">
                        Press Enter to send
                      </p>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        {preferences.enterToSend
                          ? 'Enter sends your message; Shift+Enter adds a new line.'
                          : 'Enter adds a new line; Ctrl/Cmd+Enter sends your message.'}
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={preferences.enterToSend}
                      onToggle={() =>
                        onUpdatePreferences({
                          enterToSend: !preferences.enterToSend,
                        })
                      }
                      label="Toggle press Enter to send"
                      accentRgb={accentRgb}
                    />
                  </div>
                </div>

                {/* Chat Data & History */}
                <div className="rounded-xl bg-white/[0.02] border border-white/[0.08] p-4 space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-zinc-200">
                      Chat data &amp; history
                    </p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Clear saved messages for the current persona or across your entire account.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {/* Clear Current Chat */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.02] border border-white/[0.06] px-3 py-2.5">
                      <div className="text-xs text-zinc-300">
                        <span>{activePersona.name}</span>
                        <span className="font-mono text-[11px] text-zinc-500 ml-2">
                          {currentChatMessageCount} / {historyLimit}
                        </span>
                      </div>

                      {confirmClearCurrent ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleConfirmClearCurrent}
                            disabled={isClearingCurrent}
                            className="px-2.5 py-1 rounded-md bg-red-500/20 hover:bg-red-500/30 text-red-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {isClearingCurrent ? 'Clearing...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearCurrent(false)}
                            disabled={isClearingCurrent}
                            className="px-2 py-1 rounded-md text-xs text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={currentChatMessageCount === 0}
                          onClick={() => {
                            setConfirmClearAll(false);
                            setConfirmClearCurrent(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-zinc-300 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Trash2 size={12} />
                          <span>Clear {activePersona.name}</span>
                        </button>
                      )}
                    </div>

                    {/* Clear All History */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.02] border border-white/[0.06] px-3 py-2.5">
                      <span className="text-xs text-zinc-300">
                        All persona conversations
                      </span>

                      {confirmClearAll ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleConfirmClearAll}
                            disabled={isClearingAll}
                            className="px-2.5 py-1 rounded-md bg-red-500/25 hover:bg-red-500/35 text-red-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {isClearingAll ? 'Clearing...' : 'Confirm Clear All'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearAll(false)}
                            disabled={isClearingAll}
                            className="px-2 py-1 rounded-md text-xs text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmClearCurrent(false);
                            setConfirmClearAll(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-red-500/15 border border-white/10 hover:border-red-500/30 text-xs font-medium text-zinc-300 hover:text-red-300 transition-colors cursor-pointer"
                        >
                          <Trash2 size={12} />
                          <span>Clear all history</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {historyNotice && (
                    <div
                      role={historyNotice.type === 'error' ? 'alert' : 'status'}
                      className={`rounded-xl px-3 py-2 text-xs flex items-center gap-2 border ${
                        historyNotice.type === 'error'
                          ? 'bg-red-500/10 border-red-500/25 text-red-300'
                          : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                      }`}
                    >
                      {historyNotice.type === 'error' ? (
                        <AlertCircle size={13} className="shrink-0 text-red-400" />
                      ) : (
                        <CheckCircle2 size={13} className="shrink-0 text-emerald-400" />
                      )}
                      <span>{historyNotice.message}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
