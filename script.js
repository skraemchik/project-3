// Quotes: Wikiquote MediaWiki API (free, no key). Jokes: JokeAPI.
const WIKI_API = 'https://en.wikiquote.org/w/api.php';
const JOKES_URL = 'https://v2.jokeapi.dev/joke/';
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
let requestId = 0;
const wikiCache = new Map();

function hasCyrillic(value) { return /[\u0400-\u04FF]/.test(value); }
function getGenre(text) {
  const lower = text.toLowerCase();
  for (const [genre, words] of Object.entries(genreWords)) if (words.some(word => lower.includes(word))) return genre;
  return 'general';
}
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
function wikiUrl(params) {
  const search = new URLSearchParams({ action: 'query', format: 'json', origin: '*', ...params });
  return WIKI_API + '?' + search.toString();
}
async function searchWikiPages(term) {
  const key = term.toLowerCase();
  if (wikiCache.has(key)) return wikiCache.get(key);
  const data = await fetchJson(wikiUrl({ list: 'search', srsearch: term, srnamespace: '0', srlimit: '10' }));
  const pages = data.query?.search || [];
  wikiCache.set(key, pages);
  return pages;
}
async function getWikiPageText(pageid) {
  const data = await fetchJson(wikiUrl({ prop: 'extracts', exintro: '1', explaintext: '1', pageids: String(pageid) }));
  return data.query?.pages?.[pageid]?.extract || '';
}
async function getQuotes() {
  const author = authorSelect.value !== 'all' ? authorSelect.value : '';
  const query = queryInput.value.trim();
  const terms = author ? [author] : query ? [query] : ['popular quotations'];
  const pageLists = await Promise.all(terms.map(searchWikiPages));
  const pages = [...new Map(pageLists.flat().map(page => [page.pageid, page])).values()];
  const relevantPages = pages.filter(page => !/list of|category:/i.test(page.title)).slice(0, 8);
  const records = await Promise.all(relevantPages.map(async page => ({
    text: await getWikiPageText(page.pageid), author: page.title.replace(/\s*\([^)]*\)$/, ''), genre: 'philosophy',
    link: 'https://en.wikiquote.org/wiki/' + encodeURIComponent(page.title.replace(/ /g, '_'))
  })));
  return filterItems(records.filter(item => item.text)).slice(0, 30);
}
async function getJokes() {
  let category = 'Any';
  if (genreSelect.value === 'programming') category = 'Programming';
  if (genreSelect.value === 'general') category = 'Misc';
  if (genreSelect.value === 'humor') category = 'Pun';
  const data = await fetchJson(JOKES_URL + category + '?type=twopart&safe-mode&amount=10');
  return filterItems((data.jokes || (data.error ? [] : [data])).map(toJoke)).slice(0, 12);
}
async function search() {
  const thisRequest = ++requestId;
  resultsBox.innerHTML = ''; hintBox.classList.add('hidden');
  const query = queryInput.value.trim();
  if (hasCyrillic(query)) { showStatus('Пишите запрос на английском языке. Например: Nietzsche, Plato, wisdom.', 'error'); return; }
  showStatus('Поиск в Wikiquote и JokeAPI...', 'loading');
  const requests = [];
  if (mode !== 'jokes') requests.push(getQuotes().catch(err => { console.error(err); return null; }));
  if (mode !== 'quotes') requests.push(getJokes().catch(err => { console.error(err); return null; }));
  const results = await Promise.all(requests);
  if (thisRequest !== requestId) return;
  const errors = results.some(result => result === null);
  const items = results.filter(Boolean).flat();
  showResults(items, errors);
}
async function getRandom() {
  if (hasCyrillic(queryInput.value.trim())) { showStatus('Пишите запрос на английском языке.', 'error'); return; }
  showStatus('Загрузка...', 'loading'); resultsBox.innerHTML = ''; hintBox.classList.add('hidden');
  try {
    if (mode === 'jokes') {
      const data = await fetchJson(JOKES_URL + 'Any?type=twopart&safe-mode');
      showResults([toJoke(data)], false);
    } else {
      const pages = await searchWikiPages('Plato');
      const page = pages[0];
      if (!page) throw new Error('Wikiquote page not found');
      const text = await getWikiPageText(page.pageid);
      showResults([{ text, author: page.title, genre: 'philosophy' }], false);
    }
  } catch (err) { console.error(err); showResults([], true); }
}
async function loadAuthors() {
  // This broad page search provides common philosopher/author suggestions; typed names remain searchable.
  try {
    const pages = await searchWikiPages('List of philosophers');
    const candidates = ['Plato', 'Nietzsche', 'Socrates', 'Aristotle', ...pages.map(page => page.title)];
    for (const name of [...new Set(candidates)].sort()) {
      const option = document.createElement('option'); option.value = name; option.textContent = name; authorSelect.appendChild(option);
    }
  } catch (err) { console.error('Could not load author suggestions', err); }
}
function showStatus(message, type) { statusBox.textContent = message; statusBox.className = 'status ' + (type || ''); }
function showResults(items, error) {
  if (error && items.length) showStatus('Один из API временно недоступен. Показаны результаты доступного источника.', 'error');
  else if (error) showStatus('API временно недоступны. Попробуйте ещё раз позже.', 'error');
  else if (!items.length) showStatus('Ничего не найдено — попробуйте другой запрос или сбросьте фильтры');
  else showStatus('Найдено страниц/записей: ' + items.length);
  for (const item of items) {
    const card = document.createElement('article'); card.className = 'card';
    card.innerHTML = '<p class="card-text"></p><div class="card-meta"><span class="author"></span><span class="badge"></span></div><div class="card-actions"><button class="btn copy">Копировать</button><button class="btn story">Поделиться</button></div>';
    const excerpt = item.text.length > 900 ? item.text.slice(0, 900) + '…' : item.text;
    card.querySelector('.card-text').textContent = excerpt;
    card.querySelector('.author').textContent = '— ' + item.author;
    card.querySelector('.badge').textContent = genreNames[item.genre] || genreNames.general;
    if (item.link) { const link = document.createElement('a'); link.href = item.link; link.target = '_blank'; link.rel = 'noopener'; link.textContent = 'Открыть полный список цитат'; card.appendChild(link); }
    const copyBtn = card.querySelector('.copy'); copyBtn.addEventListener('click', () => copyCard(item, copyBtn));
    card.querySelector('.story').addEventListener('click', () => shareItem(item)); resultsBox.appendChild(card);
  }
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (err) { const field = document.createElement('textarea'); field.value = text; field.style.position = 'fixed'; field.style.opacity = '0'; document.body.appendChild(field); field.select(); const ok = document.execCommand('copy'); field.remove(); if (!ok) alert('Не удалось скопировать текст'); return ok; }
}
async function copyCard(item, button) {
  if (!await copyText(item.text + '\n— ' + item.author)) return;
  button.textContent = 'Скопировано!'; button.classList.add('done'); setTimeout(() => { button.textContent = 'Копировать'; button.classList.remove('done'); }, 1500);
}
async function shareItem(item) {
  const text = item.text + '\n— ' + item.author;
  if (navigator.share) { try { await navigator.share({ title: 'Цитата', text }); return; } catch (err) { if (err.name === 'AbortError') return; } }
  if (await copyText(text)) { hintBox.textContent = 'Текст скопирован. Теперь вставьте его в приложение, где хотите поделиться.'; hintBox.classList.remove('hidden'); }
}
document.querySelector('#searchBtn').addEventListener('click', search);
document.querySelector('#randomBtn').addEventListener('click', getRandom);
genreSelect.addEventListener('change', search); authorSelect.addEventListener('change', search);
queryInput.addEventListener('keydown', event => { if (event.key === 'Enter') search(); });
for (const button of document.querySelectorAll('.mode')) button.addEventListener('click', () => { mode = button.dataset.mode; for (const b of document.querySelectorAll('.mode')) b.classList.toggle('active', b === button); search(); });
document.querySelector('#resetBtn').addEventListener('click', () => { queryInput.value = ''; genreSelect.value = 'all'; authorSelect.value = 'all'; search(); });
loadAuthors();
search();
