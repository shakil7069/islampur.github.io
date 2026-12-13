
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  getFirestore, collection, addDoc, getDocs, getDoc, doc,
  updateDoc, deleteDoc, query, where, serverTimestamp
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
const ADMIN_UID = "l8vmlPjucLa1pCFoucOB7D9Wlkt1";

let currentUser = null;
let currentRole = "";
let studentCache = [];
let questionDrafts = [];
let feeItems = [];

// COMMON
const $ = id => document.getElementById(id);
const val = id => $(id)?.value?.trim() || "";

function msg(id, text, color = "red") {
  if ($(id)) {
    $(id).textContent = text;
    $(id).style.color = color;
  }
}

function html(id, content) {
  if ($(id)) $(id).innerHTML = content;
}

function safe(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#039;"
  })[c]);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function money(n) {
  return Number(n || 0).toLocaleString("bn-BD") + " টাকা";
}

function notify(text) {
  alert(text);
}

function adminOnly() {
  if (currentRole !== "admin") {
    notify("এই কাজটি শুধু অ্যাডমিন করতে পারবেন।");
    return false;
  }
  return true;
}

async function getAll(name) {
  const snap = await getDocs(collection(db, name));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function saveRecord(name, data) {
  return addDoc(collection(db, name), {
    ...data,
    createdBy: currentUser.uid,
    createdAt: serverTimestamp()
  });
}

// IMAGE COMPRESSION
function compressImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve("");
    if (!file.type.startsWith("image/")) {
      return reject(new Error("ছবির ফাইল নির্বাচন করুন।"));
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("ছবি পড়া যায়নি।"));

    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const canvas = document.createElement("canvas");
        const max = 450;
        let w = image.width, h = image.height;

        if (w > h && w > max) {
          h = Math.round(h * max / w);
          w = max;
        } else if (h > max) {
          w = Math.round(w * max / h);
          h = max;
        }

        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(image, 0, 0, w, h);

        let quality = 0.65;
        let result = canvas.toDataURL("image/jpeg", quality);

        while (result.length > 180000 && quality > 0.25) {
          quality -= 0.1;
          result = canvas.toDataURL("image/jpeg", quality);
        }

        if (result.length > 220000) {
          reject(new Error("ছবিটি আরও ছোট করে দিন।"));
        } else {
          resolve(result);
        }
      };
      image.onerror = () => reject(new Error("ছবি খোলা যায়নি।"));
      image.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// LOGIN
if ($("loginForm")) {
  $("loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    try {
      await signInWithEmailAndPassword(auth, val("email"), $("password").value);
    } catch (error) {
      msg("loginMessage", "লগইন সমস্যা: " + error.message);
    }
  });
}

if ($("logoutBtn")) {
  $("logoutBtn").addEventListener("click", () => signOut(auth));
}

onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (!user) {
    currentRole = "";
    if ($("loginPage")) $("loginPage").style.display = "block";
    if ($("appShell")) $("appShell").style.display = "none";
    return;
  }

  try {
    const profile = await getDoc(doc(db, "users", user.uid));

    if (user.uid === ADMIN_UID) {
      currentRole = "admin";
    } else if (profile.exists() && profile.data().role === "teacher") {
      currentRole = "teacher";
    } else {
      await signOut(auth);
      msg("loginMessage", "এই অ্যাকাউন্টের অনুমতি নেই।");
      return;
    }

    $("loginPage").style.display = "none";
    $("appShell").style.display = "block";

    if ($("userInfo")) {
      $("userInfo").textContent =
        (currentRole === "admin" ? "অ্যাডমিন: " : "শিক্ষক: ") +
        (profile.exists() ? profile.data().name || user.email : user.email);
    }

    applyRoleMenu();
    await refreshAll();

  } catch (error) {
    msg("loginMessage", "অ্যাকাউন্ট যাচাই সমস্যা: " + error.message);
  }
});

// ROLE MENU
function applyRoleMenu() {
  document.querySelectorAll("[data-page]").forEach(button => {
    const allowed = currentRole === "admin" ||
      ["dashboard", "questions", "myPapers"].includes(button.dataset.page);
    button.style.display = allowed ? "" : "none";
  });

  document.querySelectorAll(".admin-only").forEach(el => {
    el.style.display = currentRole === "admin" ? "" : "none";
  });
}

// NAVIGATION
document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => openPage(button.dataset.page));
});

function openPage(name) {
  document.querySelectorAll(".page").forEach(p => p.style.display = "none");
  if ($(name)) $(name).style.display = "block";

  const actions = {
    dashboard: loadDashboard,
    students: loadStudents,
    teachers: loadTeachers,
    attendance: loadAttendance,
    report: loadAttendanceReport,
    myPapers: loadMyPapers,
    review: loadPendingPapers,
    fees: loadStudentsForFees,
    feeReport: loadFeeReport,
    notices: loadNotices,
    resultsAdmin: loadResultsAdmin
  };

  if (actions[name]) actions[name]();
}

