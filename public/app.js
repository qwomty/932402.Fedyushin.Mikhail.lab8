const DIFFICULTY_LABELS = { easy: "Лёгкий", medium: "Средний", hard: "Сложный" };

let recipesCache = [];

const grid = document.getElementById("recipes-grid");
const countEl = document.getElementById("recipes-count");
const totalTimeEl = document.getElementById("total-time");
const statusEl = document.getElementById("status-message");

const filterForm = document.getElementById("filter-form");
const filterSearch = document.getElementById("filter-search");
const filterDifficulty = document.getElementById("filter-difficulty");
const filterMaxTime = document.getElementById("filter-max-time");
const tabs = document.querySelectorAll(".tab");

const recipeModal = document.getElementById("recipe-modal");
const recipeForm = document.getElementById("recipe-form");
const recipeError = document.getElementById("recipe-form-error");

const ingModal = document.getElementById("ingredient-modal");
const ingForm = document.getElementById("ingredient-form");
const ingError = document.getElementById("ingredient-form-error");

function el(tag, cls = "", text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Ошибка сервера (${res.status})`);
  return data;
}

function formatTotalTime(minutes) {
  if (minutes < 60) return `${minutes} мин`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} ч` : `${h} ч ${m} мин`;
}

function syncTabs(difficulty) {
  tabs.forEach((tab) => {
    tab.setAttribute("aria-selected", String(tab.dataset.difficulty === difficulty));
  });
}

async function loadRecipes() {
  const params = new URLSearchParams();
  if (filterSearch.value.trim()) params.set("search", filterSearch.value.trim());
  if (filterDifficulty.value) params.set("difficulty", filterDifficulty.value);
  if (filterMaxTime.value.trim()) params.set("max_time", filterMaxTime.value.trim());

  const query = params.toString();
  statusEl.textContent = "Загрузка рецептов...";

  try {
    const data = await apiRequest(`/api/recipes${query ? `?${query}` : ""}`);
    recipesCache = data.recipes;
    countEl.textContent = data.count;
    totalTimeEl.textContent = formatTotalTime(data.total_cooking_time);
    statusEl.textContent = data.recipes.length
      ? ""
      : "По выбранным фильтрам рецепты не найдены.";
    grid.replaceChildren(...data.recipes.map(createRecipeCard));
  } catch (err) {
    statusEl.textContent = err.message;
  }
}

function createRecipeCard(recipe) {
  const card = el("article", "recipe-card");
  card.dataset.id = recipe.id;

  const meta = el("div", "row");
  meta.append(
    el("span", `badge badge-${recipe.difficulty}`, DIFFICULTY_LABELS[recipe.difficulty]),
    el("span", "time-chip", `⏱ ${recipe.cooking_time} мин`)
  );

  const ingSection = el("section");
  const ingHead = el("div", "spread");
  const addIngBtn = el("button", "btn btn-sm", "+ Ингредиент");
  addIngBtn.type = "button";
  addIngBtn.dataset.action = "add-ingredient";
  ingHead.append(
    el("h4", "section-title", `Ингредиенты (${recipe.ingredients.length})`),
    addIngBtn
  );
  ingSection.appendChild(ingHead);

  if (recipe.ingredients.length === 0) {
    ingSection.appendChild(el("p", "empty-note", "Ингредиенты пока не добавлены"));
  } else {
    const ul = el("ul", "ingredients-list");
    for (const ing of recipe.ingredients) {
      const li = el("li", "ingredient-item");
      const delBtn = el("button", "icon-btn", "✕");
      delBtn.type = "button";
      delBtn.dataset.action = "delete-ingredient";
      delBtn.dataset.ingredientId = ing.id;
      delBtn.setAttribute("aria-label", `Удалить ингредиент ${ing.name}`);
      li.append(el("span", "", `${ing.name} — ${ing.quantity} ${ing.unit}`), delBtn);
      ul.appendChild(li);
    }
    ingSection.appendChild(ul);
  }

  const stepsSection = el("section");
  stepsSection.appendChild(el("h4", "section-title", "Шаги приготовления"));
  const steps = (recipe.steps || "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  if (steps.length === 0) {
    stepsSection.appendChild(el("p", "empty-note", "Шаги пока не указаны"));
  } else {
    const ol = el("ol", "steps-list");
    steps.forEach((s) => ol.appendChild(el("li", "", s.replace(/^\d+[.)]\s*/, ""))));
    stepsSection.appendChild(ol);
  }

  const actions = el("div", "row card-actions");
  const editBtn = el("button", "btn btn-sm", "Редактировать");
  editBtn.type = "button";
  editBtn.dataset.action = "edit-recipe";

  const deleteBtn = el("button", "btn btn-danger btn-sm", "Удалить");
  deleteBtn.type = "button";
  deleteBtn.dataset.action = "delete-recipe";

  actions.append(editBtn, deleteBtn);
  card.append(el("h3", "", recipe.name), meta, ingSection, stepsSection, actions);
  return card;
}

