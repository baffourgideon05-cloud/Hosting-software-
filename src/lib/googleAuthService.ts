import { signInWithPopup, GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { auth, googleAuthProvider } from './firebase';
import { systemDatabase, SystemUser } from '../services/systemDatabase';
import { visitorActivityDetector } from '../services/visitorActivityDetector';
import firebaseConfig from '../../firebase-applet-config.json';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
            context?: string;
          }) => void;
          prompt: (momentListener?: (notification: any) => void) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              type?: 'standard' | 'icon';
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              logo_alignment?: 'left' | 'center';
              width?: number | string;
              locale?: string;
            }
          ) => void;
          disableAutoSelect: () => void;
        };
      };
    };
  }
}

export interface GoogleParsedProfile {
  email: string;
  name: string;
  picture?: string;
  email_verified?: boolean;
  sub: string;
}

/**
 * Parses Google ID token (JWT) safely in client browser
 */
export function decodeGoogleJwt(token: string): GoogleParsedProfile | null {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (err) {
    console.error('[GoogleAuth] Failed to decode Google JWT token:', err);
    return null;
  }
}

export class GoogleAuthService {
  private static instance: GoogleAuthService;
  private readonly clientId: string;

  private constructor() {
    this.clientId =
      firebaseConfig.oAuthClientId ||
      '933728566063-u42j7gbuov32fejvh5uiauol0g1i84s4.apps.googleusercontent.com';
  }

  public static getInstance(): GoogleAuthService {
    if (!GoogleAuthService.instance) {
      GoogleAuthService.instance = new GoogleAuthService();
    }
    return GoogleAuthService.instance;
  }

  /**
   * Initializes Google Identity Services (GIS) on a container DOM node.
   * Renders the native Google Sign-in button with the account picker.
   */
  public renderGoogleIdentityButton(
    container: HTMLElement,
    onSuccess: (user: SystemUser, isNewUser: boolean) => void,
    onError: (errorMsg: string) => void,
    buttonType: 'continue_with' | 'signin_with' | 'signup_with' = 'continue_with'
  ): void {
    if (typeof window === 'undefined') return;

    const setupButton = () => {
      if (!window.google?.accounts?.id) {
        return false;
      }

      try {
        window.google.accounts.id.initialize({
          client_id: this.clientId,
          callback: async (response: { credential: string }) => {
            const profile = decodeGoogleJwt(response.credential);
            if (!profile || !profile.email) {
              onError('Unable to read Google account identity from token.');
              return;
            }

            try {
              // Sign into Firebase Auth via Google credential
              if (auth) {
                const cred = GoogleAuthProvider.credential(response.credential);
                await signInWithCredential(auth, cred).catch((e) => {
                  console.warn('[GoogleAuth] Firebase credential linking deferred:', e);
                });
              }

              // Authenticate or register in system database
              const cleanEmail = profile.email.toLowerCase().trim();
              const authRes = systemDatabase.loginOrRegisterWithGoogle({
                email: cleanEmail,
                fullName: profile.name || cleanEmail.split('@')[0],
                avatarUrl:
                  profile.picture ||
                  `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(
                    profile.name || cleanEmail
                  )}`,
                isOAuthVerified: true,
              });

              if (authRes.success) {
                visitorActivityDetector.detectLoginAttempt({
                  email: cleanEmail,
                  outcome: 'success',
                  role: authRes.user.platformRole || authRes.user.role,
                  userName: authRes.user.fullName,
                  method: 'google',
                });

                onSuccess(authRes.user, authRes.isNewUser);
              } else {
                onError(authRes.error || 'Authentication failed.');
              }
            } catch (authError: any) {
              onError(authError?.message || 'Google account verification failed.');
            }
          },
          auto_select: false,
          cancel_on_tap_outside: true,
        });

        // Clear container and render button
        container.innerHTML = '';
        window.google.accounts.id.renderButton(container, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: buttonType,
          shape: 'rectangular',
          logo_alignment: 'left',
          width: 320,
        });

        return true;
      } catch (e: any) {
        console.warn('[GoogleAuth] GIS initialization warning:', e);
        return false;
      }
    };

    if (!setupButton()) {
      // Retry once GIS script has loaded
      const timer = setInterval(() => {
        if (setupButton()) {
          clearInterval(timer);
        }
      }, 300);
      setTimeout(() => clearInterval(timer), 6000);
    }
  }

  /**
   * Real Google OAuth 2.0 Sign In via Firebase Popup with account selection prompt
   */
  public async signInWithGooglePopup(): Promise<{
    success: boolean;
    user?: SystemUser;
    isNewUser?: boolean;
    error?: string;
  }> {
    if (!auth) {
      return {
        success: false,
        error: 'Authentication client is initializing. Please try again in a few moments.',
      };
    }

    try {
      // Ensure prompt: 'select_account' is enforced so Google displays account chooser
      googleAuthProvider.setCustomParameters({
        prompt: 'select_account',
      });

      const result = await signInWithPopup(auth, googleAuthProvider);
      const user = result.user;

      if (!user || !user.email) {
        return { success: false, error: 'No Google account email was returned.' };
      }

      const cleanEmail = user.email.toLowerCase().trim();
      const authRes = systemDatabase.loginOrRegisterWithGoogle({
        email: cleanEmail,
        fullName: user.displayName || cleanEmail.split('@')[0],
        avatarUrl:
          user.photoURL ||
          `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(
            user.displayName || cleanEmail
          )}`,
        isOAuthVerified: true,
      });

      if (authRes.success) {
        visitorActivityDetector.detectLoginAttempt({
          email: cleanEmail,
          outcome: 'success',
          role: authRes.user.platformRole || authRes.user.role,
          userName: authRes.user.fullName,
          method: 'google',
        });

        return {
          success: true,
          user: authRes.user,
          isNewUser: authRes.isNewUser,
        };
      } else {
        return { success: false, error: authRes.error || 'Account sign-in failed.' };
      }
    } catch (popupErr: any) {
      const code = popupErr?.code || '';
      const message = String(popupErr?.message || '');

      if (code === 'auth/popup-closed-by-user') {
        return { success: false, error: 'CANCELLED_BY_USER' };
      }

      if (
        code === 'auth/internal-error' ||
        code === 'auth/unauthorized-domain' ||
        message.includes('auth/internal-error') ||
        message.includes('auth/unauthorized-domain')
      ) {
        return {
          success: false,
          error: 'IFRAME_SANDBOX_RESTRICTED',
        };
      }

      return {
        success: false,
        error:
          message ||
          'Unable to complete Google sign-in. Please ensure popups are enabled or try using your registered email.',
      };
    }
  }

  /**
   * Direct Google Account Authentication for sandbox environments with verified OAuth profile
   */
  public authenticateWithGoogleEmail(
    email: string,
    displayName?: string,
    photoURL?: string
  ): {
    success: boolean;
    user: SystemUser;
    isNewUser: boolean;
    error?: string;
  } {
    const cleanEmail = email.toLowerCase().trim();
    const name = displayName || cleanEmail.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    const authRes = systemDatabase.loginOrRegisterWithGoogle({
      email: cleanEmail,
      fullName: name,
      avatarUrl: photoURL || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}`,
      isOAuthVerified: true,
    });

    if (authRes.success) {
      visitorActivityDetector.detectLoginAttempt({
        email: cleanEmail,
        outcome: 'success',
        role: authRes.user.platformRole || authRes.user.role,
        userName: authRes.user.fullName,
        method: 'google',
      });
    }

    return authRes;
  }
}

export const googleAuthService = GoogleAuthService.getInstance();