async function refreshAll() {
  await loadDashboard();

  if (currentRole === "admin") {
    await Promise.all([
      loadStudents(), loadTeachers(), loadAttendance(),
      loadNotices(), loadPendingPapers(), loadFeeReport(),
      loadResultsAdmin()
    ]);
  }

  await loadMyPapers();
  openPage("dashboard");
}

// DASHBOARD
async function loadDashboard() {
  if (currentRole !== "admin") return;

  try {
    const [students, teachers, notices, papers] = await Promise.all([
      getAll("students"), getAll("teachers"),
      getAll("notices"), getAll("papers")
    ]);

    $("studentCount").textContent = students.length;
    $("teacherCount").textContent = teachers.length;
    $("noticeCount").textContent = notices.length;
    $("paperCount").textContent = papers.length;
  } catch (e) {
    console.error(e);
  }
}

// STUDENT ADMISSION
if ($("addStudent")) $("addStudent").addEventListener("click", addStudent);

async function addStudent() {
  if (!adminOnly()) return;

  const name = val("studentName");
  const roll = val("studentRoll");
  const className = val("studentClass");
  const guardianPhone = val("guardianPhone");

  if (!name || !roll || !className) {
    return notify("নাম, রোল ও শ্রেণি লিখুন।");
  }

  try {
    const file = $("studentPhoto")?.files?.[0];
    const photo = file ? await compressImage(file) : "";
    const code = "IS-" + Date.now().toString().slice(-8);

    await saveRecord("students", {
      name, roll, className, guardianPhone,
      admissionCode: code, photo
    });

    notify("ভর্তি সফল। ভর্তি কোড: " + code);

    ["studentName", "studentRoll", "studentClass",
      "guardianPhone", "studentPhoto"].forEach(id => {
      if ($(id)) $(id).value = "";
    });

    await loadStudents();
    await loadDashboard();
  } catch (e) {
    notify("শিক্ষার্থী সংরক্ষণ সমস্যা: " + e.message);
  }
}

async function loadStudents() {
  if (!adminOnly()) return;

  try {
    studentCache = await getAll("students");

    html("studentList", studentCache.map(s => `
      <div style="border:1px solid #ddd;padding:10px;margin:8px 0">
        ${s.photo ? `<img src="${s.photo}" width="65" height="65" style="object-fit:cover">` : ""}
        <b>${safe(s.name)}</b>
        <p>শ্রেণি: ${safe(s.className)} | রোল: ${safe(s.roll)}</p>
        <p>ভর্তি কোড: ${safe(s.admissionCode)}</p>
        <button data-card="${s.id}">আইডি কার্ড</button>
        <button data-delstudent="${s.id}" class="danger">মুছুন</button>
      </div>
    `).join("") || "কোনো শিক্ষার্থী নেই।");

    document.querySelectorAll("[data-card]").forEach(b =>
      b.addEventListener("click", () => showStudentCard(b.dataset.card))
    );

    document.querySelectorAll("[data-delstudent]").forEach(b =>
      b.addEventListener("click", async () => {
        if (!confirm("শিক্ষার্থী মুছবেন?")) return;
        try {
          await deleteDoc(doc(db, "students", b.dataset.delstudent));
          await loadStudents();
          await loadDashboard();
        } catch (e) {
          notify("মুছতে সমস্যা: " + e.message);
        }
      })
    );
  } catch (e) {
    html("studentList", "সমস্যা: " + safe(e.message));
  }
}

