import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
};

const hasFirebaseConfig =
  process.env.REACT_APP_DEMO_MODE !== "true" &&
  Object.values(firebaseConfig).every(
    (value) => typeof value === "string" && value.trim().length > 0
  );

export const auth = hasFirebaseConfig ? getAuth(initializeApp(firebaseConfig)) : null;

export const isDemoMode =
  process.env.REACT_APP_DEMO_MODE === "true" || process.env.NODE_ENV === "development" || !auth;
