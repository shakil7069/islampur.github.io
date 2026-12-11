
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

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let questionDraft = [];

const $ = id => document.getElementById(id);
const val = id => $(id)?.value?.trim() || "";

function safe(t) {
  return String(t ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[c]);
}

function errorMessage(e) {
  const messages = {
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড ভুল।",
    "auth/invalid-api-key": "Firebase API Key ভুল।",
    "auth/operation-not-allowed": "Firebase Email/Password চালু করুন।",
    "auth/unauthorized-domain": "Firebase Authorized Domains ঠিক করুন।",
    "auth/network-request-failed": "ইন্টারনেট পরীক্ষা করুন।",
    "permission-denied": "Firestore Rules-এ অনুমতি নেই।",
    "firestore/permission-denied": "Firestore Rules-এ অনুমতি নেই।"
  };

  alert(messages[e.code] || e.message || "সমস্যা হয়েছে।");
}

async function getData(name) {
  const snapshot = await getDocs(collection(db, name));
  return snapshot.docs.map(d => ({
    id: d.id,
    ...d.data()
  }));
}

async function save(name, data) {
  if (!currentUser) {
    throw new Error("লগইন করা নেই");
  }

  return addDoc(collection(db, name), {
    ...data,
    createdAt: serverTimestamp(),
    createdBy: currentUser.uid,
    createdByEmail: currentUser.email
  });
}

async function remove(name, id) {
  await deleteDoc(doc(db, name, id));
}

// =========================
// LOGIN
// =========================

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();

  const btn = $("loginBtn");
  btn.disabled = true;
  btn.textContent = "লগইন হচ্ছে...";
  $("loginMessage").textContent = "";

  try {
    await signInWithEmailAndPassword(
      auth,
      val("email"),
      $("password").value
    );
  } catch (e) {
    $("loginMessage").textContent = e.message;
    errorMessage(e);
  } finally {
    btn.disabled = false;
    btn.textContent = "লগইন";
  }
});

$("logoutBtn").addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (e) {
    errorMessage(e);
  }
});

onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (user) {
    $("loginPage").classList.add("hidden");
    $("appShell").classList.remove("hidden");
    $("userInfo").textContent = user.email || "";

    $("attendanceDate").value =
      new Date().toLocaleDateString("en-CA");

    $("reportMonth").value =
      new Date().toLocaleDateString("en-CA").slice(0, 7);

    try {
      await dashboard();
      await page("dashboard");
    } catch (e) {
      errorMessage(e);
    }
  } else {
    $("loginPage").classList.remove("hidden");
    $("appShell").classList.add("hidden");
  }
});

// =========================
// NAVIGATION
// =========================

async function page(id) {
  document.querySelectorAll(".page").forEach(p => {
    p.classList.add("hidden");
  });

  const target = $(id);

  if (!target) return;

  target.classList.remove("hidden");

  const functions = {
    dashboard,
    students,
    teachers,
    attendance,
    attendanceReport: report,
    notices,
    questions,
    questionReview: review
  };

  try {
    if (functions[id]) {
      await functions[id]();
    }
  } catch (e) {
    errorMessage(e);
  }
}

// শুধু data-page থাকা বাটনে নেভিগেশন চালু হবে
document.querySelectorAll("nav button[data-page]").forEach(b => {
  b.addEventListener("click", () => page(b.dataset.page));
});

// =========================
// DASHBOARD
// =========================

async function dashboard() {
  const [s, t, n, q] = await Promise.all([
    getData("students"),
    getData("teachers"),
    getData("notices"),
    getData("questionPapers")
  ]);

  $("studentCount").textContent = s.length;
  $("teacherCount").textContent = t.length;
  $("noticeCount").textContent = n.length;
  $("paperCount").textContent = q.length;
}

// =========================
// STUDENTS
// =========================

$("addStudent").onclick = async () => {
  if (
    !val("studentName") ||
    !val("studentRoll") ||
    !val("studentClass")
  ) {
    return alert("সব তথ্য পূরণ করুন");
  }

  try {
    await save("students", {
      name: val("studentName"),
      roll: val("studentRoll"),
      studentClass: val("studentClass")
    });

    $("studentName").value = "";
    $("studentRoll").value = "";
    $("studentClass").value = "";

    alert("শিক্ষার্থী যোগ হয়েছে");

    await students();
    await dashboard();
  } catch (e) {
    errorMessage(e);
  }
};

async function students() {
  const data = await getData("students");

  $("studentList").innerHTML = data.map(s => `
    <div class="item">
      <b>${safe(s.name)}</b><br>
      রোল: ${safe(s.roll)} |
      শ্রেণি: ${safe(s.studentClass)}
      <button data-del-student="${s.id}">মুছুন</button>
    </div>
  `).join("") || "কোনো শিক্ষার্থী নেই";
}

