
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// =====================================
// 1. FIREBASE CONFIGURATION
// =====================================

const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "islampur-school-management.firebaseapp.com",
  projectId: "islampur-school-management",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let questionDraft = [];

// =====================================
// 2. COMMON FUNCTIONS
// =====================================

const $ = id => document.getElementById(id);

function value(id) {
  return $(id).value.trim();
}

function escapeHTML(text) {
  return String(text ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[c]);
}

function message(id, text) {
  $(id).textContent = text;
}

function localDate() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000)
    .toISOString().slice(0, 10);
}

function showError(error) {
  const errors = {
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড ভুল।",
    "auth/user-not-found": "এই ইমেইলে অ্যাকাউন্ট নেই।",
    "auth/wrong-password": "পাসওয়ার্ড সঠিক নয়।",
    "auth/invalid-api-key": "Firebase API Key ভুল।",
    "auth/operation-not-allowed": "Email/Password Authentication চালু করুন।",
    "auth/unauthorized-domain": "Firebase Authorized Domains-এ ওয়েবসাইট যোগ করুন।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "permission-denied": "Firestore Rules-এ অনুমতি নেই।",
    "unavailable": "Firebase সার্ভার পাওয়া যাচ্ছে না।"
  };

  alert(errors[error.code] || error.message || "একটি সমস্যা হয়েছে।");
}

async function loadCollection(name) {
  const snapshot = await getDocs(collection(db, name));
  return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function saveRecord(name, data) {
  return await addDoc(collection(db, name), {
    ...data,
    createdAt: serverTimestamp(),
    createdBy: currentUser.uid,
    createdByEmail: currentUser.email
  });
}

async function removeRecord(name, id) {
  await deleteDoc(doc(db, name, id));
}

// =====================================
// 3. LOGIN SYSTEM
// =====================================

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();

  const email = value("email");
  const password = $("password").value;
  const btn = $("loginBtn");

  btn.disabled = true;
  btn.textContent = "লগইন হচ্ছে...";
  message("loginMessage", "");

  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    message("loginMessage", "");
    showError(error);
  } finally {
    btn.disabled = false;
    btn.textContent = "লগইন";
  }
});

$("logoutBtn").addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    showError(error);
  }
});

onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (user) {
    $("loginPage").classList.add("hidden");
    $("appShell").classList.remove("hidden");
    $("userInfo").textContent = user.email;

    $("attendanceDate").value = localDate();

    if (!$("reportMonth").value) {
      $("reportMonth").value = localDate().slice(0, 7);
    }

    await loadDashboard();
  } else {
    $("loginPage").classList.remove("hidden");
    $("appShell").classList.add("hidden");
  }
});

// =====================================
// 4. PAGE NAVIGATION
// =====================================

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.add("hidden");
  });

  const page = $(pageId);
  if (!page) return;

  page.classList.remove("hidden");

  const loaders = {
    dashboard: loadDashboard,
    students: loadStudents,
    teachers: loadTeachers,
    attendance: loadAttendance,
    attendanceReport: showAttendanceReport,
    notices: loadNotices,
    questions: loadMyQuestionPapers,
    questionReview: loadPendingPapers
  };

  if (loaders[pageId]) {
    loaders[pageId]().catch(showError);
  }
}

document.querySelectorAll("nav button[data-page]")
.forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

// =====================================
// 5. DASHBOARD
// =====================================

async function loadDashboard() {
  const [students, teachers, notices, papers] = await Promise.all([
    loadCollection("students"),
    loadCollection("teachers"),
    loadCollection("notices"),
    loadCollection("questionPapers")
  ]);

  $("studentCount").textContent = students.length;
  $("teacherCount").textContent = teachers.length;
  $("noticeCount").textContent = notices.length;
  $("paperCount").textContent = papers.length;
}

// =====================================
// 6. STUDENT MANAGEMENT
// =====================================

