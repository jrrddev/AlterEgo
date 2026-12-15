'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowDown,
  ArrowUpRight,
  ChevronDown,
  History,
  LifeBuoy,
  LogOut,
  Menu,
  Settings,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { PersonaSelector } from '@/components/chat/PersonaSelector';
import { MessageBubble, type Message } from '@/components/chat/MessageBubble';
import { ChatInput } from '@/components/chat/ChatInput';
import { ChatPixelBackdrop } from '@/components/chat/ChatPixelBackdrop';
import { SettingsModal, type SettingsTab } from '@/components/chat/SettingsModal';
import { UsageQuotaBars } from '@/components/chat/UsageQuotaBars';
import { AlterEgoLogo } from '@/components/AlterEgoLogo';
import { PersonaAvatar, PersonaSigil } from '@/components/PersonaAvatar';
import { PERSONA_MATRIX_CONFIG } from '@/components/PersonaDotMatrix';
import { PersonaThinkingIndicator } from '@/components/PersonaThinkingIndicator';
import { personaPreviewMeta, promptScenarios } from '@/components/home/personaShowcaseData';
import { personas, personaList, PersonaId } from '@/lib/personas';
import { VOICE_V1_QUOTA_LIMIT, type VoiceQuota } from '@/lib/personaVoices';
import { getQuotaDayKey } from '@/lib/quotaSchedule';
import { modelList } from '@/lib/models';
import { speechService, type VoiceNotice } from '@/lib/speech';
import {
  getUserPreferencesServerSnapshot,
  getUserPreferencesSnapshot,
  resetVoicePreferences,
  subscribeUserPreferences,
  updateUserPreferences,
  type UserPreferences,
} from '@/lib/userPreferences';
import { logout, updateVoicePreference } from '@/app/actions';

const HISTORY_LIMIT = 20;
const SERVER_STORAGE_KEY = 'alterego_preferred_server';
const SERVER_CHANGE_EVENT = 'alterego-server-change';
const VOICE_MUTED_STORAGE_PREFIX = 'alterego_voice_muted:';
const VOICE_CHANGE_EVENT = 'alterego-voice-change';

function subscribePreferredServer(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(SERVER_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(SERVER_CHANGE_EVENT, callback);
  };
}

function getPreferredServerSnapshot() {
  const saved = localStorage.getItem(SERVER_STORAGE_KEY);
  return saved && modelList.some((m) => m.id === saved) ? saved : modelList[0].id;
}

function getPreferredServerDefault() {
  return modelList[0].id;
}

function getVoiceMutedStorageKey(userId: string) {
  return `${VOICE_MUTED_STORAGE_PREFIX}${userId}`;
}

function subscribeVoiceMuted(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(VOICE_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(VOICE_CHANGE_EVENT, callback);
  };
}

function getVoiceMutedSnapshot(userId: string) {
  try {
    const saved = localStorage.getItem(getVoiceMutedStorageKey(userId));
    return saved === 'false' ? false : true;
  } catch {
    return true;
  }
}

let messageSeq = 0;
function createMessageId(prefix: string) {
  messageSeq += 1;
  return `${prefix}-${messageSeq}`;
}

interface ChatApiError extends Error {
  details?: string;
}

interface ChatClientUIProps {
  userId: string;
  initialUsage: { sent: number; limit: number };
  initialQuotaDay?: string;
  initialVoiceQuota?: VoiceQuota;
  userRole?: 'admin' | 'user';
  username?: string;
  createdAt?: string;
  initialVoiceMuted?: boolean;
  hasServerVoicePreference?: boolean;
}