$("studentList").onclick = async e => {
  const id = e.target.dataset.delStudent;

  if (!id || !confirm("মুছে ফেলবেন?")) return;

  try {
    await remove("students", id);
    await students();
    await dashboard();
  } catch (e) {
    errorMessage(e);
  }
};

// =========================
// TEACHERS
// =========================

$("addTeacher").onclick = async () => {
  if (
    !val("teacherName") ||
    !val("teacherSubject") ||
    !val("teacherEmail")
  ) {
    return alert("সব তথ্য পূরণ করুন");
  }

  try {
    await save("teachers", {
      name: val("teacherName"),
      subject: val("teacherSubject"),
      email: val("teacherEmail")
    });

    $("teacherName").value = "";
    $("teacherSubject").value = "";
    $("teacherEmail").value = "";

    alert("শিক্ষক যোগ হয়েছে");

    await teachers();
    await dashboard();
  } catch (e) {
    errorMessage(e);
  }
};

async function teachers() {
  const data = await getData("teachers");

  $("teacherList").innerHTML = data.map(t => `
    <div class="item">
      <b>${safe(t.name)}</b><br>
      বিষয়: ${safe(t.subject)}<br>
      ইমেইল: ${safe(t.email)}
      <button data-del-teacher="${t.id}">মুছুন</button>
    </div>
  `).join("") || "কোনো শিক্ষক নেই";
}

$("teacherList").onclick = async e => {
  const id = e.target.dataset.delTeacher;

  if (!id || !confirm("মুছে ফেলবেন?")) return;

  try {
    await remove("teachers", id);
    await teachers();
    await dashboard();
  } catch (e) {
    errorMessage(e);
  }
};

// =========================
// ATTENDANCE
// =========================

$("saveAttendance").onclick = async () => {
  const date = val("attendanceDate");
  const c = val("attendanceClass");
  const r = val("attendanceRoll");
  const st = val("attendanceStatus");

  if (!date || !c || !r) {
    return alert("সব তথ্য দিন");
  }

  try {
    const data = await getData("attendance");

    const old = data.find(a =>
      a.date === date &&
      a.studentClass === c &&
      a.roll === r
    );

    if (old) {
      await updateDoc(doc(db, "attendance", old.id), {
        status: st,
        updatedAt: serverTimestamp()
      });
    } else {
      await save("attendance", {
        date,
        studentClass: c,
        roll: r,
        status: st
      });
    }

    alert("হাজিরা সংরক্ষণ হয়েছে");
    await attendance();
  } catch (e) {
    errorMessage(e);
  }
};

async function attendance() {
  const data = await getData("attendance");

  $("attendanceList").innerHTML = data
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, 100)
    .map(a => `
      <div class="item">
        ${safe(a.date)} |
        ${safe(a.studentClass)} |
        রোল ${safe(a.roll)} |
        ${safe(a.status)}
      </div>
    `).join("") || "কোনো হাজিরা নেই";
}

// =========================
// ATTENDANCE REPORT
// =========================

$("showReport").onclick = async () => {
  try {
    await report();
  } catch (e) {
    errorMessage(e);
  }
};

async function report() {
  const month = val("reportMonth");

  if (!month) {
    return alert("মাস নির্বাচন করুন");
  }

  const data = (await getData("attendance"))
    .filter(a => a.date?.startsWith(month));

  const present = data.filter(
    a => a.status === "উপস্থিত"
  ).length;

  const absent = data.filter(
    a => a.status === "অনুপস্থিত"
  ).length;

  $("reportResult").innerHTML = `
    <h3>হাজিরা রিপোর্ট: ${safe(month)}</h3>

    <p>
      মোট: ${data.length} |
      উপস্থিত: ${present} |
      অনুপস্থিত: ${absent}
    </p>

    <table border="1" cellpadding="8" width="100%">
      <tr>
        <th>তারিখ</th>
        <th>শ্রেণি</th>
        <th>রোল</th>
        <th>অবস্থা</th>
      </tr>

      ${data.map(a => `
        <tr>
          <td>${safe(a.date)}</td>
          <td>${safe(a.studentClass)}</td>
          <td>${safe(a.roll)}</td>
          <td>${safe(a.status)}</td>
        </tr>
      `).join("")}
    </table>
  `;
}

$("printReport").onclick = () => window.print();

// =========================
// NOTICES
// =========================

$("publishNotice").onclick = async () => {
  if (!val("noticeTitle") || !val("noticeText")) {
    return alert("নোটিশ লিখুন");
  }

  try {
    await save("notices", {
      title: val("noticeTitle"),
      text: val("noticeText")
    });

    $("noticeTitle").value = "";
    $("noticeText").value = "";

    alert("নোটিশ প্রকাশ হয়েছে");

    await notices();
    await dashboard();
  } catch (e) {
    errorMessage(e);
  }
};

async function notices() {
  const data = await getData("notices");

  $("noticeList").innerHTML = data.map(n => `
    <div class="item">
      <h3>${safe(n.title)}</h3>
      <p>${safe(n.text)}</p>
      <button data-del-notice="${n.id}">মুছুন</button>
    </div>
  `).join("") || "নোটিশ নেই";
}

