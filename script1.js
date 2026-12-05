// Public APIs: DummyJSON quotes and JokeAPI jokes.
const QUOTES_URL = 'https://dummyjson.com/quotes';
const JOKES_URL = 'https://v2.jokeapi.dev/joke/';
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
const genreWords = {
  humor: ['laugh', 'humor', 'funny'], programming: ['code', 'computer', 'software'],
  motivation: ['success', 'dream', 'goal', 'courage', 'believe'],
  philosophy: ['truth', 'wisdom', 'mind', 'soul', 'knowledge'], life: ['life', 'love', 'time', 'friend']
};
const genreNames = { philosophy: 'Философия', motivation: 'Мотивация', life: 'Жизнь', humor: 'Юмор', programming: 'Программирование', general: 'Общие' };
const queryInput = document.querySelector('#query');
const genreSelect = document.querySelector('#genre');
const authorSelect = document.querySelector('#author');
const statusBox = document.querySelector('#status');
const hintBox = document.querySelector('#hint');
const resultsBox = document.querySelector('#results');
let mode = 'all';

function hasCyrillic(value) { return /[\u0400-\u04FF]/.test(value); }
function getGenre(text) {
  const lower = text.toLowerCase();
  for (const [genre, words] of Object.entries(genreWords)) if (words.some(word => lower.includes(word))) return genre;
  return 'general';
}
function toQuote(item) { return { text: item.quote, author: item.author, genre: getGenre(item.quote) }; }
function toJoke(item) {
  const category = item.category || '';
  return { text: [item.setup, item.delivery].filter(Boolean).join('\n'), author: 'JokeAPI', genre: category === 'Programming' ? 'programming' : category === 'Misc' ? 'general' : 'humor' };
}
function filterItems(list) {
  const query = queryInput.value.trim().toLowerCase();
  return list.filter(item => {
    if (genreSelect.value !== 'all' && item.genre !== genreSelect.value) return false;
    if (authorSelect.value !== 'all' && item.author !== authorSelect.value) return false;
    return !query || item.text.toLowerCase().includes(query) || item.author.toLowerCase().includes(query);
  });
}
async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  return res.json();
}
async function getQuotes() {
  // Always load the quote collection; local matching supports both quote text and author names.
  const data = await fetchJson(QUOTES_URL + '?limit=0');
  return filterItems((data.quotes || []).map(toQuote)).slice(0, 12);
}
async function getJokes() {
  let category = 'Any';
  if (genreSelect.value === 'programming') category = 'Programming';
  if (genreSelect.value === 'general') category = 'Misc';
  if (genreSelect.value === 'humor') category = 'Pun';
  const url = JOKES_URL + category + '?type=twopart&safe-mode&amount=10';
  const data = await fetchJson(url);
  return filterItems((data.jokes || (data.error ? [] : [data])).map(toJoke)).slice(0, 12);
}
async function search() {
  resultsBox.innerHTML = '';
  hintBox.classList.add('hidden');
  const query = queryInput.value.trim();
  if (hasCyrillic(query)) {
    showStatus('Пишите запрос на английском языке. Например: love, success, Einstein.', 'error');
    return;
  }
  showStatus('Поиск... Загрузка...', 'loading');
  const requests = [];
  if (mode !== 'jokes') requests.push(getQuotes().catch(err => { console.error(err); return null; }));
  if (mode !== 'quotes') requests.push(getJokes().catch(err => { console.error(err); return null; }));
  const results = await Promise.all(requests);
  const errors = results.some(result => result === null);
  let items = results.filter(Boolean).flat();
  if (errors) {
    const backup = (mode === 'jokes' ? fallbackJokes : mode === 'quotes' ? fallbackQuotes : fallbackQuotes.concat(fallbackJokes));
    items = items.concat(filterItems(backup));
  }
  showResults(items, errors);
}
async function getRandom() {
  if (hasCyrillic(queryInput.value.trim())) { showStatus('Пишите запрос на английском языке.', 'error'); return; }
  showStatus('Поиск... Загрузка...', 'loading'); resultsBox.innerHTML = ''; hintBox.classList.add('hidden');
  let kind = mode === 'all' ? (Math.random() < 0.5 ? 'quotes' : 'jokes') : mode;
  try {
    const item = kind === 'quotes' ? toQuote(await fetchJson(QUOTES_URL + '/random')) : toJoke(await fetchJson(JOKES_URL + 'Any?type=twopart&safe-mode'));
    showResults([item], false);
  } catch (err) {
    console.error(err);
    const list = kind === 'quotes' ? fallbackQuotes : fallbackJokes;
    showResults([list[Math.floor(Math.random() * list.length)]], true);
  }
}
async function loadAuthors() {
  try {
    const data = await fetchJson(QUOTES_URL + '?limit=0');
    const names = [...new Set((data.quotes || []).map(q => q.author).filter(Boolean))].sort();
    for (const name of names) { const option = document.createElement('option'); option.value = name; option.textContent = name; authorSelect.appendChild(option); }
  } catch (err) { console.error('Could not load author list', err); }
}
function showStatus(message, type) { statusBox.textContent = message; statusBox.className = 'status ' + (type || ''); }
function showResults(items, error) {
  if (error && items.length) showStatus('Один из API временно недоступен. Показаны доступные результаты и запасные записи.', 'error');
  else if (error) showStatus('API временно недоступны. Попробуйте ещё раз позже.', 'error');
  else if (!items.length) showStatus('Ничего не найдено — попробуйте другой запрос или сбросьте фильтры');
  else showStatus('Найдено: ' + items.length);
  for (const item of items) {
    const card = document.createElement('article'); card.className = 'card';
    card.innerHTML = '<p class="card-text"></p><div class="card-meta"><span class="author"></span><span class="badge"></span></div><div class="card-actions"><button class="btn copy">Копировать</button><button class="btn story">Поделиться</button></div>';
    card.querySelector('.card-text').textContent = item.text;
    card.querySelector('.author').textContent = '— ' + item.author;
    card.querySelector('.badge').textContent = genreNames[item.genre] || genreNames.general;
    const copyBtn = card.querySelector('.copy');
    copyBtn.addEventListener('click', () => copyCard(item, copyBtn));
    card.querySelector('.story').addEventListener('click', () => shareItem(item));
    resultsBox.appendChild(card);
  }
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (err) {
    const field = document.createElement('textarea'); field.value = text; field.style.position = 'fixed'; field.style.opacity = '0'; document.body.appendChild(field); field.select();
    const ok = document.execCommand('copy'); field.remove();
    if (!ok) alert('Не удалось скопировать текст');
    return ok;
  }
}
async function copyCard(item, button) {
  if (!await copyText(item.text + '\n— ' + item.author)) return;
  button.textContent = 'Скопировано!'; button.classList.add('done');
  setTimeout(() => { button.textContent = 'Копировать'; button.classList.remove('done'); }, 1500);
}
async function shareItem(item) {
  const text = item.text + '\n— ' + item.author;
  if (navigator.share) {
    try { await navigator.share({ title: 'Цитата или шутка', text }); return; }
    catch (err) { if (err.name === 'AbortError') return; }
  }
  if (await copyText(text)) { hintBox.textContent = 'Текст скопирован. Теперь вставьте его в приложение, где хотите поделиться.'; hintBox.classList.remove('hidden'); }
}
document.querySelector('#searchBtn').addEventListener('click', search);
document.querySelector('#randomBtn').addEventListener('click', getRandom);
genreSelect.addEventListener('change', search);
authorSelect.addEventListener('change', search);
queryInput.addEventListener('keydown', event => { if (event.key === 'Enter') search(); });
for (const button of document.querySelectorAll('.mode')) button.addEventListener('click', () => {
  mode = button.dataset.mode;
  for (const b of document.querySelectorAll('.mode')) b.classList.toggle('active', b === button);
  search();
});
document.querySelector('#resetBtn').addEventListener('click', () => { queryInput.value = ''; genreSelect.value = 'all'; authorSelect.value = 'all'; search(); });
loadAuthors();
search();
