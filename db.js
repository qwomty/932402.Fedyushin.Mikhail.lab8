const Database = require("better-sqlite3");
const path = require("path");

const db = new Database(path.join(__dirname, "recipes.db"));
db.pragma("foreign_keys = ON");

db.function("contains_ci", (text, query) =>
  String(text).toLowerCase().includes(String(query).toLowerCase()) ? 1 : 0
);

db.exec(`
  CREATE TABLE IF NOT EXISTS recipes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    difficulty TEXT NOT NULL CHECK(difficulty IN ('easy', 'medium', 'hard')),
    cooking_time INTEGER NOT NULL CHECK(cooking_time > 0),
    steps TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS ingredients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    recipe_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    quantity REAL NOT NULL CHECK(quantity > 0),
    unit TEXT NOT NULL,
    FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_ingredients_recipe_id ON ingredients(recipe_id);
`);

function seedIfEmpty() {
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM recipes").get();
  if (count > 0) return;

  const insertRecipe = db.prepare(
    "INSERT INTO recipes (name, difficulty, cooking_time, steps) VALUES (?, ?, ?, ?)"
  );
  const insertIng = db.prepare(
    "INSERT INTO ingredients (recipe_id, name, quantity, unit) VALUES (?, ?, ?, ?)"
  );

  const seed = db.transaction(() => {
    const r1 = insertRecipe.run(
      "Паста Карбонара",
      "easy",
      20,
      "Отварите спагетти аль денте.\nОбжарьте нарезанный бекон до лёгкой корочки.\nСмешайте желтки с пармезаном и чёрным перцем.\nСоедините горячую пасту с беконом и соусом вне огня."
    ).lastInsertRowid;
    insertIng.run(r1, "Спагетти", 200, "г");
    insertIng.run(r1, "Бекон", 120, "г");
    insertIng.run(r1, "Яичные желтки", 3, "шт");
    insertIng.run(r1, "Пармезан", 50, "г");

    const r2 = insertRecipe.run(
      "Куриный рамен",
      "medium",
      45,
      "Сварите бульон на курином филе с имбирём и чесноком.\nДобавьте соевый соус по вкусу.\nОтварите лапшу и яйцо всмятку (6 минут).\nСоберите блюдо и залейте горячим бульоном."
    ).lastInsertRowid;
    insertIng.run(r2, "Куриное филе", 300, "г");
    insertIng.run(r2, "Лапша рамен", 150, "г");
    insertIng.run(r2, "Соевый соус", 3, "ст. л.");
    insertIng.run(r2, "Яйцо", 2, "шт");

    const r3 = insertRecipe.run(
      "Говядина Веллингтон",
      "hard",
      90,
      "Обжарьте вырезку на сильном огне и смажьте горчицей.\nИзмельчите шампиньоны и выпарите из них влагу.\nЗаверните мясо с грибами в слоёное тесто.\nСмажьте тесто желтком и запекайте 35 минут при 200°C."
    ).lastInsertRowid;
    insertIng.run(r3, "Говяжья вырезка", 600, "г");
    insertIng.run(r3, "Слоёное тесто", 400, "г");
    insertIng.run(r3, "Шампиньоны", 300, "г");
    insertIng.run(r3, "Дижонская горчица", 2, "ст. л.");
  });

  seed();
}

seedIfEmpty();

function getRecipes({ difficulty, maxTime, search } = {}) {
  const conditions = [];
  const params = [];

  if (difficulty) {
    conditions.push("difficulty = ?");
    params.push(difficulty);
  }
  if (maxTime !== undefined) {
    conditions.push("cooking_time <= ?");
    params.push(maxTime);
  }
  if (search) {
    conditions.push("contains_ci(name, ?) = 1");
    params.push(search);
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const recipes = db
    .prepare(`SELECT * FROM recipes ${where} ORDER BY id DESC`)
    .all(...params);

  const stats = db
    .prepare(
      `SELECT COUNT(*) AS count, COALESCE(SUM(cooking_time), 0) AS total_cooking_time
       FROM recipes ${where}`
    )
    .get(...params);

  if (recipes.length === 0) {
    return { recipes: [], count: 0, total_cooking_time: 0 };
  }

  const ids = recipes.map((r) => r.id);
  const placeholders = ids.map(() => "?").join(", ");
  const ingredients = db
    .prepare(
      `SELECT * FROM ingredients WHERE recipe_id IN (${placeholders}) ORDER BY id ASC`
    )
    .all(...ids);

  const byRecipe = new Map();
  for (const ing of ingredients) {
    if (!byRecipe.has(ing.recipe_id)) byRecipe.set(ing.recipe_id, []);
    byRecipe.get(ing.recipe_id).push(ing);
  }

  return {
    recipes: recipes.map((r) => ({ ...r, ingredients: byRecipe.get(r.id) || [] })),
    count: stats.count,
    total_cooking_time: stats.total_cooking_time
  };
}

function getRecipeById(id) {
  const recipe = db.prepare("SELECT * FROM recipes WHERE id = ?").get(id);
  if (!recipe) return null;

  const ingredients = db
    .prepare("SELECT * FROM ingredients WHERE recipe_id = ? ORDER BY id ASC")
    .all(id);

  return { ...recipe, ingredients };
}

function createRecipe({ name, difficulty, cooking_time, steps }) {
  const info = db
    .prepare(
      "INSERT INTO recipes (name, difficulty, cooking_time, steps) VALUES (?, ?, ?, ?)"
    )
    .run(name, difficulty, cooking_time, steps);

  return getRecipeById(info.lastInsertRowid);
}

function updateRecipe(id, { name, difficulty, cooking_time, steps }) {
  const info = db
    .prepare(
      "UPDATE recipes SET name = ?, difficulty = ?, cooking_time = ?, steps = ? WHERE id = ?"
    )
    .run(name, difficulty, cooking_time, steps, id);

  return info.changes ? getRecipeById(id) : null;
}

function deleteRecipe(id) {
  return db.prepare("DELETE FROM recipes WHERE id = ?").run(id).changes > 0;
}

function addIngredient(recipeId, { name, quantity, unit }) {
  const info = db
    .prepare(
      "INSERT INTO ingredients (recipe_id, name, quantity, unit) VALUES (?, ?, ?, ?)"
    )
    .run(recipeId, name, quantity, unit);

  return db
    .prepare("SELECT * FROM ingredients WHERE id = ?")
    .get(info.lastInsertRowid);
}

function deleteIngredient(id) {
  return db.prepare("DELETE FROM ingredients WHERE id = ?").run(id).changes > 0;
}

module.exports = {
  getRecipes,
  getRecipeById,
  createRecipe,
  updateRecipe,
  deleteRecipe,
  addIngredient,
  deleteIngredient
};