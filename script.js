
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
  query,
  where
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

/* ===============================
   FIREBASE CONFIGURATION
================================ */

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

/* ===============================
   COMMON FUNCTIONS
================================ */

const $ = id => document.getElementById(id);

const value = id => $(id)?.value?.trim() || "";

const showMessage = (message) => alert(message);

function escapeHTML(text) {
  return String(text ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

async function getAll(name) {
  const snapshot = await getDocs(collection(db, name));
  return snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));
}

async function saveData(name, data) {
  return await addDoc(collection(db, name), {
    ...data,
    createdBy: currentUser.uid,
    createdAt: serverTimestamp()
  });
}

async function removeData(name, id) {
  await deleteDoc(doc(db, name, id));
}

function showPage(pageId) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  $(pageId)?.classList.add("active");
}

/* ===============================
   LOGIN AND LOGOUT
================================ */

$("loginForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  $("loginBtn").disabled = true;
  $("loginMessage").textContent = "লগইন হচ্ছে...";

  try {
    await signInWithEmailAndPassword(
      auth,
      value("email"),
      value("password")
    );
  } catch (error) {
    $("loginMessage").textContent =
      "লগইন হয়নি: " + error.message;
  } finally {
    $("loginBtn").disabled = false;
  }
});

$("logoutBtn")?.addEventListener("click", async () => {
  await signOut(auth);
});

onAuthStateChanged(auth, async user => {
  currentUser = user;

  if (user) {
    $("loginPage").style.display = "none";
    $("appShell").style.display = "block";
    $("userInfo").textContent = user.email || "";

    await loadDashboard();
    await loadStudents();
    await loadTeachers();
    await loadAttendance();
    await loadNotices();
    await loadMyPapers();
    await loadReviewPapers();

  } else {
    $("loginPage").style.display = "block";
    $("appShell").style.display = "none";
  }
});

/* ===============================
   NAVIGATION
================================ */

document.querySelectorAll("nav button[data-page]")
  .forEach(button => {
    button.addEventListener("click", () => {
      showPage(button.dataset.page);
    });
  });

/* ===============================
   DASHBOARD
================================ */

async function loadDashboard() {
  try {
    const [students, teachers, notices, papers] =
      await Promise.all([
        getAll("students"),
        getAll("teachers"),
        getAll("notices"),
        getAll("questionPapers")
      ]);

    $("studentCount").textContent = students.length;
    $("teacherCount").textContent = teachers.length;
    $("noticeCount").textContent = notices.length;
    $("paperCount").textContent = papers.length;

  } catch (error) {
    console.error("Dashboard:", error);
  }
}

/* ===============================
   STUDENTS
================================ */

$("addStudent")?.addEventListener("click", async () => {
  const name = value("studentName");
  const roll = value("studentRoll");
  const studentClass = value("studentClass");

  if (!name || !roll || !studentClass) {
    return showMessage("শিক্ষার্থীর সব তথ্য লিখুন।");
  }

  try {
    await saveData("students", {
      name,
      roll,
      studentClass
    });

    $("studentName").value = "";
    $("studentRoll").value = "";
    $("studentClass").value = "";

    await loadStudents();
    await loadDashboard();

    showMessage("শিক্ষার্থী সংরক্ষণ হয়েছে।");

  } catch (error) {
    showMessage("সমস্যা: " + error.message);
  }
});

async function loadStudents() {
  try {
    const students = await getAll("students");
    const area = $("studentList");

    area.innerHTML = "";

    students.forEach(student => {
      const div = document.createElement("div");
      div.className = "card";

      const info = document.createElement("span");
      info.textContent =
        `${student.name} | রোল: ${student.roll} | শ্রেণি: ${student.studentClass}`;

      const button = document.createElement("button");
      button.className = "danger";
      button.textContent = "মুছুন";

      button.onclick = async () => {
        if (confirm("শিক্ষার্থী মুছবেন?")) {
          await removeData("students", student.id);
          await loadStudents();
          await loadDashboard();
        }
      };

      div.append(info, button);
      area.appendChild(div);
    });

  } catch (error) {
    console.error("Students:", error);
  }
}

/* ===============================
   TEACHERS
================================ */

$("addTeacher")?.addEventListener("click", async () => {
  const name = value("teacherName");
  const subject = value("teacherSubject");
  const email = value("teacherEmail");

  if (!name || !subject) {
    return showMessage("শিক্ষকের নাম ও বিষয় লিখুন।");
  }

  try {
    await saveData("teachers", {
      name,
      subject,
      email
    });

    $("teacherName").value = "";
    $("teacherSubject").value = "";
    $("teacherEmail").value = "";

    await loadTeachers();
    await loadDashboard();

    showMessage("শিক্ষক সংরক্ষণ হয়েছে।");

  } catch (error) {
    showMessage("সমস্যা: " + error.message);
  }
});

