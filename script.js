
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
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
// 1. FIREBASE CONFIGURATION
// =================================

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

// =================================
// 2. ELEMENTS
// =================================

const main = document.querySelector(".main");
const studentForm = document.getElementById("studentForm");
const noticeForm = document.getElementById("noticeForm");

let editingStudentId = null;
let editingNoticeId = null;

// =================================
// 3. SECURITY
// =================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function requireAdmin() {
  if (!auth.currentUser) {
    alert("প্রথমে অ্যাডমিন লগইন করুন।");
    return false;
  }
  return true;
}

// =================================
// 4. LOGIN SYSTEM
// =================================

const loginBox = document.createElement("div");
loginBox.id = "adminLogin";

loginBox.innerHTML = `
  <div style="max-width:400px;margin:50px auto;background:white;padding:25px;border-radius:12px;box-shadow:0 3px 15px #0002">
    <h2>🔐 অ্যাডমিন লগইন</h2>
    <p>ইসলামপুর উচ্চ বিদ্যালয়</p>

    <form id="loginForm">
      <input id="adminEmail" type="email" placeholder="ইমেইল" required>
      <input id="adminPassword" type="password" placeholder="পাসওয়ার্ড" required>
      <button type="submit">লগইন করুন</button>
    </form>

    <p id="loginMessage"></p>
  </div>
`;

document.body.prepend(loginBox);

const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", async e => {
  e.preventDefault();

  const email = document.getElementById("adminEmail").value;
  const password = document.getElementById("adminPassword").value;
  const message = document.getElementById("loginMessage");

  message.textContent = "লগইন হচ্ছে...";

  try {
    await signInWithEmailAndPassword(auth, email, password);
    message.textContent = "লগইন সফল!";
  } catch (error) {
    message.textContent = "লগইন ব্যর্থ: " + error.message;
  }
});

// =================================
// 5. STUDENT MANAGEMENT
// =================================

studentForm?.addEventListener("submit", async e => {
  e.preventDefault();

  if (!requireAdmin()) return;

  const data = {
    name: document.getElementById("studentName").value.trim(),
    roll: document.getElementById("studentRoll").value.trim(),
    studentClass: document.getElementById("studentClass").value,
    phone: document.getElementById("studentPhone").value.trim()
  };

  if (!data.name || !data.roll || !data.studentClass) {
    alert("প্রয়োজনীয় তথ্য পূরণ করুন।");
    return;
  }

  try {
    if (editingStudentId) {
      await updateDoc(doc(db, "students", editingStudentId), data);
      editingStudentId = null;
      alert("শিক্ষার্থীর তথ্য আপডেট হয়েছে!");
    } else {
      await addDoc(collection(db, "students"), {
        ...data,
        createdAt: serverTimestamp()
      });
      alert("শিক্ষার্থী সংরক্ষণ হয়েছে!");
    }

    studentForm.reset();
    loadStudents();

  } catch (error) {
    alert("সমস্যা: " + error.message);
  }
});

async function loadStudents() {
  if (!requireAdmin()) return;

  const list = document.getElementById("studentList");
  if (!list) return;

  try {
    const result = await getDocs(
      query(collection(db, "students"), orderBy("createdAt", "desc"))
    );

    list.innerHTML = `
      <table>
        <tr>
          <th>নাম</th>
          <th>রোল</th>
          <th>শ্রেণি</th>
          <th>মোবাইল</th>
          <th>কাজ</th>
        </tr>
        ${result.docs.map(item => {
          const s = item.data();

          return `
            <tr>
              <td>${escapeHTML(s.name)}</td>
              <td>${escapeHTML(s.roll)}</td>
              <td>${escapeHTML(s.studentClass)}</td>
              <td>${escapeHTML(s.phone)}</td>
              <td>
                <button onclick="editStudent('${item.id}')">সম্পাদনা</button>
                <button onclick="deleteStudent('${item.id}')">মুছুন</button>
              </td>
            </tr>
          `;
        }).join("")}
      </table>
    `;

    document.getElementById("studentCount").textContent =
      result.size.toLocaleString("bn-BD");

  } catch (error) {
    console.error(error);
    list.textContent = "শিক্ষার্থীর তথ্য লোড হয়নি: " + error.message;
  }
}

// =================================
// 6. EDIT STUDENT
// =================================

window.editStudent = async function(id) {
  if (!requireAdmin()) return;

  const result = await getDocs(collection(db, "students"));
  const item = result.docs.find(d => d.id === id);

  if (!item) return;

  const s = item.data();

  document.getElementById("studentName").value = s.name || "";
  document.getElementById("studentRoll").value = s.roll || "";
  document.getElementById("studentClass").value = s.studentClass || "";
  document.getElementById("studentPhone").value = s.phone || "";

  editingStudentId = id;
  studentForm.scrollIntoView({ behavior: "smooth" });
};