$("addStudent").addEventListener("click", async () => {
  const name = value("studentName");
  const roll = value("studentRoll");
  const studentClass = value("studentClass");

  if (!name || !roll || !studentClass) {
    return alert("সব তথ্য পূরণ করুন।");
  }

  try {
    await saveRecord("students", {
      name,
      roll,
      studentClass
    });

    $("studentName").value = "";
    $("studentRoll").value = "";
    $("studentClass").value = "";

    alert("শিক্ষার্থী সফলভাবে যোগ হয়েছে।");
    await loadStudents();
    await loadDashboard();

  } catch (error) {
    showError(error);
  }
});

async function loadStudents() {
  const students = await loadCollection("students");

  $("studentList").innerHTML = students.map(s => `
    <div class="item">
      <b>${escapeHTML(s.name)}</b><br>
      রোল: ${escapeHTML(s.roll)} |
      শ্রেণি: ${escapeHTML(s.studentClass)}
      <button data-delete-student="${s.id}">মুছুন</button>
    </div>
  `).join("") || "কোনো শিক্ষার্থী পাওয়া যায়নি।";
}

$("studentList").addEventListener("click", async e => {
  const id = e.target.dataset.deleteStudent;
  if (!id || !confirm("শিক্ষার্থী মুছে ফেলবেন?")) return;

  try {
    await removeRecord("students", id);
    await loadStudents();
    await loadDashboard();
  } catch (error) {
    showError(error);
  }
});

// =====================================
// 7. TEACHER MANAGEMENT
// =====================================

$("addTeacher").addEventListener("click", async () => {
  const name = value("teacherName");
  const subject = value("teacherSubject");
  const email = value("teacherEmail");

  if (!name || !subject || !email) {
    return alert("সব তথ্য পূরণ করুন।");
  }

  try {
    await saveRecord("teachers", { name, subject, email });

    $("teacherName").value = "";
    $("teacherSubject").value = "";
    $("teacherEmail").value = "";

    alert("শিক্ষক যোগ হয়েছে।");
    await loadTeachers();
    await loadDashboard();

  } catch (error) {
    showError(error);
  }
});

async function loadTeachers() {
  const teachers = await loadCollection("teachers");

  $("teacherList").innerHTML = teachers.map(t => `
    <div class="item">
      <b>${escapeHTML(t.name)}</b><br>
      বিষয়: ${escapeHTML(t.subject)}<br>
      ইমেইল: ${escapeHTML(t.email)}
      <button data-delete-teacher="${t.id}">মুছুন</button>
    </div>
  `).join("") || "কোনো শিক্ষক পাওয়া যায়নি।";
}

$("teacherList").addEventListener("click", async e => {
  const id = e.target.dataset.deleteTeacher;
  if (!id || !confirm("শিক্ষক মুছে ফেলবেন?")) return;

  try {
    await removeRecord("teachers", id);
    await loadTeachers();
    await loadDashboard();
  } catch (error) {
    showError(error);
  }
});

// =====================================
// 8. DAILY ATTENDANCE
// =====================================

$("saveAttendance").addEventListener("click", async () => {
  const date = value("attendanceDate");
  const studentClass = value("attendanceClass");
  const roll = value("attendanceRoll");
  const status = value("attendanceStatus");

  if (!date || !studentClass || !roll) {
    return alert("তারিখ, শ্রেণি ও রোল লিখুন।");
  }

  try {
    const all = await loadCollection("attendance");

    const existing = all.find(a =>
      a.date === date &&
      a.studentClass === studentClass &&
      a.roll === roll
    );

    if (existing) {
      await updateDoc(doc(db, "attendance", existing.id), {
        status,
        updatedAt: serverTimestamp()
      });
      alert("আগের হাজিরা আপডেট হয়েছে।");
    } else {
      await saveRecord("attendance", {
        date,
        studentClass,
        roll,
        status
      });
      alert("হাজিরা সংরক্ষণ হয়েছে।");
    }

    await loadAttendance();

  } catch (error) {
    showError(error);
  }
});

