// Quotes: DummyJSON (free, no key). Jokes: JokeAPI (free, no key).
const QUOTES_URL = 'https://dummyjson.com/quotes';
const JOKES_URL = 'https://v2.jokeapi.dev/joke/';
const genreWords = {
  humor: ['laugh', 'humor', 'funny'], programming: ['code', 'computer', 'software'],
  motivation: ['success', 'dream', 'goal', 'courage', 'believe'],
  philosophy: ['truth', 'wisdom', 'mind', 'soul', 'knowledge'], life: ['life', 'love', 'time', 'friend']
};
const genreNames = { philosophy: 'Философия', motivation: 'Мотивация', life: 'Жизнь', humor: 'Юмор', programming: 'Программирование', general: 'Общие' };
const queryInput = document.querySelector('#query');
const genreSelect = document.querySelector('#genre');
const statusBox = document.querySelector('#status');
const hintBox = document.querySelector('#hint');
const resultsBox = document.querySelector('#results');
let mode = 'all';
let requestId = 0;
let allQuotes = null;
function hasCyrillic(value) { return /[\u0400-\u04FF]/.test(value); }
function getGenre(text) {
  const lower = text.toLowerCase();
  for (const [genre, words] of Object.entries(genreWords)) if (words.some(word => lower.includes(word))) return genre;
  return 'general';
}
function toQuote(item) { return { text: item.quote, author: item.author, genre: getGenre(item.quote) }; }
function toJoke(item) {
  return { text: [item.setup, item.delivery].filter(Boolean).join('\n'), author: 'JokeAPI', genre: item.category === 'Programming' ? 'programming' : item.category === 'Misc' ? 'general' : 'humor' };
}
async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}
async function loadQuotes() {
  if (!allQuotes) {
    const data = await fetchJson(QUOTES_URL + '?limit=0');
    allQuotes = (data.quotes || []).map(toQuote);
  }
  return allQuotes;
}
function filterItems(items) {
  const query = queryInput.value.trim().toLowerCase();
  return items.filter(item => {
    if (genreSelect.value !== 'all' && item.genre !== genreSelect.value) return false;
    return !query || item.text.toLowerCase().includes(query) || item.author.toLowerCase().includes(query);
  });
}
async function getQuotes() { return filterItems(await loadQuotes()).slice(0, 30); }
async function getJokes() {
  let category = 'Any';
  if (genreSelect.value === 'programming') category = 'Programming';
  if (genreSelect.value === 'general') category = 'Misc';
  if (genreSelect.value === 'humor') category = 'Pun';
  const data = await fetchJson(JOKES_URL + category + '?type=twopart&safe-mode&amount=10');
  return filterItems((data.jokes || (data.error ? [] : [data])).map(toJoke));
}
async function search() {
  const current = ++requestId;
  resultsBox.innerHTML = '';
  hintBox.classList.add('hidden');
  const query = queryInput.value.trim();
  if (hasCyrillic(query)) { showStatus('Введите запрос на английском: например love, Plato или Nietzsche.', 'error'); return; }
  showStatus('Поиск…', 'loading');
  const tasks = [];
  if (mode !== 'jokes') tasks.push(getQuotes().catch(error => { console.error(error); return null; }));
  if (mode !== 'quotes') tasks.push(getJokes().catch(error => { console.error(error); return null; }));
  const results = await Promise.all(tasks);
  if (current !== requestId) return;
  showResults(results.filter(Boolean).flat(), results.some(result => result === null));
}
async function getRandom() {
  resultsBox.innerHTML = ''; hintBox.classList.add('hidden'); showStatus('Загрузка…', 'loading');
  try {
    if (mode === 'jokes') {
      const data = await fetchJson(JOKES_URL + 'Any?type=twopart&safe-mode');
      showResults([toJoke(data)], false);
    } else {
      const data = await fetchJson(QUOTES_URL + '/random');
      showResults([toQuote(data)], false);
    }
  } catch (error) { console.error(error); showResults([], true); }
}
function showStatus(message, type) { statusBox.textContent = message; statusBox.className = 'status ' + (type || ''); }
function showResults(items, error) {
  if (error && items.length) showStatus('Один из API не ответил. Показаны доступные результаты.', 'error');
  else if (error) showStatus('API временно недоступно. Попробуйте позже.', 'error');
  else if (!items.length) showStatus('Ничего не найдено. Попробуйте другое английское слово или имя автора.');
  else showStatus('Найдено: ' + items.length);
  for (const item of items) {
    const card = document.createElement('article');
    card.className = 'card';
    card.innerHTML = '<p class="card-text"></p><div class="card-meta"><span class="author"></span><span class="badge"></span></div><div class="card-actions"><button class="btn copy">Копировать</button><button class="btn story">Поделиться</button></div>';
    card.querySelector('.card-text').textContent = item.text;
    card.querySelector('.author').textContent = '— ' + item.author;
    card.querySelector('.badge').textContent = genreNames[item.genre] || genreNames.general;
    const copyButton = card.querySelector('.copy');
    copyButton.addEventListener('click', () => copyCard(item, copyButton));
    card.querySelector('.story').addEventListener('click', () => shareItem(item));
    resultsBox.appendChild(card);
  }
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const field = document.createElement('textarea'); field.value = text; document.body.appendChild(field); field.select();
    const copied = document.execCommand('copy'); field.remove();
    if (!copied) alert('Не удалось скопировать текст.');
    return copied;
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
    catch (error) { if (error.name === 'AbortError') return; }
  }
  if (await copyText(text)) { hintBox.textContent = 'Текст скопирован. Вставьте его в приложение, где хотите поделиться.'; hintBox.classList.remove('hidden'); }
}
document.querySelector('#searchBtn').addEventListener('click', search);
document.querySelector('#randomBtn').addEventListener('click', getRandom);
genreSelect.addEventListener('change', search);
queryInput.addEventListener('keydown', event => { if (event.key === 'Enter') search(); });
for (const button of document.querySelectorAll('.mode')) button.addEventListener('click', () => {
  mode = button.dataset.mode;
  for (const item of document.querySelectorAll('.mode')) item.classList.toggle('active', item === button);
  search();
});
document.querySelector('#resetBtn').addEventListener('click', () => { queryInput.value = ''; genreSelect.value = 'all'; search(); });
search();