function openRecipeModal(recipe = null) {
  recipeForm.reset();
  recipeError.textContent = "";
  document.getElementById("recipe-modal-title").textContent = recipe
    ? "Редактировать рецепт"
    : "Новый рецепт";
  document.getElementById("recipe-id").value = recipe ? recipe.id : "";

  if (recipe) {
    document.getElementById("recipe-name").value = recipe.name;
    document.getElementById("recipe-difficulty").value = recipe.difficulty;
    document.getElementById("recipe-time").value = recipe.cooking_time;
    document.getElementById("recipe-steps").value = recipe.steps || "";
  }

  recipeModal.showModal();
  document.getElementById("recipe-name").focus();
}

function openIngredientModal(recipe) {
  ingForm.reset();
  ingError.textContent = "";
  document.getElementById("ingredient-recipe-id").value = recipe.id;
  document.getElementById("ingredient-recipe-label").textContent = `Рецепт: ${recipe.name}`;
  ingModal.showModal();
  document.getElementById("ingredient-name").focus();
}

filterForm.addEventListener("submit", (e) => {
  e.preventDefault();
  syncTabs(filterDifficulty.value);
  loadRecipes();
});

document.getElementById("reset-filters").addEventListener("click", () => {
  filterForm.reset();
  syncTabs("");
  loadRecipes();
});

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    filterDifficulty.value = tab.dataset.difficulty;
    syncTabs(tab.dataset.difficulty);
    loadRecipes();
  });
});

document.getElementById("open-create-recipe").addEventListener("click", () => {
  openRecipeModal();
});

[recipeModal, ingModal].forEach((modal) => {
  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.closest("[data-close-modal]")) {
      modal.close();
    }
  });
});

recipeForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  recipeError.textContent = "";

  const id = document.getElementById("recipe-id").value;
  const payload = {
    name: document.getElementById("recipe-name").value.trim(),
    difficulty: document.getElementById("recipe-difficulty").value,
    cooking_time: Number(document.getElementById("recipe-time").value),
    steps: document.getElementById("recipe-steps").value.trim()
  };

  try {
    await apiRequest(id ? `/api/recipes/${id}` : "/api/recipes", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(payload)
    });
    recipeModal.close();
    await loadRecipes();
  } catch (err) {
    recipeError.textContent = err.message;
  }
});

ingForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  ingError.textContent = "";

  const recipeId = document.getElementById("ingredient-recipe-id").value;
  const payload = {
    name: document.getElementById("ingredient-name").value.trim(),
    quantity: Number(document.getElementById("ingredient-quantity").value),
    unit: document.getElementById("ingredient-unit").value.trim()
  };

  try {
    await apiRequest(`/api/recipes/${recipeId}/ingredients`, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    ingModal.close();
    await loadRecipes();
  } catch (err) {
    ingError.textContent = err.message;
  }
});

grid.addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;

  const recipeId = Number(btn.closest(".recipe-card").dataset.id);
  const recipe = recipesCache.find((r) => r.id === recipeId);
  if (!recipe) return;

  const action = btn.dataset.action;

  if (action === "add-ingredient") {
    openIngredientModal(recipe);
  } else if (action === "edit-recipe") {
    openRecipeModal(recipe);
  } else if (action === "delete-recipe") {
    if (!confirm(`Удалить рецепт «${recipe.name}» вместе с ингредиентами?`)) return;
    try {
      await apiRequest(`/api/recipes/${recipeId}`, { method: "DELETE" });
      await loadRecipes();
    } catch (err) {
      statusEl.textContent = err.message;
    }
  } else if (action === "delete-ingredient") {
    try {
      await apiRequest(`/api/ingredients/${btn.dataset.ingredientId}`, { method: "DELETE" });
      await loadRecipes();
    } catch (err) {
      statusEl.textContent = err.message;
    }
  }
});

loadRecipes();