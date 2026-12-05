// ===== Адреса API =====
const QUOTES_URL = 'https://dummyjson.com/quotes';
const JOKES_URL = 'https://v2.jokeapi.dev/joke/';

// ===== Запасные данные (расширенные, с разными жанрами) =====
const fallbackQuotes = [
  { text: 'The only true wisdom is in knowing you know nothing.', author: 'Socrates', genre: 'philosophy' },
  { text: 'Believe you can and you are halfway there.', author: 'Theodore Roosevelt', genre: 'motivation' },
  { text: 'Life is what happens when you are busy making other plans.', author: 'John Lennon', genre: 'life' },
  { text: 'Talk is cheap. Show me the code.', author: 'Linus Torvalds', genre: 'programming' },
  { text: 'To laugh often and much is to have genius.', author: 'Ralph Waldo Emerson', genre: 'humor' },
  { text: 'In the middle of difficulty lies opportunity.', author: 'Albert Einstein', genre: 'general' }
];
const fallbackJokes = [
  { text: 'Why do programmers prefer dark mode?\nBecause light attracts bugs.', author: 'JokeAPI', genre: 'programming' },
  { text: 'Why did the scarecrow win an award?\nBecause he was outstanding in his field.', author: 'JokeAPI', genre: 'humor' },
  { text: 'I told my computer I needed a break.\nIt said: "No problem — I will go to sleep."', author: 'JokeAPI', genre: 'general' }
];

// ===== Слова для определения жанра =====
const genreWords = {
  humor: ['laugh', 'humor', 'funny', 'joke'],
  programming: ['code', 'computer', 'software', 'program'],
  motivation: ['success', 'dream', 'goal', 'courage', 'believe'],
  philosophy: ['truth', 'wisdom', 'mind', 'soul', 'knowledge'],
  life: ['life', 'love', 'time', 'friend']
};
const genreNames = {
  philosophy: 'Философия', motivation: 'Мотивация', life: 'Жизнь',
  humor: 'Юмор', programming: 'Программирование', general: 'Общие'
};

// ===== Элементы страницы (с проверками) =====
const queryInput = document.querySelector('#query');
const genreSelect = document.querySelector('#genre');
const authorSelect = document.querySelector('#author');
const statusBox = document.querySelector('#status');
const hintBox = document.querySelector('#hint');
const resultsBox = document.querySelector('#results');
let mode = 'all';

// ===== Превращаем данные API в единый вид =====
function getGenre(text) {
  text = text.toLowerCase();
  for (const genre in genreWords) {
    for (const word of genreWords[genre]) {
      if (text.includes(word)) return genre;
    }
  }
  return 'general';
}
function toQuote(item) {
  return { text: item.quote || '', author: item.author || 'Неизвестен', genre: getGenre(item.quote || '') };
}
function toJoke(item) {
  let genre = 'humor';
  if (item.category === 'Programming') genre = 'programming';
  else if (item.category === 'Misc') genre = 'general';

  let text = '';
  if (item.type === 'single' && item.joke) text = item.joke;
  else if (item.setup && item.delivery) text = item.setup + '\n' + item.delivery;
  else text = '(шутка не загрузилась)';

  return { text: text, author: 'JokeAPI', genre: genre };
}

// ===== Фильтр =====
function filterItems(list) {
  const query = (queryInput && queryInput.value || '').trim().toLowerCase();
  const genre = (genreSelect && genreSelect.value || 'all');
  const author = (authorSelect && authorSelect.value || 'all');
  return list.filter(function (item) {
    if (genre !== 'all' && item.genre !== genre) return false;
    if (author !== 'all' && item.author !== author) return false;
    if (query !== '' && !item.text.toLowerCase().includes(query)) return false;
    return true;
  });
}

// ===== Запрос цитат =====
async function getQuotes() {
  const query = (queryInput && queryInput.value || '').trim();
  let url = QUOTES_URL + '?limit=30';
  if (query !== '') url = QUOTES_URL + '/search?q=' + encodeURIComponent(query) + '&limit=30';

  const res = await fetch(url);
  if (!res.ok) throw new Error('Ошибка запроса: ' + res.status);
  const data = await res.json();
  return filterItems((data.quotes || []).map(toQuote)).slice(0, 12);
}

