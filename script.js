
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

import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js";

// ================ FIREBASE CONFIG ================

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
const storage = getStorage(app);

// ================ COMMON ================

let currentUser = null;
let questionDraft = [];
let feeItems = [];
let lastReceipt = null;

const $ = id => document.getElementById(id);

const val = id => $(id)?.value?.trim() || "";

const setVal = (id, value) => {
  if ($(id)) $(id).value = value ?? "";
};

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

function errorText(error) {
  return error?.code || error?.message || "অজানা সমস্যা";
}

async function getAll(name) {
  const snapshot = await getDocs(collection(db, name));
  return snapshot.docs.map(d => ({
    id: d.id,
    ...d.data()
  }));
}

async function saveData(name, data) {
  if (!currentUser) throw new Error("অ্যাডমিন লগইন করা নেই।");

  return addDoc(collection(db, name), {
    ...data,
    createdBy: currentUser.uid,
    createdAt: serverTimestamp()
  });
}

async function removeData(name, id) {
  await deleteDoc(doc(db, name, id));
}

function showPage(page) {
  document.querySelectorAll(".page").forEach(p => {
    p.classList.toggle("active", p.id === page);
  });

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });
}

function openPrintWindow(title, content) {
  const win = window.open("", "_blank");

  if (!win) {
    alert("প্রিন্ট করার জন্য Browser Pop-up অনুমতি চালু করুন।");
    return;
  }

  win.document.write(`
    <!doctype html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>${esc(title)}</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          padding: 20px;
          color: #111;
        }
        h1,h2,h3,p { text-align:center; }
        table {
          width:100%;
          border-collapse:collapse;
          margin-top:12px;
        }
        th,td {
          border:1px solid #333;
          padding:8px;
          text-align:center;
        }
        img { max-width:100%; }
        @page { size:A4; margin:12mm; }
        @media print { body { padding:0; } }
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

// ================ LOGIN FIX ================

$("loginForm")?.addEventListener("submit", async e => {
  e.preventDefault();

  const email = val("email");
  const password = $("password")?.value || "";
  const button = $("loginBtn");

  if (!email || !password) {
    say("loginMessage", "ইমেইল ও পাসওয়ার্ড দিন।");
    return;
  }

  if (button) {
    button.disabled = true;
    button.textContent = "লগইন হচ্ছে...";
  }

  say("loginMessage", "Firebase যাচাই করছে...");

  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    console.error("Login Error:", error);
    say("loginMessage", "লগইন সমস্যা: " + errorText(error));

    if (button) {
      button.disabled = false;
      button.textContent = "লগইন";
    }
  }
});

$("logoutBtn")?.addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    alert("লগআউট সমস্যা: " + errorText(error));
  }
});

let authCheckRunning = false;

onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (!user) {
    if ($("loginPage")) $("loginPage").style.display = "block";
    if ($("appShell")) $("appShell").style.display = "none";

    if ($("loginBtn")) {
      $("loginBtn").disabled = false;
      $("loginBtn").textContent = "লগইন";
    }

    authCheckRunning = false;
    return;
  }

  if (authCheckRunning) return;
  authCheckRunning = true;

  say("loginMessage", "অ্যাডমিন অনুমতি যাচাই হচ্ছে...");

  try {
    const profile = await getDoc(doc(db, "users", user.uid));

    if (!profile.exists()) {
      say("loginMessage", "অ্যাডমিন প্রোফাইল পাওয়া যায়নি।");
      await signOut(auth);
      return;
    }

    if (profile.data().role !== "admin") {
      say("loginMessage", "এই অ্যাকাউন্টে অ্যাডমিন অনুমতি নেই।");
      await signOut(auth);
      return;
    }

    if ($("loginPage")) $("loginPage").style.display = "none";
    if ($("appShell")) $("appShell").style.display = "block";

    say("userInfo", user.email || "Admin");

    try {
      await refreshAll();
      console.log("Dashboard loaded successfully.");
    } catch (loadError) {
      console.error("Dashboard Load Error:", loadError);
      alert("লগইন হয়েছে, কিন্তু তথ্য লোড হয়নি: " + errorText(loadError));
    }

  } catch (error) {
    console.error("Admin Verification Error:", error);

    say("loginMessage", "অ্যাডমিন যাচাই সমস্যা: " + errorText(error));

    if ($("loginPage")) $("loginPage").style.display = "block";
    if ($("appShell")) $("appShell").style.display = "none";

    await signOut(auth).catch(console.error);
  } finally {
    authCheckRunning = false;
  }
});

// ================ NAVIGATION ================

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

// ================ DASHBOARD ================

async function refreshDashboard() {
  const [students, teachers, notices, papers] = await Promise.all([
    getAll("students"),
    getAll("teachers"),
    getAll("notices"),
    getAll("papers")
  ]);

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

// ================ STUDENTS ================

$("addStudent")?.addEventListener("click", async () => {
  try {
    const name = val("studentName");
    const roll = val("studentRoll");
    const studentClass = val("studentClass");
    const photoFile = $("studentPhoto")?.files?.[0];

    if (!name || !roll || !studentClass) {
      return alert("নাম, রোল ও শ্রেণি পূরণ করুন।");
    }

    if (!photoFile) {
      return alert("শিক্ষার্থীর ছবি নির্বাচন করুন।");
    }

    if (!photoFile.type.startsWith("image/")) {
      return alert("শুধু ছবি নির্বাচন করুন।");
    }

    if (photoFile.size > 2 * 1024 * 1024) {
      return alert("ছবির সাইজ ২ MB-এর মধ্যে রাখুন।");
    }

    const studentId = "IS-" + new Date().getFullYear() + "-" + Date.now();

    const photoRef = ref(storage, "student-photos/" + studentId);

    await uploadBytes(photoRef, photoFile, {
      contentType: photoFile.type
    });

    const photoURL = await getDownloadURL(photoRef);

    await saveData("students", {
      studentId,
      admissionCode: studentId,
      name,
      roll,
      studentClass,
      photoURL,
      academicYear: new Date().getFullYear()
    });

    setVal("studentName", "");
    setVal("studentRoll", "");
    setVal("studentClass", "");

    if ($("studentPhoto")) $("studentPhoto").value = "";

    await loadStudents();
    await refreshDashboard();

    alert("শিক্ষার্থী ভর্তি সফল হয়েছে।");

  } catch (error) {
    console.error(error);
    alert("শিক্ষার্থী সংরক্ষণ সমস্যা: " + errorText(error));
  }
});

async function loadStudents() {
  const students = await getAll("students");
  const list = $("studentList");

  if (!list) return;

  list.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>ছবি</th>
          <th>নাম</th>
          <th>আইডি</th>
          <th>শ্রেণি</th>
          <th>রোল</th>
          <th>কাজ</th>
        </tr>
      </thead>
      <tbody>
        ${students.map(s => `
          <tr>
            <td>
              ${s.photoURL
                ? `<img class="student-photo" src="${esc(s.photoURL)}" alt="ছবি">`
                : ""}
            </td>
            <td>${esc(s.name)}</td>
            <td>${esc(s.studentId || s.admissionCode)}</td>
            <td>${esc(s.studentClass)}</td>
            <td>${esc(s.roll)}</td>
            <td>
              <button data-card-student="${esc(s.id)}">আইডি কার্ড</button>
              <button class="danger" data-delete-student="${esc(s.id)}">মুছুন</button>
            </td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;

  list.querySelectorAll("[data-card-student]").forEach(button => {
    button.onclick = () => generateStudentIdCard(button.dataset.cardStudent);
  });

  list.querySelectorAll("[data-delete-student]").forEach(button => {
    button.onclick = async () => {
      if (!confirm("এই শিক্ষার্থী মুছবেন?")) return;

      try {
        await removeData("students", button.dataset.deleteStudent);
        await loadStudents();
        await refreshDashboard();
      } catch (error) {
        alert("মুছতে সমস্যা: " + errorText(error));
      }
    };
  });
}

async function generateStudentIdCard(documentId) {
  try {
    const studentDoc = await getDoc(doc(db, "students", documentId));

    if (!studentDoc.exists()) {
      return alert("শিক্ষার্থী পাওয়া যায়নি।");
    }

    const s = studentDoc.data();
    const studentId = s.studentId || s.admissionCode || documentId;

    const container = $("studentIdCard");
    if (!container) return;

    container.innerHTML = `
      <div class="id-card" id="studentCard">
        <h3>ইসলামপুর উচ্চ বিদ্যালয়</h3>
        <p><b>STUDENT ID CARD</b></p>
        <img class="photo" src="${esc(s.photoURL || "")}" alt="শিক্ষার্থীর ছবি">
        <h3>${esc(s.name)}</h3>
        <p><b>Student ID:</b> ${esc(studentId)}</p>
        <p><b>শ্রেণি:</b> ${esc(s.studentClass)}</p>
        <p><b>রোল:</b> ${esc(s.roll)}</p>
        <p><b>শিক্ষাবর্ষ:</b> ${esc(s.academicYear || "")}</p>
        <div id="studentQR" class="qr"></div>
        <p>প্রধান শিক্ষকের স্বাক্ষর</p>
      </div>
    `;

    if (typeof QRCode === "undefined") {
      return alert("QR Code লাইব্রেরি লোড হয়নি।");
    }

    new QRCode($("studentQR"), {
      text: studentId,
      width: 90,
      height: 90
    });

    container.scrollIntoView({ behavior: "smooth" });

  } catch (error) {
    alert("আইডি কার্ড সমস্যা: " + errorText(error));
  }
}

$("printStudentId")?.addEventListener("click", () => {
  const card = $("studentCard");

  if (!card) return alert("আগে তালিকা থেকে আইডি কার্ড নির্বাচন করুন।");

  openPrintWindow("Student ID Card", card.outerHTML);
});

// ================ TEACHERS ================

$("addTeacher")?.addEventListener("click", async () => {
  const name = val("teacherName");
  const subject = val("teacherSubject");
  const email = val("teacherEmail");

  if (!name || !subject) return alert("নাম ও বিষয় লিখুন।");

  try {
    await saveData("teachers", { name, subject, email });

    setVal("teacherName", "");
    setVal("teacherSubject", "");
    setVal("teacherEmail", "");

    await loadTeachers();
    await refreshDashboard();

    alert("শিক্ষক সংরক্ষণ হয়েছে।");

  } catch (error) {
    alert("শিক্ষক সংরক্ষণ সমস্যা: " + errorText(error));
  }
});

async function loadTeachers() {
  const teachers = await getAll("teachers");
  if (!$("teacherList")) return;

  $("teacherList").innerHTML = `
    <table>
      <thead>
        <tr><th>নাম</th><th>বিষয়</th><th>ইমেইল</th><th>কাজ</th></tr>
      </thead>
      <tbody>
        ${teachers.map(t => `
          <tr>
            <td>${esc(t.name)}</td>
            <td>${esc(t.subject)}</td>
            <td>${esc(t.email || "")}</td>
            <td><button class="danger" data-delete-teacher="${esc(t.id)}">মুছুন</button></td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;

  $("teacherList").querySelectorAll("[data-delete-teacher]").forEach(button => {
    button.onclick = async () => {
      if (!confirm("শিক্ষক মুছবেন?")) return;

      try {
        await removeData("teachers", button.dataset.deleteTeacher);
        await loadTeachers();
        await refreshDashboard();
      } catch (error) {
        alert(errorText(error));
      }
    };
  });
}

// ================ ATTENDANCE ================

$("saveAttendance")?.addEventListener("click", async () => {
  const date = val("attendanceDate");
  const studentClass = val("attendanceClass");
  const roll = val("attendanceRoll");
  const status = val("attendanceStatus");

  if (!date || !studentClass || !roll || !status) {
    return alert("সব তথ্য পূরণ করুন।");
  }

  try {
    await saveData("attendance", {
      date,
      studentClass,
      roll,
      status
    });

    await loadAttendance();
    alert("হাজিরা সংরক্ষণ হয়েছে।");

  } catch (error) {
    alert("হাজিরা সংরক্ষণ সমস্যা: " + errorText(error));
  }
});

async function loadAttendance() {
  const records = await getAll("attendance");
  if (!$("attendanceList")) return;

  $("attendanceList").innerHTML = `
    <table>
      <thead>
        <tr><th>তারিখ</th><th>শ্রেণি</th><th>রোল</th><th>অবস্থা</th></tr>
      </thead>
      <tbody>
        ${records.map(a => `
          <tr>
            <td>${esc(a.date)}</td>
            <td>${esc(a.studentClass)}</td>
            <td>${esc(a.roll)}</td>
            <td>${esc(a.status)}</td>
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

// ================ ATTENDANCE REPORT ================

$("showReport")?.addEventListener("click", async () => {
  const month = val("reportMonth");
  if (!month) return alert("মাস নির্বাচন করুন।");

  try {
    const records = await getAll("attendance");
    const filtered = records.filter(a => a.date?.startsWith(month));

    const present = filtered.filter(a => a.status === "উপস্থিত").length;
    const absent = filtered.filter(a => a.status === "অনুপস্থিত").length;
    const leave = filtered.filter(a => a.status === "ছুটি").length;

    $("reportResult").innerHTML = `
      <h3>মাসিক হাজিরা রিপোর্ট: ${esc(month)}</h3>
      <p>উপস্থিত: ${present}</p>
      <p>অনুপস্থিত: ${absent}</p>
      <p>ছুটি: ${leave}</p>
      <p>মোট রেকর্ড: ${filtered.length}</p>
    `;
  } catch (error) {
    alert("রিপোর্ট সমস্যা: " + errorText(error));
  }
});

$("printReport")?.addEventListener("click", () => {
  openPrintWindow("হাজিরা রিপোর্ট", $("reportResult")?.innerHTML || "");
});

// ================ QUESTION PAPER ================

$("addQuestion")?.addEventListener("click", () => {
  const question = val("questionText");
  const marks = Number(val("questionMarks"));

  if (!question || !Number.isFinite(marks) || marks <= 0) {
    return alert("প্রশ্ন ও নম্বর লিখুন।");
  }

  questionDraft.push({
    question,
    marks,
    type: val("questionType"),
    subQuestions: [
      val("subA"), val("subB"), val("subC"), val("subD")
    ],
    options: [
      val("optionA"), val("optionB"), val("optionC"), val("optionD")
    ]
  });

  [
    "questionText", "questionMarks",
    "subA", "subB", "subC", "subD",
    "optionA", "optionB", "optionC", "optionD"
  ].forEach(id => setVal(id, ""));

  renderQuestionDraft();
});

function renderQuestionDraft() {
  if (!$("questionDraftList")) return;

  $("questionDraftList").innerHTML = questionDraft.map((q, i) => `
    <div class="card">
      <b>${i + 1}. ${esc(q.question)}</b>
      <p>ধরন: ${esc(q.type)} | নম্বর: ${q.marks}</p>
      ${q.subQuestions.filter(Boolean).map((s, n) =>
        `<p>${["ক", "খ", "গ", "ঘ"][n]}) ${esc(s)}</p>`
      ).join("")}
      ${q.options.filter(Boolean).map((s, n) =>
        `<p>${["ক", "খ", "গ", "ঘ"][n]}. ${esc(s)}</p>`
      ).join("")}
      <button data-remove-question="${i}" class="danger">মুছুন</button>
    </div>
  `).join("");

  $("questionDraftList").querySelectorAll("[data-remove-question]").forEach(button => {
    button.onclick = () => {
      questionDraft.splice(Number(button.dataset.removeQuestion), 1);
      renderQuestionDraft();
    };
  });
}

$("submitQuestionPaper")?.addEventListener("click", async () => {
  if (!questionDraft.length) return alert("প্রথমে প্রশ্ন যোগ করুন।");

  const examName = val("examName");
  const studentClass = val("questionClass");
  const subject = val("questionSubject");
  const fullMarks = Number(val("fullMarks"));

  if (!examName || !studentClass || !subject || !fullMarks || fullMarks <= 0) {
    return alert("পরীক্ষা, শ্রেণি, বিষয় ও পূর্ণমান পূরণ করুন।");
  }

  try {
    await saveData("papers", {
      examName,
      studentClass,
      subject,
      examDate: val("examDate"),
      examTime: val("examTime"),
      fullMarks,
      questions: questionDraft,
      status: "pending"
    });

    questionDraft = [];
    renderQuestionDraft();

    await loadPapers();
    await refreshDashboard();

    alert("প্রশ্নপত্র জমা হয়েছে।");

  } catch (error) {
    alert("প্রশ্নপত্র জমা সমস্যা: " + errorText(error));
  }
});

async function loadPapers() {
  const papers = await getAll("papers");

  if ($("myQuestionPapers")) {
    $("myQuestionPapers").innerHTML = papers.map(p => `
      <div class="card">
        <b>${esc(p.examName)}</b>
        <p>শ্রেণি: ${esc(p.studentClass)} | বিষয়: ${esc(p.subject)}</p>
        <p>অবস্থা: ${esc(p.status)}</p>
      </div>
    `).join("");
  }

  if ($("pendingQuestionPapers")) {
    $("pendingQuestionPapers").innerHTML = papers.map(p => `
      <div class="card">
        <b>${esc(p.examName)}</b>
        <p>শ্রেণি: ${esc(p.studentClass)} | বিষয়: ${esc(p.subject)}</p>
        <p>অবস্থা: ${esc(p.status)}</p>
        <button data-approve="${esc(p.id)}">অনুমোদন</button>
        <button class="danger" data-reject="${esc(p.id)}">বাতিল</button>
      </div>
    `).join("");

    $("pendingQuestionPapers").querySelectorAll("[data-approve]").forEach(button => {
      button.onclick = async () => {
        try {
          await updateDoc(doc(db, "papers", button.dataset.approve), {
            status: "approved"
          });
          await loadPapers();
        } catch (error) {
          alert(errorText(error));
        }
      };
    });

    $("pendingQuestionPapers").querySelectorAll("[data-reject]").forEach(button => {
      button.onclick = async () => {
        try {
          await updateDoc(doc(db, "papers", button.dataset.reject), {
            status: "rejected"
          });
          await loadPapers();
        } catch (error) {
          alert(errorText(error));
        }
      };
    });
  }
}

// ================ FEES ================

$("feeAddItem")?.addEventListener("click", () => {
  const description = prompt("ফি/খরচের নাম লিখুন:");
  if (!description?.trim()) return;

  const amount = Number(prompt("টাকার পরিমাণ লিখুন:"));

  if (!Number.isFinite(amount) || amount <= 0) {
    return alert("সঠিক টাকার পরিমাণ দিন।");
  }

  feeItems.push({
    description: description.trim(),
    amount
  });

  renderFeeItems();
});

function renderFeeItems() {
  if (!$("feeItems")) return;

  $("feeItems").innerHTML = feeItems.map((item, i) => `
    <div class="fee-line">
      <input value="${esc(item.description)}" readonly>
      <input value="${item.amount}" readonly>
      <button data-remove-fee="${i}" class="danger">মুছুন</button>
    </div>
  `).join("");

  const total = feeItems.reduce((sum, item) => sum + item.amount, 0);
  setVal("feeGrandTotal", total);

  $("feeItems").querySelectorAll("[data-remove-fee]").forEach(button => {
    button.onclick = () => {
      feeItems.splice(Number(button.dataset.removeFee), 1);
      renderFeeItems();
    };
  });
}

$("feeFindStudent")?.addEventListener("click", async () => {
  try {
    const code = val("feeAdmissionCode");
    if (!code) return alert("ভর্তি কোড বা আইডি লিখুন।");

    const students = await getAll("students");

    const student = students.find(s =>
      s.admissionCode === code || s.studentId === code
    );

    if (!student) return alert("শিক্ষার্থী পাওয়া যায়নি।");

    setVal("feeStudentName", student.name);
    setVal("feeClass", student.studentClass);
    setVal("feeRoll", student.roll);
    setVal("feeStudentId", student.id);

  } catch (error) {
    alert("শিক্ষার্থী খুঁজতে সমস্যা: " + errorText(error));
  }
});

$("saveFee")?.addEventListener("click", async () => {
  try {
    const total = feeItems.reduce((sum, item) => sum + item.amount, 0);
    const paid = Number(val("feePaid"));

    if (!val("feeStudentId") || total <= 0) {
      return alert("শিক্ষার্থী খুঁজে ফি যোগ করুন।");
    }

    if (!Number.isFinite(paid) || paid < 0 || paid > total) {
      return alert("জমার টাকা সঠিকভাবে লিখুন।");
    }

    const receipt = {
      studentId: val("feeStudentId"),
      studentName: val("feeStudentName"),
      studentClass: val("feeClass"),
      roll: val("feeRoll"),
      items: feeItems.map(item => ({ ...item })),
      total,
      paid,
      due: total - paid,
      date: val("feeDate") || new Date().toISOString().slice(0, 10),
      note: val("feeNote")
    };

    const result = await saveData("fees", receipt);
    lastReceipt = { ...receipt, id: result.id };

    $("feeReceipt").innerHTML = `
      <p><b>রশিদ সংরক্ষণ হয়েছে।</b></p>
      <p>রশিদ নম্বর: ${esc(result.id)}</p>
      <p>শিক্ষার্থী: ${esc(receipt.studentName)}</p>
      <p>মোট: ${total} টাকা | জমা: ${paid} টাকা | বাকি: ${total - paid} টাকা</p>
    `;

    if ($("printFeeReceipt")) {
      $("printFeeReceipt").style.display = "inline-block";
    }

    feeItems = [];
    renderFeeItems();

    await loadFeeReport();

    alert("ফি সংরক্ষণ হয়েছে। এখন রশিদ প্রিন্ট বাটনে চাপ দিন।");

  } catch (error) {
    alert("ফি সংরক্ষণ সমস্যা: " + errorText(error));
  }
});

function printFeeReceipt() {
  if (!lastReceipt) {
    return alert("আগে ফি সংরক্ষণ করুন।");
  }

  const r = lastReceipt;

  const receiptHTML = `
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
    <p>মন্তব্য: ${esc(r.note || "")}</p>
    <br><br>
    <p>আদায়কারীর স্বাক্ষর __________________</p>
  `;

  openPrintWindow("ফি রশিদ", receiptHTML);
}

$("printFeeReceipt")?.addEventListener("click", printFeeReceipt);

// ================ FEE REPORT ================

async function loadFeeReport() {
  const fees = await getAll("fees");
  const month = val("feeReportMonth");

  const filtered = month
    ? fees.filter(f => f.date?.startsWith(month))
    : fees;

  const total = filtered.reduce((s, f) => s + Number(f.total || 0), 0);
  const paid = filtered.reduce((s, f) => s + Number(f.paid || 0), 0);
  const due = filtered.reduce((s, f) => s + Number(f.due || 0), 0);

  say("feeReportTotal", total);
  say("feeReportPaid", paid);
  say("feeReportDue", due);

  if ($("feeReportResult")) {
    $("feeReportResult").innerHTML = `
      <table>
        <thead>
          <tr>
            <th>শিক্ষার্থী</th><th>রোল</th>
            <th>মোট</th><th>জমা</th><th>বাকি</th><th>তারিখ</th>
          </tr>
        </thead>
        <tbody>
          ${filtered.map(f => `
            <tr>
              <td>${esc(f.studentName)}</td>
              <td>${esc(f.roll)}</td>
              <td>${Number(f.total || 0)}</td>
              <td>${Number(f.paid || 0)}</td>
              <td>${Number(f.due || 0)}</td>
              <td>${esc(f.date)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    `;
  }
}

$("showFeeReport")?.addEventListener("click", async () => {
  try {
    await loadFeeReport();
  } catch (error) {
    alert("ফি রিপোর্ট সমস্যা: " + errorText(error));
  }
});

$("printFeeReport")?.addEventListener("click", () => {
  openPrintWindow("ফি রিপোর্ট", $("feeReportResult")?.innerHTML || "");
});

// ================ NOTICES ================

$("publishNotice")?.addEventListener("click", async () => {
  const title = val("noticeTitle");
  const message = val("noticeText");

  if (!title || !message) {
    return alert("শিরোনাম ও বিবরণ লিখুন।");
  }

  try {
    await saveData("notices", { title, message });

    setVal("noticeTitle", "");
    setVal("noticeText", "");

    await loadNotices();
    await refreshDashboard();

    alert("নোটিশ প্রকাশ হয়েছে।");

  } catch (error) {
    alert("নোটিশ প্রকাশ সমস্যা: " + errorText(error));
  }
});

async function loadNotices() {
  const notices = await getAll("notices");
  if (!$("noticeList")) return;

  $("noticeList").innerHTML = notices.map(n => `
    <div class="card">
      <h3>${esc(n.title)}</h3>
      <p>${esc(n.message)}</p>
      <button class="danger" data-delete-notice="${esc(n.id)}">মুছুন</button>
    </div>
  `).join("");

  $("noticeList").querySelectorAll("[data-delete-notice]").forEach(button => {
    button.onclick = async () => {
      if (!confirm("নোটিশ মুছবেন?")) return;

      try {
        await removeData("notices", button.dataset.deleteNotice);
        await loadNotices();
        await refreshDashboard();
      } catch (error) {
        alert(errorText(error));
      }
    };
  });
}

// ================ RESULTS ================

// এই গ্রেডিং নিয়ম উদাহরণ। স্কুলের অনুমোদিত নিয়ম অনুযায়ী যাচাই করবেন।
function calculateGrade(mark, fullMarks) {
  const percentage = mark / fullMarks * 100;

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
    <button type="button" class="remove-result-subject danger">মুছুন</button>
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
        return alert("বিষয়ের নাম ও নম্বর সঠিকভাবে পূরণ করুন।");
      }
    }

    const totalFull = subjects.reduce((sum, s) => sum + s.fullMarks, 0);
    const totalObtained = subjects.reduce((sum, s) => sum + s.obtained, 0);

    const grades = subjects.map(s => calculateGrade(s.obtained, s.fullMarks));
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
      percentage: totalObtained / totalFull * 100,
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
      await updateDoc(doc(db, "results", existing.docs[0].id), result);
    } else {
      await saveData("results", result);
    }

    say("resultAdminMessage", "ফলাফল প্রকাশ হয়েছে।");
    alert("ফলাফল প্রকাশ হয়েছে।");

  } catch (error) {
    alert("ফলাফল সংরক্ষণ সমস্যা: " + errorText(error));
  }
});

// ================ PUBLIC RESULT SEARCH ================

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
        "<p>ফলাফল পাওয়া যায়নি। তথ্য যাচাই করুন।</p>";
      return;
    }

    const r = snapshot.docs[0].data();

    const markup = `
      <div id="resultMarksheet">
        <h1>ইসলামপুর উচ্চ বিদ্যালয়</h1>
        <h2>পরীক্ষার মার্কশিট</h2>
        <p>পরীক্ষা: ${esc(r.examName)}</p>
        <p>শিক্ষাবর্ষ: ${esc(r.year)}</p>
        <p>নাম: ${esc(r.studentName)}</p>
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
    `;

    $("publicResultView").innerHTML = markup;

    const printButton = document.createElement("button");
    printButton.textContent = "মার্কশিট প্রিন্ট / PDF";
    printButton.onclick = () => openPrintWindow("পরীক্ষার মার্কশিট", markup);

    $("publicResultView").appendChild(printButton);

  } catch (error) {
    console.error(error);
    $("publicResultView").textContent =
      "ফলাফল দেখাতে সমস্যা: " + errorText(error);
  }
});

// ================ STARTUP ================

console.log("ইসলামপুর উচ্চ বিদ্যালয় ম্যানেজমেন্ট সফটওয়্যার চালু হয়েছে।");
