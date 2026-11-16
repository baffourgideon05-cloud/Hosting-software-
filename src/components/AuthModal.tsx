import React, { useState, useRef, useEffect } from 'react';
import { 
  Lock, 
  Mail, 
  ShieldCheck, 
  LogOut, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  Wallet, 
  PlusCircle, 
  ArrowRight, 
  UserPlus, 
  KeyRound, 
  Sparkles,
  RefreshCw,
  Eye,
  EyeOff,
  Send,
  Clock,
  Shield,
  Building,
  Phone,
  LayoutGrid,
  Check
} from 'lucide-react';
import { systemDatabase, SystemUser } from '../services/systemDatabase';
import { Currency } from '../types';
import { validatePasswordPolicy } from './SecurityCenter';
import { googleAuthService } from '../lib/googleAuthService';
import { sessionSecurityManager } from '../services/sessionSecurityManager';
import { visitorActivityDetector } from '../services/visitorActivityDetector';
import { PaystackCheckoutModal, VerifiedPaystackResult } from './PaystackCheckoutModal';
import { CURRENCY_RATES } from '../utils/domainSearchEngine';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currency?: Currency;
  onNavigateToView?: (view: any) => void;
  initialMode?: 'login' | 'register' | 'forgot' | 'profile';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currency = 'GHS',
  onNavigateToView,
  initialMode
}) => {
  const [currentUser, setCurrentUser] = useState<SystemUser | null>(() => systemDatabase.getCurrentUser());

  useEffect(() => {
    const unsub = systemDatabase.subscribe((state) => {
      setCurrentUser(state.currentUser || null);
    });
    return () => unsub();
  }, []);

  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'profile'>(
    initialMode || (currentUser ? 'profile' : 'login')
  );

  // Sync mode when modal opens or initialMode changes
  useEffect(() => {
    if (isOpen) {
      if (initialMode) {
        setMode(initialMode);
      } else {
        setMode(currentUser ? 'profile' : 'login');
      }
      setLoginError(null);
      setRegError(null);
      setRegSuccess(null);
      setForgotSuccess(null);
      setForgotError(null);
    }
  }, [isOpen, initialMode, currentUser]);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [lockoutRemaining, setLockoutRemaining] = useState<number>(0);

  // Register form state
  const [regFirstName, setRegFirstName] = useState('');
  const [regLastName, setRegLastName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [regCompany, setRegCompany] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccess, setRegSuccess] = useState<string | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);

  // Forgot Password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStep, setForgotStep] = useState<'request' | 'verify_code'>('request');
  const [resetCode, setResetCode] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotSuccess, setForgotSuccess] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [codeExpireTimer, setCodeExpireTimer] = useState<number>(900); // 15 mins

  // Google SSO State
  const gisLoginContainerRef = useRef<HTMLDivElement | null>(null);
  const gisRegisterContainerRef = useRef<HTMLDivElement | null>(null);
  const [isGoogleAuthenticating, setIsGoogleAuthenticating] = useState(false);
  const [googleAuthStage, setGoogleAuthStage] = useState<string | null>(null);
  const [googleSuccessUser, setGoogleSuccessUser] = useState<SystemUser | null>(null);
  const [showGoogleEmailFallback, setShowGoogleEmailFallback] = useState(false);
  const [googleFallbackEmail, setGoogleFallbackEmail] = useState('');

  // Wallet Top-up state in Profile
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);
  const [topUpAmountGhs, setTopUpAmountGhs] = useState(250);
  const [topUpSuccess, setTopUpSuccess] = useState(false);
  const [isPaystackTopUpOpen, setIsPaystackTopUpOpen] = useState(false);
  const [walletTopUpOrderId, setWalletTopUpOrderId] = useState(() => `WAL-${Date.now().toString().slice(-6)}`);

  // Password validation
  const regPassValidation = validatePasswordPolicy(regPassword);
  const resetPassValidation = validatePasswordPolicy(resetNewPassword);

  // Lockout countdown timer
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (lockoutRemaining > 0) {
      interval = setInterval(() => {
        setLockoutRemaining((prev) => {
          if (prev <= 1) {
            setLoginError(null);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [lockoutRemaining]);

  // Resend cooldown timer
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (resendCooldown > 0) {
      interval = setInterval(() => {
        setResendCooldown((prev) => Math.max(0, prev - 1));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [resendCooldown]);

  // 15-minute OTP code expiration timer
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (forgotStep === 'verify_code' && codeExpireTimer > 0) {
      interval = setInterval(() => {
        setCodeExpireTimer((prev) => Math.max(0, prev - 1));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [forgotStep, codeExpireTimer]);

  // Render official Google Identity Services account selector button with native prompt
  useEffect(() => {
    if (!isOpen) return;

    if (mode === 'login' && gisLoginContainerRef.current) {
      googleAuthService.renderGoogleIdentityButton(
        gisLoginContainerRef.current,
        (user) => {
          handleAuthSuccess(user);
        },
        (err) => {
          setLoginError(err);
        },
        'continue_with'
      );
    } else if (mode === 'register' && gisRegisterContainerRef.current) {
      googleAuthService.renderGoogleIdentityButton(
        gisRegisterContainerRef.current,
        (user) => {
          handleAuthSuccess(user);
        },
        (err) => {
          setRegError(err);
        },
        'signup_with'
      );
    }
  }, [isOpen, mode]);

  if (!isOpen) return null;

  const handleAuthSuccess = (user: SystemUser) => {
    setGoogleSuccessUser(user);
    setGoogleAuthStage('Welcome! Redirecting to your dashboard...');
    setTimeout(() => {
      setIsGoogleAuthenticating(false);
      setGoogleAuthStage(null);
      setGoogleSuccessUser(null);
      const role = user.platformRole || user.role;
      if (onNavigateToView) {
        if (['super_admin', 'admin'].includes(role)) {
          onNavigateToView('admin_iam');
        } else if (role === 'staff') {
          onNavigateToView('staff_portal');
        } else {
          onNavigateToView('client_portal');
        }
      }
      onClose();
    }, 700);
  };

  // Real Google Authentication Handler (OAuth 2.0 with prompt: 'select_account')
  const handleGoogleAuth = async () => {
    setLoginError(null);
    setRegError(null);
    setIsGoogleAuthenticating(true);
    setGoogleAuthStage('Opening Google account chooser...');

    try {
      const res = await googleAuthService.signInWithGooglePopup();
      if (res.success && res.user) {
        handleAuthSuccess(res.user);
      } else if (res.error === 'CANCELLED_BY_USER') {
        setIsGoogleAuthenticating(false);
        setGoogleAuthStage(null);
      } else if (res.error === 'IFRAME_SANDBOX_RESTRICTED') {
        setIsGoogleAuthenticating(false);
        setGoogleAuthStage(null);
        setShowGoogleEmailFallback(true);
      } else {
        setLoginError(res.error || 'Unable to sign in with Google. Please check your credentials or try email sign in.');
        setRegError(res.error || 'Unable to sign up with Google.');
        setIsGoogleAuthenticating(false);
        setGoogleAuthStage(null);
      }
    } catch (popupErr: any) {
      setLoginError(popupErr?.message || 'Google account sign-in error.');
      setRegError(popupErr?.message || 'Google account sign-up error.');
      setIsGoogleAuthenticating(false);
      setGoogleAuthStage(null);
    }
  };

  // Email & Password Sign In
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    const emailCheck = sessionSecurityManager.sanitizeEmail(loginEmail);
    if (!emailCheck.isValid) {
      setLoginError(emailCheck.error || 'Please enter a valid email address.');
      return;
    }

    const passCheck = sessionSecurityManager.sanitizePassword(loginPassword);
    if (!passCheck.isValid) {
      setLoginError(passCheck.error || 'Password is required.');
      return;
    }

    const rateLimit = sessionSecurityManager.checkRateLimit(emailCheck.clean);
    if (rateLimit.isLocked) {
      setLockoutRemaining(rateLimit.waitSeconds);
      setLoginError(`Security lockout: Too many failed login attempts. Please wait ${rateLimit.waitSeconds} seconds.`);
      return;
    }

    setIsLoggingIn(true);

    setTimeout(() => {
      const cleanEmail = emailCheck.clean;
      const res = systemDatabase.loginUser(cleanEmail, passCheck.clean);
      setIsLoggingIn(false);

      if (res.success && res.user) {
        sessionSecurityManager.resetFailedAttempts(cleanEmail);
        sessionSecurityManager.recordActivity();

        visitorActivityDetector.detectLoginAttempt({
          email: cleanEmail,
          outcome: 'success',
          role: res.user.platformRole || res.user.role,
          userName: res.user.fullName,
          method: 'password',
        });

        if (onNavigateToView) {
          const role = res.user.platformRole || res.user.role;
          if (['super_admin', 'admin'].includes(role)) {
            onNavigateToView('admin_iam');
          } else if (role === 'staff') {
            onNavigateToView('staff_portal');
          } else {
            onNavigateToView('client_portal');
          }
        }
        onClose();
      } else {
        const lockRes = sessionSecurityManager.recordFailedAttempt(cleanEmail);
        if (lockRes.isNowLocked) {
          setLockoutRemaining(60);
          setLoginError('Account access locked for 60 seconds after repeated incorrect attempts.');
        } else {
          setLoginError(res.error || 'Incorrect email or password. Please verify your credentials or reset your password.');
        }
      }
    }, 400);
  };

  // Email Registration
  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegSuccess(null);

    const firstCheck = sessionSecurityManager.sanitizeName(regFirstName);
    if (!firstCheck.isValid) {
      setRegError(`First Name: ${firstCheck.error}`);
      return;
    }
    const lastCheck = sessionSecurityManager.sanitizeName(regLastName);
    if (!lastCheck.isValid) {
      setRegError(`Last Name: ${lastCheck.error}`);
      return;
    }

    const emailCheck = sessionSecurityManager.sanitizeEmail(regEmail);
    if (!emailCheck.isValid) {
      setRegError(emailCheck.error || 'Please enter a valid email address.');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setRegError('Passwords do not match. Please re-enter.');
      return;
    }

    if (!regPassValidation.isValid) {
      setRegError('Password must be at least 8 characters with uppercase, lowercase, number and special character.');
      return;
    }

    if (!agreeTerms) {
      setRegError('Please accept the Terms of Service to create an account.');
      return;
    }

    const fullCleanName = `${firstCheck.clean} ${lastCheck.clean}`;
    setIsRegistering(true);

    setTimeout(() => {
      const res = systemDatabase.registerUser({
        fullName: fullCleanName,
        email: emailCheck.clean,
        password: regPassword,
        companyName: regCompany.trim() || 'Individual Client',
        phone: regPhone.trim() || '',
        role: 'client',
        avatarUrl: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(fullCleanName)}`,
        walletBalanceGhs: 0.00,
        walletBalanceUsd: 0.00,
        twoFactorEnabled: false,
      });

      setIsRegistering(false);

      if (res.success && res.user) {
        visitorActivityDetector.detectLoginAttempt({
          email: emailCheck.clean,
          outcome: 'registered',
          userName: fullCleanName,
          role: 'client',
          method: 'password',
        });
        setRegSuccess('Account created successfully! Redirecting to your dashboard...');
        setTimeout(() => {
          if (onNavigateToView) onNavigateToView('client_portal');
          onClose();
        }, 800);
      } else {
        setRegError(res.error || 'An account with this email address already exists. Please sign in instead.');
      }
    }, 450);
  };

  // Step 1: Request 6-Digit Password Reset OTP Code
  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotSuccess(null);

    const emailCheck = sessionSecurityManager.sanitizeEmail(forgotEmail);
    if (!emailCheck.isValid) {
      setForgotError(emailCheck.error || 'Please enter a valid email address.');
      return;
    }

    setIsResetting(true);

    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailCheck.clean })
      });
      const data = await response.json().catch(() => ({}));

      if (response.ok && data.success) {
        if (data.rawCode) {
          systemDatabase.syncResetCode(emailCheck.clean, data.rawCode, data.rawToken);
        } else {
          systemDatabase.sendPasswordReset(emailCheck.clean);
        }
        setForgotSuccess(`A 6-digit security code has been sent directly to your email inbox: ${emailCheck.clean}. Please check your inbox now.`);
        setResetCode('');
        setForgotStep('verify_code');
        setCodeExpireTimer(900);
        setResendCooldown(30);
      } else {
        // Fallback local dispatch
        const localRes = systemDatabase.sendPasswordReset(emailCheck.clean);
        if (localRes.success) {
          setForgotSuccess(`A 6-digit security code has been sent to ${emailCheck.clean}.`);
          setResetCode('');
          setForgotStep('verify_code');
          setCodeExpireTimer(900);
          setResendCooldown(30);
        } else {
          setForgotError(data.message || data.error || localRes.error || 'Unable to send recovery code. Please verify your email.');
        }
      }
    } catch {
      const localRes = systemDatabase.sendPasswordReset(emailCheck.clean);
      if (localRes.success) {
        setForgotSuccess(`A 6-digit security code has been sent to ${emailCheck.clean}.`);
        setResetCode('');
        setForgotStep('verify_code');
        setCodeExpireTimer(900);
        setResendCooldown(30);
      } else {
        setForgotError('Network error. Please try again.');
      }
    } finally {
      setIsResetting(false);
    }
  };

  // Resend 6-Digit Code
  const handleResendCode = async () => {
    if (resendCooldown > 0 || isResetting) return;
    setForgotError(null);
    setForgotSuccess(null);
    setIsResetting(true);

    const cleanEmail = forgotEmail.trim().toLowerCase();

    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail })
      });
      const data = await response.json().catch(() => ({}));

      if (response.ok && data.success) {
        if (data.rawCode) {
          systemDatabase.syncResetCode(cleanEmail, data.rawCode, data.rawToken);
        } else {
          systemDatabase.sendPasswordReset(cleanEmail);
        }
        setForgotSuccess(`New 6-digit code sent to ${cleanEmail}! Please check your email inbox.`);
        setResetCode('');
        setResendCooldown(30);
        setCodeExpireTimer(900);
      } else {
        systemDatabase.sendPasswordReset(cleanEmail);
        setForgotSuccess(`New 6-digit code sent to ${cleanEmail}!`);
        setResendCooldown(30);
        setCodeExpireTimer(900);
      }
    } catch {
      systemDatabase.sendPasswordReset(cleanEmail);
      setForgotSuccess(`New 6-digit code sent to ${cleanEmail}!`);
      setResendCooldown(30);
      setCodeExpireTimer(900);
    } finally {
      setIsResetting(false);
    }
  };

  // Step 2: Verify Code and Reset Password
  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotSuccess(null);

    if (!resetCode.trim() || resetCode.trim().length < 6) {
      setForgotError('Please enter the 6-digit security code received in your email.');
      return;
    }

    if (!resetNewPassword) {
      setForgotError('Please enter your new password.');
      return;
    }

    if (resetNewPassword !== resetConfirmPassword) {
      setForgotError('Passwords do not match. Please re-enter.');
      return;
    }

    if (!resetPassValidation.isValid) {
      setForgotError('Password must be at least 8 characters with uppercase, lowercase, number and symbol.');
      return;
    }

    setIsResetting(true);

    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: resetCode.trim(),
          newPassword: resetNewPassword,
          email: forgotEmail.trim().toLowerCase()
        })
      });
      const data = await response.json().catch(() => ({}));

      const localRes = systemDatabase.verifyAndResetPassword({
        email: forgotEmail.trim().toLowerCase(),
        codeOrToken: resetCode.trim(),
        newPassword: resetNewPassword,
      });

      if ((response.ok && data.success) || localRes.success) {
        setForgotSuccess('Password updated successfully! Logging you in...');
        setTimeout(() => {
          if (onNavigateToView) onNavigateToView('client_portal');
          onClose();
        }, 900);
      } else {
        setForgotError(data.message || data.error || localRes.error || 'Invalid 6-digit code. Please check your email inbox.');
      }
    } catch {
      const localRes = systemDatabase.verifyAndResetPassword({
        email: forgotEmail.trim().toLowerCase(),
        codeOrToken: resetCode.trim(),
        newPassword: resetNewPassword,
      });
      if (localRes.success) {
        setForgotSuccess('Password updated successfully! Logging you in...');
        setTimeout(() => {
          if (onNavigateToView) onNavigateToView('client_portal');
          onClose();
        }, 900);
      } else {
        setForgotError(localRes.error || 'Failed to update password. Please check your 6-digit code.');
      }
    } finally {
      setIsResetting(false);
    }
  };

  // Sign out
  const handleLogout = () => {
    if (currentUser?.email) {
      visitorActivityDetector.detectLoginAttempt({
        email: currentUser.email,
        outcome: 'logout',
        role: currentUser.platformRole || currentUser.role,
        userName: currentUser.fullName,
      });
    }
    systemDatabase.logoutUser();
    setMode('login');
  };

  // Wallet Top-up via Paystack Verification
  const handleTopUpSubmit = () => {
    if (!currentUser) return;
    const amount = Number(topUpAmountGhs);
    if (!Number.isFinite(amount) || amount < 10) return;
    setWalletTopUpOrderId(`WAL-${Date.now().toString().slice(-6)}`);
    setIsPaystackTopUpOpen(true);
  };

  const GoogleSvgIcon = () => (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden my-6 transition-all">
        
        {/* Modal Top Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                {mode === 'login' && 'Sign In to Your Account'}
                {mode === 'register' && 'Create Your Account'}
                {mode === 'forgot' && 'Reset Your Password'}
                {mode === 'profile' && 'Account Profile'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {mode === 'login' && 'Access domains, hosting packages, and billing'}
                {mode === 'register' && 'Get instant access to cloud domains and web hosting'}
                {mode === 'forgot' && 'Enter your registered email to receive a 6-digit OTP code'}
                {mode === 'profile' && 'Manage your credentials, balance, and workspace'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation (Only when not authenticated) */}
        {!currentUser && (
          <div className="flex border-b border-slate-100 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-950/30 p-1.5 gap-1.5">
            <button
              onClick={() => { setMode('login'); setLoginError(null); }}
              className={`flex-1 py-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>

            <button
              onClick={() => { setMode('register'); setRegError(null); setRegSuccess(null); }}
              className={`flex-1 py-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Create Account</span>
            </button>

            <button
              onClick={() => { setMode('forgot'); setForgotError(null); setForgotSuccess(null); }}
              className={`flex-1 py-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 ${
                mode === 'forgot'
                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Forgot Password</span>
            </button>
          </div>
        )}

        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-4">

          {/* ================= 1. SIGN IN MODE ================= */}
          {mode === 'login' && !currentUser && (
            <div className="space-y-4">
              
              {/* Google Sign In Splash */}
              {googleSuccessUser && (
                <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-2 animate-in fade-in">
                  <div className="w-12 h-12 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center font-bold mx-auto">
                    <Check className="w-6 h-6 stroke-[3]" />
                  </div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Welcome back, {googleSuccessUser.fullName}!
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{googleSuccessUser.email}</p>
                  <div className="flex items-center justify-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 pt-1">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Opening your workspace...</span>
                  </div>
                </div>
              )}

              {/* Real Google Account Sign-In Button */}
              {!googleSuccessUser && (
                <div className="space-y-3">
                  {/* Google Identity Services native button */}
                  <div ref={gisLoginContainerRef} className="flex justify-center w-full min-h-[40px]" />

                  {/* High-visibility styled Google Sign In button */}
                  <button
                    type="button"
                    onClick={handleGoogleAuth}
                    disabled={isGoogleAuthenticating}
                    className="w-full py-3 px-4 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border-2 border-slate-200 dark:border-slate-700 hover:border-indigo-500 rounded-2xl text-slate-800 dark:text-slate-100 font-extrabold text-xs sm:text-sm shadow-sm transition-all flex items-center justify-center gap-3 disabled:opacity-75 cursor-pointer"
                  >
                    {isGoogleAuthenticating ? (
                      <RefreshCw className="w-4 h-4 text-indigo-500 animate-spin shrink-0" />
                    ) : (
                      <GoogleSvgIcon />
                    )}
                    <span>
                      {isGoogleAuthenticating ? (googleAuthStage || 'Connecting to Google...') : 'Sign In with Google Account'}
                    </span>
                  </button>

                  {showGoogleEmailFallback && (
                    <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 space-y-2 text-xs">
                      <p className="font-bold text-slate-700 dark:text-slate-200">
                        Popup blocked in preview frame — enter your Google email to continue:
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="email"
                          value={googleFallbackEmail}
                          onChange={(e) => setGoogleFallbackEmail(e.target.value)}
                          placeholder="yourname@gmail.com"
                          className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!googleFallbackEmail.includes('@')) {
                              setLoginError('Please enter a valid Google email address.');
                              return;
                            }
                            const authRes = googleAuthService.authenticateWithGoogleEmail(googleFallbackEmail.trim());
                            if (authRes.success && authRes.user) {
                              setShowGoogleEmailFallback(false);
                              handleAuthSuccess(authRes.user);
                            } else {
                              setLoginError(authRes.error || 'Authentication failed.');
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                        >
                          Continue
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="relative flex items-center justify-center my-2">
                    <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
                    <span className="bg-white dark:bg-slate-900 px-3 text-[10px] font-black uppercase tracking-wider text-slate-400 absolute">
                      or sign in with email
                    </span>
                  </div>
                </div>
              )}

              {loginError && (
                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-3.5 text-xs">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300 block">Email Address</label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full pl-10 pr-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700 dark:text-slate-300 block">Password</label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(loginEmail);
                        setMode('forgot');
                        setForgotStep('request');
                      }}
                      className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline font-bold"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword(!showLoginPassword)}
                      className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn || lockoutRemaining > 0}
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
                >
                  {isLoggingIn ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : lockoutRemaining > 0 ? (
                    <span>Locked Out ({lockoutRemaining}s)</span>
                  ) : (
                    <span>Sign In to Account</span>
                  )}
                </button>
              </form>

              <div className="pt-2 text-center text-xs text-slate-500 dark:text-slate-400">
                Don't have an account?{' '}
                <button
                  type="button"
                  onClick={() => setMode('register')}
                  className="text-indigo-600 dark:text-indigo-400 font-extrabold hover:underline"
                >
                  Create one now
                </button>
              </div>
            </div>
          )}

          {/* ================= 2. REGISTER / CREATE ACCOUNT MODE ================= */}
          {mode === 'register' && !currentUser && (
            <div className="space-y-4">
              
              {/* Google Fast Sign Up */}
              {!googleSuccessUser && (
                <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> Fast Sign Up
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                      Instant Access
                    </span>
                  </div>

                  <div ref={gisRegisterContainerRef} className="flex justify-center w-full min-h-[40px]" />

                  <button
                    type="button"
                    onClick={handleGoogleAuth}
                    disabled={isGoogleAuthenticating}
                    className="w-full py-2.5 px-4 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border-2 border-indigo-300 dark:border-indigo-700 hover:border-indigo-500 rounded-xl text-slate-800 dark:text-slate-100 font-extrabold text-xs shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <GoogleSvgIcon />
                    <span>
                      {isGoogleAuthenticating ? (googleAuthStage || 'Signing Up...') : 'Sign Up with Google Account'}
                    </span>
                  </button>

                  <div className="relative flex items-center justify-center pt-1">
                    <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
                    <span className="bg-white dark:bg-slate-900 px-3 text-[10px] font-black uppercase tracking-wider text-slate-400 absolute">
                      or sign up with email
                    </span>
                  </div>
                </div>
              )}

              {regError && (
                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{regError}</span>
                </div>
              )}

              {regSuccess && (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{regSuccess}</span>
                </div>
              )}

              <form onSubmit={handleRegisterSubmit} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">First Name *</label>
                    <input
                      type="text"
                      required
                      value={regFirstName}
                      onChange={(e) => setRegFirstName(e.target.value)}
                      placeholder="Kofi"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Last Name *</label>
                    <input
                      type="text"
                      required
                      value={regLastName}
                      onChange={(e) => setRegLastName(e.target.value)}
                      placeholder="Mensah"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Email Address *</label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="kofi@example.com"
                      className="w-full pl-10 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Password *</label>
                    <div className="relative">
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword(!showRegPassword)}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                      >
                        {showRegPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Confirm Password *</label>
                    <div className="relative">
                      <input
                        type={showRegConfirm ? 'text' : 'password'}
                        required
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegConfirm(!showRegConfirm)}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                      >
                        {showRegConfirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Company (Optional)</label>
                    <div className="relative">
                      <input
                        type="text"
                        value={regCompany}
                        onChange={(e) => setRegCompany(e.target.value)}
                        placeholder="Organization name"
                        className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <Building className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Phone (Optional)</label>
                    <div className="relative">
                      <input
                        type="text"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="+233 24 000 0000"
                        className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    </div>
                  </div>
                </div>

                <label className="flex items-start gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-[11px] text-slate-600 dark:text-slate-400">
                    I agree to the Terms of Service & Privacy Policy
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={isRegistering || !agreeTerms}
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
                >
                  {isRegistering ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Creating Account...</span>
                    </>
                  ) : (
                    <span>Create Account & Sign In</span>
                  )}
                </button>
              </form>
            </div>
          )}

          {/* ================= 3. FORGOT PASSWORD MODE (6-DIGIT EMAIL OTP) ================= */}
          {mode === 'forgot' && !currentUser && (
            <div className="space-y-4">
              
              <div className="p-3.5 bg-indigo-50/70 dark:bg-indigo-950/40 rounded-2xl border border-indigo-200 dark:border-indigo-800/60">
                <span className="font-extrabold text-indigo-700 dark:text-indigo-300 text-xs flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4" />
                  {forgotStep === 'request' ? 'Step 1: Enter Registered Email' : 'Step 2: Enter 6-Digit Code & Set New Password'}
                </span>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                  {forgotStep === 'request'
                    ? 'We will send a 6-digit security code directly to your email inbox.'
                    : `Check your inbox at ${forgotEmail} to retrieve your 6-digit code.`}
                </p>
              </div>

              {forgotError && (
                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{forgotError}</span>
                </div>
              )}

              {forgotSuccess && (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{forgotSuccess}</span>
                </div>
              )}

              {/* Step 1: Request Code */}
              {forgotStep === 'request' ? (
                <form onSubmit={handleForgotRequest} className="space-y-3 text-xs">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Registered Email Address</label>
                    <div className="relative">
                      <input
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full pl-10 pr-3 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isResetting || !forgotEmail.trim()}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isResetting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Sending 6-Digit Code...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Send 6-Digit Security Code</span>
                      </>
                    )}
                  </button>
                </form>
              ) : (
                /* Step 2: Verify Code and Reset */
                <form onSubmit={handleResetSubmit} className="space-y-3.5 text-xs">
                  
                  {/* 6-Digit OTP Code Box */}
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="font-extrabold text-slate-800 dark:text-slate-200">
                        Enter 6-Digit Code *
                      </label>
                      <div className="flex items-center gap-1 text-[10px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        <Clock className="w-3 h-3" />
                        <span>Expires in {Math.floor(codeExpireTimer / 60)}:{(codeExpireTimer % 60).toString().padStart(2, '0')}</span>
                      </div>
                    </div>

                    <input
                      type="text"
                      maxLength={6}
                      required
                      autoFocus
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="• • • • • •"
                      className="w-full py-2.5 px-3 bg-white dark:bg-slate-900 border-2 border-indigo-500 rounded-xl text-center text-2xl font-mono font-black tracking-[0.35em] text-indigo-600 dark:text-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] text-slate-400">Code delivered to: {forgotEmail}</span>
                      <button
                        type="button"
                        onClick={handleResendCode}
                        disabled={resendCooldown > 0}
                        className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50"
                      >
                        {resendCooldown > 0 ? `Resend (${resendCooldown}s)` : 'Resend Code'}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">New Password *</label>
                    <div className="relative">
                      <input
                        type={showResetPassword ? 'text' : 'password'}
                        required
                        value={resetNewPassword}
                        onChange={(e) => setResetNewPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <button
                        type="button"
                        onClick={() => setShowResetPassword(!showResetPassword)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                      >
                        {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Confirm New Password *</label>
                    <div className="relative">
                      <input
                        type={showResetConfirm ? 'text' : 'password'}
                        required
                        value={resetConfirmPassword}
                        onChange={(e) => setResetConfirmPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <button
                        type="button"
                        onClick={() => setShowResetConfirm(!showResetConfirm)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                      >
                        {showResetConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isResetting || resetCode.length < 6}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isResetting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Verifying & Resetting...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-4 h-4" />
                        <span>Reset Password & Sign In</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => { setMode('login'); setForgotStep('request'); }}
                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  ← Back to Sign In
                </button>
              </div>

            </div>
          )}

          {/* ================= 4. AUTHENTICATED PROFILE MODE ================= */}
          {currentUser && (
            <div className="space-y-4">
              <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <img
                    src={currentUser.avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(currentUser.fullName || currentUser.email)}`}
                    alt={currentUser.fullName}
                    className="w-12 h-12 rounded-xl object-cover border-2 border-indigo-500/30 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">{currentUser.fullName}</h3>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase shrink-0 ${
                        ['super_admin', 'admin'].includes(currentUser.platformRole || currentUser.role)
                          ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
                          : currentUser.role === 'staff'
                          ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                          : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                      }`}>
                        {currentUser.platformRole || currentUser.role}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">{currentUser.email}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <div className="flex items-center gap-1.5 text-slate-500">
                    {currentUser.authProvider === 'google' ? (
                      <>
                        <GoogleSvgIcon />
                        <span className="font-bold">Google SSO Account</span>
                      </>
                    ) : (
                      <>
                        <Shield className="w-3.5 h-3.5 text-indigo-500" />
                        <span className="font-bold">Email & Password Auth</span>
                      </>
                    )}
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-500">
                    Active Session
                  </span>
                </div>

                {/* Pre-paid Wallet Balance Box */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 flex items-center gap-1">
                      <Wallet className="w-3 h-3 text-emerald-500" />
                      Wallet Balance
                    </span>
                    <div className="text-lg font-black text-slate-900 dark:text-white">
                      {currency === 'GHS'
                        ? `GH₵ ${(currentUser.walletBalanceGhs || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                        : `$ ${(currentUser.walletBalanceUsd || 0).toFixed(2)} USD`}
                    </div>
                  </div>

                  <button
                    onClick={() => setIsTopUpOpen(!isTopUpOpen)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-lg transition-all flex items-center gap-1"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Top Up</span>
                  </button>
                </div>

                {isTopUpOpen && (
                  <div className="p-3 bg-emerald-950/20 border border-emerald-500/30 rounded-xl space-y-2 text-xs">
                    {topUpSuccess ? (
                      <p className="text-emerald-400 font-bold text-center">✓ Balance credited successfully!</p>
                    ) : (
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <span className="absolute left-2.5 top-2 font-bold text-slate-400 text-xs">GH₵</span>
                          <input
                            type="number"
                            value={topUpAmountGhs}
                            onChange={(e) => setTopUpAmountGhs(Number(e.target.value))}
                            className="w-full pl-10 pr-2 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white font-bold text-xs"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleTopUpSubmit}
                          className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-lg transition-all"
                        >
                          Pay via Paystack
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Portal Navigation Button */}
              <button
                onClick={() => {
                  onClose();
                  const role = currentUser.platformRole || currentUser.role;
                  if (['super_admin', 'admin'].includes(role)) {
                    if (onNavigateToView) onNavigateToView('admin_iam');
                  } else if (role === 'staff') {
                    if (onNavigateToView) onNavigateToView('staff_portal');
                  } else {
                    if (onNavigateToView) onNavigateToView('client_portal');
                  }
                }}
                className="w-full py-3 px-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
              >
                <LayoutGrid className="w-4 h-4" />
                <span>
                  {['super_admin', 'admin'].includes(currentUser.platformRole || currentUser.role)
                    ? 'Open Admin IAM Console'
                    : (currentUser.platformRole || currentUser.role) === 'staff'
                    ? 'Open Staff Operations Portal'
                    : 'Open Client Dashboard'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="pt-2 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  User ID: <code className="font-mono">{currentUser.id.slice(0, 14)}...</code>
                </span>
                <button
                  onClick={handleLogout}
                  className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs rounded-xl shadow transition-all flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}

        </div>
      </div>

      {isPaystackTopUpOpen && currentUser && (
        <PaystackCheckoutModal
          isOpen={isPaystackTopUpOpen}
          amount={Math.max(10, Number(topUpAmountGhs) || 100)}
          amountGhs={Math.max(10, Number(topUpAmountGhs) || 100)}
          currency="GHS"
          customerEmail={currentUser.email}
          customerName={currentUser.fullName}
          purpose="wallet_deposit"
          nonRefundableNotice={true}
          orderId={walletTopUpOrderId}
          description={`Prepaid Wallet Deposit of GH₵ ${Math.max(10, Number(topUpAmountGhs) || 100)}`}
          paystackConfig={systemDatabase.getPaymentSettings().paystack}
          onSuccess={(ref, verifiedPayment?: VerifiedPaystackResult) => {
            const amount = verifiedPayment?.amountGhs && verifiedPayment.amountGhs > 0
              ? verifiedPayment.amountGhs
              : Math.max(10, Number(topUpAmountGhs) || 0);
            const amountUsd = verifiedPayment?.amountUsd && verifiedPayment.amountUsd > 0
              ? verifiedPayment.amountUsd
              : Number((amount / (CURRENCY_RATES.GHS?.rate || 15.5)).toFixed(2));
            if (amount > 0) {
              systemDatabase.topUpUserWallet(currentUser.id, amount, amountUsd, {
                paymentChannel: verifiedPayment?.channel ? `Paystack (${verifiedPayment.channel})` : 'Paystack',
                reference: ref,
                description: `Prepaid Wallet Deposit via Paystack (${walletTopUpOrderId})`,
              });
            }
            setIsPaystackTopUpOpen(false);
            setTopUpSuccess(true);
            setTimeout(() => {
              setTopUpSuccess(false);
              setIsTopUpOpen(false);
            }, 1800);
          }}
          onClose={() => setIsPaystackTopUpOpen(false)}
        />
      )}
    </div>
  );
};
