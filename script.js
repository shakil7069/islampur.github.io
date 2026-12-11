
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getFirestore, collection, addDoc, getDocs, doc,
  getDoc, updateDoc, query, where, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import {
  getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

// Firebase Console থেকে সম্পূর্ণ Config এখানে বসাও।
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "islampur-school-management.firebaseapp.com",
  projectId: "islampur-school-management",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const appFirebase = initializeApp(firebaseConfig);
const db = getFirestore(appFirebase);
const auth = getAuth(appFirebase);

const $ = id => document.getElementById(id);
let currentUser = null;
let currentRole = "";
let draftQuestions = [];

function message(id, text) {
  $(id).textContent = text;
}

function showPage(page) {
  document.querySelectorAll(".page").forEach(p => p.classList.add("hidden"));
  $(page)?.classList.remove("hidden");
}

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    const page = button.dataset.page;
    if (currentRole === "teacher" && page !== "questions") return;
    if (currentRole === "admin" && page === "questions") return;
    showPage(page);
    if (page === "students") loadStudents();
    if (page === "teachers") loadTeachers();
    if (page === "notices") loadNotices();
    if (page === "attendanceReport") loadReport();
    if (page === "questions") loadMyQuestions();
    if (page === "questionReview") loadPendingQuestions();
  });
});

$("loginBtn").addEventListener("click", async () => {
  try {
    message("loginMessage", "লগইন হচ্ছে...");
    await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value);
  } catch (e) {
    message("loginMessage", "লগইন হয়নি: " + e.message);
  }
});

$("logoutBtn").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async user => {
  currentUser = user;
  if (!user) {
    $("loginPage").classList.remove("hidden");
    $("app").classList.add("hidden");
    return;
  }

  try {
    const userSnap = await getDoc(doc(db, "users", user.uid));
    if (!userSnap.exists()) throw new Error("users কালেকশনে আপনার ভূমিকা পাওয়া যায়নি।");

    const profile = userSnap.data();
    currentRole = profile.role;
    if (!["admin", "teacher"].includes(currentRole)) {
      throw new Error("আপনার অনুমতি নেই।");
    }

    $("loginPage").classList.add("hidden");
    $("app").classList.remove("hidden");
    message("userInfo", (profile.name || user.email) + " (" + currentRole + ")");

    document.querySelectorAll("[data-page]").forEach(button => {
      const page = button.dataset.page;
      button.classList.toggle("hidden",
        currentRole === "teacher" && page !== "questions" ||
        currentRole === "admin" && page === "questions");
    });

    showPage(currentRole === "admin" ? "dashboard" : "questions");
    if (currentRole === "admin") {
      loadStudents();
      loadTeachers();
      loadNotices();
    } else {
      loadMyQuestions();
    }
  } catch (e) {
    alert("অ্যাকাউন্ট সেটআপ সমস্যা: " + e.message);
    await signOut(auth);
  }
});

// শিক্ষার্থী
$("addStudent").addEventListener("click", async () => {
  if (currentRole !== "admin") return;
  const name = $("studentName").value.trim();
  const roll = $("studentRoll").value.trim();
  const className = $("studentClass").value.trim();
  if (!name || !roll || !className) return alert("সব তথ্য পূরণ করুন");

  try {
    await addDoc(collection(db, "students"), {
      name, roll, className, createdAt: serverTimestamp()
    });
    $("studentName").value = $("studentRoll").value = $("studentClass").value = "";
    loadStudents();
  } catch (e) { alert(e.message); }
});

async function loadStudents() {
  if (currentRole !== "admin") return;
  try {
    const snap = await getDocs(collection(db, "students"));
    $("studentList").innerHTML = "";
    snap.forEach(d => {
      const s = d.data();
      const div = document.createElement("div");
      div.className = "item";
      div.textContent = `${s.name} | রোল: ${s.roll} | শ্রেণি: ${s.className}`;
      $("studentList").appendChild(div);
    });
  } catch (e) { message("studentList", e.message); }
}

// শিক্ষক তালিকা
$("addTeacher").addEventListener("click", async () => {
  if (currentRole !== "admin") return;
  const name = $("teacherName").value.trim();
  const subject = $("teacherSubject").value.trim();
  const email = $("teacherEmail").value.trim();
  if (!name || !subject || !email) return alert("সব তথ্য পূরণ করুন");

  try {
    await addDoc(collection(db, "teachers"), {
      name, subject, email, createdAt: serverTimestamp()
    });
    $("teacherName").value = $("teacherSubject").value = $("teacherEmail").value = "";
    loadTeachers();
  } catch (e) { alert(e.message); }
});