async function loadTeachers() {
  try {
    const teachers = await getAll("teachers");
    const area = $("teacherList");

    area.innerHTML = "";

    teachers.forEach(teacher => {
      const div = document.createElement("div");
      div.className = "card";

      const info = document.createElement("span");
      info.textContent =
        `${teacher.name} | ${teacher.subject} | ${teacher.email || ""}`;

      const button = document.createElement("button");
      button.className = "danger";
      button.textContent = "মুছুন";

      button.onclick = async () => {
        if (confirm("শিক্ষক মুছবেন?")) {
          await removeData("teachers", teacher.id);
          await loadTeachers();
          await loadDashboard();
        }
      };

      div.append(info, button);
      area.appendChild(div);
    });

  } catch (error) {
    console.error("Teachers:", error);
  }
}

/* ===============================
   ATTENDANCE
================================ */

$("saveAttendance")?.addEventListener("click", async () => {
  const date = value("attendanceDate");
  const studentClass = value("attendanceClass");
  const roll = value("attendanceRoll");
  const status = value("attendanceStatus");

  if (!date || !studentClass || !roll) {
    return showMessage("তারিখ, শ্রেণি ও রোল লিখুন।");
  }

  try {
    await saveData("attendance", {
      date,
      studentClass,
      roll,
      status
    });

    $("attendanceRoll").value = "";

    await loadAttendance();

    showMessage("হাজিরা সংরক্ষণ হয়েছে।");

  } catch (error) {
    showMessage("হাজিরা সংরক্ষণ হয়নি: " + error.message);
  }
});

async function loadAttendance() {
  try {
    const records = await getAll("attendance");
    const area = $("attendanceList");

    area.innerHTML = "";

    records.slice().reverse().forEach(record => {
      const div = document.createElement("div");
      div.className = "card";

      div.textContent =
        `${record.date} | শ্রেণি: ${record.studentClass} | রোল: ${record.roll} | ${record.status}`;

      area.appendChild(div);
    });

  } catch (error) {
    console.error("Attendance:", error);
  }
}

/* ===============================
   MONTHLY ATTENDANCE REPORT
================================ */

$("showReport")?.addEventListener("click", async () => {
  const month = value("reportMonth");

  if (!month) {
    return showMessage("মাস নির্বাচন করুন।");
  }

  try {
    const records = await getAll("attendance");

    const filtered = records.filter(record =>
      String(record.date || "").startsWith(month)
    );

    const area = $("reportResult");
    area.innerHTML = "";

    if (filtered.length === 0) {
      area.textContent = "এই মাসে কোনো হাজিরার তথ্য পাওয়া যায়নি।";
      return;
    }

    filtered.forEach(record => {
      const div = document.createElement("div");
      div.className = "card";

      div.textContent =
        `${record.date} | শ্রেণি: ${record.studentClass} | রোল: ${record.roll} | ${record.status}`;

      area.appendChild(div);
    });

  } catch (error) {
    showMessage("রিপোর্ট লোড হয়নি: " + error.message);
  }
});

$("printReport")?.addEventListener("click", () => {
  const content = $("reportResult").innerHTML;

  if (!content.trim()) {
    return showMessage("আগে রিপোর্ট দেখুন।");
  }

  openPrintWindow("হাজিরা রিপোর্ট", content);
});

/* ===============================
   NOTICES
================================ */

$("publishNotice")?.addEventListener("click", async () => {
  const title = value("noticeTitle");
  const text = value("noticeText");

  if (!title || !text) {
    return showMessage("নোটিশের শিরোনাম ও লেখা দিন।");
  }

  try {
    await saveData("notices", {
      title,
      text
    });

    $("noticeTitle").value = "";
    $("noticeText").value = "";

    await loadNotices();
    await loadDashboard();

    showMessage("নোটিশ প্রকাশ হয়েছে।");

  } catch (error) {
    showMessage("নোটিশ প্রকাশ হয়নি: " + error.message);
  }
});