// TWO-SIDED ID CARD
function showStudentCard(id) {
  const s = studentCache.find(x => x.id === id);
  if (!s) return;

  const photoHTML = s.photo
    ? `<img src="${s.photo}" style="width:24mm;height:29mm;object-fit:cover;border:2px solid white;border-radius:3px">`
    : `<div style="width:24mm;height:29mm;background:#dbeafe;display:flex;align-items:center;justify-content:center;font-size:10px;color:#123">ছবি নেই</div>`;

  html("studentIdCard", `
    <div class="id-card-pair">
      <div id="idCardFront" class="id-card-face"
        style="background:linear-gradient(135deg,#063b72,#087eaa);color:white;padding:3mm;border:1px solid #063b72">
        <div style="text-align:center;border-bottom:1px solid #ffffff88;padding-bottom:2mm">
          <div style="font-size:12px;font-weight:bold">ইসলামপুর উচ্চ বিদ্যালয়</div>
          <div style="font-size:8px;margin-top:1mm">শিক্ষার্থী পরিচয়পত্র</div>
        </div>
        <div style="display:flex;gap:3mm;align-items:center;margin-top:3mm">
          ${photoHTML}
          <div style="font-size:9px;line-height:1.8;min-width:0">
            <div style="font-size:12px;font-weight:bold;overflow-wrap:anywhere">${safe(s.name)}</div>
            <div>শ্রেণি: ${safe(s.className)}</div>
            <div>রোল: ${safe(s.roll)}</div>
            <div style="font-size:8px;overflow-wrap:anywhere">ভর্তি কোড: ${safe(s.admissionCode)}</div>
          </div>
        </div>
        <div style="position:absolute;bottom:2mm;left:3mm;right:3mm;text-align:center;font-size:7px;border-top:1px solid #ffffff66;padding-top:1mm">
          পরিচয়পত্রটি বিদ্যালয়ের সম্পত্তি
        </div>
      </div>

      <div id="idCardBack" class="id-card-face"
        style="background:linear-gradient(135deg,#fff7ed,#ffedd5);color:#172554;border:1px solid #c2410c;padding:3mm">
        <div style="text-align:center;border-bottom:1px solid #c2410c;padding-bottom:2mm">
          <div style="font-size:11px;font-weight:bold;color:#9a3412">ইসলামপুর উচ্চ বিদ্যালয়</div>
          <div style="font-size:8px">পরিচয়পত্রের পেছনের অংশ</div>
        </div>
        <div style="font-size:9px;line-height:1.8;margin-top:2mm">
          <div><b>অভিভাবকের মোবাইল:</b></div>
          <div>${safe(s.guardianPhone || "তথ্য দেওয়া হয়নি")}</div>
          <div><b>ভর্তি কোড:</b> ${safe(s.admissionCode)}</div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:1mm">
          <div style="font-size:7px;max-width:45mm;line-height:1.6">
            শিক্ষার্থী পরিচয় নিশ্চিত করতে QR কোড স্ক্যান করুন।
            <br>প্রয়োজনে বিদ্যালয়ের অফিসে যোগাযোগ করুন।
          </div>
          <div id="studentQR" style="background:white;padding:1mm;width:23mm;height:23mm"></div>
        </div>
      </div>
    </div>
  `);

  if (window.QRCode && $("studentQR")) {
    new QRCode($("studentQR"), {
      text: s.admissionCode,
      width: 100,
      height: 100,
      correctLevel: QRCode.CorrectLevel.M
    });
  } else if ($("studentQR")) {
    $("studentQR").textContent = "QR";
  }
}

