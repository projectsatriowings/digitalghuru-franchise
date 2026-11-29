import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useDevMode, verifyDevPassword } from '../utils/devMode';
import { useToast } from '../context/ToastContext';
import { Lock, Unlock, KeyRound, ShieldAlert, X, Eye, EyeOff, Sparkles, Terminal } from 'lucide-react';

export const DeveloperUnlockModal: React.FC = () => {
  const { isDevMode, enableDevMode, disableDevMode } = useDevMode();
  const toast = useToast();

  const [isOpen, setIsOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [shake, setShake] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Global Keyboard shortcut listener for Ctrl + Shift + D (or Cmd + Shift + D on macOS)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        setIsOpen((prev) => !prev);
        setErrorMsg('');
        setPassword('');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Auto focus input when modal opens
  useEffect(() => {
    if (isOpen) {
      setErrorMsg('');
      setPassword('');
      setShowPassword(false);
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleClose = () => {
    setIsOpen(false);
    setErrorMsg('');
    setPassword('');
  };

  const handleUnlock = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!password) {
      setErrorMsg('Please enter the developer passcode');
      setShake(true);
      setTimeout(() => setShake(false), 500);
      return;
    }

    if (verifyDevPassword(password)) {
      enableDevMode();
      toast.success('✨ Developer Mode Activated! AI Question Paper Generator unlocked.');
      handleClose();
    } else {
      setErrorMsg('Incorrect passcode. Access denied.');
      setShake(true);
      setTimeout(() => setShake(false), 500);
      toast.error('Incorrect developer passcode');
    }
  };

  const handleLock = () => {
    disableDevMode();
    toast.info('Developer Mode Deactivated. Question Papers locked & hidden.');
    handleClose();
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 !m-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-in fade-in overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className={`bg-[#0F172A] border border-slate-700/80 rounded-3xl w-full max-w-md p-6 shadow-2xl text-white space-y-5 my-auto relative transition-transform ${
          shake ? 'animate-bounce' : ''
        }`}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-5 right-5 p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3.5 pr-8">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
              isDevMode
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
            }`}
          >
            {isDevMode ? <Unlock className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white tracking-tight">Developer Mode Access</h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                  isDevMode
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }`}
              >
                {isDevMode ? 'Active' : 'Locked'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Shortcut triggered: <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono text-[10px]">Ctrl+Shift+D</kbd>
            </p>
          </div>
        </div>

        {/* Mode Content */}
        {isDevMode ? (
          <div className="space-y-4 pt-1">
            <div className="p-3.5 rounded-2xl bg-emerald-950/40 border border-emerald-500/30 text-xs text-emerald-200 leading-relaxed">
              <p className="font-semibold text-emerald-300 flex items-center gap-1.5 mb-1">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                Developer Mode is currently ACTIVE
              </p>
              The <strong>AI Question Paper Generator</strong> is visible in your navigation menu. You can deactivate developer mode anytime to test what standard users see.
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2.5 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition"
              >
                Keep Active
              </button>
              <button
                type="button"
                onClick={handleLock}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-lg transition"
              >
                <Lock className="w-4 h-4" />
                <span>Lock & Hide (Deactivate)</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleUnlock} className="space-y-4 pt-1">
            <p className="text-xs text-slate-300 leading-relaxed">
              In-progress workflows like <strong>AI Question Paper Generator</strong> are hidden from standard users. Enter your developer passcode to unlock them.
            </p>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-300">
                Developer Passcode
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  ref={inputRef}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Enter passcode (e.g. dev2026)"
                  className={`w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-900 border text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition ${
                    errorMsg
                      ? 'border-rose-500 focus:ring-rose-500/50'
                      : 'border-slate-700 focus:border-[#006FFF] focus:ring-[#006FFF]/30'
                  }`}
                  autoComplete="off"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-white transition"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errorMsg && (
                <p className="text-[11px] text-rose-400 font-medium flex items-center gap-1 mt-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  {errorMsg}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2.5 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#006FFF] hover:bg-[#0058D4] text-white text-xs font-bold shadow-lg shadow-[#006FFF]/20 transition"
              >
                <Unlock className="w-4 h-4" />
                <span>Unlock Developer Mode</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};
