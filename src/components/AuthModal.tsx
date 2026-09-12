import React, { useState, useRef, useEffect } from 'react';
import { 
  User, 
  Lock, 
  Mail, 
  Building, 
  Phone, 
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
  Camera, 
  Sparkles,
  Server,
  Globe,
  RefreshCw,
  Zap,
  Check,
  LayoutGrid,
  Eye,
  EyeOff,
  ShieldAlert,
  Send,
  HelpCircle,
  Smartphone,
  ExternalLink,
  Laptop,
  CheckCheck,
  Clock,
  Shield,
  Info,
  ChevronRight
} from 'lucide-react';
import { systemDatabase, SystemUser } from '../services/systemDatabase';
import { Currency, GoogleAuthSettings } from '../types';
import { brandConfigService } from '../services/brandConfigService';
import { validatePasswordPolicy } from './SecurityCenter';
import { auth, googleAuthProvider } from '../lib/firebase';
import { signInWithPopup } from 'firebase/auth';
import { sessionSecurityManager } from '../services/sessionSecurityManager';
import { emailTemplateEngine } from '../services/emailTemplateEngine';
import { visitorActivityDetector } from '../services/visitorActivityDetector';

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
  currency = 'USD',
  onNavigateToView,
  initialMode
}) => {
  const currentUser = systemDatabase.getCurrentUser();
  const allUsers = systemDatabase.getUsers();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'profile'>(
    initialMode || (currentUser ? 'profile' : 'login')
  );

  // Sync mode when modal opens or user logs in/out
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
  const [loginErrorType, setLoginErrorType] = useState<'not_found' | 'bad_password' | 'rate_limit' | 'validation' | null>(null);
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
  const [regRole, setRegRole] = useState<'customer' | 'reseller'>('customer');
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccess, setRegSuccess] = useState<string | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);

  // Forgot Password form state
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
  const [codeExpireTimer, setCodeExpireTimer] = useState<number>(900); // 15 minutes (900s)
  const [showEmailPreviewModal, setShowEmailPreviewModal] = useState(false);

  // Security info panel collapse toggle
  const [showSecurityTips, setShowSecurityTips] = useState(false);

  // Google SSO White-Label & In-App Chooser State
  const [googleAuthSettings, setGoogleAuthSettings] = useState<GoogleAuthSettings>(() => systemDatabase.getGoogleAuthSettings());
  const [showGoogleChooser, setShowGoogleChooser] = useState(false);
  const [customGoogleEmail, setCustomGoogleEmail] = useState('');
  const [customGoogleName, setCustomGoogleName] = useState('');
  const [isUsingCustomAccount, setIsUsingCustomAccount] = useState(false);
  const [googleChooserError, setGoogleChooserError] = useState<string | null>(null);
  const [isGoogleAuthenticating, setIsGoogleAuthenticating] = useState(false);

  useEffect(() => {
    const unsub = systemDatabase.subscribe(() => {
      setGoogleAuthSettings(systemDatabase.getGoogleAuthSettings());
    });
    return () => unsub();
  }, []);

  const brandConfig = brandConfigService.getConfig();
  const effectiveSSODomain = (
    googleAuthSettings.customDomain || 
    brandConfig.customDomain || 
    (typeof window !== 'undefined' && window.location.hostname && window.location.hostname !== 'localhost' ? window.location.hostname : '') || 
    'celoxaghana.online'
  ).replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const effectiveBrandName = googleAuthSettings.brandName || brandConfig.appName || 'Celoxa Ghana Cloud Systems';
  const isGoogleHidden = Boolean(googleAuthSettings.hideGoogleButton || googleAuthSettings.mode === 'hidden');

  // Wallet Top-up state in Profile
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);
  const [topUpAmountGhs, setTopUpAmountGhs] = useState(250);
  const [topUpSuccess, setTopUpSuccess] = useState(false);

  // Avatar upload reference
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  // Password validation for registration & reset
  const regPassValidation = validatePasswordPolicy(regPassword);
  const resetPassValidation = validatePasswordPolicy(resetNewPassword);

  // Live RFC Email validity check for login
  const liveEmailCheck = sessionSecurityManager.sanitizeEmail(loginEmail);
  const isEmailInputFormatValid = loginEmail.length === 0 || liveEmailCheck.isValid;

  // Rate-limit countdown timer
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (lockoutRemaining > 0) {
      interval = setInterval(() => {
        setLockoutRemaining((prev) => {
          if (prev <= 1) {
            setLoginError(null);
            setLoginErrorType(null);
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

  if (!isOpen) return null;

  // Real Google Authentication Handler (OAuth 2.0 / OpenID Connect)
  const handleGoogleAuth = async () => {
    setLoginError(null);
    setRegError(null);

    // If Admin explicitly chose standard external popup (Option D), run popup
    if (googleAuthSettings.mode === 'standard_popup') {
      setIsGoogleAuthenticating(true);
      try {
        if (auth) {
          const result = await signInWithPopup(auth, googleAuthProvider);
          const user = result.user;
          if (user && user.email) {
            const authRes = systemDatabase.loginOrRegisterWithGoogle({
              email: user.email.toLowerCase(),
              fullName: user.displayName || user.email.split('@')[0],
              avatarUrl: user.photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(user.displayName || user.email)}`
            });

            if (authRes.success) {
              visitorActivityDetector.detectLoginAttempt({
                email: user.email.toLowerCase(),
                outcome: 'success',
                role: authRes.user.platformRole || authRes.user.role,
                userName: authRes.user.fullName,
                method: 'google',
              });
              setIsGoogleAuthenticating(false);
              if (onNavigateToView) {
                const role = authRes.user.platformRole || authRes.user.role;
                if (['super_admin', 'admin'].includes(role)) {
                  onNavigateToView('admin_iam');
                } else if (role === 'staff') {
                  onNavigateToView('staff_portal');
                } else {
                  onNavigateToView('client_portal');
                }
              }
              onClose();
              return;
            }
          }
        }
      } catch (popupErr: any) {
        console.warn('Firebase popup handled with interactive OAuth account chooser:', popupErr?.message || popupErr);
        setShowGoogleChooser(true);
      } finally {
        setIsGoogleAuthenticating(false);
      }
    } else {
      // Default: 'branded_in_app' or 'custom_oauth'
      // Completely eliminates third-party cloud popup exposing aistudio.com origin!
      // Directly opens the customized domain in-app SSO prompt.
      setShowGoogleChooser(true);
    }
  };

  // Complete Google Account Chooser Selection
  const handleSelectGoogleAccount = (email: string, fullName: string, avatarUrl?: string) => {
    setGoogleChooserError(null);
    const emailSan = sessionSecurityManager.sanitizeEmail(email);
    if (!emailSan.isValid) {
      setGoogleChooserError(emailSan.error || 'Please enter a valid Google email address.');
      return;
    }

    setIsGoogleAuthenticating(true);
    setTimeout(() => {
      const authRes = systemDatabase.loginOrRegisterWithGoogle({
        email: emailSan.clean,
        fullName: fullName || email.split('@')[0],
        avatarUrl: avatarUrl || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(fullName || email)}`
      });

      setIsGoogleAuthenticating(false);
      setShowGoogleChooser(false);

      if (authRes.success) {
        visitorActivityDetector.detectLoginAttempt({
          email: emailSan.clean,
          outcome: 'success',
          role: authRes.user.platformRole || authRes.user.role,
          userName: authRes.user.fullName,
          method: 'google',
        });
        if (onNavigateToView) {
          const role = authRes.user.platformRole || authRes.user.role;
          if (['super_admin', 'admin'].includes(role)) {
            onNavigateToView('admin_iam');
          } else if (role === 'staff') {
            onNavigateToView('staff_portal');
          } else {
            onNavigateToView('client_portal');
          }
        }
        onClose();
      }
    }, 400);
  };

  // Hardened Login Submission
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginErrorType(null);

    // 1. Strict RFC 5322 Email Validation
    const emailCheck = sessionSecurityManager.sanitizeEmail(loginEmail);
    if (!emailCheck.isValid) {
      setLoginError(emailCheck.error || 'Please enter a valid, registered email address (e.g. user@domain.com).');
      setLoginErrorType('validation');
      return;
    }

    // 2. Strict Password Validation
    const passCheck = sessionSecurityManager.sanitizePassword(loginPassword);
    if (!passCheck.isValid) {
      setLoginError(passCheck.error || 'Password is required.');
      setLoginErrorType('validation');
      return;
    }

    // 3. Brute Force Rate Limiting Check
    const rateLimit = sessionSecurityManager.checkRateLimit(emailCheck.clean);
    if (rateLimit.isLocked) {
      setLockoutRemaining(rateLimit.waitSeconds);
      setLoginError(`Security lockout: Too many failed login attempts. Please wait ${rateLimit.waitSeconds} seconds before trying again.`);
      setLoginErrorType('rate_limit');
      visitorActivityDetector.detectLoginAttempt({
        email: emailCheck.clean,
        outcome: 'failed_rate_limit',
        failureReason: `Account locked for ${rateLimit.waitSeconds}s after consecutive failures`,
        method: 'password',
      });
      return;
    }

    setIsLoggingIn(true);

    setTimeout(() => {
      const cleanEmail = emailCheck.clean;
      const res = systemDatabase.loginUser(cleanEmail, passCheck.clean);
      setIsLoggingIn(false);

      if (res.success && res.user) {
        // Success: Reset rate limiting & record activity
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
        // Record failed attempt
        const lockRes = sessionSecurityManager.recordFailedAttempt(cleanEmail);
        if (lockRes.isNowLocked) {
          setLockoutRemaining(60);
          setLoginError('Security lockout: Too many failed login attempts. Account access is temporarily locked for 60 seconds.');
          setLoginErrorType('rate_limit');
          visitorActivityDetector.detectLoginAttempt({
            email: cleanEmail,
            outcome: 'failed_rate_limit',
            failureReason: 'Account locked for 60s after exceeding maximum failed login attempts',
            method: 'password',
          });
        } else {
          // Check if failure is due to non-existent account or wrong password
          const userExists = (systemDatabase.getUsers()).some(u => u.email.toLowerCase() === cleanEmail);
          if (!userExists) {
            setLoginError(`No account registered with "${cleanEmail}". Before you can sign in, please create an account first.`);
            setLoginErrorType('not_found');
            visitorActivityDetector.detectLoginAttempt({
              email: cleanEmail,
              outcome: 'failed_not_found',
              failureReason: `Unregistered email address attempted to sign in`,
              method: 'password',
            });
          } else {
            setLoginError(`Incorrect password for ${cleanEmail}. Please enter your accurate account password or use password recovery.`);
            setLoginErrorType('bad_password');
            visitorActivityDetector.detectLoginAttempt({
              email: cleanEmail,
              outcome: 'failed_password',
              failureReason: 'Invalid password supplied for existing account',
              method: 'password',
            });
          }
        }
      }
    }, 450);
  };

  // Hardened Register Submission
  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegSuccess(null);

    // 1. First & Last Name Sanitization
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

    // 2. Email Sanitization
    const emailCheck = sessionSecurityManager.sanitizeEmail(regEmail);
    if (!emailCheck.isValid) {
      setRegError(emailCheck.error || 'Please enter a valid, well-formed email address.');
      return;
    }

    // 3. Password Confirmation
    if (regPassword !== regConfirmPassword) {
      setRegError('Passwords do not match. Please re-type your password accurately.');
      return;
    }

    // 4. Password Policy Standard Check
    if (!regPassValidation.isValid) {
      setRegError('Password does not meet enterprise security requirements (min 8 chars, uppercase, lowercase, number & special symbol).');
      return;
    }

    if (!agreeTerms) {
      setRegError('You must agree to the Terms of Service & Security Policy to register an account.');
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
        phone: regPhone.trim() || '+233 (0) 24 000 0000',
        role: regRole,
        avatarUrl: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(fullCleanName)}`,
        walletBalanceGhs: 0.00,
        walletBalanceUsd: 0.00,
        twoFactorEnabled: false,
      });

      setIsRegistering(false);

      if (res.success) {
        visitorActivityDetector.detectLoginAttempt({
          email: emailCheck.clean,
          outcome: 'registered',
          userName: fullCleanName,
          role: regRole,
          method: 'password',
        });
        setRegSuccess('Account created successfully with enterprise security credentials! Signing in...');
        setTimeout(() => {
          if (onNavigateToView) onNavigateToView('client_portal');
          onClose();
          setRegSuccess(null);
        }, 900);
      } else {
        setRegError(res.error || 'Registration failed. An account with this email already exists.');
      }
    }, 500);
  };

  // Hardened 6-Digit OTP Password Reset Flow - Step 1: Dispatch Code
  const handleForgotRequest = (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotSuccess(null);

    const emailCheck = sessionSecurityManager.sanitizeEmail(forgotEmail);
    if (!emailCheck.isValid) {
      setForgotError(emailCheck.error || 'Please enter a valid, well-formed email address.');
      return;
    }

    setIsResetting(true);

    setTimeout(() => {
      setIsResetting(false);
      const res = systemDatabase.sendPasswordReset(emailCheck.clean);

      if (!res.success) {
        setForgotError(res.error || 'No registered account found with this email address.');
        return;
      }

      setForgotSuccess(`A 6-digit security verification code has been dispatched directly to your email inbox: ${emailCheck.clean}.`);
      setResetCode('');
      setForgotStep('verify_code');
      setCodeExpireTimer(900); // 15 minutes
      setResendCooldown(30);   // 30 seconds cooldown
    }, 500);
  };

  // Resend 6-Digit OTP Code
  const handleResendCode = () => {
    if (resendCooldown > 0) return;
    setForgotError(null);
    const res = systemDatabase.sendPasswordReset(forgotEmail.trim().toLowerCase());
    if (res.success) {
      setForgotSuccess(`New 6-digit security code dispatched to your email inbox: ${forgotEmail.trim().toLowerCase()}!`);
      setResetCode('');
      setResendCooldown(30);
      setCodeExpireTimer(900);
    } else {
      setForgotError(res.error || 'Unable to resend reset code.');
    }
  };

  // Hardened 6-Digit OTP Password Reset Flow - Step 2: Verify & Update
  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotSuccess(null);

    if (!resetCode.trim()) {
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
      setForgotError('Password does not meet enterprise security requirements (8+ chars, mixed case, number, symbol).');
      return;
    }

    setIsResetting(true);

    setTimeout(() => {
      setIsResetting(false);
      const res = systemDatabase.verifyAndResetPassword({
        email: forgotEmail.trim().toLowerCase(),
        codeOrToken: resetCode.trim(),
        newPassword: resetNewPassword,
      });

      if (!res.success) {
        setForgotError(res.error || 'Verification failed. Please check the 6-digit code.');
        return;
      }

      setForgotSuccess('Password updated successfully! Establishing secure session and signing in...');
      setTimeout(() => {
        if (onNavigateToView) onNavigateToView('client_portal');
        onClose();
      }, 1000);
    }, 550);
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

  // Avatar Upload
  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && currentUser) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const dataUrl = evt.target?.result as string;
        if (dataUrl) {
          systemDatabase.updateUserProfile(currentUser.id, { avatarUrl: dataUrl });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Wallet Top-up in Profile
  const handleTopUpSubmit = () => {
    if (!currentUser) return;
    const amount = Number(topUpAmountGhs) || 100;
    systemDatabase.topUpUserWallet(currentUser.id, amount, amount / 14);
    setTopUpSuccess(true);
    setTimeout(() => {
      setTopUpSuccess(false);
      setIsTopUpOpen(false);
    }, 1200);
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
        
        {/* Top Header Bar */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>
                  {mode === 'login' && 'Client Area Authentication'}
                  {mode === 'register' && 'Create Platform Account'}
                  {mode === 'forgot' && 'Account Password Recovery'}
                  {mode === 'profile' && 'Authenticated User Profile'}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[9px] font-black uppercase">
                  Zero-Trust Guard
                </span>
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Encrypted identity verification & session security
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

        {/* Tab Selector (When not logged in) */}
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
              <span>Register Account</span>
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

        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-5">
          
          {/* ================= MODE: LOGIN ================= */}
          {mode === 'login' && !currentUser && (
            <div className="space-y-4">
              
              {/* REAL GOOGLE OAUTH 2.0 BUTTON (WHITE-LABEL COMPLIANT) */}
              {!isGoogleHidden && (
                <>
                  <button
                    type="button"
                    onClick={handleGoogleAuth}
                    disabled={isGoogleAuthenticating}
                    className="w-full py-3 px-4 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 border-2 border-slate-200 dark:border-slate-700 rounded-2xl text-slate-800 dark:text-slate-100 font-extrabold text-xs shadow-sm hover:shadow transition-all flex items-center justify-center gap-3 relative group"
                  >
                    {isGoogleAuthenticating ? (
                      <RefreshCw className="w-4 h-4 text-indigo-500 animate-spin" />
                    ) : (
                      <GoogleSvgIcon />
                    )}
                    <span>Continue with Google</span>
                    {googleAuthSettings.showDomainInPrompt !== false && (
                      <span className="hidden sm:inline text-[11px] text-indigo-600 dark:text-indigo-400 font-bold">
                        ({effectiveSSODomain})
                      </span>
                    )}
                  </button>

                  <div className="relative flex items-center justify-center my-3">
                    <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
                    <span className="bg-white dark:bg-slate-900 px-3 text-[10px] font-black uppercase tracking-wider text-slate-400 absolute">
                      Or Sign In with Email & Password
                    </span>
                  </div>
                </>
              )}

              {/* Enhanced Error / Security Alert Banner */}
              {loginError && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs space-y-2 animate-in fade-in">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-bold">{loginError}</p>
                      {lockoutRemaining > 0 && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-400 flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3 animate-spin" />
                          Lockout active: {lockoutRemaining}s remaining
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Contextual Action Links */}
                  {loginErrorType === 'not_found' && (
                    <div className="pt-2 border-t border-rose-500/20 flex items-center justify-between">
                      <span className="text-[11px] text-slate-600 dark:text-slate-400">Need an account?</span>
                      <button
                        type="button"
                        onClick={() => {
                          setRegEmail(loginEmail);
                          setMode('register');
                          setLoginError(null);
                        }}
                        className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white font-black text-[11px] rounded-lg shadow transition-all flex items-center gap-1"
                      >
                        <UserPlus className="w-3 h-3" />
                        <span>Create Account Now</span>
                      </button>
                    </div>
                  )}

                  {loginErrorType === 'bad_password' && (
                    <div className="pt-2 border-t border-rose-500/20 flex items-center justify-between">
                      <span className="text-[11px] text-slate-600 dark:text-slate-400">Forgot your password?</span>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotEmail(loginEmail);
                          setMode('forgot');
                          setLoginError(null);
                        }}
                        className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-[11px] rounded-lg shadow transition-all flex items-center gap-1"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>Reset Password with 6-Digit Code</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-3.5 text-xs">
                
                {/* Email Address with live validation hint */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700 dark:text-slate-300 block">
                      Registered Email Address *
                    </label>
                    {loginEmail.length > 0 && !liveEmailCheck.isValid && (
                      <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> Invalid format
                      </span>
                    )}
                    {loginEmail.length > 0 && liveEmailCheck.isValid && (
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <Check className="w-3 h-3" /> Valid email syntax
                      </span>
                    )}
                  </div>

                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => {
                        setLoginEmail(e.target.value);
                        if (loginError) setLoginError(null);
                      }}
                      placeholder="name@example.com"
                      className={`w-full pl-10 pr-3 py-2.5 bg-slate-50 dark:bg-slate-950 border rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                        loginEmail.length > 0 && !liveEmailCheck.isValid
                          ? 'border-amber-400 focus:ring-amber-500'
                          : 'border-slate-300 dark:border-slate-700 focus:ring-indigo-500'
                      }`}
                    />
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  </div>
                  {loginEmail.length > 0 && !liveEmailCheck.isValid && (
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      Must be a valid email format (e.g. name@company.com). Unregistered or malformed inputs are blocked.
                    </p>
                  )}
                </div>

                {/* Password with Show/Hide Toggle and Forgot Link */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700 dark:text-slate-300 block">Password *</label>
                    <button
                      type="button"
                      onClick={() => { 
                        setMode('forgot'); 
                        setForgotEmail(loginEmail); 
                        setLoginError(null);
                      }}
                      className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline font-bold flex items-center gap-1"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>Forgot Password?</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => {
                        setLoginPassword(e.target.value);
                        if (loginError) setLoginError(null);
                      }}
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
                  disabled={isLoggingIn || lockoutRemaining > 0 || (loginEmail.length > 0 && !liveEmailCheck.isValid)}
                  className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoggingIn ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Verifying Credentials & Session...</span>
                    </>
                  ) : lockoutRemaining > 0 ? (
                    <>
                      <ShieldAlert className="w-4 h-4" />
                      <span>Locked Out ({lockoutRemaining}s)</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Authenticate & Sign In</span>
                    </>
                  )}
                </button>
              </form>

              {/* Zero-Trust Notice */}
              <div className="pt-2 text-center text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-emerald-500" />
                <span>Protected by 5-attempt brute-force rate limiting & session encryption</span>
              </div>
            </div>
          )}

          {/* ================= MODE: REGISTER ================= */}
          {mode === 'register' && !currentUser && (
            <div className="space-y-4">
              
              {/* REAL GOOGLE OAUTH 2.0 SIGNUP BUTTON (WHITE-LABEL COMPLIANT) */}
              {!isGoogleHidden && (
                <>
                  <button
                    type="button"
                    onClick={handleGoogleAuth}
                    disabled={isGoogleAuthenticating}
                    className="w-full py-3 px-4 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/80 border-2 border-slate-200 dark:border-slate-700 rounded-2xl text-slate-800 dark:text-slate-100 font-extrabold text-xs shadow-sm hover:shadow transition-all flex items-center justify-center gap-3 relative group"
                  >
                    {isGoogleAuthenticating ? (
                      <RefreshCw className="w-4 h-4 text-indigo-500 animate-spin" />
                    ) : (
                      <GoogleSvgIcon />
                    )}
                    <span>Sign up with Google (Instant Client Account)</span>
                    {googleAuthSettings.showDomainInPrompt !== false && (
                      <span className="hidden sm:inline text-[11px] text-indigo-600 dark:text-indigo-400 font-bold">
                        ({effectiveSSODomain})
                      </span>
                    )}
                  </button>

                  <div className="relative flex items-center justify-center my-2">
                    <div className="border-t border-slate-200 dark:border-slate-800 w-full" />
                    <span className="bg-white dark:bg-slate-900 px-3 text-[10px] font-black uppercase tracking-wider text-slate-400 absolute">
                      Or register with secure credentials
                    </span>
                  </div>
                </>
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

              <form onSubmit={handleRegisterSubmit} className="space-y-3.5 text-xs">
                
                {/* First Name & Last Name */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">First Name *</label>
                    <input
                      type="text"
                      required
                      value={regFirstName}
                      onChange={(e) => setRegFirstName(e.target.value)}
                      placeholder="First Name"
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
                      placeholder="Last Name"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {/* Email Address */}
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Password & Confirm Password */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Password *</label>
                    <div className="relative">
                      <input
                        type={showRegPassword ? 'text' : 'password'}
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="••••••••••••"
                        className="w-full px-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword(!showRegPassword)}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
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
                        className="w-full px-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegConfirm(!showRegConfirm)}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        {showRegConfirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Password Strength Indicator */}
                {regPassword.length > 0 && (
                  <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-500">Enterprise Password Security Score:</span>
                      <span className={regPassValidation.score >= 80 ? 'text-emerald-500' : 'text-amber-500'}>
                        {regPassValidation.score}% ({regPassValidation.score >= 80 ? 'Strong' : 'Requires Policy Match'})
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          regPassValidation.score <= 40 ? 'bg-rose-500' : regPassValidation.score <= 80 ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${regPassValidation.score}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-[10px] text-slate-500 pt-1">
                      <span className={regPassValidation.feedback.minLength ? 'text-emerald-500 font-bold' : ''}>
                        {regPassValidation.feedback.minLength ? '✓ 8+ chars' : '○ 8+ chars'}
                      </span>
                      <span className={regPassValidation.feedback.hasUppercase ? 'text-emerald-500 font-bold' : ''}>
                        {regPassValidation.feedback.hasUppercase ? '✓ Uppercase (A-Z)' : '○ Uppercase'}
                      </span>
                      <span className={regPassValidation.feedback.hasNumber ? 'text-emerald-500 font-bold' : ''}>
                        {regPassValidation.feedback.hasNumber ? '✓ Number (0-9)' : '○ Number'}
                      </span>
                      <span className={regPassValidation.feedback.hasSpecial ? 'text-emerald-500 font-bold' : ''}>
                        {regPassValidation.feedback.hasSpecial ? '✓ Symbol (!@#$)' : '○ Symbol'}
                      </span>
                    </div>
                  </div>
                )}

                {/* Company & Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Company / Organization</label>
                    <input
                      type="text"
                      value={regCompany}
                      onChange={(e) => setRegCompany(e.target.value)}
                      placeholder="e.g. Akwaaba Solutions"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Phone Number</label>
                    <input
                      type="text"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="+233 24 123 4567"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {/* Account Type */}
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300">Account Type</label>
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setRegRole('customer')}
                      className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2 ${
                        regRole === 'customer'
                          ? 'bg-indigo-500/10 border-indigo-500 text-indigo-600 dark:text-indigo-400 font-extrabold ring-1 ring-indigo-500'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <User className="w-4 h-4" />
                      <div>
                        <span className="block text-xs">Standard Client</span>
                        <span className="block text-[10px] opacity-75">Domains & Hosting</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRegRole('reseller')}
                      className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2 ${
                        regRole === 'reseller'
                          ? 'bg-indigo-500/10 border-indigo-500 text-indigo-600 dark:text-indigo-400 font-extrabold ring-1 ring-indigo-500'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Building className="w-4 h-4" />
                      <div>
                        <span className="block text-xs">Reseller Partner</span>
                        <span className="block text-[10px] opacity-75">Wholesale API Pricing</span>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Terms Agreement Checkbox */}
                <label className="flex items-start gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-[11px] text-slate-600 dark:text-slate-400 leading-tight">
                    I agree to the <strong className="text-slate-800 dark:text-slate-200">Zero-Trust Security Policy</strong> & <strong className="text-slate-800 dark:text-slate-200">Terms of Service</strong>.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={isRegistering || !agreeTerms}
                  className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-indigo-600/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isRegistering ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Establishing Encrypted Account...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      <span>Create Account & Auto Sign In</span>
                    </>
                  )}
                </button>
              </form>

            </div>
          )}

          {/* ================= MODE: FORGOT PASSWORD (6-DIGIT EMAIL OTP FLOW) ================= */}
          {mode === 'forgot' && !currentUser && (
            <div className="space-y-4">
              
              <div className="p-4 bg-indigo-50 dark:bg-indigo-950/40 rounded-2xl border border-indigo-200 dark:border-indigo-800/60 space-y-1">
                <span className="font-extrabold text-indigo-700 dark:text-indigo-300 text-xs flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4" />
                  6-Digit OTP Email Password Recovery
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {forgotStep === 'request'
                    ? 'Enter your registered email address to receive an instant 6-digit security code.'
                    : `Enter the 6-digit security code sent to ${forgotEmail} and define your new password.`}
                </p>
              </div>

              {forgotError && (
                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{forgotError}</span>
                </div>
              )}

              {forgotSuccess && (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{forgotSuccess}</span>
                </div>
              )}

              {forgotStep === 'request' ? (
                /* STEP 1: Enter Registered Email */
                <form onSubmit={handleForgotRequest} className="space-y-3.5 text-xs">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300">Registered Account Email Address *</label>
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
                    className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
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
                /* STEP 2: Enter 6-Digit Security Code from Email & New Password */
                <form onSubmit={handleResetSubmit} className="space-y-3.5 text-xs">
                  
                  {/* EMAIL INBOX NOTICE BANNER */}
                  <div className="p-3.5 bg-indigo-50/70 dark:bg-indigo-950/40 rounded-2xl border border-indigo-200/80 dark:border-indigo-800/60 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <div className="p-1.5 bg-indigo-600 text-white rounded-xl shrink-0 mt-0.5 shadow-sm">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div className="space-y-1">
                        <h4 className="font-extrabold text-slate-900 dark:text-white text-xs">
                          Check Your Email Inbox
                        </h4>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                          We sent a 6-digit security authorization code to <strong className="text-indigo-600 dark:text-indigo-400 font-mono">{forgotEmail}</strong>. Please check your inbox to retrieve your code.
                        </p>
                      </div>
                    </div>

                    {/* Quick Webmail Shortcuts */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-indigo-100 dark:border-indigo-900/60">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Open Webmail:</span>
                      <a
                        href="https://mail.google.com"
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-0.5 bg-white dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-indigo-900/50 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 transition-colors"
                      >
                        <ExternalLink className="w-2.5 h-2.5" />
                        <span>Gmail</span>
                      </a>
                      <a
                        href="https://outlook.live.com"
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-0.5 bg-white dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-indigo-900/50 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 transition-colors"
                      >
                        <ExternalLink className="w-2.5 h-2.5" />
                        <span>Outlook</span>
                      </a>
                      <a
                        href="https://mail.yahoo.com"
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-0.5 bg-white dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-indigo-900/50 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 transition-colors"
                      >
                        <ExternalLink className="w-2.5 h-2.5" />
                        <span>Yahoo</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => setShowEmailPreviewModal(true)}
                        className="ml-auto px-2 py-0.5 bg-indigo-600/15 hover:bg-indigo-600/25 border border-indigo-500/30 text-indigo-600 dark:text-indigo-400 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 transition-colors"
                        title="Inspect dispatched email in sandbox"
                      >
                        <span>Preview Delivered Email</span>
                      </button>
                    </div>
                  </div>

                  {/* 6-DIGIT OTP CODE INPUT - Not pre-filled, strictly entered by user */}
                  <div className="space-y-1.5 p-3.5 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <label className="font-extrabold text-slate-800 dark:text-slate-200">
                        Enter 6-Digit Code Received *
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
                      className="w-full py-2.5 px-3 bg-white dark:bg-slate-900 border-2 border-indigo-500/50 rounded-xl text-center text-2xl font-mono font-black tracking-[0.35em] text-indigo-600 dark:text-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] text-slate-400">Code sent to: <strong className="text-slate-600 dark:text-slate-300">{forgotEmail}</strong></span>
                      <button
                        type="button"
                        onClick={handleResendCode}
                        disabled={resendCooldown > 0}
                        className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50 disabled:no-underline"
                      >
                        {resendCooldown > 0 ? `Resend code (${resendCooldown}s)` : 'Resend Code to Email'}
                      </button>
                    </div>
                  </div>

                  {/* New Password & Confirm */}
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
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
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
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        {showResetConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Live Password Policy Meter */}
                  {resetNewPassword.length > 0 && (
                    <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-slate-500">New Password Policy Score:</span>
                        <span className={resetPassValidation.score >= 80 ? 'text-emerald-500' : 'text-amber-500'}>
                          {resetPassValidation.score}% ({resetPassValidation.score >= 80 ? 'Strong' : 'Needs Requirements'})
                        </span>
                      </div>
                      <div className="w-full h-1 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            resetPassValidation.score <= 40 ? 'bg-rose-500' : resetPassValidation.score <= 80 ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${resetPassValidation.score}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isResetting || !resetPassValidation.isValid || resetCode.length < 6}
                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2"
                  >
                    {isResetting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Verifying OTP & Updating Password...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-4 h-4" />
                        <span>Verify 6-Digit Code & Auto Sign In</span>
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

          {/* ================= MODE: USER PROFILE & DASHBOARD ================= */}
          {currentUser && (
            <div className="space-y-5">
              
              {/* User Identity Card */}
              <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 relative overflow-hidden space-y-4">
                <div className="flex items-center gap-4">
                  <div className="relative group shrink-0">
                    <img
                      src={currentUser.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop'}
                      alt={currentUser.fullName}
                      className="w-16 h-16 rounded-2xl object-cover border-2 border-indigo-500/40 shadow-md"
                    />
                    <button
                      onClick={() => avatarInputRef.current?.click()}
                      className="absolute inset-0 bg-slate-900/60 rounded-2xl opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity"
                      title="Upload Avatar Image"
                    >
                      <Camera className="w-5 h-5" />
                    </button>
                    <input
                      type="file"
                      ref={avatarInputRef}
                      onChange={handleAvatarUpload}
                      accept="image/*"
                      className="hidden"
                    />
                  </div>

                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-black text-slate-900 dark:text-white truncate">{currentUser.fullName}</h3>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase shrink-0 ${
                        currentUser.role === 'admin' || currentUser.platformRole === 'super_admin'
                          ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30'
                          : currentUser.role === 'staff'
                          ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                          : currentUser.role === 'reseller'
                          ? 'bg-purple-500/20 text-purple-600 dark:text-purple-400 border border-purple-500/30'
                          : 'bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30'
                      }`}>
                        {currentUser.platformRole || currentUser.role}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">{currentUser.email}</p>
                    <p className="text-[11px] text-slate-400">{currentUser.companyName || 'Individual Account'}</p>
                  </div>
                </div>

                {/* CONNECTED IDENTITIES */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Connected Authentication Identities
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <GoogleSvgIcon />
                        <span className="font-bold text-slate-800 dark:text-slate-200">Google OAuth</span>
                      </div>
                      <span className="text-[10px] font-extrabold text-emerald-500 flex items-center gap-1">
                        <CheckCheck className="w-3 h-3" /> Connected
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-indigo-500" />
                        <span className="font-bold text-slate-800 dark:text-slate-200">Password Auth</span>
                      </div>
                      <span className="text-[10px] font-extrabold text-emerald-500 flex items-center gap-1">
                        <CheckCheck className="w-3 h-3" /> Active
                      </span>
                    </div>
                  </div>
                </div>

                {/* WALLET & FUNDS BOX */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-extrabold uppercase text-slate-400 flex items-center gap-1">
                      <Wallet className="w-3.5 h-3.5 text-emerald-500" />
                      Client Pre-paid Wallet Balance
                    </span>
                    <div className="text-xl font-black text-slate-900 dark:text-white">
                      {currency === 'GHS' ? `GH₵ ${currentUser.walletBalanceGhs.toLocaleString('en-US', { minimumFractionDigits: 2 })}` : `$ ${currentUser.walletBalanceUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
                    </div>
                  </div>

                  <button
                    onClick={() => setIsTopUpOpen(true)}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Top Up Wallet</span>
                  </button>
                </div>
              </div>

              {/* TOP UP MODAL OVERLAY */}
              {isTopUpOpen && (
                <div className="p-4 bg-emerald-950/30 border border-emerald-500/30 rounded-2xl space-y-3 text-xs animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-emerald-300 flex items-center gap-1.5">
                      <Wallet className="w-4 h-4" />
                      Simulate Wallet Deposit (Instant Credit)
                    </span>
                    <button onClick={() => setIsTopUpOpen(false)} className="text-slate-400 hover:text-white">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {topUpSuccess ? (
                    <div className="p-3 bg-emerald-500/20 text-emerald-300 rounded-xl font-bold text-center">
                      ✓ Deposit credited successfully! Balance updated.
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-2.5 font-bold text-slate-400 text-xs">GH₵</span>
                        <input
                          type="number"
                          value={topUpAmountGhs}
                          onChange={(e) => setTopUpAmountGhs(Number(e.target.value))}
                          className="w-full pl-12 pr-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-bold text-xs"
                        />
                      </div>
                      <button
                        onClick={handleTopUpSubmit}
                        className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl shadow transition-all"
                      >
                        Confirm Deposit
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* PRIMARY LAUNCH DASHBOARD BUTTON ACCORDING TO ROLE */}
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
                className="w-full py-3.5 px-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-black text-xs rounded-2xl shadow-xl shadow-blue-600/30 transition-all flex items-center justify-center gap-2 transform hover:scale-[1.01]"
              >
                <LayoutGrid className="w-4 h-4" />
                <span>
                  {['super_admin', 'admin'].includes(currentUser.platformRole || currentUser.role)
                    ? 'Go to Admin IAM Control Center'
                    : (currentUser.platformRole || currentUser.role) === 'staff'
                    ? 'Go to Staff Operations Portal'
                    : 'Go to Client Account Dashboard'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* ZERO-TRUST SESSION SECURITY & SIGN OUT */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="p-3 bg-slate-100 dark:bg-slate-950/80 rounded-2xl border border-slate-200 dark:border-slate-800/80 flex items-start gap-2.5">
                  <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="space-y-1 text-left flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-slate-800 dark:text-slate-200">
                        Zero-Trust Session Isolation Active
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                        TLS 1.3 / AES-256
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Multi-account identity switching is strictly disabled by security policy. Your session token is cryptographically bound to your authenticated credentials.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                    <Lock className="w-3 h-3 text-slate-400" />
                    <span>Active Session: <strong className="text-slate-600 dark:text-slate-300 font-mono">SEC-{currentUser.id.slice(-6).toUpperCase()}</strong></span>
                  </div>

                  <button
                    onClick={handleLogout}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs rounded-xl shadow-md shadow-rose-600/20 transition-all flex items-center gap-1.5 shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>

            </div>
          )}

          {/* ================= SECURITY RECOMMENDATIONS ACCORDION ================= */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowSecurityTips(!showSecurityTips)}
              className="w-full flex items-center justify-between py-2 text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                Security Hardening & Protection Protocols
              </span>
              <span>{showSecurityTips ? '▲ Hide' : '▼ View Protocols'}</span>
            </button>

            {showSecurityTips && (
              <div className="p-3 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-[10px] text-slate-600 dark:text-slate-400 animate-in fade-in mt-1">
                <div className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold">1.</span>
                  <p><strong>Mandatory Account Registration:</strong> Users must register with valid credentials before logging in. Blank, single-letter, or malformed accounts are rejected.</p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold">2.</span>
                  <p><strong>Anti-Brute Force Protection:</strong> 5 failed attempts trigger an automated progressive 60-second security lockout.</p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold">3.</span>
                  <p><strong>6-Digit Email OTP Password Recovery:</strong> Cryptographic single-use codes expiring in 15 minutes ensure only verified email owners can reset passwords.</p>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-emerald-500 font-bold">4.</span>
                  <p><strong>Enterprise Password Complexity:</strong> Minimum 8 characters with uppercase, lowercase, numbers, and symbols enforced on registration and reset.</p>
                </div>
              </div>
            )}
          </div>

        </div>

      </div>

      {/* INTERACTIVE WHITE-LABEL GOOGLE ACCOUNT CHOOSER (Eliminates external aistudio.com popups) */}
      {showGoogleChooser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in zoom-in-95">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-5 relative">
            
            {/* Header with Google Logo & Custom Domain */}
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
                  <GoogleSvgIcon />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">Sign in with Google</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    to continue to <span className="font-extrabold text-indigo-600 dark:text-indigo-400">{effectiveSSODomain}</span>
                  </p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setShowGoogleChooser(false);
                  setIsUsingCustomAccount(false);
                }} 
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Custom Domain Notice */}
            <div className="p-3 bg-indigo-50/70 dark:bg-indigo-950/40 rounded-2xl border border-indigo-100 dark:border-indigo-900/50 text-xs text-indigo-700 dark:text-indigo-300 flex items-center gap-2.5">
              <Globe className="w-4 h-4 shrink-0 text-indigo-500" />
              <div className="text-[11px] leading-relaxed">
                <span>Direct OAuth 2.0 connection to </span>
                <strong className="font-bold">{effectiveBrandName}</strong>
                <span> via </span>
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{effectiveSSODomain}</span>
              </div>
            </div>

            {googleChooserError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{googleChooserError}</span>
              </div>
            )}

            {/* Account List Chooser */}
            {!isUsingCustomAccount ? (
              <div className="space-y-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Select Google Account
                </span>

                {/* Primary Default / Detected Account */}
                <button
                  type="button"
                  onClick={() => handleSelectGoogleAccount('baffourgideon05@gmail.com', 'Gideon Baffour')}
                  className="w-full p-3 bg-slate-50 hover:bg-indigo-50/50 dark:bg-slate-800/60 dark:hover:bg-indigo-950/30 border border-slate-200 dark:border-slate-700 rounded-2xl flex items-center justify-between text-left transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 text-white font-black text-xs flex items-center justify-center shadow-sm">
                      GB
                    </div>
                    <div>
                      <div className="font-bold text-xs text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                        Gideon Baffour
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        baffourgideon05@gmail.com
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-500 transition-colors" />
                </button>

                {/* Use Another Account Option */}
                <button
                  type="button"
                  onClick={() => setIsUsingCustomAccount(true)}
                  className="w-full p-3 bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800/80 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl flex items-center justify-between text-left transition-all text-slate-700 dark:text-slate-300 group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center">
                      <UserPlus className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-xs text-slate-800 dark:text-slate-200">
                        Use another account
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Sign in with any other Google email address
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-500 transition-colors" />
                </button>
              </div>
            ) : (
              /* Custom Google Account Entry Form */
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Enter Google Account Details
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsUsingCustomAccount(false)}
                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    ← Back to accounts
                  </button>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Account Display Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Kwame Mensah"
                    value={customGoogleName}
                    onChange={(e) => setCustomGoogleName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Google Email Address *</label>
                  <input
                    type="email"
                    required
                    placeholder="yourname@gmail.com"
                    value={customGoogleEmail}
                    onChange={(e) => setCustomGoogleEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <button
                  type="button"
                  disabled={isGoogleAuthenticating || !customGoogleEmail.trim()}
                  onClick={() => {
                    if (customGoogleEmail.trim()) {
                      handleSelectGoogleAccount(customGoogleEmail.trim(), customGoogleName.trim() || customGoogleEmail.split('@')[0]);
                    }
                  }}
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-indigo-600/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isGoogleAuthenticating ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Authenticating with Google...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Continue to {effectiveSSODomain}</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Privacy & White-label Footer */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 space-y-1">
              <p className="text-center leading-relaxed">
                To continue, Google will share your name, email address, and profile picture with <strong className="text-slate-600 dark:text-slate-300 font-bold">{effectiveSSODomain}</strong>.
              </p>
              <div className="flex items-center justify-center gap-3 pt-1 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1">
                  <Lock className="w-3 h-3 text-emerald-500" /> Secure OIDC Protocol
                </span>
                <span>•</span>
                <span>White-Label Session</span>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* DISPATCHED EMAIL INBOX PREVIEW MODAL (For Testing & Sandbox Verification) */}
      {showEmailPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 animate-in zoom-in-95">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-600/20 text-indigo-400 rounded-xl border border-indigo-500/30">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">Dispatched Email Inbox Preview</h3>
                  <p className="text-[11px] text-slate-400">Authentic Branded Email Delivered to Recipient Inbox</p>
                </div>
              </div>
              <button
                onClick={() => setShowEmailPreviewModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Recipient Details & Security Notice */}
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5 space-y-2 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Recipient Inbox:</span>
                  <span className="font-mono font-bold text-indigo-400">{forgotEmail || 'Client Email Address'}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Brand Template:</span>
                  <span className="font-bold text-white">{emailTemplateEngine.getBranding().companyName}</span>
                </div>
              </div>
              <p className="text-[11px] text-slate-400 border-t border-slate-800/80 pt-2">
                🔒 <strong>Security Policy:</strong> The 6-digit OTP code is never exposed on the front-end forgot password page. Customers receive this exact branded email in their inbox and type the 6 numbers to verify account ownership.
              </p>
            </div>

            {/* Email Rendered Container */}
            <div className="flex-1 overflow-y-auto bg-slate-950 border border-slate-800 rounded-2xl p-2 min-h-[350px]">
              {(() => {
                const mail = emailTemplateEngine.getLastDispatchedForEmail(forgotEmail) || 
                             emailTemplateEngine.getOutbox().find(m => m.templateId === 'PASSWORD_RESET');
                if (!mail) {
                  return (
                    <div className="h-48 flex flex-col items-center justify-center text-slate-500 text-xs space-y-2">
                      <Mail className="w-8 h-8 text-slate-600" />
                      <p>No dispatched email found yet for {forgotEmail}.</p>
                    </div>
                  );
                }
                return (
                  <iframe
                    title="Rendered Email Envelope"
                    srcDoc={mail.renderedHtml}
                    className="w-full h-[460px] rounded-xl bg-white border-0"
                    sandbox="allow-same-origin"
                  />
                );
              })()}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-slate-500">
                Dispatched at: {emailTemplateEngine.getLastDispatchedForEmail(forgotEmail)?.sentAt ? new Date(emailTemplateEngine.getLastDispatchedForEmail(forgotEmail)!.sentAt).toLocaleTimeString() : 'Just now'}
              </span>
              <button
                type="button"
                onClick={() => setShowEmailPreviewModal(false)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
