import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// ── Конфігурація Firebase (тільки Auth на клієнті) ────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyDDuzTVgA5crKVBeaLlP1kMaMdqklS_wso",
  authDomain: "recipeshare-43a87.firebaseapp.com",
  projectId: "recipeshare-43a87",
  storageBucket: "recipeshare-43a87.firebasestorage.app",
  messagingSenderId: "778446114310",
  appId: "1:778446114310:web:672a9994de22bd760dbd87",
  measurementId: "G-2T67JKPKG0"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// ── Адреса серверної частини ──────────────────────────────────────────────────
// При локальній розробці — http://localhost:5000
// Після розгортання на Render — замінити на https://<your-app>.onrender.com
const API_BASE = "http://localhost:5000";

// ── Допоміжна функція: запит до API з токеном ─────────────────────────────────
async function apiFetch(path, options = {}) {
  const user = auth.currentUser;
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };

  if (user) {
    const token = await user.getIdToken();
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  return res.json();
}

document.addEventListener("DOMContentLoaded", function () {
  // ── DOM-елементи ─────────────────────────────────────────────────────────────
  const recipesContainer    = document.getElementById("recipesContainer");
  const commentsList        = document.getElementById("commentsList");
  const postsContainer      = document.getElementById("postsContainer");
  const recipeForm          = document.getElementById("recipeForm");
  const openRecipeForm      = document.getElementById("openRecipeForm");
  const recipeTitle         = document.getElementById("recipeTitle");
  const recipeTime          = document.getElementById("recipeTime");
  const recipeIngredients   = document.getElementById("recipeIngredients");
  const recipeInstruction   = document.getElementById("recipeInstruction");
  const commentForm         = document.getElementById("commentForm");
  const userName            = document.getElementById("userName");
  const userRating          = document.getElementById("userRating");
  const userComment         = document.getElementById("userComment");
  const toggleCommentsBtn   = document.getElementById("toggleCommentsBtn");
  const navLinks            = document.querySelectorAll(".nav-link");
  const categoriesGrid      = document.getElementById("categoriesGrid");
  const authModal           = document.getElementById("authModal");
  const openAuthBtn         = document.getElementById("openAuthBtn");
  const closeModal          = document.getElementById("closeModal");
  const logoutBtn           = document.getElementById("logoutBtn");
  const userEmailDisplay    = document.getElementById("userEmailDisplay");
  const tabLogin            = document.getElementById("tabLogin");
  const tabRegister         = document.getElementById("tabRegister");
  const loginForm           = document.getElementById("loginForm");
  const registerForm        = document.getElementById("registerForm");
  const loginError          = document.getElementById("loginError");
  const registerError       = document.getElementById("registerError");
  const myRecipesAuthNotice = document.getElementById("myRecipesAuthNotice");
  const myRecipesContent    = document.getElementById("myRecipesContent");
  const noticeLoginBtn      = document.getElementById("noticeLoginBtn");

  // editId зберігає Firestore-id рецепту під час редагування (або null)
  let editId = null;

  // Статичні дописи (не змінюються)
  const posts = [
    { title: "Як приготувати ідеальні сирники",  text: "Для ніжних сирників не додавай занадто багато борошна та використовуй свіжий сир." },
    { title: "Секрет смачної пасти",             text: "Не переварюй пасту та додавай трохи води після варіння в соус для кращої текстури." },
    { title: "Поради для пухких панкейків",      text: "Не перемішуй тісто занадто довго та дай йому постояти кілька хвилин." }
  ];

  // ── Auth ──────────────────────────────────────────────────────────────────────
  function openAuthModal(tab = "login") {
    authModal.style.display = "flex";
    tab === "register" ? showRegisterTab() : showLoginTab();
  }
  function closeAuthModal() {
    authModal.style.display = "none";
    loginError.textContent = "";
    registerError.textContent = "";
    loginForm.reset();
    registerForm.reset();
  }
  function showLoginTab() {
    loginForm.style.display = "block";
    registerForm.style.display = "none";
    tabLogin.classList.add("active");
    tabRegister.classList.remove("active");
  }
  function showRegisterTab() {
    loginForm.style.display = "none";
    registerForm.style.display = "block";
    tabRegister.classList.add("active");
    tabLogin.classList.remove("active");
  }

  openAuthBtn.addEventListener("click", () => openAuthModal("login"));
  closeModal.addEventListener("click", closeAuthModal);
  noticeLoginBtn.addEventListener("click", () => openAuthModal("login"));
  authModal.addEventListener("click", (e) => { if (e.target === authModal) closeAuthModal(); });
  tabLogin.addEventListener("click", showLoginTab);
  tabRegister.addEventListener("click", showRegisterTab);

  // Реєстрація
  registerForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    const email    = document.getElementById("registerEmail").value.trim();
    const password = document.getElementById("registerPassword").value;
    registerError.textContent = "";
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      alert("Акаунт створено: " + cred.user.email);
      closeAuthModal();
    } catch (err) {
      registerError.textContent = getAuthErrorMessage(err.code);
    }
  });

  // Вхід
  loginForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    const email    = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;
    loginError.textContent = "";
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      alert("Вхід успішний: " + cred.user.email);
      closeAuthModal();
    } catch (err) {
      loginError.textContent = getAuthErrorMessage(err.code);
    }
  });

  // Вихід
  logoutBtn.addEventListener("click", async () => {
    try { await signOut(auth); } catch (err) { console.error(err); }
  });

  // Стан авторизації
  onAuthStateChanged(auth, (user) => {
    if (user) {
      openAuthBtn.style.display = "none";
      logoutBtn.style.display = "inline-block";
      userEmailDisplay.style.display = "inline-block";
      userEmailDisplay.textContent = user.email;
      myRecipesAuthNotice.style.display = "none";
      myRecipesContent.style.display = "block";
      // Завантаження рецептів з сервера (Варіант 25, п.3)
      loadRecipesFromServer();
    } else {
      openAuthBtn.style.display = "inline-block";
      logoutBtn.style.display = "none";
      userEmailDisplay.style.display = "none";
      userEmailDisplay.textContent = "";
      myRecipesAuthNotice.style.display = "block";
      myRecipesContent.style.display = "none";
      recipesContainer.innerHTML = "";
    }
  });

  function getAuthErrorMessage(code) {
    const map = {
      "auth/email-already-in-use": "Цей email вже зареєстрований.",
      "auth/invalid-email":        "Невірний формат email.",
      "auth/weak-password":        "Пароль занадто слабкий (мін. 6 символів).",
      "auth/user-not-found":       "Користувача з таким email не знайдено.",
      "auth/wrong-password":       "Невірний пароль.",
      "auth/invalid-credential":   "Невірний email або пароль.",
      "auth/too-many-requests":    "Забагато спроб. Спробуйте пізніше."
    };
    return map[code] || "Сталася помилка. Спробуйте ще раз.";
  }

  // ── Рецепти: GET з сервера (Варіант 25, п.3) ─────────────────────────────────
  async function loadRecipesFromServer() {
    recipesContainer.innerHTML = "<p style='color:#9ca3af'>Завантаження рецептів…</p>";
    try {
      // HTTP GET /api/recipes — сервер повертає список рецептів,
      // відсортованих за часом приготування
      const data = await apiFetch("/api/recipes");
      if (data.recipes) {
        renderRecipes(data.recipes);
      } else {
        recipesContainer.innerHTML = "<p>Рецептів ще немає.</p>";
      }
    } catch (err) {
      console.error("Помилка завантаження рецептів:", err);
      recipesContainer.innerHTML = "<p style='color:#ef4444'>Не вдалося завантажити рецепти. Перевірте з'єднання з сервером.</p>";
    }
  }

  // ── Рецепти: рендер ───────────────────────────────────────────────────────────
  function renderRecipes(recipes) {
    recipesContainer.innerHTML = "";
    if (!recipes || recipes.length === 0) {
      recipesContainer.innerHTML = "<p>Рецептів ще немає. Додайте перший!</p>";
      return;
    }
    recipes.forEach((recipe, i) => {
      const article = document.createElement("article");
      article.className = "recipe-card";
      article.style.backgroundColor = i % 2 === 0 ? "#fffaf2" : "#f4faff";
      article.innerHTML = `
        ${recipe.image ? `<img src="${recipe.image}" alt="${recipe.title}" onerror="this.style.display='none'">` : ""}
        <div class="card-body">
          <h3>${recipe.title}</h3>
          <p class="meta">⏱ ${recipe.time} хв</p>
          <h4>Інгредієнти:</h4>
          <p>${recipe.ingredients}</p>
          <h4>Інструкція:</h4>
          <p>${recipe.instruction}</p>
          <button class="btn edit-btn" data-id="${recipe.id}" type="button">Редагувати</button>
        </div>`;
      recipesContainer.appendChild(article);
    });

    // Обробники кнопки "Редагувати"
    document.querySelectorAll(".edit-btn").forEach((btn) => {
      btn.addEventListener("click", function () {
        const id = btn.dataset.id;
        const recipe = recipes.find((r) => r.id === id);
        if (!recipe) return;
        recipeTitle.value       = recipe.title;
        recipeTime.value        = recipe.time;
        recipeIngredients.value = recipe.ingredients;
        recipeInstruction.value = recipe.instruction;
        recipeForm.style.display = "block";
        openRecipeForm.textContent = "Сховати форму";
        editId = id;
      });
    });
  }

  // ── Рецепти: форма (відкрити/закрити) ────────────────────────────────────────
  openRecipeForm.addEventListener("click", function () {
    if (recipeForm.style.display === "none" || recipeForm.style.display === "") {
      recipeForm.style.display = "block";
      openRecipeForm.textContent = "Сховати форму";
    } else {
      recipeForm.style.display = "none";
      openRecipeForm.textContent = "Додати рецепт";
      recipeForm.reset();
      editId = null;
    }
  });

  // ── Рецепти: збереження (POST або PUT) ──────────────────────────────────────
  // HTTP POST /api/recipes — зберігає новий рецепт (Варіант 25, п.4)
  // HTTP PUT  /api/recipes/:id — оновлює існуючий рецепт
  recipeForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    const titleValue       = recipeTitle.value.trim();
    const timeValue        = recipeTime.value.trim();
    const ingredientsValue = recipeIngredients.value.trim();
    const instructionValue = recipeInstruction.value.trim();

    if (!titleValue || !timeValue || !ingredientsValue || !instructionValue) {
      alert("Заповніть усі поля рецепта"); return;
    }

    const body = {
      title:       titleValue,
      time:        Number(timeValue),
      ingredients: ingredientsValue,
      instruction: instructionValue
    };

    try {
      let data;
      if (editId) {
        // Оновлення існуючого рецепту
        data = await apiFetch(`/api/recipes/${editId}`, {
          method: "PUT",
          body: JSON.stringify(body)
        });
      } else {
        // Збереження нового рецепту через HTTP POST
        data = await apiFetch("/api/recipes", {
          method: "POST",
          body: JSON.stringify(body)
        });
      }

      if (data.message) {
        // Перезавантаження списку рецептів після збереження
        recipeForm.reset();
        recipeForm.style.display = "none";
        openRecipeForm.textContent = "Додати рецепт";
        editId = null;
        await loadRecipesFromServer();
      }
    } catch (err) {
      console.error("Помилка збереження рецепта:", err);
      alert("Не вдалося зберегти рецепт. Перевірте з'єднання з сервером.");
    }
  });

  // ── Коментарі: GET з сервера ──────────────────────────────────────────────────
  async function loadCommentsFromServer() {
    try {
      const data = await apiFetch("/api/comments");
      if (data.comments) {
        renderComments(data.comments);
      }
    } catch (err) {
      console.error("Помилка завантаження коментарів:", err);
      // Якщо сервер недоступний, просто залишаємо порожній список
    }
  }

  function renderComments(comments) {
    commentsList.innerHTML = "";
    if (!comments || comments.length === 0) {
      commentsList.innerHTML = "<p>Коментарів ще немає.</p>";
      return;
    }
    comments.forEach((c, i) => {
      const article = document.createElement("article");
      article.className = "comment";
      article.style.backgroundColor = i % 2 === 0 ? "#fff" : "#f9f9f9";
      article.innerHTML = `
        <div class="comment-top">
          <strong>${c.name}</strong>
          <span class="rating">${c.rating}</span>
        </div>
        <p>${c.text}</p>`;
      commentsList.appendChild(article);
    });
  }

  // ── Коментарі: POST на сервер ─────────────────────────────────────────────────
  commentForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    const nameValue    = userName.value.trim();
    const ratingValue  = userRating.value.trim();
    const commentValue = userComment.value.trim();

    if (!nameValue || !ratingValue || !commentValue) {
      alert("Заповніть усі поля коментаря"); return;
    }

    try {
      // HTTP POST /api/comments
      const data = await apiFetch("/api/comments", {
        method: "POST",
        body: JSON.stringify({ name: nameValue, rating: ratingValue, text: commentValue })
      });

      if (data.message) {
        commentForm.reset();
        await loadCommentsFromServer();
      }
    } catch (err) {
      console.error("Помилка збереження коментаря:", err);
      alert("Не вдалося зберегти коментар. Перевірте з'єднання з сервером.");
    }
  });

  // ── Показати/сховати відгуки ──────────────────────────────────────────────────
  toggleCommentsBtn.addEventListener("click", function () {
    if (commentsList.style.display === "none") {
      commentsList.style.display = "block";
      toggleCommentsBtn.textContent = "Сховати відгуки";
    } else {
      commentsList.style.display = "none";
      toggleCommentsBtn.textContent = "Показати відгуки";
    }
  });

  // ── Категорії: GET з сервера ──────────────────────────────────────────────────
  async function loadCategoriesFromServer() {
    try {
      const data = await apiFetch("/api/categories");
      if (data.categories && data.categories.length > 0) {
        renderCategories(data.categories);
      } else {
        renderDefaultCategories();
      }
    } catch (err) {
      console.warn("Категорії з сервера недоступні, використовуються дефолтні:", err.message);
      renderDefaultCategories();
    }
  }

  function renderCategories(categories) {
    categoriesGrid.innerHTML = "";
    categories.forEach((c) => {
      const div = document.createElement("div");
      div.className = "cat";
      div.textContent = (c.emoji || "🍽") + " " + (c.name || c.id);
      categoriesGrid.appendChild(div);
    });
    addCategoryHoverEffects();
  }

  function renderDefaultCategories() {
    const defaults = [
      { emoji: "🥞", name: "Сніданки" },
      { emoji: "🍲", name: "Обіди" },
      { emoji: "🍝", name: "Вечері" },
      { emoji: "🧁", name: "Десерти" },
      { emoji: "🥗", name: "Салати" },
      { emoji: "🥤", name: "Напої" }
    ];
    categoriesGrid.innerHTML = "";
    defaults.forEach((c) => {
      const div = document.createElement("div");
      div.className = "cat";
      div.textContent = c.emoji + " " + c.name;
      categoriesGrid.appendChild(div);
    });
    addCategoryHoverEffects();
  }

  function addCategoryHoverEffects() {
    document.querySelectorAll(".cat").forEach((cat) => {
      cat.addEventListener("mouseover", function () {
        cat.style.transform = "scale(1.05)";
        if (cat.textContent.includes("Сніданки")) cat.style.backgroundColor = "#ffe9b3";
        else if (cat.textContent.includes("Десерти")) cat.style.backgroundColor = "#ffd6e7";
        else cat.style.backgroundColor = "#dff4ff";
      });
      cat.addEventListener("mouseout", function () {
        cat.style.transform = "scale(1)";
        cat.style.backgroundColor = "";
      });
    });
  }

  // ── Дописи: рендер ────────────────────────────────────────────────────────────
  function renderPosts() {
    postsContainer.innerHTML = "";
    posts.forEach((post) => {
      const postItem = document.createElement("div");
      postItem.className = "post-item";
      const title = document.createElement("h3");
      title.textContent = post.title;
      title.style.cursor = "pointer";
      const text = document.createElement("p");
      text.textContent = post.text;
      text.style.display = "none";
      title.addEventListener("click", () => {
        text.style.display = text.style.display === "none" ? "block" : "none";
      });
      postItem.appendChild(title);
      postItem.appendChild(text);
      postsContainer.appendChild(postItem);
    });
  }

  // ── Наведення на навігаційні посилання ───────────────────────────────────────
  const navLabels = [
    ["Мої рецепти",  "Тут усі рецепти"],
    ["Категорії",    "Список категорій"],
    ["Відгуки",      "Відгуки користувачів"]
  ];
  navLinks.forEach((link, i) => {
    link.addEventListener("mouseover", () => { link.textContent = navLabels[i][1]; });
    link.addEventListener("mouseout",  () => { link.textContent = navLabels[i][0]; });
  });

  // ── Початкова ініціалізація ───────────────────────────────────────────────────
  renderPosts();
  loadCategoriesFromServer();
  loadCommentsFromServer();
});
