import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';

const firebaseConfig = {
  projectId: "logiq-app-demo",
  appId: "1:1049033345898:web:6acc4274661761f8b23313",
  storageBucket: "logiq-app-demo.firebasestorage.app",
  apiKey: "AIzaSyBzpgtT0oCqmsZNzxHHPgMIxihny8Z6XFo",
  authDomain: "logiq-app-demo.firebaseapp.com",
  messagingSenderId: "1049033345898",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const signInWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    console.error("Google sign in error:", error);
    throw error;
  }
};
