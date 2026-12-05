// Quotes are extracted from Wikiquote sections; jokes come from JokeAPI.
const WIKI_API = 'https://en.wikiquote.org/w/api.php';
const JOKES_URL = 'https://v2.jokeapi.dev/joke/';
const genreNames = { philosophy: 'Философия', motivation: 'Мотивация', life: 'Жизнь', humor: 'Юмор', programming: 'Программирование', general: 'Общие' };
const queryInput = document.querySelector('#query');
const genreSelect = document.querySelector('#genre');
const statusBox = document.querySelector('#status');
const hintBox = document.querySelector('#hint');
const resultsBox = document.querySelector('#results');
let mode = 'all';
let requestId = 0;
const wikiCache = new Map();
function hasCyrillic(value) { return /[\u0400-\u04FF]/.test(value); }
async function fetchJson(url) { const res = await fetch(url); if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); }
function wikiUrl(params) { return WIKI_API + '?' + new URLSearchParams({ action: 'query', format: 'json', origin: '*', ...params }); }
async function searchWikiPages(term) {
  const key = term.toLowerCase();
  if (!wikiCache.has(key)) {
    const data = await fetchJson(wikiUrl({ list: 'search', srsearch: term, srnamespace: '0', srlimit: '8' }));
    wikiCache.set(key, data.query?.search || []);
  }
  return wikiCache.get(key);
}
async function getWikiSections(pageid) {
  const data = await fetchJson(wikiUrl({ prop: 'sections', pageids: String(pageid) }));
  return data.query?.pages?.[pageid]?.sections || [];
}
async function getWikiSectionText(pageid, section) {
  const data = await fetchJson(wikiUrl({ action: 'parse', pageid: String(pageid), section: String(section), prop: 'wikitext' }));
  return data.parse?.wikitext?.['*'] || '';
}
function cleanQuote(raw) {
  return raw.replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, ' ').replace(/\{\{[^{}]*\}\}/g, ' ')
    .replace(/\[\[([^\]|]+\|)?([^\]]+)\]\]/g, '$2').replace(/'''?/g, '')
    .replace(/\[https?:\/\/[^\s\]]+(?:\s+([^\]]+))?\]/g, '$1').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}
function extractQuotes(wikitext) {
  return wikitext.split('\n').filter(line => /^\s*[*#:]+\s*/.test(line))
    .map(line => cleanQuote(line.replace(/^\s*[*#:]+\s*/, '')))
    .filter(text => text.length >= 25 && text.length <= 500 && !/^\(?\s*(see also|external links|references|source)\b/i.test(text));
}
async function getQuotes() {
  const query = queryInput.value.trim();
  const pages = await searchWikiPages(query || 'Plato');
  const matches = pages.filter(page => !/^(list of|category:)/i.test(page.title)).slice(0, 5);
  const records = [];
  for (const page of matches) {
    const sections = await getWikiSections(page.pageid);
    const quoteSections = sections.filter(section => !/^(references|external links|see also|sources|notes)$/i.test(section.line));
    for (const section of quoteSections.slice(0, 8)) {
      const raw = await getWikiSectionText(page.pageid, section.index);
      for (const text of extractQuotes(raw)) {
        if (query && !text.toLowerCase().includes(query.toLowerCase()) && !page.title.toLowerCase().includes(query.toLowerCase())) continue;
        records.push({ text, author: page.title, genre: 'philosophy', link: 'https://en.wikiquote.org/wiki/' + encodeURIComponent(page.title.replace(/ /g, '_')) });
      }
    }
  }
  return records.slice(0, 30);
}
function toJoke(item) { return { text: [item.setup, item.delivery].filter(Boolean).join('\n'), author: 'JokeAPI', genre: item.category === 'Programming' ? 'programming' : item.category === 'Misc' ? 'general' : 'humor' }; }
function filterItems(list) {
  const query = queryInput.value.trim().toLowerCase();
  return list.filter(item => (genreSelect.value === 'all' || item.genre === genreSelect.value) && (!query || item.text.toLowerCase().includes(query) || item.author.toLowerCase().includes(query)));
}
async function getJokes() {
  let category = 'Any';
  if (genreSelect.value === 'programming') category = 'Programming';
  if (genreSelect.value === 'general') category = 'Misc';
  if (genreSelect.value === 'humor') category = 'Pun';
  const data = await fetchJson(JOKES_URL + category + '?type=twopart&safe-mode&amount=10');
  return filterItems((data.jokes || (data.error ? [] : [data])).map(toJoke));
}
async function search() {
  const id = ++requestId; resultsBox.innerHTML = ''; hintBox.classList.add('hidden');
  const query = queryInput.value.trim();
  if (hasCyrillic(query)) { showStatus('Введите запрос на английском, например Plato или Nietzsche.', 'error'); return; }
  showStatus('Ищу цитаты и шутки…', 'loading');
  const jobs = [];
  if (mode !== 'jokes') jobs.push(getQuotes().catch(error => { console.error(error); return null; }));
  if (mode !== 'quotes') jobs.push(getJokes().catch(error => { console.error(error); return null; }));
  const values = await Promise.all(jobs); if (id !== requestId) return;
  showResults(values.filter(Boolean).flat(), values.some(value => value === null));
}
async function getRandom() {
  showStatus('Загрузка…', 'loading'); resultsBox.innerHTML = ''; hintBox.classList.add('hidden');
  try {
    if (mode === 'jokes') { const data = await fetchJson(JOKES_URL + 'Any?type=twopart&safe-mode'); showResults([toJoke(data)], false); }
    else { const old = queryInput.value; queryInput.value = 'Plato'; const quotes = await getQuotes(); queryInput.value = old; showResults(quotes.slice(0, 1), false); }
  } catch (error) { console.error(error); showResults([], true); }
}
function showStatus(text, type) { statusBox.textContent = text; statusBox.className = 'status ' + (type || ''); }
function showResults(items, error) {
  if (error && items.length) showStatus('Один из API недоступен; показаны результаты другого.', 'error');
  else if (error) showStatus('API временно недоступны. Попробуйте позже.', 'error');
  else if (!items.length) showStatus('Цитаты не найдены. Попробуйте имя автора на английском: Nietzsche, Plato, Socrates.');
  else showStatus('Найдено цитат/шуток: ' + items.length);
  for (const item of items) {
    const card = document.createElement('article'); card.className = 'card';
    card.innerHTML = '<p class="card-text"></p><div class="card-meta"><span class="author"></span><span class="badge"></span></div><div class="card-actions"><button class="btn copy">Копировать</button><button class="btn story">Поделиться</button></div>';
    card.querySelector('.card-text').textContent = item.text;
    card.querySelector('.author').textContent = '— ' + item.author;
    card.querySelector('.badge').textContent = genreNames[item.genre] || genreNames.general;
    if (item.link) { const link = document.createElement('a'); link.href = item.link; link.target = '_blank'; link.rel = 'noopener'; link.textContent = 'Источник: Wikiquote'; card.appendChild(link); }
    const copy = card.querySelector('.copy'); copy.addEventListener('click', () => copyCard(item, copy));
    card.querySelector('.story').addEventListener('click', () => shareItem(item)); resultsBox.appendChild(card);
  }
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch { const input = document.createElement('textarea'); input.value = text; document.body.appendChild(input); input.select(); const ok = document.execCommand('copy'); input.remove(); return ok; }
}
async function copyCard(item, button) { if (await copyText(item.text + '\n— ' + item.author)) { button.textContent = 'Скопировано!'; setTimeout(() => button.textContent = 'Копировать', 1500); } }
async function shareItem(item) {
  const text = item.text + '\n— ' + item.author;
  if (navigator.share) { try { await navigator.share({ title: 'Цитата', text }); return; } catch (error) { if (error.name === 'AbortError') return; } }
  if (await copyText(text)) { hintBox.textContent = 'Цитата скопирована — вставьте её туда, где хотите поделиться.'; hintBox.classList.remove('hidden'); }
}
document.querySelector('#searchBtn').addEventListener('click', search);
document.querySelector('#randomBtn').addEventListener('click', getRandom);
genreSelect.addEventListener('change', search);
queryInput.addEventListener('keydown', event => { if (event.key === 'Enter') search(); });
for (const button of document.querySelectorAll('.mode')) button.addEventListener('click', () => { mode = button.dataset.mode; for (const b of document.querySelectorAll('.mode')) b.classList.toggle('active', b === button); search(); });
document.querySelector('#resetBtn').addEventListener('click', () => { queryInput.value = ''; genreSelect.value = 'all'; search(); });
search();
