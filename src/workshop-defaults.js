import {formatCss} from './css-format.js';

export const pageHtml=`<!DOCTYPE html>
<html lang="uk">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Після уроків — шкільні клуби</title>
  <!-- Підключаємо styles.css: він визначає кольори, відступи та розташування елементів. -->
  <link rel="stylesheet" href="styles.css">
  <!-- Підключаємо app.js: він додає поведінку. defer відкладає виконання до завершення розбору HTML. -->
  <script src="app.js" defer></script>
</head>
<body>
  <header class="site-header">
    <a class="logo" href="#home">Після уроків</a>
    <nav aria-label="Навігація сторінки">
      <a href="#clubs">Клуби</a>
      <a href="#join">Запис</a>
    </nav>
  </header>
  <main id="home">
    <section class="hero" aria-labelledby="hero-title">
      <p class="tag">Шкільні клуби · 10 клас</p>
      <h1 id="hero-title">Знайди щось своє</h1>
      <p>Обирай клуб, пробуй нове й створюй разом з іншими.</p>
      <button id="theme-button" type="button">Змінити оформлення</button>
    </section>
    <section id="clubs" aria-labelledby="clubs-title">
      <h2 id="clubs-title">Що спробуєш?</h2>
      <div class="club-grid">
        <article class="club-card"><span>01</span><h3>Веброзробка</h3><p>Власні сторінки та корисні інструменти.</p></article>
        <article class="club-card"><span>02</span><h3>Робототехніка</h3><p>Ідеї, які можна зібрати й запустити.</p></article>
        <article class="club-card"><span>03</span><h3>Дизайн</h3><p>Колір, форма та візуальні історії.</p></article>
      </div>
    </section>
    <section class="join-layout" id="join" aria-labelledby="join-title">
      <div class="join-main">
        <h2 id="join-title">Спробуй записатися</h2>
        <p><strong id="registered-count">—</strong> із <span id="capacity">—</span> місць зайнято</p>
        <p id="status" role="status">JavaScript ще не оновив цей абзац.</p>
        <button id="join-button" type="button">Додати учасника +1</button>
        <button id="reset-count" type="button" class="secondary">Почати знову</button>
      </div>
      <aside class="join-aside" aria-label="Розрахунок внеску">
        <p class="tag">Навчальний розрахунок</p>
        <h3>Спільний бюджет</h3>
        <p id="budget">—</p>
        <p>50 грн × кількість учасників. Дані вигадані, оплати немає.</p>
      </aside>
    </section>
    <section class="greeting-section" aria-labelledby="greeting-title">
      <h2 id="greeting-title">Сторінка може відповісти</h2>
      <form id="greeting-form">
        <label for="student-name">Ім’я або вигаданий псевдонім</label>
        <div class="form-row"><input id="student-name" placeholder="Наприклад, Алекс" maxlength="40"><button type="submit">Привітатися</button></div>
      </form>
      <p id="greeting" role="status">Нічого не надсилається на сервер.</p>
    </section>
  </main>
  <footer class="site-footer">Навчальна сторінка. HTML — зміст, CSS — оформлення, JS — поведінка.</footer>
</body>
</html>`;

export const legacyPageHtml=pageHtml
  .replace('  <!-- Підключаємо styles.css: він визначає кольори, відступи та розташування елементів. -->\n','')
  .replace('  <!-- Підключаємо app.js: він додає поведінку. defer відкладає виконання до завершення розбору HTML. -->\n','');

export const legacyPageCss=`/* Ці стилі підключені до HTML через styles.css. */
* { box-sizing: border-box; }
body { margin: 0; font: 16px/1.6 Arial, sans-serif; color: #243730; background: #f5f5ed; }
a { color: inherit; }
.site-header { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 18px 6%; border-bottom: 1px solid #d8dfd3; }
.logo { font-weight: 800; text-decoration: none; }
nav { display: flex; gap: 16px; font-size: 13px; }
main { max-width: 1000px; margin: auto; padding: 0 6%; }
section { margin: 32px 0; }
h1 { font-size: clamp(30px, 5vw, 52px); line-height: 1.1; letter-spacing: -0.04em; margin: 16px 0; }
h2 { font-size: 23px; line-height: 1.3; }
h3 { margin: 12px 0 6px; font-size: 18px; }
p { margin: 10px 0; }
.hero { padding: 25px 0 10px; }
.tag { color: #537260; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; font-weight: bold; }
button { border: 0; border-radius: 7px; padding: 11px 15px; background: #246d54; color: white; font: inherit; font-size: 13px; cursor: pointer; }
button:disabled { opacity: 0.5; cursor: default; }
button:focus-visible, input:focus-visible, a:focus-visible { outline: 3px solid #c19b3c; outline-offset: 3px; }
.secondary { background: #e6ebde; color: #243730; margin-top: 8px; }
.club-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.club-card { padding: 18px; border: 1px solid #d9dfd1; border-radius: 10px; background: #fff; }
.club-card span { color: #a38b48; font-size: 12px; }
.club-card p { font-size: 12px; color: #5d7064; }
.join-layout { display: grid; grid-template-columns: 1.4fr 1fr; gap: 24px; padding: 24px; background: #e9eedf; border-radius: 12px; }
.join-main h2 { margin-top: 0; }
#status { font-weight: bold; color: #246d54; }
.join-aside { padding-left: 18px; border-left: 1px solid #cbd7c1; font-size: 12px; }
#budget { font-size: 27px; font-weight: bold; }
.form-row { display: flex; gap: 8px; margin-top: 8px; }
label { font-size: 12px; }
input { min-width: 0; flex: 1; border: 1px solid #c5d0bd; border-radius: 7px; padding: 11px; font: inherit; }
#greeting { font-size: 13px; }
.site-footer { padding: 24px 6%; border-top: 1px solid #d8dfd3; font-size: 11px; color: #5d7064; }
/* JS перемикає клас sunny. CSS визначає, як він виглядає. */
body.sunny { background: #fff8e4; }
body.sunny .club-card { border-color: #ddc78b; }
@media (max-width: 520px) {
  .club-grid, .join-layout { grid-template-columns: 1fr; }
  .join-layout { padding: 20px; }
  .join-aside { padding: 15px 0 0; border-left: 0; border-top: 1px solid #cbd7c1; }
  .form-row { flex-direction: column; }
  .site-header { padding: 16px 6%; }
}`;
export const pageCss=formatCss(legacyPageCss);