async function loadNotices() {
  try {
    const notices = await getAll("notices");
    const area = $("noticeList");

    area.innerHTML = "";

    notices.slice().reverse().forEach(notice => {
      const div = document.createElement("div");
      div.className = "card";

      const heading = document.createElement("h3");
      heading.textContent = notice.title;

      const paragraph = document.createElement("p");
      paragraph.textContent = notice.text;

      const button = document.createElement("button");
      button.className = "danger";
      button.textContent = "মুছুন";

      button.onclick = async () => {
        if (confirm("নোটিশ মুছবেন?")) {
          await removeData("notices", notice.id);
          await loadNotices();
          await loadDashboard();
        }
      };

      div.append(heading, paragraph, button);
      area.appendChild(div);
    });

  } catch (error) {
    console.error("Notices:", error);
  }
}

/* ===============================
   QUESTION CREATION
================================ */

$("addQuestion")?.addEventListener("click", () => {
  const text = value("questionText");

  if (!text) {
    return showMessage("প্রশ্ন অথবা উদ্দীপক লিখুন।");
  }

  const question = {
    type: value("questionType"),
    text,

    marks: Number(value("questionMarks")) || 0,

    subquestions: [
      value("subA"),
      value("subB"),
      value("subC"),
      value("subD")
    ],

    options: [
      value("optionA"),
      value("optionB"),
      value("optionC"),
      value("optionD")
    ]
  };

  questionDraft.push(question);

  clearQuestionForm();
  renderQuestionDraft();

  showMessage("প্রশ্ন যোগ হয়েছে।");
});

function clearQuestionForm() {
  [
    "questionText",
    "questionMarks",
    "subA", "subB", "subC", "subD",
    "optionA", "optionB", "optionC", "optionD"
  ].forEach(id => {
    if ($(id)) $(id).value = "";
  });
}

function renderQuestionDraft() {
  const area = $("questionDraftList");
  area.innerHTML = "";

  questionDraft.forEach((q, index) => {
    const div = document.createElement("div");
    div.className = "card";

    const title = document.createElement("h4");
    title.textContent =
      `${index + 1}. ${q.type} — ${q.marks} নম্বর`;

    const questionText = document.createElement("p");
    questionText.textContent = q.text;

    div.append(title, questionText);

    q.subquestions.forEach((item, i) => {
      if (item) {
        const p = document.createElement("p");
        p.textContent =
          ["ক)", "খ)", "গ)", "ঘ)"][i] + " " + item;
        div.appendChild(p);
      }
    });

    q.options.forEach((item, i) => {
      if (item) {
        const p = document.createElement("p");
        p.textContent =
          ["ক)", "খ)", "গ)", "ঘ)"][i] + " " + item;
        div.appendChild(p);
      }
    });

    const editButton = document.createElement("button");
    editButton.className = "blue";
    editButton.textContent = "সম্পাদনা";

    editButton.onclick = () => {
      $("questionType").value = q.type;
      $("questionText").value = q.text;
      $("questionMarks").value = q.marks;

      ["subA", "subB", "subC", "subD"].forEach((id, i) => {
        $(id).value = q.subquestions[i] || "";
      });

      ["optionA", "optionB", "optionC", "optionD"].forEach((id, i) => {
        $(id).value = q.options[i] || "";
      });

      questionDraft.splice(index, 1);
      renderQuestionDraft();
    };

    const deleteButton = document.createElement("button");
    deleteButton.className = "danger";
    deleteButton.textContent = "মুছুন";

    deleteButton.onclick = () => {
      questionDraft.splice(index, 1);
      renderQuestionDraft();
    };

    const upButton = document.createElement("button");
    upButton.textContent = "উপরে";

    upButton.onclick = () => {
      if (index > 0) {
        [questionDraft[index - 1], questionDraft[index]] =
          [questionDraft[index], questionDraft[index - 1]];

        renderQuestionDraft();
      }
    };

    const downButton = document.createElement("button");
    downButton.textContent = "নিচে";

    downButton.onclick = () => {
      if (index < questionDraft.length - 1) {
        [questionDraft[index + 1], questionDraft[index]] =
          [questionDraft[index], questionDraft[index + 1]];

        renderQuestionDraft();
      }
    };

    div.append(editButton, deleteButton, upButton, downButton);
    area.appendChild(div);
  });
}

/* ===============================
   SAVE / UPDATE QUESTION PAPER
================================ */

