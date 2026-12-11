
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

// Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyBhlOde5sNC3X6CXVpA3XzbRywp2oL5vl4",
  authDomain: "islampur-school-management.firebaseapp.com",
  databaseURL: "https://islampur-school-management-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "islampur-school-management",
  storageBucket: "islampur-school-management.firebasestorage.app",
  messagingSenderId: "333169724117",
  appId: "1:333169724117:web:38de197622db607040f05c",
  measurementId: "G-CYFVXT35ZF"
};

// Firebase Initialize
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// HTML Elements
const loginPage = document.getElementById("loginPage");
const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const loginMessage = document.getElementById("loginMessage");
const mainApp = document.getElementById("app");

// Login Button
loginBtn.addEventListener("click", async () => {

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  if (!email || !password) {
    loginMessage.textContent = "ইমেইল ও পাসওয়ার্ড লিখুন।";
    return;
  }

  loginBtn.disabled = true;
  loginBtn.textContent = "লগইন হচ্ছে...";
  loginMessage.textContent = "";

  try {
    await signInWithEmailAndPassword(auth, email, password);

    loginMessage.style.color = "green";
    loginMessage.textContent = "লগইন সফল হয়েছে!";

  } catch (error) {

    console.error("Firebase Login Error:", error);

    const errors = {
      "auth/invalid-email": "ইমেইল সঠিক নয়।",
      "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড ভুল।",
      "auth/user-not-found": "এই ইমেইলে অ্যাকাউন্ট নেই।",
      "auth/wrong-password": "পাসওয়ার্ড ভুল।",
      "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। পরে চেষ্টা করুন।",
      "auth/api-key-not-valid": "Firebase API Key সঠিক নয়।",
      "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
      "auth/operation-not-allowed": "Email/Password Login চালু নেই।"
    };

    loginMessage.style.color = "red";
    loginMessage.textContent =
      errors[error.code] || "সমস্যা হয়েছে: " + error.code;

  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = "লগইন করুন";
  }
});

// Check Login Status
onAuthStateChanged(auth, (user) => {

  if (user) {
    loginPage.style.display = "none";
    mainApp.style.display = "block";

    console.log("Admin logged in:", user.email);

  } else {
    loginPage.style.display = "flex";
    mainApp.style.display = "none";
  }

});

// Logout
logoutBtn.addEventListener("click", async () => {

  try {
    await signOut(auth);
    console.log("Logout successful");

  } catch (error) {
    alert("লগআউট সমস্যা: " + error.message);
  }

});

console.log("Firebase Authentication Ready");