async function loadTeachers() {
  if (currentRole !== "admin") return;
  try {
    const snap = await getDocs(collection(db, "teachers"));
    $("teacherList").innerHTML = "";
    snap.forEach(d => {
      const t = d.data();
      const div = document.createElement("div");
      div.className = "item";
      div.textContent = `${t.name} | ${t.subject} | ${t.email}`;
      $("teacherList").appendChild(div);
    });
  } catch (e) { message("teacherList", e.message); }
}

// হাজিরা
$("saveAttendance").addEventListener("click", async () => {
  if (currentRole !== "admin") return;
  const date = $("attendanceDate").value;
  const className = $("attendanceClass").value.trim();
  const roll = $("attendanceRoll").value.trim();
  const status = $("attendanceStatus").value;
  if (!date || !className || !roll) return alert("তারিখ, শ্রেণি ও রোল দিন");

  try {
    await addDoc(collection(db, "attendance"), {
      date, className, roll, status, createdAt: serverTimestamp()
    });
    $("attendanceRoll").value = "";
    alert("হাজিরা সংরক্ষণ হয়েছে");
  } catch (e) { alert(e.message); }
});

// মাসিক রিপোর্ট
$("showReport").addEventListener("click", loadReport);

async function loadReport() {
  if (currentRole !== "admin") return;
  const month = $("reportMonth").value;
  if (!month) return message("reportResult", "মাস নির্বাচন করুন");
  try {
    const snap = await getDocs(collection(db, "attendance"));
    const rows = [];
    snap.forEach(d => {
      const a = d.data();
      if (a.date?.startsWith(month)) rows.push(a);
    });
    $("reportResult").innerHTML = "";
    if (!rows.length) return message("reportResult", "এই মাসে কোনো তথ্য নেই");

    rows.forEach(a => {
      const div = document.createElement("div");
      div.className = "item";
      div.textContent = `${a.date} | শ্রেণি ${a.className} | রোল ${a.roll} | ${a.status}`;
      $("reportResult").appendChild(div);
    });
  } catch (e) { message("reportResult", e.message); }
}

$("printReport").addEventListener("click", () => {
  if (currentRole === "admin") window.print();
});

// নোটিশ
$("publishNotice").addEventListener("click", async () => {
  if (currentRole !== "admin") return;
  const title = $("noticeTitle").value.trim();
  const text = $("noticeText").value.trim();
  if (!title || !text) return alert("শিরোনাম ও নোটিশ লিখুন");
  try {
    await addDoc(collection(db, "notices"), {
      title, text, createdAt: serverTimestamp()
    });
    $("noticeTitle").value = $("noticeText").value = "";
    loadNotices();
  } catch (e) { alert(e.message); }
});

async function loadNotices() {
  if (currentRole !== "admin") return;
  try {
    const snap = await getDocs(collection(db, "notices"));
    $("noticeList").innerHTML = "";
    snap.forEach(d => {
      const div = document.createElement("div");
      div.className = "item";
      div.textContent = d.data().title + " — " + d.data().text;
      $("noticeList").appendChild(div);
    });
  } catch (e) { message("noticeList", e.message); }
}

// প্রশ্নপত্র তৈরি
$("addQuestion").addEventListener("click", () => {
  if (currentRole !== "teacher") return;
  const text = $("questionText").value.trim();
  const marks = Number($("questionMarks").value);
  if (!text || !Number.isFinite(marks) || marks <= 0) {
    return alert("প্রশ্ন ও সঠিক নম্বর দিন");
  }
  draftQuestions.push({
    text, marks, type: $("questionType").value
  });
  $("questionDraftList").textContent = draftQuestions
    .map((q, i) => `${i + 1}. ${q.text} (${q.marks})`).join("\n");
  $("questionText").value = "";
  $("questionMarks").value = "";
});

