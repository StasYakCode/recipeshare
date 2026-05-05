const express = require("express");
const cors = require("cors");
const admin = require("firebase-admin");

// ── Firebase Admin SDK ────────────────────────────────────────────────────────
// Завантаження сервісного ключа (serviceAccountKey.json має бути в корені проекту)
const serviceAccount = require("./serviceAccountKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

// ── Express ───────────────────────────────────────────────────────────────────
const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// ── Хостинг статичних файлів (Завдання 1) ────────────────────────────────────
// Всі файли з папки public доступні за HTTP-запитами
app.use(express.static("public"));

// ── Тестовий маршрут ─────────────────────────────────────────────────────────
app.get("/api/message", (req, res) => {
  res.json({ message: "Hello from the RecipeShare backend!" });
});

// ── Middleware: верифікація Firebase токена ───────────────────────────────────
const verifyToken = async (req, res, next) => {
  const token = req.headers.authorization?.split("Bearer ")[1];
  if (!token) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  try {
    const decodedToken = await admin.auth().verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Unauthorized", error: err.message });
  }
};

// ── Захищений маршрут (Завдання 3) ───────────────────────────────────────────
app.get("/api/protected", verifyToken, (req, res) => {
  res.json({ message: "You have accessed a protected route!", user: req.user });
});

// ═════════════════════════════════════════════════════════════════════════════
// ВАРІАНТ 25: Платформа для створення та обміну рецептами
// ═════════════════════════════════════════════════════════════════════════════

/**
 * GET /api/recipes
 * Повертає список створених користувачем рецептів,
 * відсортованих за часом приготування (від меншого до більшого).
 * 
 * Query-параметр: ?uid=<userId>  — щоб фільтрувати рецепти конкретного користувача
 */
app.get("/api/recipes", verifyToken, async (req, res) => {
  try {
    const uid = req.user.uid;

    // Отримуємо лише рецепти поточного користувача
    const snapshot = await db
      .collection("recipes")
      .where("uid", "==", uid)
      .get();

    const recipes = [];
    snapshot.forEach((doc) => {
      recipes.push({ id: doc.id, ...doc.data() });
    });

    // Сортування за часом приготування (від меншого до більшого) — Варіант 25, п.3
    recipes.sort((a, b) => Number(a.time) - Number(b.time));

    res.json({ recipes });
  } catch (err) {
    console.error("GET /api/recipes error:", err.message);
    res.status(500).json({ message: "Помилка сервера", error: err.message });
  }
});

/**
 * POST /api/recipes
 * Зберігає новий рецепт у базі даних.
 * Валідація: усі поля обов'язкові, time — додатне число.
 * Автоматично додає uid та createdAt.
 */
app.post("/api/recipes", verifyToken, async (req, res) => {
  try {
    const { title, time, ingredients, instruction, image } = req.body;

    // Валідація обов'язкових полів
    if (!title || !time || !ingredients || !instruction) {
      return res.status(400).json({ message: "Усі поля рецепта є обов'язковими." });
    }

    const cookingTime = Number(time);
    if (!Number.isFinite(cookingTime) || cookingTime <= 0) {
      return res.status(400).json({ message: "Час приготування має бути додатнім числом." });
    }

    const newRecipe = {
      uid: req.user.uid,
      title: title.trim(),
      time: cookingTime,
      ingredients: ingredients.trim(),
      instruction: instruction.trim(),
      image: image || "",
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    };

    const docRef = await db.collection("recipes").add(newRecipe);

    res.status(201).json({
      message: "Рецепт успішно збережено.",
      id: docRef.id,
      recipe: { id: docRef.id, ...newRecipe }
    });
  } catch (err) {
    console.error("POST /api/recipes error:", err.message);
    res.status(500).json({ message: "Помилка сервера", error: err.message });
  }
});

/**
 * PUT /api/recipes/:id
 * Оновлення існуючого рецепту (тільки власником).
 */
app.put("/api/recipes/:id", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, time, ingredients, instruction, image } = req.body;

    if (!title || !time || !ingredients || !instruction) {
      return res.status(400).json({ message: "Усі поля рецепта є обов'язковими." });
    }

    const cookingTime = Number(time);
    if (!Number.isFinite(cookingTime) || cookingTime <= 0) {
      return res.status(400).json({ message: "Час приготування має бути додатнім числом." });
    }

    const docRef = db.collection("recipes").doc(id);
    const docSnap = await docRef.get();

    if (!docSnap.exists) {
      return res.status(404).json({ message: "Рецепт не знайдено." });
    }

    // Перевірка власника
    if (docSnap.data().uid !== req.user.uid) {
      return res.status(403).json({ message: "Доступ заборонено." });
    }

    await docRef.update({
      title: title.trim(),
      time: cookingTime,
      ingredients: ingredients.trim(),
      instruction: instruction.trim(),
      image: image || docSnap.data().image || "",
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({ message: "Рецепт оновлено." });
  } catch (err) {
    console.error("PUT /api/recipes/:id error:", err.message);
    res.status(500).json({ message: "Помилка сервера", error: err.message });
  }
});

// ── Маршрути для коментарів ────────────────────────────────────────────────
/**
 * GET /api/comments
 * Повертає всі коментарі.
 */
app.get("/api/comments", async (req, res) => {
  try {
    const snapshot = await db
      .collection("comments")
      .orderBy("createdAt", "desc")
      .get();

    const comments = [];
    snapshot.forEach((doc) => {
      comments.push({ id: doc.id, ...doc.data() });
    });

    res.json({ comments });
  } catch (err) {
    console.error("GET /api/comments error:", err.message);
    res.status(500).json({ message: "Помилка сервера", error: err.message });
  }
});

/**
 * POST /api/comments
 * Зберігає новий коментар у базі даних.
 */
app.post("/api/comments", async (req, res) => {
  try {
    const { name, rating, text } = req.body;

    if (!name || !rating || !text) {
      return res.status(400).json({ message: "Усі поля коментаря є обов'язковими." });
    }

    const newComment = {
      name: name.trim(),
      rating: rating.trim(),
      text: text.trim(),
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    };

    const docRef = await db.collection("comments").add(newComment);

    res.status(201).json({
      message: "Коментар успішно збережено.",
      id: docRef.id,
      comment: { id: docRef.id, ...newComment }
    });
  } catch (err) {
    console.error("POST /api/comments error:", err.message);
    res.status(500).json({ message: "Помилка сервера", error: err.message });
  }
});

// ── Маршрути для категорій ────────────────────────────────────────────────
/**
 * GET /api/categories
 * Повертає всі категорії.
 */
app.get("/api/categories", async (req, res) => {
  try {
    const snapshot = await db.collection("categories").get();
    const categories = [];
    snapshot.forEach((doc) => {
      categories.push({ id: doc.id, ...doc.data() });
    });
    res.json({ categories });
  } catch (err) {
    console.error("GET /api/categories error:", err.message);
    res.status(500).json({ message: "Помилка сервера", error: err.message });
  }
});

// ── Запуск сервера ─────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
