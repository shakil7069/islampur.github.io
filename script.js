
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

// FIREBASE CONFIG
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

// INITIALIZE
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// LOGIN
window.adminLogin = async function () {
  const email = document.getElementById("email")?.value;
  const password = document.getElementById("password")?.value;

  if (!email || !password) {
    alert("ইমেইল ও পাসওয়ার্ড লিখুন");
    return;
  }

  try {
    await signInWithEmailAndPassword(auth, email, password);
    alert("লগইন সফল হয়েছে");
    location.reload();
  } catch (error) {
    alert("লগইন ব্যর্থ: " + error.message);
  }
};

// LOGOUT
window.adminLogout = async function () {
  await signOut(auth);
  location.reload();
};

// LOGIN STATUS
onAuthStateChanged(auth, user => {
  const login = document.getElementById("loginSection");
  const dashboard = document.getElementById("dashboardSection");

  if (login) login.style.display = user ? "none" : "block";
  if (dashboard) dashboard.style.display = user ? "block" : "none";

  if (user) {
    loadStudents();
    loadTeachers();
    loadNotices();
  }
});

// ADD STUDENT
window.addStudent = async function () {
  if (!auth.currentUser) return alert("আগে লগইন করুন");

  const name = document.getElementById("studentName")?.value;
  const roll = document.getElementById("studentRoll")?.value;
  const className = document.getElementById("studentClass")?.value;

  if (!name || !roll || !className) {
    return alert("শিক্ষার্থীর সব তথ্য পূরণ করুন");
  }

  try {
    await addDoc(collection(db, "students"), {
      name, roll, className,
      createdAt: serverTimestamp()
    });

    alert("শিক্ষার্থী যোগ হয়েছে");
    loadStudents();
  } catch (error) {
    alert("সমস্যা: " + error.message);
  }
};

// LOAD STUDENTS
async function loadStudents() {
  const list = document.getElementById("studentList");
  if (!list) return;

  try {
    const snapshot = await getDocs(collection(db, "students"));
    list.innerHTML = "";

    snapshot.forEach(doc => {
      const s = doc.data();
      const item = document.createElement("p");
      item.textContent = `${s.name} | রোল: ${s.roll} | শ্রেণি: ${s.className}`;
      list.appendChild(item);
    });
  } catch (error) {
    console.error(error);
  }
}

// ADD TEACHER
window.addTeacher = async function () {
  if (!auth.currentUser) return alert("আগে লগইন করুন");

  const name = document.getElementById("teacherName")?.value;
  const subject = document.getElementById("teacherSubject")?.value;
  const phone = document.getElementById("teacherPhone")?.value;

  if (!name || !subject || !phone) {
    return alert("শিক্ষকের সব তথ্য পূরণ করুন");
  }

  try {
    await addDoc(collection(db, "teachers"), {
      name, subject, phone,
      createdAt: serverTimestamp()
    });

    alert("শিক্ষক যোগ হয়েছে");
    loadTeachers();
  } catch (error) {
    alert("সমস্যা: " + error.message);
  }
};

// LOAD TEACHERS
async function loadTeachers() {
  const list = document.getElementById("teacherList");
  if (!list) return;

  try {
    const snapshot = await getDocs(collection(db, "teachers"));
    list.innerHTML = "";

    snapshot.forEach(doc => {
      const t = doc.data();
      const item = document.createElement("p");
      item.textContent = `${t.name} | বিষয়: ${t.subject} | মোবাইল: ${t.phone}`;
      list.appendChild(item);
    });
  } catch (error) {
    console.error(error);
  }
}

// ADD NOTICE
window.addNotice = async function () {
  if (!auth.currentUser) return alert("আগে লগইন করুন");

  const title = document.getElementById("noticeTitle")?.value;
  const message = document.getElementById("noticeMessage")?.value;

  if (!title || !message) {
    return alert("নোটিশের তথ্য লিখুন");
  }

  try {
    await addDoc(collection(db, "notices"), {
      title, message,
      createdAt: serverTimestamp()
    });

    alert("নোটিশ প্রকাশ হয়েছে");
    loadNotices();
  } catch (error) {
    alert("সমস্যা: " + error.message);
  }
};

// LOAD NOTICES
async function loadNotices() {
  const list = document.getElementById("noticeList");
  if (!list) return;

  try {
    const snapshot = await getDocs(collection(db, "notices"));
    list.innerHTML = "";

    snapshot.forEach(doc => {
      const n = doc.data();
      const item = document.createElement("div");
      const heading = document.createElement("h4");
      const paragraph = document.createElement("p");

      heading.textContent = n.title;
      paragraph.textContent = n.message;
      item.append(heading, paragraph);
      list.appendChild(item);
    });
  } catch (error) {
    console.error(error);
  }
}