function printStudentCard() {
  const front = $("idCardFront");
  const back = $("idCardBack");

  if (!front || !back) {
    return notify("আগে তালিকা থেকে একজন শিক্ষার্থীর আইডি কার্ড খুলুন।");
  }

  const win = window.open("", "_blank");
  if (!win) return notify("প্রিন্ট করার জন্য Pop-up অনুমতি দিন।");

  win.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>শিক্ষার্থী আইডি কার্ড</title>
      <style>
        @page{size:A4 portrait;margin:15mm}
        *{box-sizing:border-box;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
        body{margin:0;padding:0;font-family:Arial,"Noto Sans Bengali",sans-serif;background:white}
        .cards{display:flex;flex-direction:row;gap:5mm;align-items:flex-start;justify-content:center;margin-top:10mm}
        .id-card-face{width:85.6mm!important;height:54mm!important;min-width:85.6mm!important;max-width:85.6mm!important;overflow:hidden!important;position:relative!important;border-radius:3mm;flex-shrink:0}
        img{object-fit:cover}
        @media screen{body{padding:15px}}
      </style>
    </head>
    <body>
      <div class="cards">${front.outerHTML}${back.outerHTML}</div>
      <script>
        window.onload=function(){
          setTimeout(function(){window.focus();window.print()},700);
        };
      <\/script>
    </body>
    </html>
  `);
  win.document.close();
}

if ($("printStudentId")) {
  $("printStudentId").addEventListener("click", printStudentCard);
}

// TEACHERS
if ($("addTeacher")) $("addTeacher").addEventListener("click", addTeacher);

async function addTeacher() {
  if (!adminOnly()) return;
  const name = val("teacherName");
  const subject = val("teacherSubject");
  const email = val("teacherEmail");

  if (!name || !subject) return notify("শিক্ষকের নাম ও বিষয় লিখুন।");

  try {
    await saveRecord("teachers", { name, subject, email });
    notify("শিক্ষক সংরক্ষণ হয়েছে।");
    await loadTeachers();
    await loadDashboard();
  } catch (e) {
    notify("সমস্যা: " + e.message);
  }
}

async function loadTeachers() {
  if (!adminOnly()) return;

  try {
    const teachers = await getAll("teachers");
    html("teacherList", teachers.map(t => `
      <div style="border-bottom:1px solid #ddd;padding:8px">
        <b>${safe(t.name)}</b> - ${safe(t.subject)}
        <p>${safe(t.email || "")}</p>
        <button data-delteacher="${t.id}" class="danger">মুছুন</button>
      </div>
    `).join("") || "কোনো শিক্ষক নেই।");

    document.querySelectorAll("[data-delteacher]").forEach(b =>
      b.addEventListener("click", async () => {
        if (!confirm("মুছে ফেলবেন?")) return;
        try {
          await deleteDoc(doc(db, "teachers", b.dataset.delteacher));
          await loadTeachers();
          await loadDashboard();
        } catch (e) {
          notify(e.message);
        }
      })
    );
  } catch (e) {
    html("teacherList", safe(e.message));
  }
}

// ATTENDANCE
if ($("saveAttendance")) {
  $("saveAttendance").addEventListener("click", saveAttendance);
}

async function saveAttendance() {
  if (!adminOnly()) return;

  const date = val("attendanceDate") || today();
  const className = val("attendanceClass");
  const roll = val("attendanceRoll");
  const status = val("attendanceStatus");

  if (!className || !roll || !status) {
    return notify("শ্রেণি, রোল ও উপস্থিতির অবস্থা দিন।");
  }

  try {
    const students = await getAll("students");
    const student = students.find(s =>
      String(s.roll) === roll && String(s.className) === className
    );
    if (!student) return notify("শিক্ষার্থী পাওয়া যায়নি।");

    const all = await getAll("attendance");
    const old = all.find(a =>
      a.date === date && String(a.roll) === roll &&
      String(a.className) === className
    );

    const data = {
      date, className, roll,
      studentName: student.name,
      status,
      updatedAt: serverTimestamp()
    };

    if (old) {
      await updateDoc(doc(db, "attendance", old.id), data);
    } else {
      await saveRecord("attendance", data);
    }

    notify("উপস্থিতি সংরক্ষণ হয়েছে।");
    await loadAttendance();
  } catch (e) {
    notify("সমস্যা: " + e.message);
  }
}

async function loadAttendance() {
  if (!adminOnly()) return;

  try {
    const records = await getAll("attendance");
    html("attendanceList", `
      <table>
        <tr><th>তারিখ</th><th>শ্রেণি</th><th>রোল</th><th>নাম</th><th>অবস্থা</th></tr>
        ${records.map(a => `
          <tr><td>${safe(a.date)}</td><td>${safe(a.className)}</td>
          <td>${safe(a.roll)}</td><td>${safe(a.studentName)}</td>
          <td>${safe(a.status)}</td></tr>
        `).join("")}
      </table>
    `);
  } catch (e) {
    html("attendanceList", safe(e.message));
  }
}

// ATTENDANCE REPORT
if ($("showReport")) {
  $("showReport").addEventListener("click", loadAttendanceReport);
}

async function loadAttendanceReport() {
  if (!adminOnly()) return;

  try {
    const month = val("reportMonth");
    const all = await getAll("attendance");
    const records = all.filter(a => !month || String(a.date).startsWith(month));
    const present = records.filter(a => ["উপস্থিত", "Present"].includes(a.status)).length;
    const absent = records.filter(a => ["অনুপস্থিত", "Absent"].includes(a.status)).length;

    html("reportResult", `
      <h3>উপস্থিতি রিপোর্ট</h3>
      <p>উপস্থিত: ${present}</p>
      <p>অনুপস্থিত: ${absent}</p>
      <p>মোট: ${records.length}</p>
    `);
  } catch (e) {
    html("reportResult", safe(e.message));
  }
}

if ($("printReport")) {
  $("printReport").addEventListener("click", () => printElement("reportResult"));
}

// QUESTION CREATION
if ($("addQuestion")) {
  $("addQuestion").addEventListener("click", () => {
    if (!currentUser) return;

    const text = val("questionText");
    if (!text) return notify("প্রশ্ন লিখুন।");

    questionDrafts.push({
      type: val("questionType") || "short",
      text,
      marks: Number(val("questionMarks") || 0),
      options: ["optionA", "optionB", "optionC", "optionD"].map(val)
    });

    html("questionDraftList", questionDrafts.map((q, i) =>
      `<p>${i + 1}. ${safe(q.text)} (${q.marks})</p>`
    ).join(""));

    $("questionText").value = "";
  });
}

if ($("submitQuestionPaper")) {
  $("submitQuestionPaper").addEventListener("click", submitQuestionPaper);
}

async function submitQuestionPaper() {
  if (!currentUser || !questionDrafts.length) {
    return notify("প্রথমে প্রশ্ন তৈরি করুন।");
  }

  const exam = val("examName");
  const className = val("questionClass");
  const subject = val("questionSubject");

  if (!exam || !className || !subject) {
    return notify("পরীক্ষা, শ্রেণি ও বিষয় পূরণ করুন।");
  }

  try {
    await saveRecord("papers", {
      exam, className, subject,
      examDate: val("examDate"),
      examTime: val("examTime"),
      fullMarks: Number(val("fullMarks") || 0),
      questions: questionDrafts,
      status: currentRole === "admin" ? "approved" : "pending",
      teacherEmail: currentUser.email
    });

    questionDrafts = [];
    html("questionDraftList", "");
    notify("প্রশ্নপত্র জমা হয়েছে।");
    await loadMyPapers();
    if (currentRole === "admin") await loadPendingPapers();
  } catch (e) {
    notify("সমস্যা: " + e.message);
  }
}

// MY PAPERS
async function loadMyPapers() {
  if (!currentUser) return;

  try {
    let papers;

    if (currentRole === "admin") {
      papers = await getAll("papers");
    } else {
      const snap = await getDocs(query(
        collection(db, "papers"),
        where("createdBy", "==", currentUser.uid)
      ));
      papers = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    }

    html("myQuestionPapers", papers.map(p => `
      <div style="border:1px solid #ddd;padding:8px;margin:6px">
        <b>${safe(p.exam)} - ${safe(p.subject)}</b>
        <p>শ্রেণি: ${safe(p.className)}</p>
        <p>অবস্থা: ${safe(p.status)}</p>
      </div>
    `).join("") || "কোনো প্রশ্নপত্র নেই।");
  } catch (e) {
    html("myQuestionPapers", safe(e.message));
  }
}

// ADMIN PAPER REVIEW
async function loadPendingPapers() {
  if (!adminOnly()) return;

  try {
    const papers = await getAll("papers");
    const pending = papers.filter(p => p.status === "pending");

    html("pendingQuestion", pending.map(p => `
      <div style="border:1px solid #ddd;padding:8px;margin:6px">
        <b>${safe(p.exam)} - ${safe(p.subject)}</b>
        <p>শ্রেণি: ${safe(p.className)}</p>
        <p>শিক্ষক: ${safe(p.teacherEmail || "")}</p>
        <button data-approve="${p.id}">অনুমোদন</button>
        <button data-reject="${p.id}" class="danger">বাতিল</button>
      </div>
    `).join("") || "অপেক্ষমাণ প্রশ্ন নেই।");

    document.querySelectorAll("[data-approve]").forEach(b =>
      b.addEventListener("click", async () => {
        try {
          await updateDoc(doc(db, "papers", b.dataset.approve), {
            status: "approved", reviewedAt: serverTimestamp()
          });
          await loadPendingPapers();
          await loadMyPapers();
        } catch (e) { notify(e.message); }
      })
    );

    document.querySelectorAll("[data-reject]").forEach(b =>
      b.addEventListener("click", async () => {
        try {
          await updateDoc(doc(db, "papers", b.dataset.reject), {
            status: "rejected", reviewedAt: serverTimestamp()
          });
          await loadPendingPapers();
        } catch (e) { notify(e.message); }
      })
    );
  } catch (e) {
    html("pendingQuestion", safe(e.message));
  }
}

// FEES
if ($("feeAddItem")) {
  $("feeAddItem").addEventListener("click", () => {
    feeItems.push({ name: "", amount: 0 });
    renderFeeItems();
  });
}

function renderFeeItems() {
  html("feeItems", feeItems.map((f, i) => `
    <div>
      <input data-feename="${i}" placeholder="ফি-এর নাম" value="${safe(f.name)}">
      <input data-feeamount="${i}" type="number" placeholder="টাকা" value="${f.amount || ""}">
      <button data-feeremove="${i}" class="danger">X</button>
    </div>
  `).join(""));

  document.querySelectorAll("[data-feename]").forEach(input =>
    input.addEventListener("input", () => {
      feeItems[Number(input.dataset.feename)].name = input.value;
      calculateFee();
    })
  );

  document.querySelectorAll("[data-feeamount]").forEach(input =>
    input.addEventListener("input", () => {
      feeItems[Number(input.dataset.feeamount)].amount = Number(input.value);
      calculateFee();
    })
  );

  document.querySelectorAll("[data-feeremove]").forEach(button =>
    button.addEventListener("click", () => {
      feeItems.splice(Number(button.dataset.feeremove), 1);
      renderFeeItems();
    })
  );

  calculateFee();
}

function calculateFee() {
  const total = feeItems.reduce((s, f) => s + Number(f.amount || 0), 0);
  if ($("feeGrandTotal")) $("feeGrandTotal").textContent = money(total);
  return total;
}

if ($("feeFindStudent")) {
  $("feeFindStudent").addEventListener("click", findFeeStudent);
}

async function loadStudentsForFees() {
  if (!adminOnly()) return;
  studentCache = await getAll("students");
}

async function findFeeStudent() {
  if (!adminOnly()) return;

  try {
    const code = val("feeAdmissionCode");
    const students = await getAll("students");
    const s = students.find(x => x.admissionCode === code);
    if (!s) return notify("শিক্ষার্থী পাওয়া যায়নি।");

    $("feeStudentName").textContent = s.name;
    $("feeClass").textContent = s.className;
    $("feeRoll").textContent = s.roll;
    $("feeStudentId").textContent = s.id;
  } catch (e) {
    notify(e.message);
  }
}

if ($("saveFee")) $("saveFee").addEventListener("click", saveFee);

async function saveFee() {
  if (!adminOnly()) return;

  const studentId = $("feeStudentId")?.textContent?.trim();
  const studentName = $("feeStudentName")?.textContent?.trim();

  if (!studentId || !studentName) return notify("প্রথমে শিক্ষার্থী খুঁজুন।");

  const items = feeItems.filter(f => f.name.trim() && Number(f.amount) > 0);
  const total = items.reduce((s, f) => s + Number(f.amount), 0);
  const paid = Number(val("feePaid") || 0);

  if (!items.length || paid < 0 || paid > total) {
    return notify("ফি ও জমার পরিমাণ যাচাই করুন।");
  }

  try {
    const receiptNo = "RC-" + Date.now().toString().slice(-8);
    const record = {
      receiptNo, studentId, studentName,
      className: $("feeClass").textContent,
      roll: $("feeRoll").textContent,
      items, total, paid, due: total - paid,
      date: val("feeDate") || today(),
      note: val("feeNote")
    };

    await saveRecord("fees", record);
    renderReceipt(record);
    feeItems = [];
    renderFeeItems();
    $("feePaid").value = "";
    notify("রশিদ সংরক্ষণ হয়েছে: " + receiptNo);
    await loadFeeReport();
  } catch (e) {
    notify("ফি সংরক্ষণ সমস্যা: " + e.message);
  }
}

function renderReceipt(f) {
  html("feeReceipt", `
    <div id="printableFeeReceipt" style="background:white;color:black;padding:20px">
      <h2 style="text-align:center">ইসলামপুর উচ্চ বিদ্যালয়</h2>
      <h3 style="text-align:center">টাকা জমার রশিদ</h3>
      <p>রশিদ নং: ${safe(f.receiptNo)}</p>
      <p>তারিখ: ${safe(f.date)}</p>
      <p>শিক্ষার্থীর নাম: ${safe(f.studentName)}</p>
      <p>শ্রেণি: ${safe(f.className)} | রোল: ${safe(f.roll)}</p>
      <table border="1" cellpadding="8" style="border-collapse:collapse;width:100%">
        <tr><th>বিবরণ</th><th>টাকা</th></tr>
        ${f.items.map(i => `<tr><td>${safe(i.name)}</td><td>${money(i.amount)}</td></tr>`).join("")}
        <tr><th>মোট</th><th>${money(f.total)}</th></tr>
        <tr><td>জমা</td><td>${money(f.paid)}</td></tr>
        <tr><td>বাকি</td><td>${money(f.due)}</td></tr>
      </table>
      <p>মন্তব্য: ${safe(f.note || "")}</p>
      <p style="text-align:right;margin-top:40px">আদায়কারীর স্বাক্ষর</p>
    </div>
  `);
}

if ($("printFeeReceipt")) {
  $("printFeeReceipt").addEventListener("click", () => printElement("printableFeeReceipt"));
}

// FEE REPORT
if ($("showFeeReport")) {
  $("showFeeReport").addEventListener("click", loadFeeReport);
}

async function loadFeeReport() {
  if (!adminOnly()) return;

  try {
    const month = val("feeReportMonth");
    const fees = await getAll("fees");
    const records = fees.filter(f => !month || String(f.date).startsWith(month));
    const total = records.reduce((s, f) => s + Number(f.total || 0), 0);
    const paid = records.reduce((s, f) => s + Number(f.paid || 0), 0);
    const due = records.reduce((s, f) => s + Number(f.due || 0), 0);

    $("feeReportTotal").textContent = money(total);
    $("feeReportPaid").textContent = money(paid);
    $("feeReportDue").textContent = money(due);

    html("feeReportResult", records.map(f => `
      <p>${safe(f.studentName)} | ${safe(f.receiptNo)}
      | মোট ${money(f.total)} | জমা ${money(f.paid)} | বাকি ${money(f.due)}</p>
    `).join("") || "কোনো রেকর্ড নেই।");
  } catch (e) {
    html("feeReportResult", safe(e.message));
  }
}

if ($("printFeeReport")) {
  $("printFeeReport").addEventListener("click", () => printElement("feeReportResult"));
}

// NOTICES
if ($("publishNotice")) {
  $("publishNotice").addEventListener("click", publishNotice);
}

async function publishNotice() {
  if (!adminOnly()) return;

  const title = val("noticeTitle");
  const text = val("noticeText");
  if (!title || !text) return notify("নোটিশ লিখুন।");

  try {
    await saveRecord("notices", {
      title, text, date: today(), published: true
    });
    $("noticeTitle").value = "";
    $("noticeText").value = "";
    notify("নোটিশ প্রকাশ হয়েছে।");
    await loadNotices();
    await loadDashboard();
  } catch (e) {
    notify(e.message);
  }
}

async function loadNotices() {
  if (!adminOnly()) return;

  try {
    const notices = await getAll("notices");
    html("noticeList", notices.map(n => `
      <div style="border:1px solid #ddd;padding:8px;margin:6px">
        <b>${safe(n.title)}</b>
        <p>${safe(n.text)}</p>
        <small>${safe(n.date)}</small>
        <button data-delnotice="${n.id}" class="danger">মুছুন</button>
      </div>
    `).join("") || "কোনো নোটিশ নেই।");

    document.querySelectorAll("[data-delnotice]").forEach(b =>
      b.addEventListener("click", async () => {
        if (!confirm("নোটিশ মুছবেন?")) return;
        try {
          await deleteDoc(doc(db, "notices", b.dataset.delnotice));
          await loadNotices();
          await loadDashboard();
        } catch (e) { notify(e.message); }
      })
    );
  } catch (e) {
    html("noticeList", safe(e.message));
  }
}

// RESULT SUBJECT ROWS
if ($("addResultSubject")) {
  $("addResultSubject").addEventListener("click", () => {
    const container = $("resultSubjectRows");
    if (!container) return;

    const row = document.createElement("div");
    row.className = "result-subject-row";
    row.innerHTML = `
      <input class="result-subject" placeholder="বিষয়">
      <input class="result-marks" type="number" min="0" placeholder="প্রাপ্ত নম্বর">
      <input class="result-full" type="number" min="1" placeholder="পূর্ণ নম্বর">
      <button type="button" class="danger">X</button>
    `;
    row.querySelector("button").addEventListener("click", () => row.remove());
    container.appendChild(row);
  });
}

function calculateGrade(percent) {
  if (percent >= 80) return "A+";
  if (percent >= 70) return "A";
  if (percent >= 60) return "A-";
  if (percent >= 50) return "B";
  if (percent >= 40) return "C";
  if (percent >= 33) return "D";
  return "F";
}

// SAVE RESULT
if ($("saveStudentResult")) {
  $("saveStudentResult").addEventListener("click", saveStudentResult);
}

async function saveStudentResult() {
  if (!adminOnly()) return;

  const exam = val("resultExam");
  const year = val("resultYear");
  const className = val("resultClass");
  const studentName = val("resultStudentName");
  const roll = val("resultRoll");

  if (!exam || !year || !className || !studentName || !roll) {
    return msg("resultAdminMessage", "সব তথ্য পূরণ করুন।");
  }

  const subjects = [...document.querySelectorAll(".result-subject-row")].map(row => ({
    subject: row.querySelector(".result-subject").value.trim(),
    marks: Number(row.querySelector(".result-marks").value || 0),
    fullMarks: Number(row.querySelector(".result-full").value || 0)
  })).filter(s => s.subject && s.fullMarks > 0);

  if (!subjects.length || subjects.some(s => s.marks < 0 || s.marks > s.fullMarks)) {
    return msg("resultAdminMessage", "বিষয় ও নম্বর সঠিকভাবে দিন।");
  }

  const total = subjects.reduce((s, x) => s + x.marks, 0);
  const fullMarks = subjects.reduce((s, x) => s + x.fullMarks, 0);
  const percentage = total / fullMarks * 100;

  try {
    await saveRecord("results", {
      exam, year, className, studentName, roll,
      subjects, total, fullMarks,
      percentage: Number(percentage.toFixed(2)),
      grade: calculateGrade(percentage),
      published: true
    });

    msg("resultAdminMessage", "ফলাফল প্রকাশ হয়েছে।", "green");
    await loadResultsAdmin();
  } catch (e) {
    msg("resultAdminMessage", "ফলাফল সমস্যা: " + e.message);
  }
}

async function loadResultsAdmin() {
  if (!adminOnly()) return;

  try {
    const results = await getAll("results");
    html("resultAdminMessage", results.map(r => `
      <div>
        ${safe(r.studentName)} | ${safe(r.className)}
        | রোল ${safe(r.roll)} | ${safe(r.exam)}
        | ${safe(r.year)} | ${safe(r.grade)}
        <button data-delresult="${r.id}" class="danger">মুছুন</button>
      </div>
    `).join("") || "কোনো ফলাফল নেই।");

    document.querySelectorAll("[data-delresult]").forEach(b =>
      b.addEventListener("click", async () => {
        if (!confirm("ফলাফল মুছবেন?")) return;
        try {
          await deleteDoc(doc(db, "results", b.dataset.delresult));
          await loadResultsAdmin();
        } catch (e) { notify(e.message); }
      })
    );
  } catch (e) {
    msg("resultAdminMessage", e.message);
  }
}

// PUBLIC RESULT SEARCH
if ($("searchPublicResult")) {
  $("searchPublicResult").addEventListener("click", searchPublicResult);
}

async function searchPublicResult() {
  const className = val("publicResultClass");
  const exam = val("publicResultExam");
  const year = val("publicResultYear");
  const roll = val("publicResultRoll");

  if (!className || !exam || !year || !roll) {
    return html("publicResultView", "সব তথ্য পূরণ করুন।");
  }

  try {
    const snap = await getDocs(query(
      collection(db, "results"),
      where("published", "==", true)
    ));

    const result = snap.docs.map(d => ({ id: d.id, ...d.data() })).find(r =>
      String(r.className) === className &&
      String(r.exam) === exam &&
      String(r.year) === year &&
      String(r.roll) === roll
    );

    if (!result) return html("publicResultView", "ফলাফল পাওয়া যায়নি।");

    html("publicResultView", `
      <div id="printableResult" style="background:white;color:black;padding:20px">
        <h2 style="text-align:center">ইসলামপুর উচ্চ বিদ্যালয়</h2>
        <h3 style="text-align:center">পরীক্ষার ফলাফল</h3>
        <p>নাম: ${safe(result.studentName)}</p>
        <p>শ্রেণি: ${safe(result.className)} | রোল: ${safe(result.roll)}</p>
        <p>পরীক্ষা: ${safe(result.exam)} | বছর: ${safe(result.year)}</p>
        <table border="1" cellpadding="8" style="border-collapse:collapse;width:100%">
          <tr><th>বিষয়</th><th>প্রাপ্ত নম্বর</th><th>পূর্ণ নম্বর</th></tr>
          ${result.subjects.map(s => `
            <tr><td>${safe(s.subject)}</td><td>${s.marks}</td><td>${s.fullMarks}</td></tr>
          `).join("")}
          <tr><th>মোট</th><th>${result.total}</th><th>${result.fullMarks}</th></tr>
        </table>
        <h3>গ্রেড: ${safe(result.grade)}</h3>
        <p>শতকরা নম্বর: ${result.percentage}%</p>
      </div>
      <button id="printPublicResult">ফলাফল প্রিন্ট</button>
    `);

    $("printPublicResult").addEventListener("click", () => {
      printElement("printableResult");
    });
  } catch (e) {
    html("publicResultView", "ফলাফল সমস্যা: " + safe(e.message));
  }
}

// PRINT FUNCTION
function printElement(elementId) {
  const element = $(elementId);
  if (!element) return notify("প্রিন্টের তথ্য পাওয়া যায়নি।");

  const win = window.open("", "_blank");
  if (!win) return notify("Pop-up অনুমতি দিন।");

  win.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>ইসলামপুর উচ্চ বিদ্যালয়</title>
      <style>
        body{font-family:Arial,"Noto Sans Bengali",sans-serif;margin:15mm;color:#111;background:white}
        table{width:100%;border-collapse:collapse}
        th,td{border:1px solid #222;padding:8px}
        @page{size:A4;margin:12mm}
      </style>
    </head>
    <body>${element.innerHTML}</body>
    </html>
  `);

  win.document.close();
  win.onload = () => {
    win.focus();
    win.print();
  };
}

// DEFAULT DATES
if ($("attendanceDate")) $("attendanceDate").value = today();
if ($("feeDate")) $("feeDate").value = today();
if ($("reportMonth")) $("reportMonth").value = today().slice(0, 7);
if ($("feeReportMonth")) $("feeReportMonth").value = today().slice(0, 7);

console.log("ইসলামপুর উচ্চ বিদ্যালয় সফটওয়্যার লোড হয়েছে।");
