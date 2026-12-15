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
  signInWithPhoneNumber
} from "firebase/auth";
import { auth, signInWithGooglePopup, db } from "../services/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";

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
            displayName: firebaseUser.displayName || firebaseUser.email || firebaseUser.phoneNumber,
            photoURL: firebaseUser.photoURL,
            role: assignedRole,
            emailVerified: firebaseUser.emailVerified
          });
        } catch (error) {
          console.error("Failed to fetch user profile/claims:", error);
          // Still log them in with least-privilege role
          setUser({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName || firebaseUser.email,
            role: "doctor",
            emailVerified: firebaseUser.emailVerified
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
      // Prevent frontend admin registration attempt
      const safeRole = requestedRole === "admin" ? "doctor" : requestedRole;

      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      
      // Update profile name
      await updateProfile(user, { displayName: fullName });

      // Send Verification Email
      await sendEmailVerification(user);

      // Save additional user info in Firestore
      await setDoc(doc(db, "users", user.uid), {
        uid: user.uid,
        email: user.email,
        displayName: fullName,
        role: safeRole,
        emailVerified: false,
        providers: ["password"],
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
        status: "active"
      });

      // Sign out to enforce verification gate
      await signOut(auth);

      return { success: true };
    } catch (err) {
      console.error("Register Error:", err);
      let msg = "Registration failed.";
      if (err.code === 'auth/email-already-in-use') msg = "Email is already in use.";
      if (err.code === 'auth/weak-password') msg = "Password is too weak (min 6 characters).";
      if (err.code === 'auth/invalid-email') msg = "Invalid email format.";
      if (err.code === 'auth/network-request-failed') msg = "Network error reaching Firebase Auth. Check your internet connection.";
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
        return { success: false, error: "Sign-in popup was blocked by your browser. Please allow popups for localhost and try again." };
      }
      if (gResult?.code === "auth/unauthorized-domain") {
        return { success: false, error: "Unauthorized domain for Google Sign-In. Please open the app via http://localhost:5173." };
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

  const resendEmailVerification = async () => {
    if (auth.currentUser) {
      try {
        await sendEmailVerification(auth.currentUser);
        return { success: true };
      } catch (err) {
        return { success: false, error: err.message };
      }
    }
    return { success: false, error: "No authenticated user." };
  };

  const resetPassword = async (email) => {
    try {
      await sendPasswordResetEmail(auth, email);
      return { success: true };
    } catch (err) {
      return { success: false, error: "Failed to send reset email. Ensure the email is correct." };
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
