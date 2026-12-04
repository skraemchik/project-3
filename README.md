# Quote & Joke Search

Поисковик цитат и шуток. Учебный проект по теме «API и Fetch»: данные приходят из бесплатных публичных API, регистрация и ключи не нужны.

## Стек

- HTML5, CSS3 (Flexbox, Grid, медиазапросы)
- JavaScript: Fetch API, `async / await`, `try / catch`, DOM
- Без фреймворков, сборщиков и библиотек

## Использованные API

| API | Что берём | Пример запроса |
|---|---|---|
| [DummyJSON Quotes](https://dummyjson.com/docs/quotes) | все цитаты | `GET https://dummyjson.com/quotes?limit=0` |
| DummyJSON Quotes | поиск цитат по слову | `GET https://dummyjson.com/quotes/search?q=love` |
| DummyJSON Quotes | случайная цитата | `GET https://dummyjson.com/quotes/random` |
| [JokeAPI](https://jokeapi.dev) | шутки (поиск по слову) | `GET https://v2.jokeapi.dev/joke/Any?type=twopart&safe-mode&amount=10&contains=code` |
| JokeAPI | случайная шутка | `GET https://v2.jokeapi.dev/joke/Any?type=twopart&safe-mode` |

Пример ответа с цитатой:

```json
{ "id": 1, "quote": "Life isn't about getting and having, it's about giving and being.", "author": "Kevin Kruse" }
```

Пример ответа с шуткой:

```json
{ "category": "Programming", "type": "twopart", "setup": "Why do programmers prefer dark mode?", "delivery": "Because light attracts bugs." }
```

Коды ответа: `200` — успех; `404` у JokeAPI — шуток по запросу нет (показываем «Ничего не найдено»); другие ошибки и отсутствие интернета — показываем запасные данные.

Цитаты и шутки приходят на английском (так отдают API), интерфейс на русском.

## Возможности

- Поиск по слову или теме (кнопка «Найти» или Enter). Каждый поиск — новый запрос к API.
- Режимы: «Цитаты», «Шутки», «Всё вместе»
- Фильтр по жанру: философия, мотивация, жизнь, юмор, программирование, общие
- Фильтр по автору (список «Все» + авторы из DummyJSON)
- «Случайная» — случайная цитата или шутка
- Карточки: текст, автор/источник, жанр
- «Копировать» — копирует текст и автора, кнопка показывает «Скопировано!»
- «В Instagram Stories» — копирует текст, показывает подсказку и открывает меню «Поделиться» (телефон) или сайт Instagram (компьютер)
- Состояния: «Поиск... Загрузка...», «Ничего не найдено — попробуйте другой запрос или сбросьте фильтры», «Ошибка сети — показаны сохранённые записи»
- Резервные данные: массивы `fallbackQuotes` и `fallbackJokes` в `script.js`
- Адаптивный дизайн для телефона и компьютера

### Как работают жанры и авторы

- API цитат не отдаёт жанр, поэтому он определяется по словам в тексте (`genreWords` в `script.js`). Нет совпадений — «Общие».
- Жанр шутки берётся из её категории: Programming → «Программирование», Misc → «Общие», остальные → «Юмор».
- У шуток нет автора, поэтому при выборе автора показываются только цитаты. Жанры «Философия», «Мотивация», «Жизнь» относятся только к цитатам.
- Поиск по слову ищет в тексте. Цитаты конкретного человека ищите через список «Автор / философ».

## Структура

```
quote-joke-search/
├── index.html       — разметка
├── style.css        — оформление и адаптивность
├── script.js        — Fetch API, поиск, карточки, копирование
├── favicon.svg      — иконка (в шапке и на вкладке)
├── figma/README.md  — ссылка и токены макета Figma
├── presentation.md  — текст презентации
└── README.md
```

## Запуск

Установка не нужна.

1. Скачайте проект (на GitHub: `Code → Download ZIP`) и распакуйте.
2. Откройте `index.html` в браузере (нужен интернет).

Или через git:

```bash
git clone https://github.com/ВАШ_ЛОГИН/quote-joke-search.git
cd quote-joke-search
```

## Публикация на GitHub

1. github.com → **New repository**, имя `quote-joke-search`, Public → **Create repository**.
2. **uploading an existing file** → перетащите все файлы и папку `figma` → **Commit changes**.
   Через терминал:
   ```bash
   git init
   git add .
   git commit -m "Quote & Joke Search"
   git branch -M main
   git remote add origin https://github.com/ВАШ_ЛОГИН/quote-joke-search.git
   git push -u origin main
   ```
3. Ссылку на репозиторий сдайте в задании.

## Сайт через GitHub Pages (бесплатно)

1. В репозитории: **Settings → Pages**.
2. Source — **Deploy from a branch**, Branch — **main**, папка **/(root)** → **Save**.
3. Через 1–2 минуты ссылка: `https://ВАШ_ЛОГИН.github.io/quote-joke-search/` — открывается на телефоне и компьютере.

## Как получить код другим пользователям

- Репозиторий → **Code → Download ZIP**
- или `git clone https://github.com/ВАШ_ЛОГИН/quote-joke-search.git`

## Макет

Figma: https://www.figma.com/design/UcqX3ahQSH4SiFdwUYM80e (Desktop 1440, Mobile 390, UI Kit). Подробности в `figma/README.md`.

## Требования сдачи

| Требование | Где |
|---|---|
| Рабочий сайт | `index.html` |
| API | `script.js`: `getQuotes`, `getJokes`, `getRandom`, `loadAuthors` |
| Figma | ссылка выше |
| GitHub | инструкция выше |
| README | этот файл |
| Презентация | `presentation.md` → Google Slides → PDF → Google Drive |