export const pageJs=`// Дані. Зміни одне значення й онови сторінку.
const capacity = 12;
let registered = 8;
const fee = 50;

// 1. Оголошення функції.
function getRemaining(total, used) {
  return total - used;
}

// 2. Функціональний вираз.
const describeSeats = function (remaining) {
  if (remaining > 0) {
    return "Є вільні місця: " + remaining;
  }
  return "Місць немає";
};

// 3. Стрілкова функція з неявним return.
const getBudget = count => count * fee;

const countElement = document.querySelector("#registered-count");
const statusElement = document.querySelector("#status");
const joinButton = document.querySelector("#join-button");

function render() {
  const remaining = getRemaining(capacity, registered);
  // toFixed — метод числа. Спробуй зробити registered рядком.
  countElement.textContent = registered.toFixed(0);
  statusElement.textContent = describeSeats(remaining);
  document.querySelector("#capacity").textContent = capacity;
  document.querySelector("#budget").textContent = getBudget(registered) + " грн";
  joinButton.disabled = remaining <= 0;
  console.log("Учасників:", registered, "тип:", typeof registered, "залишок:", remaining);
}

joinButton.addEventListener("click", () => {
  registered = registered + 1;
  render();
});

document.querySelector("#reset-count").addEventListener("click", function () {
  registered = 8;
  render();
});

document.querySelector("#theme-button").addEventListener("click", () => {
  document.body.classList.toggle("sunny");
});

document.querySelector("#greeting-form").addEventListener("submit", event => {
  event.preventDefault();
  const name = document.querySelector("#student-name").value.trim();
  const greeting = document.querySelector("#greeting");
  if (name === "") {
    greeting.textContent = "Введи ім’я або псевдонім.";
  } else {
    greeting.textContent = "Привіт, " + name + "!";
  }
});

render();`;

export const scenarios=[
  {id:'base',title:'Робоча сторінка',description:'Натисни кнопки всередині сторінки, заповни форму. Потім зміни дані або стиль та натисни «Оновити сторінку».',apply:()=>pageJs},
  {id:'string',title:'Число стає текстом',description:'registered тепер містить "8". Метод toFixed існує у числа, тому тут виникне справжня TypeError. Прибери лапки та перевір виправлення.',apply:()=>pageJs.replace('let registered = 8;','let registered = "8";')},
  {id:'const',title:'let змінюється на const',description:'Спочатку все працює. Натисни «Додати учасника»: переприсвоєння const спричинить TypeError. Поверни let, щоб виправити.',apply:()=>pageJs.replace('let registered = 8;','const registered = 8;')},
  {id:'return',title:'Загубився return',description:'У getRemaining прибрано return. Функція повертає undefined: спостерігай за повідомленням і консоллю. Це логічна помилка, вона не обов’язково спричиняє виняток.',apply:()=>pageJs.replace('return total - used;','total - used; // Тут загубився return')},
  {id:'arrow',title:'Інший запис функції',description:'getRemaining записано стрілковою функцією. Порівняй її з оголошенням function і функціональним виразом describeSeats. У цьому прикладі результат однаковий; загалом записи мають відмінності, зокрема щодо this і підняття.',apply:()=>pageJs.replace('function getRemaining(total, used) {\n  return total - used;\n}','const getRemaining = (total, used) => total - used;')},
  {id:'selector',title:'Неправильний селектор',description:'Селектор #missing-status не знаходить абзац і повертає null. Звернення до textContent спричиняє TypeError. Звір id в HTML із селектором у JS.',apply:()=>pageJs.replace('document.querySelector("#status")','document.querySelector("#missing-status")')}
];
