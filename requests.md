# Примеры запросов к API (PowerShell)

Перед выполнением команд запустите сервер:

```powershell
npm start
```

### 1. Получить все рецепты и суммарное время (`200 OK`)

```powershell
curl.exe "http://localhost:3000/api/recipes"
```

### 2. Фильтрация по сложности, времени и поиск без учёта регистра (`200 OK`)

```powershell
curl.exe "http://localhost:3000/api/recipes?difficulty=easy&max_time=30"
curl.exe "http://localhost:3000/api/recipes?search=паста"
```

### 3. Создать новый рецепт (`201 Created`)

```powershell
curl.exe --% -i -X POST http://localhost:3000/api/recipes -H "Content-Type: application/json" -d "{\"name\":\"Сырники\",\"difficulty\":\"easy\",\"cooking_time\":25,\"steps\":\"Смешайте творог с яйцом и мукой\nОбжарьте на сковороде до золотистой корочки\"}"
```

### 4. Проверка валидации при создании (`400 Bad Request`)

```powershell
curl.exe --% -i -X POST http://localhost:3000/api/recipes -H "Content-Type: application/json" -d "{\"name\":\"Без времени\",\"difficulty\":\"easy\",\"cooking_time\":0}"
```

### 5. Добавить ингредиент к рецепту с `id = 4` (`201 Created`)

```powershell
curl.exe --% -i -X POST http://localhost:3000/api/recipes/4/ingredients -H "Content-Type: application/json" -d "{\"name\":\"Творог\",\"quantity\":300,\"unit\":\"г\"}"
```

### 6. Получить один рецепт по `id` (`200 OK`)

```powershell
curl.exe "http://localhost:3000/api/recipes/4"
```

### 7. Обновить рецепт (`200 OK`)

```powershell
curl.exe --% -X PUT http://localhost:3000/api/recipes/4 -H "Content-Type: application/json" -d "{\"cooking_time\":20}"
```

### 8. Удалить ингредиент и рецепт (`204 No Content`, повторно `404 Not Found`)

```powershell
curl.exe -i -X DELETE http://localhost:3000/api/ingredients/13
curl.exe -i -X DELETE http://localhost:3000/api/recipes/4
curl.exe -i -X DELETE http://localhost:3000/api/recipes/4
```

### 9. Проверка обработки битого JSON (`400 Bad Request`)

```powershell
curl.exe --% -i -X POST http://localhost:3000/api/recipes -H "Content-Type: application/json" -d "{broken json"
```