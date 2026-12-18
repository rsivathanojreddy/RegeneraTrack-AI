import { createContext, useContext, useState, useEffect } from "react";
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  sendPasswordResetEmail,
  updateProfile,
  sendEmailVerification,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import { auth, signInWithGooglePopup, db } from "../services/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { isNativePlatform } from "../utils/mobileBridge";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initialize Auth State Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          // Force token refresh to ensure custom claims are up to date
          const idTokenResult = await firebaseUser.getIdTokenResult(true);
          
          // Custom claims take precedence for security
          const isAdminClaim = !!idTokenResult.claims.admin;
          
          // Fetch additional user profile data from Firestore
          const userDocRef = doc(db, "users", firebaseUser.uid);
          const userDocSnap = await getDoc(userDocRef);
          
          let firestoreRole = "doctor"; // Default role
          if (userDocSnap.exists()) {
            firestoreRole = userDocSnap.data().role || "doctor";
          } else {
            // Create a default doc if missing (e.g. Google Sign-In edge cases or phone auth)
            await setDoc(userDocRef, {
              uid: firebaseUser.uid,
              email: firebaseUser.email || "",
              phoneNumber: firebaseUser.phoneNumber || "",
              displayName: firebaseUser.displayName || firebaseUser.email || firebaseUser.phoneNumber || "",
              role: "doctor",
              emailVerified: firebaseUser.emailVerified,
              providers: firebaseUser.providerData.map(p => p.providerId),
              createdAt: new Date().toISOString(),
              lastLoginAt: new Date().toISOString(),
              status: "active"
            });
          }

          const userDocData = userDocSnap.exists() ? userDocSnap.data() : {};
          let localExtras = {};
          try {
            localExtras = JSON.parse(localStorage.getItem(`profile_extras_${firebaseUser.uid}`) || "{}");
          } catch {
            localExtras = {};
          }

          // Strict role assignment: frontend cannot escalate to admin without the backend claim
          let assignedRole = firestoreRole;
          if (firestoreRole === "admin" && !isAdminClaim) {
            console.warn("Security Alert: Firestore profile claims admin, but token lacks admin claim. Downgrading to doctor.");
            assignedRole = "doctor";
          } else if (isAdminClaim) {
            assignedRole = "admin";
          }

          setUser({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            phoneNumber: firebaseUser.phoneNumber,
            displayName: localExtras.displayName || userDocData.displayName || firebaseUser.displayName || firebaseUser.email || firebaseUser.phoneNumber,
            photoURL: localExtras.photoURL || userDocData.photoURL || firebaseUser.photoURL || "",
            role: assignedRole,
            emailVerified: firebaseUser.emailVerified,
            providers: firebaseUser.providerData?.map((p) => p.providerId) || [],
            createdAt: firebaseUser.metadata?.creationTime || userDocData.createdAt || "",
            lastLoginAt: firebaseUser.metadata?.lastSignInTime || userDocData.lastLoginAt || "",
            specialty: localExtras.specialty ?? userDocData.specialty ?? "Periodontology & Implantology",
            institution: localExtras.institution ?? userDocData.institution ?? "Demo Dental Institute",
            licenseNumber: localExtras.licenseNumber ?? userDocData.licenseNumber ?? "",
            phone: localExtras.phone ?? userDocData.phone ?? firebaseUser.phoneNumber ?? "",
            bio: localExtras.bio ?? userDocData.bio ?? "",
            defaultProtocol: localExtras.defaultProtocol ?? userDocData.defaultProtocol ?? "EMD + Xenograft (MIMS)",
            notificationsEnabled: localExtras.notificationsEnabled ?? userDocData.notificationsEnabled ?? true,
          });
        } catch (error) {
          console.error("Failed to fetch user profile/claims:", error);
          let localExtras = {};
          try {
            localExtras = JSON.parse(localStorage.getItem(`profile_extras_${firebaseUser.uid}`) || "{}");
          } catch {
            localExtras = {};
          }
          // Still log them in with least-privilege role
          setUser({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            phoneNumber: firebaseUser.phoneNumber,
            displayName: localExtras.displayName || firebaseUser.displayName || firebaseUser.email,
            photoURL: localExtras.photoURL || firebaseUser.photoURL || "",
            role: "doctor",
            emailVerified: firebaseUser.emailVerified,
            providers: firebaseUser.providerData?.map((p) => p.providerId) || [],
            createdAt: firebaseUser.metadata?.creationTime || "",
            lastLoginAt: firebaseUser.metadata?.lastSignInTime || "",
            specialty: localExtras.specialty || "Periodontology & Implantology",
            institution: localExtras.institution || "Demo Dental Institute",
            licenseNumber: localExtras.licenseNumber || "",
            phone: localExtras.phone || firebaseUser.phoneNumber || "",
            bio: localExtras.bio || "",
            defaultProtocol: localExtras.defaultProtocol || "EMD + Xenograft (MIMS)",
            notificationsEnabled: localExtras.notificationsEnabled ?? true,
          });
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const login = async (email, password) => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
      return { success: true };
    } catch (err) {
      console.error("Login Error:", err);
      let msg = "Invalid email or password.";
      if (err.code === 'auth/user-not-found') msg = "No user found with this email.";
      if (err.code === 'auth/wrong-password') msg = "Incorrect password.";
      if (err.code === 'auth/invalid-credential') msg = "Invalid login credentials.";
      if (err.code === 'auth/too-many-requests') msg = "Too many attempts. Please try again later.";
      if (err.code === 'auth/network-request-failed') msg = "Network error reaching Firebase Auth. Check your internet connection.";
      return { success: false, error: msg };
    }
  };

  const register = async (email, password, fullName, requestedRole = "doctor") => {
    try {
      const safeRole = requestedRole === "admin" ? "doctor" : requestedRole;
      const cleanEmail = email.trim();
      const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      const createdUser = userCredential.user;

      if (fullName?.trim()) {
        await updateProfile(createdUser, { displayName: fullName.trim() });
      }

      // Send verification email with continue URL fallback if domain isn't whitelisted or running natively
      if (isNativePlatform()) {
        await sendEmailVerification(createdUser);
      } else {
        const continueUrl = `${window.location.origin}${import.meta.env.BASE_URL || "/"}login`;
        try {
          await sendEmailVerification(createdUser, { url: continueUrl, handleCodeInApp: false });
        } catch (verErr) {
          if (
            verErr?.code === "auth/unauthorized-continue-uri" ||
            verErr?.code === "auth/invalid-continue-uri"
          ) {
            await sendEmailVerification(createdUser);
          } else {
            throw verErr;
          }
        }
      }

      // Best-effort Firestore profile write (never block verification email flow on rule/network warning)
      try {
        await setDoc(doc(db, "users", createdUser.uid), {
          uid: createdUser.uid,
          email: createdUser.email,
          displayName: fullName?.trim() || createdUser.email,
          role: safeRole,
          emailVerified: false,
          providers: ["password"],
          createdAt: new Date().toISOString(),
          lastLoginAt: new Date().toISOString(),
          status: "active",
        });
      } catch (profileErr) {
        console.warn("User profile sync notice:", profileErr);
      }

      // Sign out so RequireVerified / Login verification prompt enforces email click
      await signOut(auth);

      return {
        success: true,
        message: `Verification email sent to ${createdUser.email}. Check Inbox and Spam/Junk folders.`,
      };
    } catch (err) {
      console.error("Register Error:", err);
      let msg = "Registration failed.";
      if (err.code === "auth/email-already-in-use")
        msg = "This email is already registered. Sign in or click Resend Verification if unverified.";
      if (err.code === "auth/weak-password") msg = "Password is too weak (min 6 characters).";
      if (err.code === "auth/invalid-email") msg = "Invalid email format.";
      if (err.code === "auth/too-many-requests")
        msg = "Too many attempts right now. Please wait a minute before trying again.";
      if (err.code === "auth/network-request-failed")
        msg = "Network error reaching Firebase Auth. Check your internet connection.";
      return { success: false, error: msg };
    }
  };

  const loginWithGoogle = async () => {
    try {
      const gResult = await signInWithGooglePopup();
      if (gResult?.success && gResult?.user) {
        const { uid, email, displayName, photoURL, providerData } = gResult.user;
        const userDocRef = doc(db, "users", uid);
        const userDocSnap = await getDoc(userDocRef);
        
        if (!userDocSnap.exists()) {
          await setDoc(userDocRef, {
            uid: uid,
            email: email,
            displayName: displayName || email,
            photoURL: photoURL,
            role: "doctor",
            emailVerified: true, // Google emails are implicitly verified
            providers: providerData.map(p => p.providerId),
            createdAt: new Date().toISOString(),
            lastLoginAt: new Date().toISOString(),
            status: "active"
          });
        } else {
          // Update last login
          await setDoc(userDocRef, { lastLoginAt: new Date().toISOString() }, { merge: true });
        }
        return { success: true };
      }
      if (gResult?.code === "auth/popup-blocked") {
        return { success: false, error: "Sign-in popup was blocked. Please allow popups or sign in with Email/Password." };
      }
      if (gResult?.code === "auth/unauthorized-domain") {
        return { success: false, error: "Google OAuth domain is not authorized for this origin. Use Email/Password login on mobile builds or add this domain in Firebase Console." };
      }
      if (gResult?.code === "auth/popup-closed-by-user") {
        return { success: false, error: "Google sign-in popup was closed." };
      }
      return { success: false, error: gResult?.error || "Google sign-in was cancelled or failed." };
    } catch (err) {
      console.error("Google Login Error:", err);
      let msg = "Failed to authenticate with Google.";
      if (err.code === 'auth/popup-closed-by-user') msg = "Google sign-in popup was closed.";
      if (err.code === 'auth/account-exists-with-different-credential') msg = "An account already exists with the same email address but different sign-in credentials.";
      return { success: false, error: msg };
    }
  };

  // --- Phone Authentication Methods ---

  const setupRecaptcha = (containerId) => {
    if (!window.recaptchaVerifier) {
      window.recaptchaVerifier = new RecaptchaVerifier(auth, containerId, {
        size: 'invisible',
        callback: (response) => {
          // reCAPTCHA solved
        },
        'expired-callback': () => {
          // Response expired. Ask user to solve reCAPTCHA again.
        }
      });
    }
    return window.recaptchaVerifier;
  };

  const sendPhoneOtp = async (phoneNumber, appVerifier) => {
    try {
      const confirmationResult = await signInWithPhoneNumber(auth, phoneNumber, appVerifier);
      return { success: true, confirmationResult };
    } catch (err) {
      console.error("Send OTP Error:", err);
      let msg = "Failed to send SMS code.";
      if (err.code === 'auth/invalid-phone-number') msg = "Invalid phone number format.";
      if (err.code === 'auth/too-many-requests') msg = "Too many requests. Please wait before trying again.";
      return { success: false, error: msg };
    }
  };

  const verifyPhoneOtp = async (confirmationResult, otpCode) => {
    try {
      const result = await confirmationResult.confirm(otpCode);
      const user = result.user;
      
      const userDocRef = doc(db, "users", user.uid);
      const userDocSnap = await getDoc(userDocRef);
      if (!userDocSnap.exists()) {
        await setDoc(userDocRef, {
          uid: user.uid,
          phoneNumber: user.phoneNumber,
          displayName: user.phoneNumber,
          role: "doctor",
          emailVerified: false, // phone auth bypasses email verification UI, but track it
          providers: ["phone"],
          createdAt: new Date().toISOString(),
          lastLoginAt: new Date().toISOString(),
          status: "active"
        });
      } else {
        await setDoc(userDocRef, { lastLoginAt: new Date().toISOString() }, { merge: true });
      }

      return { success: true };
    } catch (err) {
      console.error("Verify OTP Error:", err);
      let msg = "Invalid SMS code.";
      if (err.code === 'auth/code-expired') msg = "SMS code has expired. Please request a new one.";
      return { success: false, error: msg };
    }
  };

  const sendVerificationWithFallback = async (firebaseUser) => {
    if (isNativePlatform()) {
      await sendEmailVerification(firebaseUser);
      return;
    }
    const continueUrl = `${window.location.origin}${import.meta.env.BASE_URL || "/"}login`;
    try {
      await sendEmailVerification(firebaseUser, { url: continueUrl, handleCodeInApp: false });
    } catch (verErr) {
      if (
        verErr?.code === "auth/unauthorized-continue-uri" ||
        verErr?.code === "auth/invalid-continue-uri"
      ) {
        await sendEmailVerification(firebaseUser);
      } else {
        throw verErr;
      }
    }
  };

  const resendEmailVerification = async (optionalEmail = "", optionalPassword = "") => {
    try {
      if (auth.currentUser) {
        await auth.currentUser.reload();
        if (auth.currentUser.emailVerified) {
          setUser((prev) => (prev ? { ...prev, emailVerified: true } : prev));
          return { success: true, alreadyVerified: true, message: "Your email is already verified." };
        }
        await sendVerificationWithFallback(auth.currentUser);
        return {
          success: true,
          message: `Verification email re-sent to ${auth.currentUser.email}. Check Inbox and Spam/Junk.`,
        };
      }

      if (optionalEmail?.trim() && optionalPassword) {
        const cred = await signInWithEmailAndPassword(auth, optionalEmail.trim(), optionalPassword);
        if (cred.user.emailVerified) {
          return { success: true, alreadyVerified: true, message: "Email is already verified. Signing you in." };
        }
        await sendVerificationWithFallback(cred.user);
        await signOut(auth);
        return {
          success: true,
          message: `Verification email sent to ${cred.user.email}. Check Inbox and Spam/Junk folders.`,
        };
      }

      return {
        success: false,
        error: "Enter your registered email & password or sign in to resend the verification email.",
      };
    } catch (err) {
      console.error("Resend Verification Error:", err);
      let msg = err.message || "Could not resend verification email.";
      if (err.code === "auth/too-many-requests") {
        msg = "Verification email was just sent recently. Wait a minute and check your Spam folder.";
      } else if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password") {
        msg = "Incorrect email or password for resending verification.";
      }
      return { success: false, error: msg };
    }
  };

  const refreshVerificationStatus = async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const verified = !!auth.currentUser.emailVerified;
    setUser((prev) => (prev ? { ...prev, emailVerified: verified } : prev));
    return verified;
  };

  const resetPassword = async (email) => {
    const cleanEmail = (email || "").trim();
    if (!cleanEmail) {
      return { success: false, error: "Please enter your institutional work email address." };
    }
    try {
      if (isNativePlatform()) {
        await sendPasswordResetEmail(auth, cleanEmail);
      } else {
        const continueUrl = `${window.location.origin}${import.meta.env.BASE_URL || "/"}login`;
        try {
          await sendPasswordResetEmail(auth, cleanEmail, { url: continueUrl, handleCodeInApp: false });
        } catch (cfgErr) {
          if (
            cfgErr?.code === "auth/unauthorized-continue-uri" ||
            cfgErr?.code === "auth/invalid-continue-uri"
          ) {
            await sendPasswordResetEmail(auth, cleanEmail);
          } else {
            throw cfgErr;
          }
        }
      }
      return {
        success: true,
        message: `Password reset link sent to ${cleanEmail}. Check your Inbox and Spam/Junk folders.`,
      };
    } catch (err) {
      console.error("Password Reset Error:", err);
      let msg = "Failed to send password reset email.";
      if (err.code === "auth/invalid-email") msg = "Please enter a valid email address.";
      else if (err.code === "auth/user-not-found")
        msg = "No registered account found for this email address.";
      else if (err.code === "auth/too-many-requests")
        msg = "Too many reset requests. Please wait a few minutes and try again.";
      else if (err.code === "auth/network-request-failed")
        msg = "Network error reaching Firebase Auth. Check your connection.";
      return { success: false, error: msg };
    }
  };

  const updateUserProfile = async (updates) => {
    if (!auth.currentUser) {
      return { success: false, error: "You must be signed in to update your profile." };
    }
    try {
      const uid = auth.currentUser.uid;
      const profileAuthPayload = {};
      if (typeof updates.displayName === "string" && updates.displayName.trim()) {
        profileAuthPayload.displayName = updates.displayName.trim();
      }
      if (typeof updates.photoURL === "string" && !updates.photoURL.startsWith("data:")) {
        profileAuthPayload.photoURL = updates.photoURL;
      }
      if (Object.keys(profileAuthPayload).length > 0) {
        await updateProfile(auth.currentUser, profileAuthPayload);
      }

      const prevLocal = (() => {
        try {
          return JSON.parse(localStorage.getItem(`profile_extras_${uid}`) || "{}");
        } catch {
          return {};
        }
      })();
      const mergedExtras = {
        ...prevLocal,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(`profile_extras_${uid}`, JSON.stringify(mergedExtras));

      try {
        await setDoc(doc(db, "users", uid), mergedExtras, { merge: true });
      } catch (fsErr) {
        console.warn("Firestore profile merge notice:", fsErr);
      }

      setUser((prev) => (prev ? { ...prev, ...updates } : prev));
      return { success: true, message: "Profile details updated successfully." };
    } catch (err) {
      console.error("Update Profile Error:", err);
      return { success: false, error: err.message || "Failed to update profile." };
    }
  };

  const changePassword = async (currentPassword, newPassword) => {
    if (!auth.currentUser || !auth.currentUser.email) {
      return { success: false, error: "Password updates require an email-authenticated session." };
    }
    try {
      const cred = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
      await reauthenticateWithCredential(auth.currentUser, cred);
      await updatePassword(auth.currentUser, newPassword);
      return { success: true, message: "Your password has been updated successfully." };
    } catch (err) {
      console.error("Change Password Error:", err);
      let msg = "Could not update password.";
      if (err.code === "auth/wrong-password" || err.code === "auth/invalid-credential") {
        msg = "Current password is incorrect.";
      } else if (err.code === "auth/weak-password") {
        msg = "New password must be at least 6 characters.";
      } else if (err.code === "auth/requires-recent-login") {
        msg = "Please sign out and sign back in before changing your password.";
      } else if (err.code === "auth/operation-not-allowed") {
        msg = "This account uses SSO without a local password. Use Password Reset to set one.";
      }
      return { success: false, error: msg };
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error("Logout Error:", err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        loginWithGoogle,
        register,
        logout,
        resetPassword,
        setupRecaptcha,
        sendPhoneOtp,
        verifyPhoneOtp,
        resendEmailVerification,
        refreshVerificationStatus,
        updateUserProfile,
        changePassword,
        isAuthenticated: !!user,
        isEmailVerified: !!(user?.emailVerified || user?.phoneNumber), // Phone users bypass email verif
        role: user?.role || "doctor",
      }}
    >
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};
