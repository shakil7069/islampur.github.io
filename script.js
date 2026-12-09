
 // =================================
 // 1. FIREBASE CONFIGURATION
 // =================================

const firebaseConfig = {
  apiKey: "AIzaSyBhlOde5sNC3X6CXVpA3XzbRywp2oL5vl4",
  authDomain: "islampur-school-management.firebaseapp.com",
  projectId: "islampur-school-management",
  storageBucket: "islampur-school-management.firebasestorage.app",
  messagingSenderId: "333169724117",
  appId: "1:333169724117:web:38de197622db607040f05c",
  measurementId: "G-CYFVXT35ZF"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
