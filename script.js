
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

// ===================================
// 1. FIREBASE CONFIGURATION
// ===================================

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// ===================================
// 2. SECURITY AND LOGIN
// ===================================

const main = document.querySelector(".main");

const loginBox = document.createElement("div");

loginBox.id = "adminLogin";
loginBox.innerHTML = `
  <div style="
    max-width:400px;
    margin:50px auto;
    background:white;
    padding:25px;
    border-radius:12px;
    box-shadow:0 3px 15px #0002;
  ">
    <h2>🔐 অ্যাডমিন লগইন</h2>
    <p style="margin:12px 0">ইসলামপুর উচ্চ বিদ্যালয়</p>

    <form id="loginForm" style="display:grid;grid-template-columns:1fr">
      <input id="adminEmail" type="email"
        placeholder="অ্যাডমিন ইমেইল" required>

      <input id="adminPassword" type="password"
        placeholder="পাসওয়ার্ড" required>

      <button type="submit">লগইন করুন</button>
    </form>

    <p id="loginMessage"></p>
  </div>
`;

document.body.prepend(loginBox);
loginBox.style.display = "none";

const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("adminEmail").value;
  const password = document.getElementById("adminPassword").value;
  const message = document.getElementById("loginMessage");

  message.textContent = "লগইন হচ্ছে...";

  try {
    await signInWithEmailAndPassword(auth, email, password);
    message.textContent = "লগইন সফল হয়েছে!";
  } catch (error) {
    message.textContent = "লগইন হয়নি: " + error.message;
  }
});

// ===================================
// 3. HTML SECURITY
// ===================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

// ===================================
// 4. STUDENT MANAGEMENT
// ===================================

const studentForm = document.getElementById("studentForm");

studentForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!auth.currentUser) {
    alert("প্রথমে অ্যাডমিন লগইন করুন।");
    return;
  }

  const name = document.getElementById("studentName").value.trim();
  const roll = document.getElementById("studentRoll").value.trim();
  const studentClass = document.getElementById("studentClass").value;
  const phone = document.getElementById("studentPhone").value.trim();

  try {
    await addDoc(collection(db, "students"), {
      name,
      roll,
      studentClass,
      phone,
      createdAt: serverTimestamp()
    });

    alert("শিক্ষার্থীর তথ্য সংরক্ষণ হয়েছে!");
    studentForm.reset();
    loadStudents();

  } catch (error) {
    alert("তথ্য সংরক্ষণ হয়নি: " + error.message);
  }
});

async function loadStudents() {
  try {
    const result = await getDocs(
      query(collection(db, "students"), orderBy("createdAt", "desc"))
    );

    const list = document.getElementById("studentList");

    let html = `
      <table>
        <tr>
          <th>নাম</th>
          <th>রোল</th>
          <th>শ্রেণি</th>
          <th>মোবাইল</th>
        </tr>
    `;

    result.forEach(doc => {
      const s = doc.data();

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

    list.innerHTML = result.empty
      ? "এখনো কোনো শিক্ষার্থী যোগ করা হয়নি।"
      : html;

    document.getElementById("studentCount").textContent =
      result.size.toLocaleString("bn-BD");

  } catch (error) {
    console.error("Student loading error:", error);
  }
}

// ===================================
// 5. NOTICE MANAGEMENT
// ===================================

const noticeForm = document.getElementById("noticeForm");

noticeForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!auth.currentUser) {
    alert("প্রথমে অ্যাডমিন লগইন করুন।");
    return;
  }

  const title = document.getElementById("noticeTitle").value.trim();
  const content = document.getElementById("noticeText").value.trim();

  try {
    await addDoc(collection(db, "notices"), {
      title,
      content,
      createdAt: serverTimestamp()
    });

    alert("নোটিশ প্রকাশ হয়েছে!");
    noticeForm.reset();
    loadNotices();

  } catch (error) {
    alert("নোটিশ প্রকাশ হয়নি: " + error.message);
  }
});

async function loadNotices() {
  try {
    const result = await getDocs(
      query(collection(db, "notices"), orderBy("createdAt", "desc"))
    );

    const list = document.getElementById("noticeList");

    list.innerHTML = "";

    result.forEach(doc => {
      const n = doc.data();

      const item = document.createElement("div");

      item.style.cssText =
        "background:#eff6ff;padding:15px;margin:10px 0;border-radius:8px";

      const heading = document.createElement("h3");
      heading.textContent = n.title;

      const paragraph = document.createElement("p");
      paragraph.textContent = n.content;

      item.append(heading, paragraph);
      list.appendChild(item);
    });

    if (result.empty) {
      list.textContent = "এখনো কোনো নোটিশ প্রকাশ করা হয়নি।";
    }

    document.getElementById("noticeCount").textContent =
      result.size.toLocaleString("bn-BD");

  } catch (error) {
    console.error("Notice loading error:", error);
  }
}

// ===================================
// 6. MOBILE MENU
// ===================================

window.toggleMenu = function () {
  document.getElementById("sidebar").classList.toggle("active");
};

document.querySelectorAll(".sidebar a").forEach(link => {
  link.addEventListener("click", () => {
    document.getElementById("sidebar").classList.remove("active");
  });
});

// ===================================
// 7. AUTHENTICATION STATUS
// ===================================

onAuthStateChanged(auth, async (user) => {

  if (user) {
    loginBox.style.display = "none";
    main.style.display = "block";

    await loadStudents();
    await loadNotices();

  } else {
    loginBox.style.display = "block";
    main.style.display = "none";
  }

});

// ===================================
// 8. ADMIN LOGOUT FUNCTION
// ===================================

window.adminLogout = async function () {
  try {
    await signOut(auth);
    alert("লগআউট সফল হয়েছে!");
  } catch (error) {
    alert("লগআউট হয়নি: " + error.message);
  }
};

console.log("School Management System Loaded");