// ===== Запрос шуток (несколько параллельных запросов) =====
async function getJokes() {
  const query = (queryInput && queryInput.value || '').trim();
  let category = 'Any';
  if (genreSelect && genreSelect.value === 'programming') category = 'Programming';
  else if (genreSelect && genreSelect.value === 'general') category = 'Misc';

  const count = 6;
  const promises = [];
  for (let i = 0; i < count; i++) {
    let url = JOKES_URL + category;
    if (query !== '') url += '?contains=' + encodeURIComponent(query);
    promises.push(
      fetch(url)
        .then(res => {
          if (res.status === 404 || !res.ok) return null;
          return res.json();
        })
        .catch(() => null)
    );
  }

  const results = await Promise.all(promises);
  const jokes = results.filter(j => j && !j.error).map(toJoke);
  return filterItems(jokes).slice(0, 12);
}

// ===== Поиск =====
async function search() {
  showStatus('Поиск... Загрузка...', 'loading');
  if (resultsBox) resultsBox.innerHTML = '';
  if (hintBox) hintBox.classList.add('hidden');

  let items = [];
  let error = false;

  try {
    if (mode !== 'jokes') items = items.concat(await getQuotes());
    if (mode !== 'quotes') items = items.concat(await getJokes());
  } catch (err) {
    console.error('Ошибка при загрузке:', err);
    error = true;
  }

  // Если ничего не нашли — показываем fallback
  if (items.length === 0) {
    error = true;
    let backup = fallbackQuotes.concat(fallbackJokes);
    if (mode === 'quotes') backup = fallbackQuotes;
    if (mode === 'jokes') backup = fallbackJokes;

    // Сначала пробуем с фильтрами
    let filtered = filterItems(backup);
    // Если после фильтрации ничего не осталось — показываем всё без фильтров
    if (filtered.length === 0) filtered = backup;
    items = filtered;
  }

  showResults(items, error);
}

// ===== Случайная =====
async function getRandom() {
  showStatus('Поиск... Загрузка...', 'loading');
  if (resultsBox) resultsBox.innerHTML = '';
  if (hintBox) hintBox.classList.add('hidden');

  let kind = mode;
  if (kind === 'all') kind = Math.random() < 0.5 ? 'quotes' : 'jokes';

  let item;
  let error = false;
  try {
    if (kind === 'quotes') {
      const res = await fetch(QUOTES_URL + '/random');
      if (!res.ok) throw new Error('Ошибка: ' + res.status);
      item = toQuote(await res.json());
    } else {
      const res = await fetch(JOKES_URL + 'Any');
      if (!res.ok) throw new Error('Ошибка: ' + res.status);
      item = toJoke(await res.json());
    }
  } catch (err) {
    console.error('Ошибка случайной:', err);
    error = true;
    const list = kind === 'quotes' ? fallbackQuotes : fallbackJokes;
    item = list[Math.floor(Math.random() * list.length)];
  }

  showResults([item], error);
}

// ===== Загрузка авторов =====
async function loadAuthors() {
  if (!authorSelect) return;
  let names = [];
  try {
    const res = await fetch(QUOTES_URL + '?limit=0');
    if (!res.ok) throw new Error('Ошибка: ' + res.status);
    const data = await res.json();
    const counts = {};
    for (const quote of (data.quotes || [])) {
      counts[quote.author] = (counts[quote.author] || 0) + 1;
    }
    for (const name in counts) {
      if (counts[name] >= 2) names.push(name);
    }
  } catch (err) {
    console.error('Ошибка загрузки авторов:', err);
    for (const q of fallbackQuotes) names.push(q.author);
  }
  names.sort();
  for (const name of names) {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    authorSelect.appendChild(option);
  }
}

// ===== Статус =====
function showStatus(message, type) {
  if (!statusBox) return;
  statusBox.textContent = message;
  statusBox.className = 'status ' + (type || '');
}

// ===== Вывод карточек =====
function showResults(items, error) {
  if (error && items.length > 0) {
    showStatus('Показаны сохранённые записи (API недоступен или ничего не найдено).', 'error');
  } else if (items.length === 0) {
    showStatus('Ничего не найдено — попробуйте другой запрос или сбросьте фильтры');
  } else {
    showStatus('Найдено: ' + items.length);
  }

  if (!resultsBox) return;

  for (const item of items) {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML =
      '<p class="card-text"></p>' +
      '<div class="card-meta"><span class="author"></span><span class="badge"></span></div>' +
      '<div class="card-actions">' +
        '<button class="btn copy">Копировать</button>' +
        '<button class="btn share">Поделиться</button>' +
        '<button class="btn story">В Stories</button>' +
      '</div>';

    const textEl = card.querySelector('.card-text');
    const authorEl = card.querySelector('.author');
    const badgeEl = card.querySelector('.badge');
    const copyBtn = card.querySelector('.copy');
    const shareBtn = card.querySelector('.share');
    const storyBtn = card.querySelector('.story');

