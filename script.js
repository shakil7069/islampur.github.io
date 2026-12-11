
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
  serverTimestamp,
  getDoc
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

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

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let questionDraft = [];
let editingPaperId = null;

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
  if (!currentUser) throw new Error("লগইন করা নেই");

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

// LOGIN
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

// NAVIGATION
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
    if (functions[id]) await functions[id]();
  } catch (e) {
    errorMessage(e);
  }
}

document.querySelectorAll("nav button[data-page]").forEach(b => {
  b.addEventListener("click", () => page(b.dataset.page));
});

// DASHBOARD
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

// STUDENTS
$("addStudent").onclick = async () => {
  if (!val("studentName") ||
      !val("studentRoll") ||
      !val("studentClass")) {
    return alert("সব তথ্য পূরণ করুন");
  }

  try {
    await save("students", {
      name: val("studentName"),
      roll: val("studentRoll"),
      studentClass: val("studentClass")
    });

    ["studentName", "studentRoll", "studentClass"]
      .forEach(id => $(id).value = "");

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
      <button data-del-student="${safe(s.id)}">মুছুন</button>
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

// TEACHERS
$("addTeacher").onclick = async () => {
  if (!val("teacherName") ||
      !val("teacherSubject") ||
      !val("teacherEmail")) {
    return alert("সব তথ্য পূরণ করুন");
  }

  try {
    await save("teachers", {
      name: val("teacherName"),
      subject: val("teacherSubject"),
      email: val("teacherEmail")
    });

    ["teacherName", "teacherSubject", "teacherEmail"]
      .forEach(id => $(id).value = "");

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
      <button data-del-teacher="${safe(t.id)}">মুছুন</button>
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

// ATTENDANCE
$("saveAttendance").onclick = async () => {
  const date = val("attendanceDate");
  const c = val("attendanceClass");
  const r = val("attendanceRoll");
  const st = val("attendanceStatus");

  if (!date || !c || !r) return alert("সব তথ্য দিন");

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

// ATTENDANCE REPORT
$("showReport").onclick = async () => {
  try {
    await report();
  } catch (e) {
    errorMessage(e);
  }
};

async function report() {
  const month = val("reportMonth");
  if (!month) return alert("মাস নির্বাচন করুন");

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

// NOTICES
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
      <button data-del-notice="${safe(n.id)}">মুছুন</button>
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

// QUESTION DRAFT
$("addQuestion").onclick = () => {
  const text = val("questionText");
  const marks = Number(val("questionMarks"));
  const type = val("questionType");

  if (!text || !marks || marks <= 0) {
    return alert("প্রশ্ন ও নম্বর দিন");
  }

  questionDraft.push({
    text,
    type,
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
        <b>${i + 1}. ${safe(q.type)}</b>
        <p>${safe(q.text)}</p>
        <p>নম্বর: ${safe(q.marks)}</p>
        <button data-remove-draft="${i}">বাদ দিন</button>
        <button data-up="${i}">উপরে</button>
        <button data-down="${i}">নিচে</button>
      </div>
    `).join("") || "এখনো কোনো প্রশ্ন যোগ করা হয়নি";
}

$("questionDraftList").onclick = e => {
  const removeIndex = e.target.dataset.removeDraft;
  const upIndex = e.target.dataset.up;
  const downIndex = e.target.dataset.down;

  if (removeIndex !== undefined) {
    questionDraft.splice(Number(removeIndex), 1);
  } else if (upIndex !== undefined) {
    const i = Number(upIndex);
    if (i > 0) {
      [questionDraft[i - 1], questionDraft[i]] =
        [questionDraft[i], questionDraft[i - 1]];
    }
  } else if (downIndex !== undefined) {
    const i = Number(downIndex);
    if (i < questionDraft.length - 1) {
      [questionDraft[i + 1], questionDraft[i]] =
        [questionDraft[i], questionDraft[i + 1]];
    }
  }

  renderDraft();
};

// SAVE OR UPDATE QUESTION PAPER
$("submitQuestionPaper").onclick = async () => {
  const exam = val("examName");
  const c = val("questionClass");
  const sub = val("questionSubject");
  const date = val("examDate");
  const time = val("examTime");
  const full = Number(val("fullMarks"));

  if (!exam || !c || !sub || !time || !full ||
      questionDraft.length === 0) {
    return alert("পরীক্ষার তথ্য ও প্রশ্ন পূরণ করুন");
  }

  const totalMarks = questionDraft.reduce(
    (sum, q) => sum + Number(q.marks), 0
  );

  if (totalMarks > full) {
    return alert("প্রশ্নের মোট নম্বর পূর্ণমানের বেশি");
  }

  const paperData = {
    examName: exam,
    studentClass: c,
    subject: sub,
    examDate: date,
    examTime: time,
    fullMarks: full,
    questions: questionDraft,
    status: "pending",
    formatVersion: 3
  };

  try {
    if (editingPaperId) {
      const ref = doc(db, "questionPapers", editingPaperId);
      const existing = await getDoc(ref);

      if (!existing.exists() ||
          existing.data().createdBy !== currentUser.uid) {
        throw new Error("এই প্রশ্নপত্র সম্পাদনার অনুমতি নেই");
      }

      await updateDoc(ref, {
        ...paperData,
        updatedAt: serverTimestamp()
      });
    } else {
      await save("questionPapers", paperData);
    }

    alert("প্রশ্নপত্র সংরক্ষণ হয়েছে");

    clearPaperForm();
    await questions();
    await dashboard();
  } catch (e) {
    errorMessage(e);
  }
};

function clearPaperForm() {
  [
    "examName",
    "questionClass",
    "questionSubject",
    "examDate",
    "examTime",
    "fullMarks"
  ].forEach(id => $(id).value = "");

  questionDraft = [];
  editingPaperId = null;

  $("submitQuestionPaper").textContent =
    "প্রশ্নপত্র সংরক্ষণ ও পর্যালোচনার জন্য জমা দিন";

  renderDraft();
}

// MY QUESTION PAPERS
async function questions() {
  const data = (await getData("questionPapers"))
    .filter(p => p.createdBy === currentUser.uid);

  $("myQuestionPapers").innerHTML = data.map(p => `
    <div class="item">
      <h3>${safe(p.examName || p.exam || "প্রশ্নপত্র")}</h3>
      শ্রেণি: ${safe(p.studentClass || p.className || "")} |
      বিষয়: ${safe(p.subject || "")}<br>
      অবস্থা: ${safe(p.status || "জমা হয়নি")}<br>
      পূর্ণমান: ${safe(p.fullMarks || p.marks || "")}
      <br>
      <button data-edit-paper="${safe(p.id)}">সম্পাদনা</button>
      <button data-print-paper="${safe(p.id)}">A4 প্রিন্ট / PDF</button>
      <button data-delete-paper="${safe(p.id)}">মুছুন</button>
    </div>
  `).join("") || "কোনো প্রশ্নপত্র নেই";
}

// EDIT / DELETE / PRINT
$("myQuestionPapers").onclick = async e => {
  const editId = e.target.dataset.editPaper;
  const printId = e.target.dataset.printPaper;
  const deleteId = e.target.dataset.deletePaper;

  try {
    if (editId) {
      const ref = doc(db, "questionPapers", editId);
      const snap = await getDoc(ref);

      if (!snap.exists() ||
          snap.data().createdBy !== currentUser.uid) {
        throw new Error("সম্পাদনার অনুমতি নেই");
      }

      const p = snap.data();

      editingPaperId = editId;
      $("examName").value = p.examName || p.exam || "";
      $("questionClass").value = p.studentClass || p.className || "";
      $("questionSubject").value = p.subject || "";
      $("examDate").value = p.examDate || "";
      $("examTime").value = p.examTime || p.duration || "";
      $("fullMarks").value = p.fullMarks || p.marks || "";

      questionDraft = Array.isArray(p.questions)
        ? p.questions.map(q => ({ ...q }))
        : [];

      renderDraft();

      $("submitQuestionPaper").textContent =
        "পরিবর্তন সংরক্ষণ করুন";

      await page("questions");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    if (printId) {
      const snap = await getDoc(doc(db, "questionPapers", printId));

      if (!snap.exists()) throw new Error("প্রশ্নপত্র পাওয়া যায়নি");

      const p = snap.data();

      if (p.createdBy !== currentUser.uid) {
        throw new Error("প্রিন্টের অনুমতি নেই");
      }

      printPaper(p);
    }

    if (deleteId) {
      if (!confirm("প্রশ্নপত্র মুছে ফেলবেন?")) return;

      const ref = doc(db, "questionPapers", deleteId);
      const snap = await getDoc(ref);

      if (!snap.exists() ||
          snap.data().createdBy !== currentUser.uid) {
        throw new Error("মুছে ফেলার অনুমতি নেই");
      }

      await deleteDoc(ref);
      await questions();
      await dashboard();

      alert("প্রশ্নপত্র মুছে ফেলা হয়েছে");
    }
  } catch (e) {
    errorMessage(e);
  }
};

// A4 PRINT
function printPaper(p) {
  const questionsHtml = (p.questions || []).map((q, i) => `
    <div class="question">
      <p>
        <b>${i + 1}. ${safe(q.type || "প্রশ্ন")}:</b>
        ${safe(q.text)}
      </p>
      <p class="marks">(${safe(q.marks)} নম্বর)</p>
    </div>
  `).join("");

  const w = window.open("", "_blank");

  if (!w) {
    alert("প্রিন্ট পেজ খুলতে ব্রাউজারের পপ-আপ অনুমতি দিন");
    return;
  }

  w.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>প্রশ্নপত্র</title>
      <style>
        @page {
          size: A4;
          margin: 18mm;
        }

        body {
          font-family: Arial, sans-serif;
          color: #000;
          line-height: 1.7;
          font-size: 14px;
        }

        .head {
          text-align: center;
          border-bottom: 1px solid #000;
          padding-bottom: 12px;
        }

        .info {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          margin: 16px 0;
        }

        .question {
          margin: 14px 0;
          page-break-inside: avoid;
        }

        .marks {
          text-align: right;
        }

        @media print {
          button { display: none; }
        }
      </style>
    </head>
    <body>
      <div class="head">
        <h2>ইসলামপুর উচ্চ বিদ্যালয়</h2>
        <h3>${safe(p.examName || p.exam || "পরীক্ষা")}</h3>
        <h3>প্রশ্নপত্র</h3>
      </div>

      <div class="info">
        <span>শ্রেণি: ${safe(p.studentClass || p.className || "")}</span>
        <span>বিষয়: ${safe(p.subject || "")}</span>
      </div>

      <div class="info">
        <span>তারিখ: ${safe(p.examDate || "")}</span>
        <span>সময়: ${safe(p.examTime || p.duration || "")}</span>
        <span>পূর্ণমান: ${safe(p.fullMarks || p.marks || "")}</span>
      </div>

      <hr>
      ${questionsHtml}

      <script>
        window.onload = () => window.print();
      <\/script>
    </body>
    </html>
  `);

  w.document.close();
}

// QUESTION REVIEW
async function review() {
  const data = await getData("questionPapers");

  $("pendingQuestionPapers").innerHTML = data.map(p => `
    <div class="item">
      <h3>${safe(p.examName || p.exam || "প্রশ্নপত্র")}</h3>
      শ্রেণি: ${safe(p.studentClass || p.className || "")} |
      বিষয়: ${safe(p.subject || "")}
      <p>শিক্ষক: ${safe(p.createdByEmail || "")}</p>
      <p>অবস্থা: ${safe(p.status || "জমা হয়নি")}</p>

      ${(p.questions || []).map((q, i) => `
        <p>
          ${i + 1}. ${safe(q.text)}
          (${safe(q.marks)} নম্বর)
        </p>
      `).join("")}

      ${p.status === "pending" ? `
        <button data-approve="${safe(p.id)}">অনুমোদন</button>
        <button data-reject="${safe(p.id)}">বাতিল</button>
      ` : ""}

      <button data-review-print="${safe(p.id)}">A4 প্রিন্ট</button>
    </div>
  `).join("") || "কোনো প্রশ্নপত্র নেই";
}

$("pendingQuestionPapers").onclick = async e => {
  const approveId = e.target.dataset.approve;
  const rejectId = e.target.dataset.reject;
  const printId = e.target.dataset.reviewPrint;

  try {
    if (approveId || rejectId) {
      const id = approveId || rejectId;

      if (!confirm("প্রশ্নপত্রের অবস্থা পরিবর্তন করবেন?")) return;

      await updateDoc(doc(db, "questionPapers", id), {
        status: approveId ? "approved" : "rejected",
        reviewedAt: serverTimestamp(),
        reviewedBy: currentUser.uid
      });

      alert("প্রশ্নপত্রের অবস্থা পরিবর্তন হয়েছে");
      await review();
      await questions();
      await dashboard();
    }

    if (printId) {
      const snap = await getDoc(doc(db, "questionPapers", printId));

      if (!snap.exists()) {
        throw new Error("প্রশ্নপত্র পাওয়া যায়নি");
      }

      printPaper(snap.data());
    }
  } catch (e) {
    errorMessage(e);
  }
};

// INITIALIZE
renderDraft();
