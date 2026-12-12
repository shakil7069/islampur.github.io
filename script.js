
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
  getDoc,
  deleteDoc,
  doc,
  updateDoc,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

// ================= FIREBASE CONFIG =================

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

// ================= COMMON FUNCTIONS =================

let currentUser = null;
let questionDraft = [];
let lastReceipt = null;

const $ = id => document.getElementById(id);

const val = id => $(id)?.value?.trim() || "";

const say = (id, message) => {
  if ($(id)) $(id).textContent = message;
};

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[c]));

async function getAll(name) {
  const snapshot = await getDocs(collection(db, name));
  return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function saveData(name, data) {
  return addDoc(collection(db, name), {
    ...data,
    createdBy: currentUser?.uid || null,
    createdAt: serverTimestamp()
  });
}

async function removeData(name, id) {
  await deleteDoc(doc(db, name, id));
}

function showPage(page) {
  document.querySelectorAll(".page").forEach(p => {
    p.style.display = p.id === page ? "block" : "none";
  });

  document.querySelectorAll("[data-page]").forEach(b => {
    b.classList.toggle("active", b.dataset.page === page);
  });
}

function openPrintWindow(title, content) {
  const win = window.open("", "_blank");

  if (!win) {
    alert("প্রিন্ট করার জন্য Browser Pop-up অনুমতি দিন।");
    return;
  }

  win.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>${esc(title)}</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          padding: 25px;
          color: #111;
        }
        h1,h2,h3,p { text-align:center; }
        table {
          width:100%;
          border-collapse:collapse;
          margin-top:15px;
        }
        th,td {
          border:1px solid #333;
          padding:8px;
          text-align:center;
        }
        @page { size:A4; margin:15mm; }
        @media print {
          body { padding:0; }
        }
      </style>
    </head>
    <body>
      ${content}
      <script>
        window.onload = () => window.print();
      <\/script>
    </body>
    </html>
  `);

  win.document.close();
}

// ================= LOGIN =================

$("loginForm")?.addEventListener("submit", async e => {
  e.preventDefault();

  say("loginMessage", "লগইন হচ্ছে...");

  try {
    await signInWithEmailAndPassword(
      auth,
      val("email"),
      val("password")
    );
  } catch (error) {
    say("loginMessage", "লগইন সমস্যা: " + error.message);
  }
});

$("logoutBtn")?.addEventListener("click", async () => {
  await signOut(auth);
});

onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (!user) {
    if ($("loginPage")) $("loginPage").style.display = "block";
    if ($("appShell")) $("appShell").style.display = "none";
    return;
  }

  try {
    const profile = await getDoc(doc(db, "users", user.uid));

    if (!profile.exists() || profile.data().role !== "admin") {
      await signOut(auth);
      say("loginMessage", "এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই।");
      return;
    }

    if ($("loginPage")) $("loginPage").style.display = "none";
    if ($("appShell")) $("appShell").style.display = "block";

    await refreshAll();

  } catch (error) {
    say("loginMessage", "অনুমতি সমস্যা: " + error.message);
  }
});

// ================= NAVIGATION =================

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

// ================= DASHBOARD =================

async function refreshDashboard() {
  const students = await getAll("students");
  const teachers = await getAll("teachers");
  const notices = await getAll("notices");
  const papers = await getAll("papers");

  say("studentCount", students.length);
  say("teacherCount", teachers.length);
  say("noticeCount", notices.length);
  say("paperCount", papers.length);
}

async function refreshAll() {
  await refreshDashboard();
  await loadStudents();
  await loadTeachers();
  await loadAttendance();
  await loadNotices();
  await loadPapers();
  await loadFeeReport();
}

// ================= STUDENTS =================

$("addStudent")?.addEventListener("click", async () => {
  const name = val("studentName");
  const roll = val("studentRoll");
  const studentClass = val("studentClass");

  if (!name || !roll || !studentClass) {
    return alert("সব তথ্য পূরণ করুন।");
  }

  try {
    await saveData("students", {
      name,
      roll,
      studentClass,
      admissionCode: "IS-" + Date.now()
    });

    $("studentName").value = "";
    $("studentRoll").value = "";

    await loadStudents();
    await refreshDashboard();

    alert("শিক্ষার্থী ভর্তি সম্পন্ন হয়েছে।");

  } catch (error) {
    alert(error.message);
  }
});

async function loadStudents() {
  const students = await getAll("students");

  if (!$("studentList")) return;

  $("studentList").innerHTML = students.map(s => `
    <div class="list-item">
      ${esc(s.name)} | রোল: ${esc(s.roll)}
      | শ্রেণি: ${esc(s.studentClass)}
      <button data-delete-student="${s.id}">মুছুন</button>
    </div>
  `).join("");

  document.querySelectorAll("[data-delete-student]").forEach(btn => {
    btn.onclick = async () => {
      if (confirm("শিক্ষার্থী মুছবেন?")) {
        await removeData("students", btn.dataset.deleteStudent);
        await loadStudents();
        await refreshDashboard();
      }
    };
  });
}

// ================= TEACHERS =================

$("addTeacher")?.addEventListener("click", async () => {
  const name = val("teacherName");
  const subject = val("teacherSubject");
  const email = val("teacherEmail");

  if (!name || !subject) {
    return alert("শিক্ষকের নাম ও বিষয় লিখুন।");
  }

  await saveData("teachers", { name, subject, email });

  $("teacherName").value = "";
  $("teacherSubject").value = "";
  $("teacherEmail").value = "";

  await loadTeachers();
  await refreshDashboard();

  alert("শিক্ষক যোগ হয়েছে।");
});

async function loadTeachers() {
  const teachers = await getAll("teachers");

  if (!$("teacherList")) return;

  $("teacherList").innerHTML = teachers.map(t => `
    <div class="list-item">
      ${esc(t.name)} | ${esc(t.subject)}
      <button data-delete-teacher="${t.id}">মুছুন</button>
    </div>
  `).join("");

  document.querySelectorAll("[data-delete-teacher]").forEach(btn => {
    btn.onclick = async () => {
      if (confirm("শিক্ষক মুছবেন?")) {
        await removeData("teachers", btn.dataset.deleteTeacher);
        await loadTeachers();
        await refreshDashboard();
      }
    };
  });
}

// ================= ATTENDANCE =================

$("saveAttendance")?.addEventListener("click", async () => {
  const date = val("attendanceDate");
  const studentClass = val("attendanceClass");
  const roll = val("attendanceRoll");
  const status = val("attendanceStatus");

  if (!date || !studentClass || !roll || !status) {
    return alert("সব তথ্য পূরণ করুন।");
  }

  await saveData("attendance", {
    date,
    studentClass,
    roll,
    status
  });

  await loadAttendance();
  alert("হাজিরা সংরক্ষণ হয়েছে।");
});

async function loadAttendance() {
  const records = await getAll("attendance");

  if (!$("attendanceList")) return;

  $("attendanceList").innerHTML = records.map(a => `
    <div class="list-item">
      ${esc(a.date)} | ${esc(a.studentClass)}
      | রোল ${esc(a.roll)} | ${esc(a.status)}
    </div>
  `).join("");
}

// ================= MONTHLY ATTENDANCE REPORT =================

$("showReport")?.addEventListener("click", async () => {
  const month = val("reportMonth");

  if (!month) return alert("মাস নির্বাচন করুন।");

  const records = await getAll("attendance");
  const filtered = records.filter(a => a.date?.startsWith(month));

  const present = filtered.filter(a => a.status === "present").length;
  const absent = filtered.filter(a => a.status === "absent").length;

  if ($("reportResult")) {
    $("reportResult").innerHTML = `
      <h3>মাসিক হাজিরা রিপোর্ট: ${esc(month)}</h3>
      <p>মোট উপস্থিতি: ${present}</p>
      <p>মোট অনুপস্থিতি: ${absent}</p>
      <p>মোট রেকর্ড: ${filtered.length}</p>
    `;
  }
});

$("printReport")?.addEventListener("click", () => {
  openPrintWindow("হাজিরা রিপোর্ট", $("reportResult")?.innerHTML || "");
});

// ================= NOTICES =================

$("publishNotice")?.addEventListener("click", async () => {
  const title = val("noticeTitle");
  const message = val("noticeText");

  if (!title || !message) {
    return alert("নোটিশের শিরোনাম ও বিবরণ লিখুন।");
  }

  await saveData("notices", { title, message });

  $("noticeTitle").value = "";
  $("noticeText").value = "";

  await loadNotices();
  await refreshDashboard();

  alert("নোটিশ প্রকাশ হয়েছে।");
});

async function loadNotices() {
  const notices = await getAll("notices");

  if (!$("noticeList")) return;

  $("noticeList").innerHTML = notices.map(n => `
    <div class="list-item">
      <h3>${esc(n.title)}</h3>
      <p>${esc(n.message)}</p>
      <button data-delete-notice="${n.id}">মুছুন</button>
    </div>
  `).join("");

  document.querySelectorAll("[data-delete-notice]").forEach(btn => {
    btn.onclick = async () => {
      if (confirm("নোটিশ মুছবেন?")) {
        await removeData("notices", btn.dataset.deleteNotice);
        await loadNotices();
        await refreshDashboard();
      }
    };
  });
}

// ================= QUESTION PAPER =================

$("addQuestion")?.addEventListener("click", () => {
  const question = val("questionText");
  const marks = Number(val("questionMarks"));

  if (!question || !marks || marks <= 0) {
    return alert("প্রশ্ন ও সঠিক নম্বর লিখুন।");
  }

  questionDraft.push({
    question,
    marks,
    type: val("questionType"),
    options: [
      val("optionA"),
      val("optionB"),
      val("optionC"),
      val("optionD")
    ]
  });

  $("questionText").value = "";
  $("questionMarks").value = "";

  renderQuestionDraft();
});

function renderQuestionDraft() {
  if (!$("questionDraftList")) return;

  $("questionDraftList").innerHTML = questionDraft.map((q, i) => `
    <div class="list-item">
      ${i + 1}. ${esc(q.question)}
      (${q.marks} নম্বর)
      <button data-remove-question="${i}">মুছুন</button>
    </div>
  `).join("");

  document.querySelectorAll("[data-remove-question]").forEach(btn => {
    btn.onclick = () => {
      questionDraft.splice(Number(btn.dataset.removeQuestion), 1);
      renderQuestionDraft();
    };
  });
}

$("submitQuestionPaper")?.addEventListener("click", async () => {
  if (!questionDraft.length) {
    return alert("প্রথমে প্রশ্ন তৈরি করুন।");
  }

  await saveData("papers", {
    examName: val("examName"),
    studentClass: val("questionClass"),
    subject: val("questionSubject"),
    examDate: val("examDate"),
    examTime: val("examTime"),
    fullMarks: Number(val("fullMarks")),
    questions: questionDraft,
    status: "pending"
  });

  questionDraft = [];
  renderQuestionDraft();

  await loadPapers();
  await refreshDashboard();

  alert("প্রশ্নপত্র জমা হয়েছে।");
});

async function loadPapers() {
  const papers = await getAll("papers");

  if ($("myPapers")) {
    $("myPapers").innerHTML = papers.map(p => `
      <div class="list-item">
        ${esc(p.examName)} | ${esc(p.subject)}
        | ${esc(p.status)}
      </div>
    `).join("");
  }

  if ($("review")) {
    $("review").innerHTML = papers.map(p => `
      <div class="list-item">
        ${esc(p.examName)} | ${esc(p.subject)}
        | ${esc(p.status)}
        <button data-approve="${p.id}">অনুমোদন</button>
        <button data-reject="${p.id}">বাতিল</button>
      </div>
    `).join("");

    document.querySelectorAll("[data-approve]").forEach(btn => {
      btn.onclick = async () => {
        await updateDoc(doc(db, "papers", btn.dataset.approve), {
          status: "approved"
        });
        await loadPapers();
      };
    });

    document.querySelectorAll("[data-reject]").forEach(btn => {
      btn.onclick = async () => {
        await updateDoc(doc(db, "papers", btn.dataset.reject), {
          status: "rejected"
        });
        await loadPapers();
      };
    });
  }
}

// ================= FEES =================

let feeItems = [];

$("feeAddItem")?.addEventListener("click", () => {
  const description = prompt("ফি/খরচের নাম লিখুন:");
  if (!description) return;

  const amount = Number(prompt("টাকার পরিমাণ লিখুন:"));

  if (!Number.isFinite(amount) || amount <= 0) {
    return alert("সঠিক টাকার পরিমাণ দিন।");
  }

  feeItems.push({ description, amount });
  renderFeeItems();
});

function renderFeeItems() {
  if (!$("feeItems")) return;

  $("feeItems").innerHTML = feeItems.map((item, i) => `
    <div>${esc(item.description)}: ${item.amount} টাকা
      <button data-remove-fee="${i}">মুছুন</button>
    </div>
  `).join("");

  const total = feeItems.reduce((sum, item) => sum + item.amount, 0);
  say("feeGrandTotal", total);

  document.querySelectorAll("[data-remove-fee]").forEach(btn => {
    btn.onclick = () => {
      feeItems.splice(Number(btn.dataset.removeFee), 1);
      renderFeeItems();
    };
  });
}

$("feeFindStudent")?.addEventListener("click", async () => {
  const code = val("feeAdmissionCode");

  const students = await getAll("students");
  const student = students.find(s => s.admissionCode === code);

  if (!student) return alert("শিক্ষার্থী পাওয়া যায়নি।");

  say("feeStudentName", student.name);
  say("feeClass", student.studentClass);
  say("feeRoll", student.roll);
  say("feeStudentId", student.id);
});

$("saveFee")?.addEventListener("click", async () => {
  const total = feeItems.reduce((sum, item) => sum + item.amount, 0);
  const paid = Number(val("feePaid"));

  if (!val("feeStudentId") || total <= 0) {
    return alert("শিক্ষার্থী খুঁজে ফি যোগ করুন।");
  }

  if (!Number.isFinite(paid) || paid < 0 || paid > total) {
    return alert("পরিশোধিত টাকার পরিমাণ ঠিক করুন।");
  }

  const receipt = {
    studentId: val("feeStudentId"),
    studentName: val("feeStudentName"),
    studentClass: val("feeClass"),
    roll: val("feeRoll"),
    items: feeItems,
    total,
    paid,
    due: total - paid,
    date: val("feeDate") || new Date().toISOString().slice(0, 10),
    note: val("feeNote")
  };

  const result = await saveData("fees", receipt);

  lastReceipt = { ...receipt, id: result.id };

  await printFeeReceipt();

  feeItems = [];
  renderFeeItems();

  await loadFeeReport();
});

function printFeeReceipt() {
  if (!lastReceipt) return;

  const r = lastReceipt;

  openPrintWindow("ফি রশিদ", `
    <h1>ইসলামপুর উচ্চ বিদ্যালয়</h1>
    <h2>ফি আদায়ের রশিদ</h2>
    <p>রশিদ নম্বর: ${esc(r.id)}</p>
    <p>নাম: ${esc(r.studentName)}</p>
    <p>শ্রেণি: ${esc(r.studentClass)} | রোল: ${esc(r.roll)}</p>
    <table>
      <tr><th>বিবরণ</th><th>টাকা</th></tr>
      ${r.items.map(i => `
        <tr><td>${esc(i.description)}</td><td>${i.amount}</td></tr>
      `).join("")}
      <tr><th>মোট</th><th>${r.total}</th></tr>
      <tr><td>জমা</td><td>${r.paid}</td></tr>
      <tr><td>বাকি</td><td>${r.due}</td></tr>
    </table>
    <p>তারিখ: ${esc(r.date)}</p>
  `);
}

$("printFeeReceipt")?.addEventListener("click", printFeeReceipt);

async function loadFeeReport() {
  const fees = await getAll("fees");

  const month = val("feeReportMonth");
  const filtered = month
    ? fees.filter(f => f.date?.startsWith(month))
    : fees;

  const total = filtered.reduce((s, f) => s + f.total, 0);
  const paid = filtered.reduce((s, f) => s + f.paid, 0);
  const due = filtered.reduce((s, f) => s + f.due, 0);

  say("feeReportTotal", total);
  say("feeReportPaid", paid);
  say("feeReportDue", due);

  if ($("feeReportResult")) {
    $("feeReportResult").innerHTML = filtered.map(f => `
      <div class="list-item">
        ${esc(f.studentName)} | রোল ${esc(f.roll)}
        | মোট ${f.total} | জমা ${f.paid} | বাকি ${f.due}
      </div>
    `).join("");
  }
}

$("showFeeReport")?.addEventListener("click", loadFeeReport);

$("printFeeReport")?.addEventListener("click", () => {
  openPrintWindow(
    "ফি রিপোর্ট",
    $("feeReportResult")?.innerHTML || ""
  );
});

// ================= EXAM RESULTS =================

// Grading policy: confirm with school before official use.
function calculateGrade(mark, fullMarks) {
  const percentage = (mark / fullMarks) * 100;

  if (percentage >= 80) return { grade: "A+", point: 5 };
  if (percentage >= 70) return { grade: "A", point: 4 };
  if (percentage >= 60) return { grade: "A-", point: 3.5 };
  if (percentage >= 50) return { grade: "B", point: 3 };
  if (percentage >= 40) return { grade: "C", point: 2 };
  if (percentage >= 33) return { grade: "D", point: 1 };

  return { grade: "F", point: 0 };
}

function addResultSubjectRow() {
  const container = $("resultSubjectRows");
  if (!container) return;

  const row = document.createElement("div");
  row.className = "result-subject-row";

  row.innerHTML = `
    <input class="result-subject" placeholder="বিষয়ের নাম">
    <input class="result-full" type="number" min="1" placeholder="পূর্ণমান">
    <input class="result-obtained" type="number" min="0" placeholder="প্রাপ্ত নম্বর">
    <button type="button" class="remove-result-subject">মুছুন</button>
  `;

  row.querySelector(".remove-result-subject").onclick = () => row.remove();

  container.appendChild(row);
}

$("addResultSubject")?.addEventListener("click", addResultSubjectRow);

if ($("resultSubjectRows") && !$("resultSubjectRows").children.length) {
  addResultSubjectRow();
}

$("saveStudentResult")?.addEventListener("click", async () => {
  try {
    const examName = val("resultExam");
    const year = Number(val("resultYear"));
    const studentClass = val("resultClass");
    const studentName = val("resultStudentName");
    const roll = val("resultRoll");

    if (!examName || !year || !studentClass || !studentName || !roll) {
      return alert("পরীক্ষা, বছর, শ্রেণি, নাম ও রোল পূরণ করুন।");
    }

    const rows = [...document.querySelectorAll(".result-subject-row")];

    if (!rows.length) return alert("কমপক্ষে একটি বিষয় যোগ করুন।");

    const subjects = rows.map(row => ({
      subject: row.querySelector(".result-subject").value.trim(),
      fullMarks: Number(row.querySelector(".result-full").value),
      obtained: Number(row.querySelector(".result-obtained").value)
    }));

    for (const s of subjects) {
      if (
        !s.subject ||
        !Number.isFinite(s.fullMarks) ||
        !Number.isFinite(s.obtained) ||
        s.fullMarks <= 0 ||
        s.obtained < 0 ||
        s.obtained > s.fullMarks
      ) {
        return alert("প্রতিটি বিষয়ের নাম ও নম্বর সঠিকভাবে পূরণ করুন।");
      }
    }

    const totalFull = subjects.reduce((sum, s) => sum + s.fullMarks, 0);
    const totalObtained = subjects.reduce((sum, s) => sum + s.obtained, 0);
    const percentage = totalObtained / totalFull * 100;

    const grades = subjects.map(s =>
      calculateGrade(s.obtained, s.fullMarks)
    );

    const failed = grades.some(g => g.point === 0);
    const gpa = failed
      ? 0
      : grades.reduce((sum, g) => sum + g.point, 0) / grades.length;

    const result = {
      examName,
      year,
      studentClass,
      studentName,
      roll,
      subjects,
      totalFull,
      totalObtained,
      percentage,
      gpa: Number(gpa.toFixed(2)),
      grade: failed ? "F" : gpa >= 5 ? "A+" : "পাস",
      published: true,
      updatedAt: serverTimestamp()
    };

    const existing = await getDocs(query(
      collection(db, "results"),
      where("examName", "==", examName),
      where("year", "==", year),
      where("studentClass", "==", studentClass),
      where("roll", "==", roll)
    ));

    if (!existing.empty) {
      await updateDoc(
        doc(db, "results", existing.docs[0].id),
        result
      );
    } else {
      await saveData("results", result);
    }

    say("resultAdminMessage", "ফলাফল প্রকাশ হয়েছে।");
    alert("ফলাফল সফলভাবে প্রকাশ হয়েছে।");

  } catch (error) {
    alert("ফলাফল সংরক্ষণ সমস্যা: " + error.message);
  }
});

// ================= PUBLIC RESULT SEARCH =================

$("searchPublicResult")?.addEventListener("click", async () => {
  try {
    const studentClass = val("publicResultClass");
    const examName = val("publicResultExam");
    const year = Number(val("publicResultYear"));
    const roll = val("publicResultRoll");

    if (!studentClass || !examName || !year || !roll) {
      return alert("সব তথ্য পূরণ করুন।");
    }

    const resultQuery = query(
      collection(db, "results"),
      where("studentClass", "==", studentClass),
      where("examName", "==", examName),
      where("year", "==", year),
      where("roll", "==", roll),
      where("published", "==", true)
    );

    const snapshot = await getDocs(resultQuery);

    if (snapshot.empty) {
      $("publicResultView").innerHTML =
        "<p>কোনো ফলাফল পাওয়া যায়নি। তথ্য আবার যাচাই করুন।</p>";
      return;
    }

    const r = snapshot.docs[0].data();

    const markup = `
      <div id="resultMarksheet">
        <h1>ইসলামপুর উচ্চ বিদ্যালয়</h1>
        <h2>পরীক্ষার ফলাফল</h2>
        <p>পরীক্ষা: ${esc(r.examName)}</p>
        <p>শিক্ষাবর্ষ: ${esc(r.year)}</p>
        <p>শিক্ষার্থীর নাম: ${esc(r.studentName)}</p>
        <p>শ্রেণি: ${esc(r.studentClass)} | রোল: ${esc(r.roll)}</p>

        <table>
          <tr>
            <th>বিষয়</th>
            <th>পূর্ণমান</th>
            <th>প্রাপ্ত নম্বর</th>
            <th>গ্রেড</th>
          </tr>

          ${r.subjects.map(s => {
            const g = calculateGrade(s.obtained, s.fullMarks);
            return `
              <tr>
                <td>${esc(s.subject)}</td>
                <td>${s.fullMarks}</td>
                <td>${s.obtained}</td>
                <td>${g.grade}</td>
              </tr>
            `;
          }).join("")}

          <tr>
            <th>মোট</th>
            <th>${r.totalFull}</th>
            <th>${r.totalObtained}</th>
            <th></th>
          </tr>
        </table>

        <h3>GPA: ${r.gpa}</h3>
        <h3>ফলাফল: ${esc(r.grade)}</h3>
      </div>

      <button id="printStudentMarksheet">মার্কশিট প্রিন্ট / PDF</button>
    `;

    $("publicResultView").innerHTML = markup;

    $("printStudentMarksheet").onclick = () => {
      openPrintWindow("পরীক্ষার মার্কশিট", markup);
    };

  } catch (error) {
    $("publicResultView").textContent =
      "ফলাফল দেখাতে সমস্যা: " + error.message;
  }
});

// ================= END =================

console.log("ইসলামপুর উচ্চ বিদ্যালয় ম্যানেজমেন্ট সফটওয়্যার চালু হয়েছে।");