export default function ChatClientUI({
  userId,
  initialUsage,
  initialQuotaDay,
  initialVoiceQuota = { used: 0, limit: VOICE_V1_QUOTA_LIMIT },
  userRole = 'user',
  username,
  createdAt,
  initialVoiceMuted = true,
  hasServerVoicePreference = false,
}: ChatClientUIProps) {
  const [usage, setUsage] = useState(initialUsage);
  const [voiceQuota, setVoiceQuota] = useState<VoiceQuota>(initialVoiceQuota);
  const [voiceNotice, setVoiceNotice] = useState<VoiceNotice | null>(null);
  const [currentUsername, setCurrentUsername] = useState(username || '');
  const userPrefs = useSyncExternalStore(
    subscribeUserPreferences,
    () => getUserPreferencesSnapshot(userId),
    getUserPreferencesServerSnapshot
  );
  const [selectedPersonaOverride, setSelectedPersonaOverride] = useState<PersonaId | null>(null);
  const selectedPersonaId = selectedPersonaOverride ?? userPrefs.defaultPersonaId;
  const selectedModelId = useSyncExternalStore(
    subscribePreferredServer,
    getPreferredServerSnapshot,
    getPreferredServerDefault
  );

  const [messages, setMessages] = useState<Message[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);
  const [loadingPersonaId, setLoadingPersonaId] = useState<PersonaId | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [mobilePersonaMenuOpen, setMobilePersonaMenuOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>('account');
  const localMuted = useSyncExternalStore(
    subscribeVoiceMuted,
    () => getVoiceMutedSnapshot(userId),
    () => initialVoiceMuted
  );
  const [serverVoiceMuted, setServerVoiceMuted] = useState<boolean>(initialVoiceMuted);
  const isMuted = hasServerVoicePreference ? serverVoiceMuted : localMuted;
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [loadingAudioMessageId, setLoadingAudioMessageId] = useState<string | null>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const activePersonaIdRef = useRef<PersonaId>(selectedPersonaId);
  const quotaDayRef = useRef<string>(initialQuotaDay ?? getQuotaDayKey());

  const selectedPersona = personas[selectedPersonaId];
  const matrixConfig = PERSONA_MATRIX_CONFIG[selectedPersonaId];
  const [r, g, b] = matrixConfig.rgb;
  const isLoading = loadingPersonaId !== null;

  const currentServerIndex = Math.max(
    0,
    modelList.findIndex((m) => m.id === selectedModelId)
  );
  const nextServer = modelList[(currentServerIndex + 1) % modelList.length];

  const savedMessageCount = messages.filter((m) => !m.isError).length;
  const remainingQuota = Math.max(0, usage.limit - usage.sent);
  const remainingVoiceQuota = Math.max(0, voiceQuota.limit - voiceQuota.used);
  const isQuotaExceeded = userRole !== 'admin' && remainingQuota <= 0;

  useEffect(() => {
    activePersonaIdRef.current = selectedPersonaId;
  }, [selectedPersonaId]);

  const stopSpeech = useCallback(() => {
    speechService.stop();
    setLoadingAudioMessageId(null);
    setSpeakingMessageId(null);
  }, []);

  useEffect(() => {
    speechService.setMuted(isMuted);
  }, [isMuted]);

  useEffect(() => {
    speechService.setPreferredVoiceURI(userPrefs.voiceURI);
  }, [userPrefs.voiceURI]);

  useEffect(() => {
    speechService.setPreferredVoiceMode(userPrefs.voiceMode);
  }, [userPrefs.voiceMode]);

  useEffect(() => {
    speechService.setPreferredGroqVoiceId(userPrefs.groqVoiceId);
  }, [userPrefs.groqVoiceId]);

  useEffect(() => {
    speechService.setPreferredAiVoiceName(userPrefs.aiVoiceName);
  }, [userPrefs.aiVoiceName]);

  useEffect(() => {
    return () => {
      speechService.stop();
    };
  }, []);

  useEffect(() => {
    const checkDayRollover = () => {
      const currentDay = getQuotaDayKey();
      if (currentDay !== quotaDayRef.current) {
        quotaDayRef.current = currentDay;
        setUsage((prev) => ({ ...prev, sent: 0 }));
        setVoiceQuota((prev) => ({ ...prev, used: 0 }));
      }
    };

    const intervalId = window.setInterval(checkDayRollover, 60_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkDayRollover();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const openSettings = useCallback((tab: SettingsTab = 'account') => {
    setSettingsInitialTab(tab);
    setIsSettingsOpen(true);
    setIsSidebarOpen(false);
    setMobilePersonaMenuOpen(false);
    setConfirmClear(false);
  }, []);

  const handleUpdatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      if (patch.defaultPersonaId && selectedPersonaOverride === null) {
        setSelectedPersonaOverride(selectedPersonaId);
      }
      updateUserPreferences(userId, patch);
    },
    [selectedPersonaId, selectedPersonaOverride, userId]
  );

  const handleResetVoicePreferences = useCallback(() => {
    resetVoicePreferences(userId);
  }, [userId]);

  const handleServerChange = useCallback((id: string) => {
    localStorage.setItem(SERVER_STORAGE_KEY, id);
    window.dispatchEvent(new Event(SERVER_CHANGE_EVENT));
  }, []);

  const handleCycleServer = useCallback(() => {
    if (modelList.length <= 1) return;
    handleServerChange(nextServer.id);
  }, [handleServerChange, nextServer.id]);

  const handleSelectPersona = useCallback(
    (id: PersonaId) => {
      if (id !== selectedPersonaId) {
        stopSpeech();
        setConfirmClear(false);
        setMessages([]);
        setIsHistoryLoading(true);
        setSelectedPersonaOverride(id);
      }
      setIsSidebarOpen(false);
      setMobilePersonaMenuOpen(false);
    },
    [selectedPersonaId, stopSpeech]
  );

  // Load history when persona changes
  useEffect(() => {
    const controller = new AbortController();

    const fetchHistory = async () => {
      setIsHistoryLoading(true);
      try {
        const res = await fetch(
          `/api/chat?personaId=${encodeURIComponent(selectedPersonaId)}`,
          {
            signal: controller.signal,
          }
        );
        if (res.ok) {
          const data = await res.json();
          if (!controller.signal.aborted) {
            setMessages(data.messages || []);
          }
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        console.error('Failed to load history', err);
      } finally {
        if (!controller.signal.aborted) {
          setIsHistoryLoading(false);
        }
      }
    };

    fetchHistory();
    return () => controller.abort();
  }, [selectedPersonaId]);

  // Auto-scroll when messages or loading indicator updates
  useEffect(() => {
    if (isHistoryLoading) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loadingPersonaId, isHistoryLoading]);

  // Global keyboard shortcuts: Escape closes popovers/confirmations; Ctrl/Cmd+, toggles Settings; Alt+1..7 switches personas
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isSettingsOpen) {
          setIsSettingsOpen(false);
          return;
        }
        setIsSidebarOpen(false);
        setMobilePersonaMenuOpen(false);
        setConfirmClear(false);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        setSettingsInitialTab('account');
        setIsSettingsOpen((prev) => !prev);
        return;
      }

      if (e.altKey && !e.metaKey && !e.ctrlKey) {
        const num = Number(e.key);
        if (num >= 1 && num <= personaList.length) {
          e.preventDefault();
          handleSelectPersona(personaList[num - 1].id);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectPersona, isSettingsOpen]);

  // Close mobile persona popover when clicking outside
  useEffect(() => {
    if (!mobilePersonaMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        mobileMenuRef.current &&
        !mobileMenuRef.current.contains(e.target as Node)
      ) {
        setMobilePersonaMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [mobilePersonaMenuOpen]);

  const handleViewportScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollToBottom(distanceFromBottom > 160);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    speechService.setMuted(nextMuted);
    if (nextMuted) {
      setLoadingAudioMessageId(null);
      setSpeakingMessageId(null);
    }

    try {
      localStorage.setItem(getVoiceMutedStorageKey(userId), String(nextMuted));
      window.dispatchEvent(new Event(VOICE_CHANGE_EVENT));
    } catch {
      // Local storage unavailable
    }

    if (hasServerVoicePreference) {
      setServerVoiceMuted(nextMuted);
    }

    void updateVoicePreference(nextMuted).catch((err) => {
      console.error('Failed to save voice preference', err);
    });
  };

  const speakChatMessage = useCallback(
    (
      messageId: string,
      content: string,
      personaId: PersonaId,
      ignoreMute: boolean
    ) => {
      setLoadingAudioMessageId(null);
      setSpeakingMessageId(null);
      setVoiceNotice(null);
      speechService.speak(content, {
        personaId,
        mode: userPrefs.voiceMode,
        groqVoiceId: userPrefs.groqVoiceId,
        aiVoiceName: userPrefs.aiVoiceName,
        rateMultiplier: userPrefs.voiceRateMultiplier,
        pitchMultiplier: userPrefs.voicePitchMultiplier,
        voiceURI: userPrefs.voiceURI,
        ignoreMute,
        onLoadingChange: (loading) => {
          setLoadingAudioMessageId((curr) =>
            loading ? messageId : curr === messageId ? null : curr
          );
        },
        onStart: () => {
          setLoadingAudioMessageId((curr) => (curr === messageId ? null : curr));
          setSpeakingMessageId(messageId);
        },
        onEnd: () => {
          setLoadingAudioMessageId((curr) => (curr === messageId ? null : curr));
          setSpeakingMessageId((curr) => (curr === messageId ? null : curr));
        },
        onNotice: (notice) => setVoiceNotice(notice),
        onQuotaUpdate: (quota) => setVoiceQuota(quota),
      });
    },
    [
      userPrefs.aiVoiceName,
      userPrefs.groqVoiceId,
      userPrefs.voiceMode,
      userPrefs.voicePitchMultiplier,
      userPrefs.voiceRateMultiplier,
      userPrefs.voiceURI,
    ]
  );

  const handleToggleSpeakMessage = (message: Message) => {
    if (speakingMessageId === message.id || loadingAudioMessageId === message.id) {
      stopSpeech();
      return;
    }

    const messagePersonaId =
      message.personaId && Object.hasOwn(personas, message.personaId)
        ? (message.personaId as PersonaId)
        : selectedPersonaId;
    speakChatMessage(message.id, message.content, messagePersonaId, true);
  };

  const handleSend = async (content: string) => {
    if (isLoading || savedMessageCount >= HISTORY_LIMIT || isQuotaExceeded) {
      return;
    }

    const targetPersonaId = selectedPersonaId;
    const newUserMsg: Message = {
      id: createMessageId('user'),
      role: 'user',
      content,
    };

    setMessages((prev) => [...prev, newUserMsg]);
    setLoadingPersonaId(targetPersonaId);
    setConfirmClear(false);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          personaId: targetPersonaId,
          modelId: selectedModelId,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        const errorToThrow: ChatApiError = new Error(
          errData.error || 'Failed to fetch response'
        );
        errorToThrow.details = errData.details;
        throw errorToThrow;
      }

      const data = await response.json();

      if (data.usage) {
        setUsage(data.usage);
      }

      const assistantMsg: Message = {
        id: createMessageId('assistant'),
        role: 'assistant',
        content: data.content,
        personaId: targetPersonaId,
      };

      if (activePersonaIdRef.current === targetPersonaId) {
        setMessages((prev) => [...prev, assistantMsg]);

        if (!speechService.getMutedState()) {
          speakChatMessage(assistantMsg.id, data.content, targetPersonaId, false);
        }
      }
    } catch (error: unknown) {
      console.error(error);
      const chatError = error as ChatApiError;
      let parsedDetails: unknown = undefined;
      if (chatError.details) {
        try {
          parsedDetails = JSON.parse(chatError.details);
        } catch {
          parsedDetails = chatError.details;
        }
      }

      const errorMsg: Message = {
        id: createMessageId('error'),
        role: 'assistant',
        content:
          chatError.message ||
          'Could not reach the server. Try switching servers or retry.',
        errorPayload: JSON.stringify(
          {
            error: chatError.message,
            details: parsedDetails,
            time: new Date().toISOString(),
          },
          null,
          2
        ),
        personaId: targetPersonaId,
        isError: true,
      };

      if (activePersonaIdRef.current === targetPersonaId) {
        setMessages((prev) => [...prev, errorMsg]);
      }
    } finally {
      setLoadingPersonaId(null);
    }
  };

  const handleConfirmClearChat = async () => {
    const targetPersonaId = selectedPersonaId;
    stopSpeech();
    setConfirmClear(false);
    setMessages([]);
    try {
      await fetch(`/api/chat?personaId=${encodeURIComponent(targetPersonaId)}`, {
        method: 'DELETE',
      });
    } catch (err) {
      console.error('Failed to clear chat history', err);
    }
  };

  const composerDisabled = savedMessageCount >= HISTORY_LIMIT || isQuotaExceeded;
  const composerDisabledReason =
    savedMessageCount >= HISTORY_LIMIT
      ? 'History limit reached (20/20). Clear chat to continue.'
      : isQuotaExceeded
        ? 'Daily message limit reached. Resets tomorrow.'
        : undefined;

  return (
    <div
      className="flex h-dvh bg-background text-foreground overflow-hidden relative"
      style={
        {
          '--color-primary-500': selectedPersona.primaryColor,
          '--color-primary-600': selectedPersona.secondaryColor,
        } as CSSProperties
      }
    >
      {/* Mobile Sidebar Backdrop */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/65 z-40 md:hidden backdrop-blur-sm"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        aria-label="Workspace sidebar"
        className={`w-[268px] shrink-0 bg-[#0c0c10] border-r border-white/[0.08] flex flex-col z-50 transition-transform duration-200 ${
          isSidebarOpen
            ? 'fixed inset-y-0 left-0 translate-x-0 shadow-2xl'
            : 'fixed inset-y-0 left-0 -translate-x-full md:relative md:translate-x-0'
        }`}
      >
        {/* Top Brand Bar */}
        <div className="h-14 px-4 border-b border-white/[0.08] flex items-center justify-between shrink-0">
          <Link
            href="/"
            className="flex items-center gap-2.5 group"
            title="Back to Homepage"
          >
            <AlterEgoLogo
              size={30}
              className="w-[30px] h-[30px] shrink-0 transition-transform duration-200 group-hover:scale-[1.04]"
            />
            <span className="text-[15px] font-bold tracking-tight text-white">
              AlterEgo
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Close sidebar"
            className="md:hidden w-8 h-8 flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Personas Section */}
        <div className="flex-1 overflow-y-auto px-3 py-3.5 space-y-5">
          <PersonaSelector
            selectedPersona={selectedPersona}
            onSelect={handleSelectPersona}
          />
        </div>

        {/* Compact Sidebar Footer */}
        <div className="p-3 border-t border-white/[0.08] space-y-2.5 bg-black/20 shrink-0">
          {/* Usage Card */}
          <div className="px-2.5 py-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06]">
            <UsageQuotaBars
              remainingMessages={remainingQuota}
              messageLimit={usage.limit}
              remainingVoice={remainingVoiceQuota}
              voiceLimit={voiceQuota.limit}
              savedMessages={savedMessageCount}
              historyLimit={HISTORY_LIMIT}
              isUnlimited={userRole === 'admin'}
              accentRgb={[r, g, b]}
            />
          </div>

          {/* Utility Links */}
          <div className="flex items-center gap-1">
            <Link
              href="/changelog"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] transition-colors"
            >
              <History size={13} />
              <span>Changelog</span>
            </Link>
            <a
              href="https://jrrd.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] transition-colors"
            >
              <LifeBuoy size={13} />
              <span>Support</span>
            </a>
            {userRole === 'admin' && (
              <Link
                href="/admin"
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] transition-colors"
                title="Admin Dashboard"
              >
                <Shield size={13} />
                <span>Admin</span>
              </Link>
            )}
          </div>

          {/* Account Row */}
          <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-white/[0.06] px-1">
            <button
              type="button"
              onClick={() => openSettings('account')}
              title="Open account settings"
              className="flex items-center gap-1.5 min-w-0 px-1.5 py-1 rounded-md text-xs text-zinc-300 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              <Settings size={13} className="text-zinc-400 shrink-0" />
              <span className="truncate">
                {currentUsername || 'Signed in'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs text-zinc-500 hover:text-red-400 hover:bg-white/[0.04] transition-colors cursor-pointer shrink-0"
            >
              <LogOut size={13} />
              <span>Log out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Chat Column */}
      <main className="flex-1 flex flex-col min-w-0 relative z-10 overflow-hidden">
        {userPrefs.animatedBackdrop && (
          <ChatPixelBackdrop rgb={[r, g, b]} personaId={selectedPersonaId} />
        )}

        {/* Unified Top Header */}
        <header className="h-14 px-3 sm:px-5 border-b border-white/[0.08] bg-[#09090b]/80 backdrop-blur-md flex items-center justify-between gap-2 shrink-0 relative z-30">
          {/* Left: Mobile Controls & Active Persona */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden w-9 h-9 flex items-center justify-center rounded-lg text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
            >
              <Menu size={20} />
            </button>

            {/* Mobile Persona Quick-Switcher */}
            <div ref={mobileMenuRef} className="md:hidden relative min-w-0">
              <button
                type="button"
                onClick={() => setMobilePersonaMenuOpen((prev) => !prev)}
                aria-expanded={mobilePersonaMenuOpen}
                aria-haspopup="listbox"
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-sm font-medium text-white transition-colors cursor-pointer min-w-0"
              >
                <PersonaSigil personaId={selectedPersonaId} size={16} />
                <span className="truncate max-w-[140px]">
                  {selectedPersona.name}
                </span>
                <ChevronDown
                  size={14}
                  className={`text-zinc-400 shrink-0 transition-transform ${
                    mobilePersonaMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {mobilePersonaMenuOpen && (
                <div
                  role="listbox"
                  aria-label="Switch persona"
                  className="absolute left-0 top-full mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl bg-[#111116] border border-white/10 shadow-2xl p-1.5 space-y-1 z-50 animate-fade-in"
                >
                  {personaList.map((persona) => {
                    const isActive = persona.id === selectedPersonaId;
                    const [pr, pg, pb] = PERSONA_MATRIX_CONFIG[persona.id].rgb;
                    return (
                      <button
                        key={persona.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => handleSelectPersona(persona.id)}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-white/[0.08] text-white'
                            : 'text-zinc-300 hover:bg-white/[0.05]'
                        }`}
                      >
                        <PersonaSigil
                          personaId={persona.id}
                          size={18}
                          intensity={isActive ? 1 : 0.7}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">
                            {persona.name}
                          </div>
                          <div className="text-[11px] text-zinc-500 truncate">
                            {personaPreviewMeta[persona.id].tagline}
                          </div>
                        </div>
                        {isActive && (
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: `rgb(${pr}, ${pg}, ${pb})` }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Desktop Persona Info */}
            <div className="hidden md:flex items-center gap-3 min-w-0">
              <PersonaAvatar
                persona={selectedPersona}
                size="sm"
                shape="circle"
                variant="tinted"
              />
              <div className="min-w-0 flex items-center gap-2.5">
                <span className="text-sm font-semibold text-white truncate">
                  {selectedPersona.name}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] shrink-0">
                  <span
                    className="w-1.5 h-1.5 rounded-[1px]"
                    style={{ backgroundColor: `rgb(${r}, ${g}, ${b})` }}
                  />
                  <span className="font-pixel-dots text-[9px] uppercase tracking-wider text-zinc-300">
                    {loadingPersonaId === selectedPersonaId
                      ? matrixConfig.label
                      : 'ONLINE'}
                  </span>
                </span>
                <span className="hidden lg:inline text-xs text-zinc-500 truncate">
                  {personaPreviewMeta[selectedPersonaId].tagline}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Clear Chat & Settings */}
          <div className="flex items-center gap-1.5 shrink-0">
            {messages.length > 0 && (
              confirmClear ? (
                <div className="flex items-center gap-1.5 bg-[#111116] border border-white/10 rounded-lg p-1">
                  <span className="text-[11px] text-zinc-400 pl-1.5">Clear?</span>
                  <button
                    type="button"
                    onClick={handleConfirmClearChat}
                    className="px-2 py-1 rounded-md bg-red-500/20 hover:bg-red-500/30 text-red-300 text-xs font-medium transition-colors cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    aria-label="Cancel clear conversation"
                    className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] border border-transparent hover:border-white/[0.08] transition-colors cursor-pointer"
                >
                  <Trash2 size={14} />
                  <span className="hidden sm:inline">Clear</span>
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => openSettings('account')}
              title="Settings (Ctrl+,)"
              aria-label="Open settings"
              className="inline-flex items-center justify-center gap-1.5 p-2 sm:px-2.5 sm:py-1.5 rounded-lg text-xs text-zinc-400 sm:text-zinc-300 hover:text-white bg-transparent sm:bg-white/[0.04] hover:bg-white/[0.06] sm:hover:bg-white/[0.08] border border-transparent sm:border-white/[0.08] transition-colors cursor-pointer"
            >
              <Settings size={16} className="sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        </header>

        {/* Messages Stream */}
        <div
          ref={scrollContainerRef}
          onScroll={handleViewportScroll}
          className="flex-1 overflow-y-auto relative z-10"
        >
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 min-h-full flex flex-col">
            {isHistoryLoading ? (
              <div className="my-auto flex flex-col items-center justify-center gap-3 text-zinc-500 animate-fade-in">
                <PersonaSigil personaId={selectedPersonaId} size={28} />
                <span className="text-xs">Loading conversation...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="my-auto py-8 flex flex-col items-center text-center max-w-lg mx-auto animate-fade-in">
                <PersonaAvatar
                  persona={selectedPersona}
                  size="xl"
                  shape="rounded"
                  variant="tinted"
                  className="mb-4"
                />
                <h1 className="text-xl font-semibold text-white">
                  {selectedPersona.name}
                </h1>
                <p className="text-sm text-zinc-400 mt-1.5 max-w-sm leading-relaxed">
                  {personaPreviewMeta[selectedPersonaId].tagline}
                </p>

                <div className="w-full grid grid-cols-1 gap-2 mt-7">
                  {promptScenarios.map((scenario) => (
                    <button
                      key={scenario.id}
                      type="button"
                      disabled={composerDisabled || isLoading}
                      onClick={() => handleSend(scenario.userMessage)}
                      className="w-full px-3.5 py-3 rounded-xl bg-[#111116] hover:bg-white/[0.05] border border-white/[0.08] hover:border-white/15 text-left text-xs sm:text-[13px] text-zinc-300 flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <span>{scenario.userMessage}</span>
                      <ArrowUpRight size={14} className="text-zinc-500 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-5 mt-auto">
                {messages.map((msg) => (
                  <MessageBubble
                    key={msg.id}
                    message={msg}
                    currentPersona={selectedPersona}
                    isSpeaking={speakingMessageId === msg.id}
                    isLoadingAudio={loadingAudioMessageId === msg.id}
                    onToggleSpeak={handleToggleSpeakMessage}
                    onSwitchServer={msg.isError ? handleCycleServer : undefined}
                    nextServerName={msg.isError ? nextServer.name : undefined}
                  />
                ))}

                {loadingPersonaId === selectedPersonaId && (
                  <div className="flex justify-start w-full animate-slide-up">
                    <div className="flex items-start gap-3">
                      <PersonaAvatar
                        persona={selectedPersona}
                        size="sm"
                        shape="circle"
                        variant="surface"
                        className="mt-0.5"
                      />
                      <div className="flex flex-col gap-1.5 items-start">
                        <span className="text-xs font-medium text-zinc-400 px-0.5">
                          {selectedPersona.name}
                        </span>
                        <PersonaThinkingIndicator
                          persona={selectedPersona}
                          size="sm"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {showScrollToBottom && messages.length > 0 && (
            <div className="sticky bottom-3 flex justify-center pointer-events-none">
              <button
                type="button"
                onClick={scrollToBottom}
                className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#111116] border border-white/15 text-xs font-medium text-zinc-200 hover:text-white hover:bg-zinc-900 shadow-lg transition-colors cursor-pointer"
              >
                <ArrowDown size={13} />
                <span>Jump to latest</span>
              </button>
            </div>
          )}
        </div>

        {/* Composer Area */}
        <div className="relative z-20 shrink-0 px-3 sm:px-6 pb-3 sm:pb-5 pt-2 bg-gradient-to-t from-background/90 via-background/75 to-transparent">
          <div className="max-w-3xl mx-auto flex flex-col gap-2.5">
            {savedMessageCount >= HISTORY_LIMIT && (
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-red-950/30 border border-red-500/25 text-xs text-red-300">
                <span>
                  History limit reached ({HISTORY_LIMIT}/{HISTORY_LIMIT}). Clear
                  this chat to keep messaging.
                </span>
                <button
                  type="button"
                  onClick={handleConfirmClearChat}
                  className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 font-medium transition-colors shrink-0 cursor-pointer"
                >
                  Clear chat
                </button>
              </div>
            )}

            {isQuotaExceeded && savedMessageCount < HISTORY_LIMIT && (
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-amber-950/30 border border-amber-500/25 text-xs text-amber-200">
                <span>
                  You have reached today&apos;s message limit. Quotas reset
                  automatically every day.
                </span>
                <a
                  href="https://jrrd.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 font-medium hover:text-white shrink-0"
                >
                  Contact Dev
                </a>
              </div>
            )}

            {voiceNotice && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-950/35 border border-amber-500/30 text-xs text-amber-200"
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <AlertCircle size={14} className="shrink-0 text-amber-400 mt-0.5" />
                  <div className="min-w-0">
                    <span>{voiceNotice.message}</span>
                    {voiceNotice.termsUrl && voiceNotice.termsUrl.startsWith('https://') && (
                      <a
                        href={voiceNotice.termsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 underline underline-offset-2 font-medium text-amber-300 hover:text-white"
                      >
                        Complete one-time activation
                      </a>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {userPrefs.voiceMode === 'groq' && (
                    <button
                      type="button"
                      onClick={() => {
                        handleUpdatePreferences({ voiceMode: 'browser' });
                        setVoiceNotice(null);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-medium transition-colors cursor-pointer"
                    >
                      Switch to Device Voice
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openSettings('voice')}
                    className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 font-medium transition-colors cursor-pointer"
                  >
                    Voice Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceNotice(null)}
                    aria-label="Dismiss voice reminder"
                    className="p-1 rounded-md text-amber-300/80 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            )}

            <ChatInput
              onSend={handleSend}
              isLoading={isLoading}
              disabled={composerDisabled}
              disabledReason={composerDisabledReason}
              persona={selectedPersona}
              isMuted={isMuted}
              onToggleMute={handleToggleMute}
              remainingQuota={remainingQuota}
              quotaLimit={usage.limit}
              remainingVoiceQuota={remainingVoiceQuota}
              voiceQuotaLimit={voiceQuota.limit}
              savedMessageCount={savedMessageCount}
              historyLimit={HISTORY_LIMIT}
              isUnlimited={userRole === 'admin'}
              selectedModelId={selectedModelId}
              onSelectModel={handleServerChange}
              enterToSend={userPrefs.enterToSend}
              inputRef={inputRef}
            />
          </div>
        </div>
      </main>

      {isSettingsOpen && (
        <SettingsModal
          isOpen={isSettingsOpen}
          initialTab={settingsInitialTab}
          onClose={() => setIsSettingsOpen(false)}
          username={currentUsername}
          userRole={userRole}
          createdAt={createdAt}
          usage={usage}
          activePersonaId={selectedPersonaId}
          selectedModelId={selectedModelId}
          onSelectModel={handleServerChange}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          preferences={userPrefs}
          onUpdatePreferences={handleUpdatePreferences}
          onResetVoicePreferences={handleResetVoicePreferences}
          voiceQuota={voiceQuota}
          onVoiceQuotaUpdate={setVoiceQuota}
          externalVoiceNotice={voiceNotice}
          onClearExternalVoiceNotice={() => setVoiceNotice(null)}
          currentChatMessageCount={savedMessageCount}
          historyLimit={HISTORY_LIMIT}
          onClearCurrentChat={handleConfirmClearChat}
          onAllHistoryCleared={() => {
            stopSpeech();
            setMessages([]);
          }}
          onUsernameUpdated={(nextUsername) => setCurrentUsername(nextUsername)}
        />
      )}
    </div>
  );
}
