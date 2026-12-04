// ===== Адреса API (бесплатные, без ключей) =====
const QUOTES_URL = 'https://dummyjson.com/quotes';
const JOKES_URL = 'https://v2.jokeapi.dev/joke/';

// ===== Запасные данные на случай ошибки сети =====
const fallbackQuotes = [
  { text: 'The only true wisdom is in knowing you know nothing.', author: 'Socrates', genre: 'philosophy' },
  { text: 'Believe you can and you are halfway there.', author: 'Theodore Roosevelt', genre: 'motivation' },
  { text: 'Life is what happens when you are busy making other plans.', author: 'John Lennon', genre: 'life' },
  { text: 'Talk is cheap. Show me the code.', author: 'Linus Torvalds', genre: 'programming' }
];
const fallbackJokes = [
  { text: 'Why do programmers prefer dark mode?\nBecause light attracts bugs.', author: 'JokeAPI', genre: 'programming' },
  { text: 'Why did the scarecrow win an award?\nBecause he was outstanding in his field.', author: 'JokeAPI', genre: 'general' }
];

// ===== Слова для определения жанра цитаты =====
const genreWords = {
  humor: ['laugh', 'humor', 'funny'],
  programming: ['code', 'computer', 'software'],
  motivation: ['success', 'dream', 'goal', 'courage', 'believe'],
  philosophy: ['truth', 'wisdom', 'mind', 'soul', 'knowledge'],
  life: ['life', 'love', 'time', 'friend']
};
const genreNames = {
  philosophy: 'Философия', motivation: 'Мотивация', life: 'Жизнь',
  humor: 'Юмор', programming: 'Программирование', general: 'Общие'
};

// ===== Элементы страницы =====
const queryInput = document.querySelector('#query');
const genreSelect = document.querySelector('#genre');
const authorSelect = document.querySelector('#author');
const statusBox = document.querySelector('#status');
const hintBox = document.querySelector('#hint');
const resultsBox = document.querySelector('#results');

let mode = 'all'; // all, quotes или jokes

// ===== Превращаем данные API в одинаковый вид { text, author, genre } =====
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
  return { text: item.quote, author: item.author, genre: getGenre(item.quote) };
}

function toJoke(item) {
  let genre = 'humor';
  if (item.category === 'Programming') genre = 'programming';
  if (item.category === 'Misc') genre = 'general';
  return { text: item.setup + '\n' + item.delivery, author: 'JokeAPI', genre: genre };
}

// ===== Фильтр по запросу, жанру и автору =====
function filterItems(list) {
  const query = queryInput.value.trim().toLowerCase();
  return list.filter(function (item) {
    if (genreSelect.value !== 'all' && item.genre !== genreSelect.value) return false;
    if (authorSelect.value !== 'all' && item.author !== authorSelect.value) return false;
    if (query !== '' && !item.text.toLowerCase().includes(query)) return false;
    return true;
  });
}

// ===== Запрос цитат: GET https://dummyjson.com/quotes/search?q=слово =====
async function getQuotes() {
  const query = queryInput.value.trim();
  let url = QUOTES_URL + '?limit=0';
  if (query !== '') url = QUOTES_URL + '/search?q=' + encodeURIComponent(query) + '&limit=0';

  const res = await fetch(url);
  if (!res.ok) throw new Error('Ошибка запроса: ' + res.status);
  const data = await res.json();
  return filterItems(data.quotes.map(toQuote)).slice(0, 12);
}

// ===== Запрос шуток: GET https://v2.jokeapi.dev/joke/Any?contains=слово =====
async function getJokes() {
  const query = queryInput.value.trim();
  let category = 'Any';
  if (genreSelect.value === 'programming') category = 'Programming';
  if (genreSelect.value === 'general') category = 'Misc';
  if (genreSelect.value === 'humor') category = 'Pun';

  let url = JOKES_URL + category + '?type=twopart&safe-mode&amount=10';
  if (query !== '') url += '&contains=' + encodeURIComponent(query);

  const res = await fetch(url);
  if (res.status === 404) return []; // 404: подходящих шуток нет
  if (!res.ok) throw new Error('Ошибка запроса: ' + res.status);
  const data = await res.json();
  const jokes = data.jokes || [data];
  return filterItems(jokes.map(toJoke)).slice(0, 12);
}

// ===== Поиск =====
async function search() {
  showStatus('Поиск... Загрузка...', 'loading');
  resultsBox.innerHTML = '';
  hintBox.classList.add('hidden');

  let items = [];
  let error = false;
  try {
    if (mode !== 'jokes') items = items.concat(await getQuotes());
    if (mode !== 'quotes') items = items.concat(await getJokes());
  } catch (err) {
    console.error(err);
    error = true;
    let backup = fallbackQuotes.concat(fallbackJokes);
    if (mode === 'quotes') backup = fallbackQuotes;
    if (mode === 'jokes') backup = fallbackJokes;
    items = filterItems(backup);
  }
  showResults(items, error);
}