async function loadAttendance() {
  const records = await loadCollection("attendance");

  $("attendanceList").innerHTML = records
    .sort((a,b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, 100)
    .map(a => `
      <div class="item">
        তারিখ: ${escapeHTML(a.date)} |
        শ্রেণি: ${escapeHTML(a.studentClass)} |
        রোল: ${escapeHTML(a.roll)} |
        <b>${escapeHTML(a.status)}</b>
      </div>
    `).join("") || "কোনো হাজিরা নেই।";
}

// =====================================
// 9. MONTHLY ATTENDANCE REPORT
// =====================================

$("showReport").addEventListener("click", async () => {
  try {
    await showAttendanceReport();
  } catch (error) {
    showError(error);
  }
});

async function showAttendanceReport() {
  const month = value("reportMonth");

  if (!month) return;

  const records = await loadCollection("attendance");

  const filtered = records.filter(a =>
    a.date && a.date.startsWith(month)
  );

  const present = filtered.filter(a => a.status === "উপস্থিত").length;
  const absent = filtered.filter(a => a.status === "অনুপস্থিত").length;

  $("reportResult").innerHTML = `
    <h3>মাসিক হাজিরা রিপোর্ট: ${escapeHTML(month)}</h3>
    <p>মোট হাজিরা: ${filtered.length}</p>
    <p>উপস্থিত: ${present}</p>
    <p>অনুপস্থিত: ${absent}</p>
    <table border="1" cellpadding="8" width="100%">
      <tr>
        <th>তারিখ</th>
        <th>শ্রেণি</th>
        <th>রোল</th>
        <th>অবস্থা</th>
      </tr>
      ${filtered.map(a => `
        <tr>
          <td>${escapeHTML(a.date)}</td>
          <td>${escapeHTML(a.studentClass)}</td>
          <td>${escapeHTML(a.roll)}</td>
          <td>${escapeHTML(a.status)}</td>
        </tr>
      `).join("")}
    </table>
  `;
}

$("printReport").addEventListener("click", () => {
  if (!$("reportResult").innerHTML.trim()) {
    return alert("আগে রিপোর্ট দেখুন।");
  }
  window.print();
});

// =====================================
// 10. NOTICE MANAGEMENT
// =====================================

$("publishNotice").addEventListener("click", async () => {
  const title = value("noticeTitle");
  const text = value("noticeText");

  if (!title || !text) {
    return alert("নোটিশের শিরোনাম ও লেখা দিন।");
  }

  try {
    await saveRecord("notices", { title, text });

    $("noticeTitle").value = "";
    $("noticeText").value = "";

    alert("নোটিশ প্রকাশ হয়েছে।");
    await loadNotices();
    await loadDashboard();

  } catch (error) {
    showError(error);
  }
});

async function loadNotices() {
  const notices = await loadCollection("notices");

  $("noticeList").innerHTML = notices.map(n => `
    <div class="item">
      <h3>${escapeHTML(n.title)}</h3>
      <p>${escapeHTML(n.text)}</p>
      <button data-delete-notice="${n.id}">মুছুন</button>
    </div>
  `).join("") || "কোনো নোটিশ নেই।";
}

$("noticeList").addEventListener("click", async e => {
  const id = e.target.dataset.deleteNotice;
  if (!id || !confirm("নোটিশ মুছে ফেলবেন?")) return;

  try {
    await removeRecord("notices", id);
    await loadNotices();
    await loadDashboard();
  } catch (error) {
    showError(error);
  }
});

// =====================================
// 11. QUESTION PAPER CREATION
// =====================================

$("addQuestion").addEventListener("click", () => {
  const text = value("questionText");
  const type = value("questionType");
  const marks = Number(value("questionMarks"));

  if (!text || !marks || marks <= 0) {
    return alert("প্রশ্ন ও সঠিক নম্বর লিখুন।");
  }

  questionDraft.push({ text, type, marks });

  $("questionText").value = "";
  $("questionMarks").value = "";

  renderDraft();
});

function renderDraft() {
  $("questionDraftList").innerHTML = questionDraft.map((q, i) => `
    <div class="item">
      <b>${i + 1}. ${escapeHTML(q.type)}</b><br>
      ${escapeHTML(q.text)}<br>
      নম্বর: ${q.marks}
      <button data-remove-draft="${i}">বাদ দিন</button>
    </div>
  `).join("") || "এখনো কোনো প্রশ্ন যোগ হয়নি।";
}

$("questionDraftList").addEventListener("click", e => {
  const index = e.target.dataset.removeDraft;
  if (index === undefined) return;

  questionDraft.splice(Number(index), 1);
  renderDraft();
});

$("submitQuestionPaper").addEventListener("click", async () => {
  const examName = value("examName");
  const studentClass = value("questionClass");
  const subject = value("questionSubject");
  const examTime = value("examTime");
  const fullMarks = Number(value("fullMarks"));

  if (!examName || !studentClass || !subject ||
      !examTime || !fullMarks || questionDraft.length === 0) {
    return alert("পরীক্ষার সব তথ্য ও প্রশ্ন পূরণ করুন।");
  }

  const totalMarks = questionDraft.reduce((sum, q) => sum + q.marks, 0);

  if (totalMarks > fullMarks) {
    return alert("প্রশ্নের মোট নম্বর পূর্ণমানের বেশি হয়েছে।");
  }

  try {
    await saveRecord("questionPapers", {
      examName,
      studentClass,
      subject,
      examTime,
      fullMarks,
      questions: questionDraft,
      status: "pending"
    });

    questionDraft = [];
    renderDraft();

    $("examName").value = "";
    $("questionClass").value = "";
    $("questionSubject").value = "";
    $("examTime").value = "";
    $("fullMarks").value = "";

    alert("প্রশ্নপত্র যাচাইয়ের জন্য জমা হয়েছে।");

    await loadMyQuestionPapers();
    await loadDashboard();

  } catch (error) {
    showError(error);
  }
});

async function loadMyQuestionPapers() {
  const papers = await loadCollection("questionPapers");

  const mine = papers.filter(p => p.createdBy === currentUser.uid);

  $("myQuestionPapers").innerHTML = mine.map(p => `
    <div class="item">
      <b>${escapeHTML(p.examName)}</b><br>
      শ্রেণি: ${escapeHTML(p.studentClass)} |
      বিষয়: ${escapeHTML(p.subject)}<br>
      পূর্ণমান: ${escapeHTML(p.fullMarks)}<br>
      অবস্থা: <b>${escapeHTML(p.status)}</b>
    </div>
  `).join("") || "আপনি এখনো কোনো প্রশ্নপত্র জমা দেননি।";
}

// =====================================
// 12. QUESTION PAPER REVIEW
// =====================================

async function loadPendingPapers() {
  const papers = await loadCollection("questionPapers");

  $("pendingQuestionPapers").innerHTML = papers.map(p => `
    <div class="item">
      <h3>${escapeHTML(p.examName)}</h3>
      শ্রেণি: ${escapeHTML(p.studentClass)}<br>
      বিষয়: ${escapeHTML(p.subject)}<br>
      শিক্ষক: ${escapeHTML(p.createdByEmail)}<br>
      অবস্থা: <b>${escapeHTML(p.status)}</b>
      <hr>
      ${(p.questions || []).map((q, i) => `
        <p>${i + 1}. ${escapeHTML(q.type)}:
        ${escapeHTML(q.text)}
        (${escapeHTML(q.marks)} নম্বর)</p>
      `).join("")}
      ${p.status === "pending" ? `
        <button data-approve="${p.id}">অনুমোদন</button>
        <button data-reject="${p.id}">বাতিল</button>
      ` : ""}
    </div>
  `).join("") || "কোনো প্রশ্নপত্র জমা নেই।";
}

$("pendingQuestionPapers").addEventListener("click", async e => {
  const approve = e.target.dataset.approve;
  const reject = e.target.dataset.reject;
  const id = approve || reject;

  if (!id) return;

  if (!confirm(approve ?
      "প্রশ্নপত্র অনুমোদন করবেন?" :
      "প্রশ্নপত্র বাতিল করবেন?")) return;

  try {
    await updateDoc(doc(db, "questionPapers", id), {
      status: approve ? "approved" : "rejected",
      reviewedAt: serverTimestamp(),
      reviewedBy: currentUser.uid
    });

    alert("প্রশ্নপত্রের অবস্থা পরিবর্তন হয়েছে।");
    await loadPendingPapers();
    await loadMyQuestionPapers();
    await loadDashboard();

  } catch (error) {
    showError(error);
  }
});

// =====================================
// 13. STARTUP
// =====================================

renderDraft();
