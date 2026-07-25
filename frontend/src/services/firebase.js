import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyAW-oLshA0mYPCMqBZG8mygr1hPVMf1cug",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "com-example-regeneratrac-ba698.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "com-example-regeneratrac-ba698",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "com-example-regeneratrac-ba698.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1083628498834",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:1083628498834:web:81e4428fcb77953f841b4b"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const signInWithGooglePopup = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    const idToken = await user.getIdToken();
    return {
      success: true,
      user: {
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
        uid: user.uid,
        idToken
      }
    };
  } catch (error) {
    console.error("Google Auth Error:", error);
    return {
      success: false,
      error: error.message || "Failed to sign in with Google"
    };
  }
};
