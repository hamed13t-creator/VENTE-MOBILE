// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAYO6hBnbqM98ndPpj1MgGz_fuJWLrLQC0",
  authDomain: "vente-mobile-c45c7.firebaseapp.com",
  projectId: "vente-mobile-c45c7",
  storageBucket: "vente-mobile-c45c7.firebasestorage.app",
  messagingSenderId: "597617748432",
  appId: "1:597617748432:web:a18f365db2d3f4fb9771d5",
  measurementId: "G-SHK5HFYY7E"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
