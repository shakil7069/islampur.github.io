
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

// =================================
// FIREBASE CONFIGURATION
// =================================

// Firebase Console থেকে নিজের সম্পূর্ণ Configuration বসাবেন।

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID",
  measurementId: "YOUR_MEASUREMENT_ID"
};

// Firebase চালু
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// =================================
// HELPER FUNCTIONS
// =================================

const $ = id => document.getElementById(id);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[c]);
}

function showMessage(message) {
  alert(message);
}

// =================================
// ADMIN LOGIN
// =================================

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();

  const email = $("adminEmail").value.trim();
  const password = $("adminPassword").value;

  $("loginMessage").textContent = "লগইন হচ্ছে...";

  try {
    await signInWithEmailAndPassword(auth, email, password);
    $("loginMessage").textContent = "";
  } catch (error) {
    $("loginMessage").textContent =
      "লগইন ব্যর্থ: " + error.message;
  }
});

// =================================
// AUTH STATUS
// =================================

onAuthStateChanged(auth, async user => {

  if (user) {
    $("loginBox").hidden = true;
    $("appContent").hidden = false;

    await loadStudents();
    await loadTeachers();
    await loadNotices();

  } else {
    $("loginBox").hidden = false;
    $("appContent").hidden = true;
  }

});

// =================================
// STUDENT MANAGEMENT
// =================================

$("studentForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!auth.currentUser) {
    return showMessage("প্রথমে লগইন করুন।");
  }

  const student = {
    name: $("studentName").value.trim(),
    roll: $("studentRoll").value.trim(),
    studentClass: $("studentClass").value,
    phone: $("studentPhone").value.trim(),
    createdAt: serverTimestamp()
  };

  try {
    await addDoc(collection(db, "students"), student);

    showMessage("শিক্ষার্থী সফলভাবে যোগ হয়েছে!");
    $("studentForm").reset();

    await loadStudents();

  } catch (error) {
    showMessage("শিক্ষার্থী যোগ হয়নি: " + error.message);
  }
});

async function loadStudents() {
  try {
    const q = query(
      collection(db, "students"),
      orderBy("createdAt", "desc")
    );

    const snapshot = await getDocs(q);

    let html = `
      <table>
        <tr>
          <th>নাম</th>
          <th>রোল</th>
          <th>শ্রেণি</th>
          <th>মোবাইল</th>
        </tr>
    `;

    snapshot.forEach(document => {
      const s = document.data();

      html += `
        <tr>
          <td>${escapeHTML(s.name)}</td>
          <td>${escapeHTML(s.roll)}</td>
          <td>${escapeHTML(s.studentClass)}</td>
          <td>${escapeHTML(s.phone)}</td>
        </tr>
      `;
    });

    html += "</table>";

    $("studentList").innerHTML = snapshot.empty
      ? "কোনো শিক্ষার্থী পাওয়া যায়নি।"
      : html;

    $("studentCount").textContent =
      snapshot.size.toLocaleString("bn-BD");

  } catch (error) {
    console.error("Student Error:", error);
    $("studentList").textContent =
      "শিক্ষার্থীর তথ্য লোড হয়নি: " + error.message;
  }
}

// =================================
// TEACHER MANAGEMENT
// =================================

$("teacherForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!auth.currentUser) {
    return showMessage("প্রথমে লগইন করুন।");
  }

  const teacher = {
    name: $("teacherName").value.trim(),
    subject: $("teacherSubject").value.trim(),
    phone: $("teacherPhone").value.trim(),
    createdAt: serverTimestamp()
  };

  try {
    await addDoc(collection(db, "teachers"), teacher);

    showMessage("শিক্ষক সফলভাবে যোগ হয়েছে!");
    $("teacherForm").reset();

    await loadTeachers();

  } catch (error) {
    showMessage("শিক্ষক যোগ হয়নি: " + error.message);
  }
});

async function loadTeachers() {
  try {
    const snapshot = await getDocs(
      query(
        collection(db, "teachers"),
        orderBy("createdAt", "desc")
      )
    );

    let html = `
      <table>
        <tr>
          <th>শিক্ষকের নাম</th>
          <th>বিষয়</th>
          <th>মোবাইল</th>
        </tr>
    `;

    snapshot.forEach(document => {
      const t = document.data();

      html += `
        <tr>
          <td>${escapeHTML(t.name)}</td>
          <td>${escapeHTML(t.subject)}</td>
          <td>${escapeHTML(t.phone)}</td>
        </tr>
      `;
    });

    html += "</table>";

    $("teacherList").innerHTML = snapshot.empty
      ? "কোনো শিক্ষক যোগ করা হয়নি।"
      : html;

    $("teacherCount").textContent =
      snapshot.size.toLocaleString("bn-BD");

  } catch (error) {
    console.error("Teacher Error:", error);
    $("teacherList").textContent =
      "শিক্ষকের তথ্য লোড হয়নি: " + error.message;
  }
}

// =================================
// NOTICE MANAGEMENT
// =================================

$("noticeForm").addEventListener("submit", async e => {
  e.preventDefault();

  if (!auth.currentUser) {
    return showMessage("প্রথমে লগইন করুন।");
  }

  const notice = {
    title: $("noticeTitle").value.trim(),
    content: $("noticeText").value.trim(),
    createdAt: serverTimestamp()
  };

  try {
    await addDoc(collection(db, "notices"), notice);

    showMessage("নোটিশ প্রকাশ হয়েছে!");
    $("noticeForm").reset();

    await loadNotices();

  } catch (error) {
    showMessage("নোটিশ প্রকাশ হয়নি: " + error.message);
  }
});

async function loadNotices() {
  try {
    const snapshot = await getDocs(
      query(
        collection(db, "notices"),
        orderBy("createdAt", "desc")
      )
    );

    const list = $("noticeList");
    list.innerHTML = "";

    snapshot.forEach(document => {
      const n = document.data();

      const item = document.createElement("div");
      item.className = "notice-item";

      const title = document.createElement("h3");
      title.textContent = n.title;

      const content = document.createElement("p");
      content.textContent = n.content;

      item.append(title, content);
      list.appendChild(item);
    });

    if (snapshot.empty) {
      list.textContent = "এখনো কোনো নোটিশ প্রকাশ হয়নি।";
    }

    $("noticeCount").textContent =
      snapshot.size.toLocaleString("bn-BD");

  } catch (error) {
    console.error("Notice Error:", error);
    $("noticeList").textContent =
      "নোটিশ লোড হয়নি: " + error.message;
  }
}

// =================================
// MOBILE MENU
// =================================

window.toggleMenu = function() {
  $("sidebar").classList.toggle("active");
};

document.querySelectorAll(".sidebar a").forEach(link => {
  link.addEventListener("click", () => {
    $("sidebar").classList.remove("active");
  });
});

// =================================
// ADMIN LOGOUT
// =================================

window.adminLogout = async function() {
  try {
    await signOut(auth);
    showMessage("লগআউট সফল হয়েছে।");
  } catch (error) {
    showMessage("লগআউট হয়নি: " + error.message);
  }
};

console.log("IslamPur School Management System Ready");
