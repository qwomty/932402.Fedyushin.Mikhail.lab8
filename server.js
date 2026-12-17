const express = require("express");
const path = require("path");
const recipesDb = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;
const ALLOWED_DIFFICULTIES = new Set(["easy", "medium", "hard"]);

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "Некорректный формат JSON" });
  }
  next(err);
});

function parsePositiveInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function parseRecipe(rawBody, existing = null) {
  const body = rawBody || {};

  const name = (
    body.name !== undefined ? String(body.name) : existing?.name || ""
  ).trim();
  if (!name) return { error: "Название рецепта (name) обязательно" };

  const difficulty =
    body.difficulty !== undefined
      ? String(body.difficulty)
      : existing?.difficulty || "";
  if (!ALLOWED_DIFFICULTIES.has(difficulty)) {
    return { error: "Сложность должна быть: easy, medium или hard" };
  }

  const cooking_time =
    body.cooking_time !== undefined
      ? parsePositiveInt(body.cooking_time)
      : existing?.cooking_time;
  if (!cooking_time) {
    return { error: "Время приготовления (cooking_time) должно быть целым числом > 0" };
  }

  const steps = (
    body.steps !== undefined ? String(body.steps) : existing?.steps || ""
  ).trim();

  return { value: { name, difficulty, cooking_time, steps } };
}

app.get("/api/recipes", (req, res) => {
  const { difficulty, max_time, search } = req.query;

  if (difficulty && !ALLOWED_DIFFICULTIES.has(difficulty)) {
    return res
      .status(400)
      .json({ error: "Параметр difficulty должен быть: easy, medium или hard" });
  }

  let maxTime;
  if (max_time !== undefined && max_time !== "") {
    maxTime = parsePositiveInt(max_time);
    if (!maxTime) {
      return res
        .status(400)
        .json({ error: "Параметр max_time должен быть целым числом > 0" });
    }
  }

  const cleanSearch = search ? String(search).trim() : undefined;

  res.json(
    recipesDb.getRecipes({
      difficulty: difficulty || undefined,
      maxTime,
      search: cleanSearch || undefined
    })
  );
});

app.get("/api/recipes/:id", (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: "Некорректный id рецепта" });

  const recipe = recipesDb.getRecipeById(id);
  if (!recipe) return res.status(404).json({ error: "Рецепт не найден" });

  res.json(recipe);
});

app.post("/api/recipes", (req, res) => {
  const { value, error } = parseRecipe(req.body);
  if (error) return res.status(400).json({ error });

  res.status(201).json(recipesDb.createRecipe(value));
});

app.put("/api/recipes/:id", (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: "Некорректный id рецепта" });

  const existing = recipesDb.getRecipeById(id);
  if (!existing) return res.status(404).json({ error: "Рецепт не найден" });

  const { value, error } = parseRecipe(req.body, existing);
  if (error) return res.status(400).json({ error });

  res.json(recipesDb.updateRecipe(id, value));
});

app.delete("/api/recipes/:id", (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: "Некорректный id рецепта" });

  if (!recipesDb.deleteRecipe(id)) {
    return res.status(404).json({ error: "Рецепт не найден" });
  }

  res.status(204).end();
});

app.post("/api/recipes/:id/ingredients", (req, res) => {
  const recipeId = parsePositiveInt(req.params.id);
  if (!recipeId) return res.status(400).json({ error: "Некорректный id рецепта" });

  if (!recipesDb.getRecipeById(recipeId)) {
    return res.status(404).json({ error: "Рецепт не найден" });
  }

  const { name = "", quantity, unit = "" } = req.body || {};
  const cleanName = String(name).trim();
  const cleanUnit = String(unit).trim();
  const qty = Number(quantity);

  if (!cleanName || !cleanUnit || !Number.isFinite(qty) || qty <= 0) {
    return res
      .status(400)
      .json({ error: "Укажите название, единицу измерения и количество > 0" });
  }

  const ingredient = recipesDb.addIngredient(recipeId, {
    name: cleanName,
    quantity: qty,
    unit: cleanUnit
  });

  res.status(201).json(ingredient);
});

app.delete("/api/ingredients/:id", (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (!id) return res.status(400).json({ error: "Некорректный id ингредиента" });

  if (!recipesDb.deleteIngredient(id)) {
    return res.status(404).json({ error: "Ингредиент не найден" });
  }

  res.status(204).end();
});

app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
});