$("submitQuestionPaper")?.addEventListener("click", async () => {
  const examName = value("examName");
  const studentClass = value("questionClass");
  const subject = value("questionSubject");

  if (!examName || !studentClass || !subject) {
    return showMessage("পরীক্ষার নাম, শ্রেণি ও বিষয় লিখুন।");
  }

  if (questionDraft.length === 0) {
    return showMessage("প্রথমে প্রশ্ন যোগ করুন।");
  }

  const paperData = {
    examName,
    studentClass,
    subject,
    examDate: value("examDate"),
    examTime: value("examTime"),
    fullMarks: Number(value("fullMarks")) || 0,
    questions: questionDraft,
    status: "pending",
    updatedAt: serverTimestamp()
  };

  try {
    if (editingPaperId) {
      await updateDoc(
        doc(db, "questionPapers", editingPaperId),
        paperData
      );

      editingPaperId = null;
      showMessage("প্রশ্নপত্র আপডেট হয়েছে।");

    } else {
      await saveData("questionPapers", paperData);
      showMessage("প্রশ্নপত্র সংরক্ষণ ও জমা হয়েছে।");
    }

    questionDraft = [];
    renderQuestionDraft();

    [
      "examName",
      "questionClass",
      "questionSubject",
      "examDate",
      "examTime",
      "fullMarks"
    ].forEach(id => {
      $(id).value = "";
    });

    await loadMyPapers();
    await loadReviewPapers();
    await loadDashboard();

  } catch (error) {
    showMessage("প্রশ্নপত্র সংরক্ষণ হয়নি: " + error.message);
  }
});

/* ===============================
   MY QUESTION PAPERS
================================ */

async function loadMyPapers() {
  try {
    const papers = await getAll("questionPapers");

    const mine = papers.filter(paper =>
      paper.createdBy === currentUser.uid
    );

    const area = $("myQuestionPapers");
    area.innerHTML = "";

    mine.slice().reverse().forEach(paper => {
      const div = document.createElement("div");
      div.className = "card";

      const heading = document.createElement("h3");
      heading.textContent =
        `${paper.examName} | ${paper.studentClass} | ${paper.subject}`;

      const status = document.createElement("p");
      status.textContent = "অবস্থা: " + (paper.status || "pending");

      const edit = document.createElement("button");
      edit.className = "blue";
      edit.textContent = "সম্পাদনা";

      edit.onclick = () => {
        $("examName").value = paper.examName || "";
        $("questionClass").value = paper.studentClass || "";
        $("questionSubject").value = paper.subject || "";
        $("examDate").value = paper.examDate || "";
        $("examTime").value = paper.examTime || "";
        $("fullMarks").value = paper.fullMarks || "";

        questionDraft = Array.isArray(paper.questions)
          ? paper.questions.map(q => ({
              type: q.type || "",
              text: q.text || "",
              marks: Number(q.marks) || 0,
              subquestions: q.subquestions || ["", "", "", ""],
              options: q.options || ["", "", "", ""]
            }))
          : [];

        editingPaperId = paper.id;

        renderQuestionDraft();
        showPage("questions");

        window.scrollTo(0, 0);
      };

      const print = document.createElement("button");
      print.textContent = "A4 প্রিন্ট";

      print.onclick = () => printPaper(paper);

      const remove = document.createElement("button");
      remove.className = "danger";
      remove.textContent = "মুছুন";

      remove.onclick = async () => {
        if (confirm("প্রশ্নপত্র মুছবেন?")) {
          try {
            await removeData("questionPapers", paper.id);
            await loadMyPapers();
            await loadDashboard();
            await loadReviewPapers();
          } catch (error) {
            showMessage("মুছতে সমস্যা: " + error.message);
          }
        }
      };

      div.append(heading, status, edit, print, remove);
      area.appendChild(div);
    });

  } catch (error) {
    $("myQuestionPapers").textContent =
      "প্রশ্নপত্র লোড হয়নি: " + error.message;
  }
}

/* ===============================
   QUESTION REVIEW
================================ */

async function loadReviewPapers() {
  try {
    const papers = await getAll("questionPapers");
    const area = $("pendingQuestionPapers");

    area.innerHTML = "";

    papers.forEach(paper => {
      const div = document.createElement("div");
      div.className = "card";

      const heading = document.createElement("h3");
      heading.textContent =
        `${paper.examName} | ${paper.studentClass} | ${paper.subject}`;

      const status = document.createElement("p");
      status.textContent = "অবস্থা: " + (paper.status || "pending");

      const print = document.createElement("button");
      print.textContent = "প্রশ্ন দেখুন / প্রিন্ট";
      print.onclick = () => printPaper(paper);

      div.append(heading, status, print);

      if (paper.status !== "approved") {
        const approve = document.createElement("button");
        approve.textContent = "অনুমোদন";

        approve.onclick = async () => {
          if (confirm("প্রশ্নপত্র অনুমোদন করবেন?")) {
            try {
              await updateDoc(
                doc(db, "questionPapers", paper.id),
                { status: "approved" }
              );

              await loadReviewPapers();
              await loadMyPapers();

            } catch (error) {
              showMessage("অনুমোদন হয়নি: " + error.message);
            }
          }
        };

        const reject = document.createElement("button");
        reject.className = "danger";
        reject.textContent = "প্রত্যাখ্যান";

        reject.onclick = async () => {
          try {
            await updateDoc(
              doc(db, "questionPapers", paper.id),
              { status: "rejected" }
            );

            await loadReviewPapers();
            await loadMyPapers();

          } catch (error) {
            showMessage("পরিবর্তন হয়নি: " + error.message);
          }
        };

        div.append(approve, reject);
      }

      area.appendChild(div);
    });

  } catch (error) {
    $("pendingQuestionPapers").textContent =
      "প্রশ্ন যাচাইয়ের তথ্য লোড হয়নি: " + error.message;
  }
}