// ===== Случайная цитата или шутка =====
async function getRandom() {
  showStatus('Поиск... Загрузка...', 'loading');
  resultsBox.innerHTML = '';
  hintBox.classList.add('hidden');

  let kind = mode;
  if (kind === 'all') kind = Math.random() < 0.5 ? 'quotes' : 'jokes';

  let item;
  let error = false;
  try {
    if (kind === 'quotes') {
      const res = await fetch(QUOTES_URL + '/random');
      if (!res.ok) throw new Error('Ошибка запроса: ' + res.status);
      item = toQuote(await res.json());
    } else {
      const res = await fetch(JOKES_URL + 'Any?type=twopart&safe-mode');
      if (!res.ok) throw new Error('Ошибка запроса: ' + res.status);
      item = toJoke(await res.json());
    }
  } catch (err) {
    console.error(err);
    error = true;
    const list = kind === 'quotes' ? fallbackQuotes : fallbackJokes;
    item = list[Math.floor(Math.random() * list.length)];
  }
  showResults([item], error);
}

// ===== Авторы для выпадающего списка =====
async function loadAuthors() {
  let names = [];
  try {
    const res = await fetch(QUOTES_URL + '?limit=0');
    if (!res.ok) throw new Error('Ошибка запроса: ' + res.status);
    const data = await res.json();
    const counts = {};
    for (const quote of data.quotes) {
      counts[quote.author] = (counts[quote.author] || 0) + 1;
    }
    for (const name in counts) {
      if (counts[name] >= 3) names.push(name); // только авторы с 3+ цитатами
    }
  } catch (err) {
    console.error(err);
    for (const quote of fallbackQuotes) names.push(quote.author);
  }
  names.sort();
  for (const name of names) {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    authorSelect.appendChild(option);
  }
}

// ===== Вывод на экран =====
function showStatus(message, type) {
  statusBox.textContent = message;
  statusBox.className = 'status ' + (type || '');
}

function showResults(items, error) {
  if (error) {
    showStatus('Ошибка сети — показаны сохранённые записи.', 'error');
  } else if (items.length === 0) {
    showStatus('Ничего не найдено — попробуйте другой запрос или сбросьте фильтры');
  } else {
    showStatus('Найдено: ' + items.length);
  }

  for (const item of items) {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML =
      '<p class="card-text"></p>' +
      '<div class="card-meta"><span class="author"></span><span class="badge"></span></div>' +
      '<div class="card-actions">' +
        '<button class="btn copy">Копировать</button>' +
        '<button class="btn story">В Instagram Stories</button>' +
      '</div>';

    card.querySelector('.card-text').textContent = item.text;
    card.querySelector('.author').textContent = '— ' + item.author;
    card.querySelector('.badge').textContent = genreNames[item.genre];

    const copyBtn = card.querySelector('.copy');
    copyBtn.addEventListener('click', function () { copyCard(item, copyBtn); });
    card.querySelector('.story').addEventListener('click', function () { shareStory(item); });

    resultsBox.appendChild(card);
  }
}

// ===== Копирование и Instagram Stories =====
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    alert('Не удалось скопировать текст');
    return false;
  }
}

async function copyCard(item, button) {
  const ok = await copyText(item.text + '\n— ' + item.author);
  if (!ok) return;
  button.textContent = 'Скопировано!';
  button.classList.add('done');
  setTimeout(function () {
    button.textContent = 'Копировать';
    button.classList.remove('done');
  }, 1500);
}

async function shareStory(item) {
  const text = item.text + '\n— ' + item.author;
  await copyText(text);
  hintBox.textContent = 'Текст скопирован. В Instagram создайте сторис, нажмите «Aa» и вставьте текст.';
  hintBox.classList.remove('hidden');

  if (navigator.share) {
    // телефон: системное меню «Поделиться»
    try { await navigator.share({ text: text }); } catch (err) { console.log('Меню закрыто'); }
  } else {
    // компьютер: сайт Instagram в новой вкладке
    window.open('https://www.instagram.com/', '_blank');
  }
}

// ===== События =====
document.querySelector('#searchBtn').addEventListener('click', search);
document.querySelector('#randomBtn').addEventListener('click', getRandom);
genreSelect.addEventListener('change', search);
authorSelect.addEventListener('change', search);

queryInput.addEventListener('keydown', function (event) {
  if (event.key === 'Enter') search();
});

const modeButtons = document.querySelectorAll('.mode');
for (const button of modeButtons) {
  button.addEventListener('click', function () {
    mode = button.dataset.mode;
    for (const b of modeButtons) b.classList.remove('active');
    button.classList.add('active');
    search();
  });
}

document.querySelector('#resetBtn').addEventListener('click', function () {
  queryInput.value = '';
  genreSelect.value = 'all';
  authorSelect.value = 'all';
  search();
});

// ===== Старт =====
loadAuthors();
search();
