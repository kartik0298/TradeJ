 // Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCty9xHBllZg9rCdPbYBUttZj-FlUd3cHY",
  authDomain: "kb-trade-journal.firebaseapp.com",
  projectId: "kb-trade-journal",
  storageBucket: "kb-trade-journal.firebasestorage.app",
  messagingSenderId: "935831560899",
  appId: "1:935831560899:web:397f21622b4bd0dd26f876",
  measurementId: "G-KPYCMB4RXT"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);