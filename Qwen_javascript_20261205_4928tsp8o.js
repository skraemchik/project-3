// ===== Адреса API (бесплатные, без ключей) =====
const QUOTES_URL = 'https://dummyjson.com/quotes';
const JOKES_URL = 'https://v2.jokeapi.dev/joke/';

// ===== Запасные данные на случай ошибки сети или пустого результата =====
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

// ===== Слова для определения жанра цитаты =====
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
  if (!text) return 'general';
  text = text.toLowerCase();
  for (const genre in genreWords) {
    for (const word of genreWords[genre]) {
      if (text.includes(word)) return genre;
    }
  }
  return 'general';
}

function toQuote(item) {
  return {
    text: item.quote || '',
    author: item.author || 'Неизвестен',
    genre: getGenre(item.quote)
  };
}

function toJoke(item) {
  // Определяем жанр по категории JokeAPI
  let genre = 'humor';
  if (item.category === 'Programming') genre = 'programming';
  else if (item.category === 'Misc') genre = 'general';

  // Обрабатываем оба типа шуток: single и twopart
  let text = '';
  if (item.type === 'single' && item.joke) {
    text = item.joke;
  } else if (item.setup && item.delivery) {
    text = item.setup + '\n' + item.delivery;
  } else {
    text = '(шутка не загрузилась)';
  }

  return { text: text, author: 'JokeAPI', genre: genre };
}

// ===== Фильтр по запросу, жанру и автору =====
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

// ===== Запрос шуток (несколько параллельных запросов, т.к. JokeAPI v2 возвращает только 1 шутку) =====
async function getJokes() {
  const query = (queryInput && queryInput.value || '').trim();
  let category = 'Any';
  if (genreSelect && genreSelect.value === 'programming') category = 'Programming';
  else if (genreSelect && genreSelect.value === 'general') category = 'Misc';
  else if (genreSelect && genreSelect.value === 'humor') category = 'Pun';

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
   