/* ===============================
   A4 QUESTION PAPER PRINT
================================ */

function printPaper(paper) {
  const questions = Array.isArray(paper.questions)
    ? paper.questions
    : [];

  const questionHTML = questions.map((q, index) => {
    const subs = (q.subquestions || []).map((item, i) => {
      if (!item) return "";

      return `
        <p>
          ${["ক)", "খ)", "গ)", "ঘ)"][i]}
          ${escapeHTML(item)}
        </p>
      `;
    }).join("");

    const options = (q.options || []).map((item, i) => {
      if (!item) return "";

      return `
        <span>
          ${["ক)", "খ)", "গ)", "ঘ)"][i]}
          ${escapeHTML(item)}
        </span>
      `;
    }).join(" &nbsp; ");

    return `
      <div class="question">
        <div class="question-heading">
          <strong>
            ${index + 1}. ${escapeHTML(q.text)}
          </strong>
          <span>(${Number(q.marks) || 0} নম্বর)</span>
        </div>

        ${subs}

        <div class="options">${options}</div>
      </div>
    `;
  }).join("");

  const win = window.open("", "_blank");

  if (!win) {
    return showMessage(
      "প্রিন্ট পেজ খুলতে ব্রাউজারের Pop-up অনুমতি দিন।"
    );
  }

  win.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>${escapeHTML(paper.examName)}</title>

      <style>
        @page {
          size: A4;
          margin: 10mm;
        }

        body {
          font-family: Arial, sans-serif;
          color: #000;
          font-size: 13px;
          line-height: 1.35;
        }

        .heading {
          text-align: center;
          border-bottom: 1px solid #000;
          padding-bottom: 8px;
          margin-bottom: 12px;
        }

        .info {
          display: flex;
          justify-content: space-between;
          flex-wrap: wrap;
        }

        .question {
          margin: 8px 0;
          break-inside: avoid;
        }

        .question-heading {
          display: flex;
          justify-content: space-between;
          gap: 10px;
        }

        .question p {
          margin: 4px 0 4px 18px;
        }

        .options {
          margin: 5px 0 5px 18px;
        }

        @media print {
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        }
      </style>
    </head>

    <body>
      <div class="heading">
        <h2>ইসলামপুর উচ্চ বিদ্যালয়</h2>
        <h3>${escapeHTML(paper.examName || "পরীক্ষা")}</h3>

        <div class="info">
          <span>শ্রেণি: ${escapeHTML(paper.studentClass || "")}</span>
          <span>বিষয়: ${escapeHTML(paper.subject || "")}</span>
          <span>তারিখ: ${escapeHTML(paper.examDate || "")}</span>
        </div>

        <div class="info">
          <span>সময়: ${escapeHTML(paper.examTime || "")}</span>
          <span>পূর্ণমান: ${Number(paper.fullMarks) || 0}</span>
        </div>
      </div>

      ${questionHTML}

      <script>
        window.onload = () => window.print();
      <\/script>
    </body>
    </html>
  `);

  win.document.close();
}

/* ===============================
   GENERAL PRINT WINDOW
================================ */

function openPrintWindow(title, content) {
  const win = window.open("", "_blank");

  if (!win) {
    return showMessage("ব্রাউজারের Pop-up অনুমতি দিন।");
  }

  win.document.write(`
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>${escapeHTML(title)}</title>
      <style>
        @page { size: A4; margin: 12mm; }
        body { font-family: Arial, sans-serif; }
        .card { border-bottom: 1px solid #ddd; padding: 8px; }
      </style>
    </head>
    <body>
      <h2>${escapeHTML(title)}</h2>
      ${content}
      <script>
        window.onload = () => window.print();
      <\/script>
    </body>
    </html>
  `);

  win.document.close();
}
