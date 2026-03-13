import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import Database from "better-sqlite3";

const db = new Database("studybuddy.db");

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS lectures (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    content TEXT,
    summary TEXT,
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    completed INTEGER DEFAULT 0,
    due_date DATE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS flashcards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lecture_id INTEGER,
    front TEXT,
    back TEXT,
    interval INTEGER DEFAULT 0,
    ease_factor REAL DEFAULT 2.5,
    repetitions INTEGER DEFAULT 0,
    next_review DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(lecture_id) REFERENCES lectures(id)
  );

  CREATE TABLE IF NOT EXISTS game_scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_type TEXT,
    score INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  // Seed data if empty
  const lectureCount = db.prepare("SELECT COUNT(*) as count FROM lectures").get() as { count: number };
  if (lectureCount.count === 0) {
    const seedLectures = [
      {
        title: "Introduction to Artificial Intelligence",
        content: "Artificial Intelligence (AI) refers to the simulation of human intelligence in machines that are programmed to think like humans and mimic their actions. The term may also be applied to any machine that exhibits traits associated with a human mind such as learning and problem-solving. AI is a broad field that includes machine learning, deep learning, and natural language processing.",
        summary: "AI is the simulation of human intelligence in machines, encompassing fields like machine learning and problem-solving.",
        notes: JSON.stringify({
          notes: ["Simulation of human intelligence", "Machine learning and deep learning", "Problem-solving capabilities"],
          keyConcepts: [{ concept: "Machine Learning", definition: "A subset of AI that enables systems to learn from data." }],
          chartData: [{ name: "ML", value: 85 }, { name: "DL", value: 70 }, { name: "NLP", value: 60 }],
          quiz: [{ question: "What is a subset of AI?", options: ["Machine Learning", "Hardware", "Internet"], answer: "Machine Learning" }]
        })
      },
      {
        title: "The History of Space Exploration",
        content: "Space exploration began in the mid-20th century with the launch of Sputnik 1 by the Soviet Union in 1957. This was followed by the Apollo 11 mission in 1969, which saw the first humans walk on the moon. Since then, we have sent rovers to Mars, probes to the outer planets, and established the International Space Station.",
        summary: "Space exploration started with Sputnik 1 and reached a milestone with the Apollo 11 moon landing.",
        notes: JSON.stringify({
          notes: ["Sputnik 1 (1957)", "Apollo 11 (1969)", "Mars Rovers and ISS"],
          keyConcepts: [{ concept: "Sputnik 1", definition: "The first artificial Earth satellite." }],
          chartData: [{ name: "Moon", value: 90 }, { name: "Mars", value: 75 }, { name: "ISS", value: 80 }],
          quiz: [{ question: "When did Apollo 11 land?", options: ["1957", "1969", "1975"], answer: "1969" }]
        })
      }
    ];

    const insertLecture = db.prepare("INSERT INTO lectures (title, content, summary, notes) VALUES (?, ?, ?, ?)");
    const insertFlashcard = db.prepare("INSERT INTO flashcards (lecture_id, front, back) VALUES (?, ?, ?)");

    seedLectures.forEach(l => {
      const info = insertLecture.run(l.title, l.content, l.summary, l.notes);
      const data = JSON.parse(l.notes);
      data.keyConcepts.forEach((c: any) => {
        insertFlashcard.run(info.lastInsertRowid, c.concept, c.definition);
      });
    });

    db.prepare("INSERT INTO tasks (title, due_date) VALUES (?, ?)").run("Review AI Lecture", new Date().toISOString().split('T')[0]);
    db.prepare("INSERT INTO tasks (title, due_date) VALUES (?, ?)").run("Study Space History Flashcards", new Date().toISOString().split('T')[0]);
  }
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/lectures", (req, res) => {
    const rows = db.prepare("SELECT * FROM lectures ORDER BY created_at DESC").all();
    res.json(rows);
  });

  app.post("/api/lectures", (req, res) => {
    const { title, content, summary, notes } = req.body;
    const info = db.prepare("INSERT INTO lectures (title, content, summary, notes) VALUES (?, ?, ?, ?)").run(title, content, summary, notes);
    res.json({ id: info.lastInsertRowid });
  });

  app.get("/api/tasks", (req, res) => {
    const rows = db.prepare("SELECT * FROM tasks ORDER BY created_at DESC").all();
    res.json(rows);
  });

  app.post("/api/tasks", (req, res) => {
    const { title, due_date } = req.body;
    const info = db.prepare("INSERT INTO tasks (title, due_date) VALUES (?, ?)").run(title, due_date);
    res.json({ id: info.lastInsertRowid });
  });

  app.patch("/api/tasks/:id", (req, res) => {
    const { completed } = req.body;
    db.prepare("UPDATE tasks SET completed = ? WHERE id = ?").run(completed ? 1 : 0, req.params.id);
    res.json({ success: true });
  });

  app.delete("/api/tasks/:id", (req, res) => {
    db.prepare("DELETE FROM tasks WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.get("/api/flashcards/:lectureId", (req, res) => {
    const rows = db.prepare("SELECT * FROM flashcards WHERE lecture_id = ?").all(req.params.lectureId);
    res.json(rows);
  });

  app.post("/api/flashcards", (req, res) => {
    const { lecture_id, front, back } = req.body;
    const info = db.prepare("INSERT INTO flashcards (lecture_id, front, back) VALUES (?, ?, ?)").run(lecture_id, front, back);
    res.json({ id: info.lastInsertRowid });
  });

  app.patch("/api/flashcards/:id/review", (req, res) => {
    const { quality } = req.body; // 0-5
    const card = db.prepare("SELECT * FROM flashcards WHERE id = ?").get(req.params.id);
    
    if (!card) return res.status(404).json({ error: "Card not found" });

    let { interval, ease_factor, repetitions } = card;

    if (quality >= 3) {
      if (repetitions === 0) {
        interval = 1;
      } else if (repetitions === 1) {
        interval = 6;
      } else {
        interval = Math.round(interval * ease_factor);
      }
      repetitions++;
    } else {
      repetitions = 0;
      interval = 1;
    }

    ease_factor = ease_factor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    if (ease_factor < 1.3) ease_factor = 1.3;

    const next_review = new Date();
    next_review.setDate(next_review.getDate() + interval);

    db.prepare(`
      UPDATE flashcards 
      SET interval = ?, ease_factor = ?, repetitions = ?, next_review = ? 
      WHERE id = ?
    `).run(interval, ease_factor, repetitions, next_review.toISOString(), req.params.id);

    res.json({ success: true, next_review });
  });

  app.get("/api/flashcards/due", (req, res) => {
    const rows = db.prepare("SELECT * FROM flashcards WHERE next_review <= CURRENT_TIMESTAMP").all();
    res.json(rows);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