$("noticeList").onclick = async e => {
  const id = e.target.dataset.delNotice;

  if (!id || !confirm("নোটিশ মুছবেন?")) return;

  try {
    await remove("notices", id);
    await notices();
    await dashboard();
  } catch (e) {
    errorMessage(e);
  }
};

// =========================
// QUESTION CREATION
// =========================

$("addQuestion").onclick = () => {
  const text = val("questionText");
  const marks = Number(val("questionMarks"));

  if (!text || !marks || marks <= 0) {
    return alert("প্রশ্ন ও নম্বর দিন");
  }

  questionDraft.push({
    text,
    type: val("questionType"),
    marks
  });

  $("questionText").value = "";
  $("questionMarks").value = "";

  renderDraft();
};

function renderDraft() {
  $("questionDraftList").innerHTML =
    questionDraft.map((q, i) => `
      <div class="item">
        ${i + 1}. ${safe(q.type)}:
        ${safe(q.text)}
        (${safe(q.marks)} নম্বর)

        <button data-remove-draft="${i}">
          বাদ দিন
        </button>
      </div>
    `).join("");
}

$("questionDraftList").onclick = e => {
  const i = e.target.dataset.removeDraft;

  if (i === undefined) return;

  questionDraft.splice(Number(i), 1);
  renderDraft();
};

$("submitQuestionPaper").onclick = async () => {
  const exam = val("examName");
  const c = val("questionClass");
  const sub = val("questionSubject");
  const time = val("examTime");
  const full = Number(val("fullMarks"));

  if (
    !exam || !c || !sub || !time ||
    !full || questionDraft.length === 0
  ) {
    return alert("সব তথ্য ও প্রশ্ন পূরণ করুন");
  }

  const totalMarks = questionDraft.reduce(
    (sum, q) => sum + q.marks, 0
  );

  if (totalMarks > full) {
    return alert("প্রশ্নের মোট নম্বর পূর্ণমানের বেশি");
  }

  try {
    await save("questionPapers", {
      examName: exam,
      studentClass: c,
      subject: sub,
      examTime: time,
      fullMarks: full,
      questions: questionDraft,
      status: "pending"
    });

    questionDraft = [];
    renderDraft();

    [
      "examName",
      "questionClass",
      "questionSubject",
      "examTime",
      "fullMarks"
    ].forEach(id => $(id).value = "");

    alert("প্রশ্নপত্র জমা হয়েছে");

    await questions();
    await dashboard();
  } catch (e) {
    errorMessage(e);
  }
};

async function questions() {
  const data = (await getData("questionPapers"))
    .filter(p => p.createdBy === currentUser.uid);

  $("myQuestionPapers").innerHTML = data.map(p => `
    <div class="item">
      <b>${safe(p.examName)}</b><br>
      শ্রেণি: ${safe(p.studentClass)} |
      বিষয়: ${safe(p.subject)}<br>
      অবস্থা: ${safe(p.status)}
    </div>
  `).join("") || "কোনো প্রশ্নপত্র নেই";
}

// =========================
// QUESTION REVIEW
// =========================

async function review() {
  const data = await getData("questionPapers");

  $("pendingQuestionPapers").innerHTML = data.map(p => `
    <div class="item">
      <h3>${safe(p.examName)}</h3>

      শ্রেণি: ${safe(p.studentClass)} |
      বিষয়: ${safe(p.subject)}

      <p>শিক্ষক: ${safe(p.createdByEmail)}</p>
      <p>অবস্থা: ${safe(p.status)}</p>

      ${(p.questions || []).map((q, i) => `
        <p>
          ${i + 1}. ${safe(q.text)}
          (${safe(q.marks)} নম্বর)
        </p>
      `).join("")}

      ${p.status === "pending" ? `
        <button data-approve="${p.id}">
          অনুমোদন
        </button>

        <button data-reject="${p.id}">
          বাতিল
        </button>
      ` : ""}
    </div>
  `).join("") || "কোনো প্রশ্নপত্র নেই";
}

$("pendingQuestionPapers").onclick = async e => {
  const id =
    e.target.dataset.approve ||
    e.target.dataset.reject;

  if (!id) return;

  if (!confirm("প্রশ্নপত্রের অবস্থা পরিবর্তন করবেন?")) {
    return;
  }

  try {
    await updateDoc(doc(db, "questionPapers", id), {
      status: e.target.dataset.approve
        ? "approved"
        : "rejected",

      reviewedAt: serverTimestamp(),
      reviewedBy: currentUser.uid
    });

    await review();
    await questions();
    await dashboard();

    alert("প্রশ্নপত্রের অবস্থা পরিবর্তন হয়েছে");
  } catch (e) {
    errorMessage(e);
  }
};

// প্রথমবার খালি প্রশ্ন তালিকা দেখানো
renderDraft();