// =================================
// 7. DELETE STUDENT
// =================================

window.deleteStudent = async function(id) {
  if (!requireAdmin()) return;

  if (!confirm("এই শিক্ষার্থীর তথ্য মুছে ফেলতে চান?")) return;

  try {
    await deleteDoc(doc(db, "students", id));
    alert("শিক্ষার্থীর তথ্য মুছে ফেলা হয়েছে!");
    loadStudents();
  } catch (error) {
    alert(error.message);
  }
};

// =================================
// 8. NOTICE MANAGEMENT
// =================================

noticeForm?.addEventListener("submit", async e => {
  e.preventDefault();

  if (!requireAdmin()) return;

  const title = document.getElementById("noticeTitle").value.trim();
  const content = document.getElementById("noticeText").value.trim();

  if (!title || !content) {
    alert("নোটিশের তথ্য পূরণ করুন।");
    return;
  }

  try {
    if (editingNoticeId) {
      await updateDoc(doc(db, "notices", editingNoticeId), {
        title,
        content
      });

      editingNoticeId = null;
      alert("নোটিশ আপডেট হয়েছে!");

    } else {
      await addDoc(collection(db, "notices"), {
        title,
        content,
        createdAt: serverTimestamp()
      });

      alert("নোটিশ প্রকাশ হয়েছে!");
    }

    noticeForm.reset();
    loadNotices();

  } catch (error) {
    alert("সমস্যা: " + error.message);
  }
});

// =================================
// 9. LOAD NOTICES
// =================================

async function loadNotices() {
  if (!requireAdmin()) return;

  const list = document.getElementById("noticeList");
  if (!list) return;

  try {
    const result = await getDocs(
      query(collection(db, "notices"), orderBy("createdAt", "desc"))
    );

    list.innerHTML = "";

    result.forEach(item => {
      const n = item.data();
      const div = document.createElement("div");

      div.style.cssText =
        "background:#eff6ff;padding:15px;margin:10px 0;border-radius:8px";

      const heading = document.createElement("h3");
      heading.textContent = n.title;

      const paragraph = document.createElement("p");
      paragraph.textContent = n.content;

      const edit = document.createElement("button");
      edit.textContent = "সম্পাদনা";
      edit.onclick = () => editNotice(item.id, n);

      const remove = document.createElement("button");
      remove.textContent = "মুছুন";
      remove.onclick = () => deleteNotice(item.id);

      div.append(heading, paragraph, edit, remove);
      list.appendChild(div);
    });

    if (result.empty) {
      list.textContent = "এখনো কোনো নোটিশ প্রকাশ করা হয়নি।";
    }

    document.getElementById("noticeCount").textContent =
      result.size.toLocaleString("bn-BD");

  } catch (error) {
    console.error(error);
    list.textContent = "নোটিশ লোড হয়নি: " + error.message;
  }
}

// =================================
// 10. EDIT NOTICE
// =================================

window.editNotice = function(id, n) {
  if (!requireAdmin()) return;

  document.getElementById("noticeTitle").value = n.title || "";
  document.getElementById("noticeText").value = n.content || "";

  editingNoticeId = id;
  noticeForm.scrollIntoView({ behavior: "smooth" });
};

// =================================
// 11. DELETE NOTICE
// =================================

window.deleteNotice = async function(id) {
  if (!requireAdmin()) return;

  if (!confirm("এই নোটিশ মুছে ফেলতে চান?")) return;

  try {
    await deleteDoc(doc(db, "notices", id));
    alert("নোটিশ মুছে ফেলা হয়েছে!");
    loadNotices();
  } catch (error) {
    alert(error.message);
  }
};

// =================================
// 12. MOBILE MENU
// =================================

window.toggleMenu = function() {
  document.getElementById("sidebar")?.classList.toggle("active");
};

document.querySelectorAll(".sidebar a").forEach(link => {
  link.addEventListener("click", () => {
    document.getElementById("sidebar")?.classList.remove("active");
  });
});

// =================================
// 13. AUTH STATUS
// =================================

onAuthStateChanged(auth, async user => {
  if (user) {
    loginBox.style.display = "none";
    if (main) main.style.display = "block";

    await loadStudents();
    await loadNotices();

  } else {
    loginBox.style.display = "block";
    if (main) main.style.display = "none";
  }
});

// =================================
// 14. LOGOUT
// =================================

window.adminLogout = async function() {
  try {
    await signOut(auth);
    alert("লগআউট সফল হয়েছে!");
  } catch (error) {
    alert(error.message);
  }
};

console.log("IslamPur School Management System Loaded");
