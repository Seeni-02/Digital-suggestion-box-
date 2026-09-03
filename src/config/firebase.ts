// Firebase Configuration
// Connects app to Firebase for email authentication

import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

// Firebase project configuration
const firebaseConfig = {
  apiKey: "AIzaSyC3MCKF916v3DHxR2-F0fyWPe0PQrRMgVE",
  authDomain: "digital-sugesstion-box.firebaseapp.com",
  projectId: "digital-sugesstion-box",
  storageBucket: "digital-sugesstion-box.firebasestorage.app",
  messagingSenderId: "805603919344",
  appId: "1:805603919344:web:47e1c3ce4db4e3ddde4935"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Authentication instance
export const auth = getAuth(app);

export default app;