$("submitQuestionPaper").addEventListener("click", async () => {
  if (currentRole !== "teacher") return;
  const examName = $("examName").value.trim();
  const className = $("questionClass").value.trim();
  const subject = $("questionSubject").value.trim();
  const examTime = $("examTime").value.trim();
  const fullMarks = Number($("fullMarks").value);
  const total = draftQuestions.reduce((sum, q) => sum + q.marks, 0);

  if (!examName || !className || !subject || !examTime ||
      !fullMarks || !draftQuestions.length) {
    return alert("সব তথ্য ও প্রশ্ন পূরণ করুন");
  }
  if (total !== fullMarks) {
    return alert(`প্রশ্নের মোট নম্বর ${total}; পূর্ণমান ${fullMarks} হতে হবে`);
  }

  try {
    await addDoc(collection(db, "questions"), {
      examName, className, subject, examTime, fullMarks,
      questions: draftQuestions,
      teacherUid: currentUser.uid,
      teacherName: currentUser.email,
      status: "pending",
      createdAt: serverTimestamp()
    });
    draftQuestions = [];
    $("questionDraftList").textContent = "";
    alert("প্রশ্নপত্র জমা হয়েছে");
    loadMyQuestions();
  } catch (e) { alert(e.message); }
});

async function loadMyQuestions() {
  if (currentRole !== "teacher") return;
  try {
    const q = query(collection(db, "questions"),
      where("teacherUid", "==", currentUser.uid));
    const snap = await getDocs(q);
    $("myQuestionPapers").innerHTML = "";
    snap.forEach(d => {
      const p = d.data();
      const div = document.createElement("div");
      div.className = "item";
      div.textContent = `${p.examName} | ${p.className} | ${p.subject} | অবস্থা: ${p.status}`;
      $("myQuestionPapers").appendChild(div);
    });
  } catch (e) { message("myQuestionPapers", e.message); }
}

// অ্যাডমিনের প্রশ্ন যাচাই
async function loadPendingQuestions() {
  if (currentRole !== "admin") return;
  try {
    const snap = await getDocs(query(collection(db, "questions"),
      where("status", "==", "pending")));
    $("pendingQuestionPapers").innerHTML = "";
    snap.forEach(d => {
      const p = d.data();
      const div = document.createElement("div");
      div.className = "item";

      const title = document.createElement("h3");
      title.textContent = `${p.examName} | ${p.className} | ${p.subject}`;
      div.appendChild(title);

      p.questions.forEach((q, i) => {
        const para = document.createElement("p");
        para.textContent = `${i + 1}. ${q.text} (${q.marks})`;
        div.appendChild(para);
      });

      const approve = document.createElement("button");
      approve.textContent = "অনুমোদন";
      approve.addEventListener("click", () => updateQuestionStatus(d.id, "approved"));

      const revision = document.createElement("button");
      revision.textContent = "সংশোধনের জন্য ফেরত";
      revision.addEventListener("click", () => updateQuestionStatus(d.id, "revision"));

      const print = document.createElement("button");
      print.textContent = "প্রিন্ট / PDF";
      print.addEventListener("click", () => {
        if (p.status === "approved") printQuestionPaper(p);
        else alert("অনুমোদনের পর প্রিন্ট করা যাবে");
      });

      div.append(approve, revision, print);
      $("pendingQuestionPapers").appendChild(div);
    });
  } catch (e) { message("pendingQuestionPapers", e.message); }
}

async function updateQuestionStatus(id, status) {
  try {
    await updateDoc(doc(db, "questions", id), { status });
    loadPendingQuestions();
  } catch (e) { alert(e.message); }
}

function printQuestionPaper(p) {
  const w = window.open("", "_blank");
  if (!w) return alert("পপ-আপ অনুমতি দিন");
  const questions = p.questions.map((q, i) =>
    `<p>${i + 1}. ${escapeHtml(q.text)} (${q.marks})</p>`).join("");
  w.document.write(`
    <!doctype html><html lang="bn"><head><meta charset="UTF-8">
    <title>${escapeHtml(p.examName)}</title>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali&display=swap" rel="stylesheet">
    <style>body{font-family:'Noto Sans Bengali',sans-serif;padding:30px}
    h2{text-align:center} .meta{display:flex;justify-content:space-between}
    </style></head><body>
    <h2>ইসলামপুর উচ্চ বিদ্যালয়</h2>
    <h3 style="text-align:center">${escapeHtml(p.examName)}</h3>
    <div class="meta"><span>শ্রেণি: ${escapeHtml(p.className)}</span>
    <span>বিষয়: ${escapeHtml(p.subject)}</span></div>
    <p>সময়: ${escapeHtml(p.examTime)} | পূর্ণমান: ${p.fullMarks}</p>
    <hr>${questions}<script>window.onload=()=>window.print();<\/script>
    </body></html>`);
  w.document.close();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);
}
