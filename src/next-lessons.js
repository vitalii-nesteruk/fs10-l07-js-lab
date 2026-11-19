const topics = [
  {
    id: 'array-methods',
    title: 'Методи масивів',
    subtitle: 'Передай функцію, яку метод викличе для елементів масиву.',
    explanation: 'filter відбирає елементи за умовою. map перетворює кожен елемент. Обидва повертають новий масив.',
    code: `const scores = [8, 10, 7, 12];
const selected = scores.filter(score => score >= 10);
const improved = scores.map(score => score + 1);
console.log(selected, improved, scores);`,
    experiment: 'Зміни умову відбору так, щоб залишилися оцінки від 8 включно.',
    hint: 'Зміни число після >= у функції, переданій filter.',
    check: v => v.selected?.items?.map(item => item.value).join(',') === '8,10,12',
    success: 'Залишилися 8, 10 і 12.',
    reference: 'Array',
    info: 'array-methods',
    points: [['Що таке callback?', 'Це функція, яку передають іншій функції або методу для виклику. У filter вона вирішує, чи залишити елемент.'], ['map і filter', 'map створює результат для кожного елемента. filter зберігає самі елементи, які пройшли перевірку.']],
    cases: [
      ['find', 'Знайти перший збіг', 'find повертає перший відповідний елемент.', 'const scores = [8, 10, 12];\nconsole.log(scores.find(score => score >= 10));', 'Результат 10. Підніми поріг до 13 і перевір, коли з’явиться undefined.'],
      ['objects', 'Список назв', 'map може вибрати властивість із кожного об’єкта.', 'const clubs = [{ name: "Веб" }, { name: "Роботи" }];\nconsole.log(clubs.map(club => club.name));', 'Отримаєш новий масив назв. Додай іще один клуб.']
    ]
  },
  {
    id: 'objects',
    title: 'Об’єкти',
    subtitle: 'Опиши одну сутність через її властивості.',
    explanation: 'Об’єкт зберігає пари «ключ і значення». Властивість читають через крапку або квадратні дужки.',
    code: `const club = { name: "Веб", members: 8 };
club.members = club.members + 1;
const total = club.members;
console.log(club.name, total);`,
    experiment: 'Збільш кількість учасників так, щоб total дорівнювало 10.',
    hint: 'Додай двох учасників замість одного.',
    check: v => v.total?.value === '10',
    success: 'Тепер у клубі 10 учасників.',
    reference: 'Object',
    info: 'object',
    points: [['Властивість і метод', 'Властивість зберігає значення. Метод — функція, яку можна викликати через об’єкт.'], ['Об’єкт у const', 'Можна змінити club.members. Самій змінній club інший об’єкт присвоїти не можна.']],
    cases: [
      ['keys', 'Ключі й значення', 'Object.keys і Object.values дають два різні списки.', 'const club = { name: "Веб", members: 8 };\nconsole.log(Object.keys(club));\nconsole.log(Object.values(club));', 'Додай властивість і порівняй обидва результати.'],
      ['brackets', 'Ключ у змінній', 'Квадратні дужки дозволяють обчислити ключ.', 'const club = { name: "Веб", members: 8 };\nconst key = "members";\nconsole.log(club[key]);', 'Заміни значення key на "name".']
    ]
  },
  {
    id: 'closures',
    title: 'Замикання',
    subtitle: 'Функція зберігає доступ до змінних із місця створення.',
    explanation: 'Навіть після завершення зовнішньої функції повернута функція може читати й змінювати змінні з її області.',
    code: `function createCounter() {
  let count = 0;
  return () => {
    count = count + 1;
    return count;
  };
}

const next = createCounter();
const first = next();
const second = next();
console.log(first, second);`,
    experiment: 'Зміни початкове значення count, щоб виклики повернули 6 і 7.',
    hint: 'Шукай let count = 0. Кожен виклик next додає одиницю.',
    check: v => v.first?.value === '6' && v.second?.value === '7',
    success: 'Обидва виклики працювали з тією самою змінною count.',
    reference: null,
    info: 'closure',
    points: [['Де створили функцію?', 'Саме місце створення визначає, які зовнішні змінні вона бачить.'], ['Окремий стан', 'Кожен виклик createCounter створює свою змінну count. Замикання зберігає доступ до цієї змінної, включно з наступними змінами.']],
    cases: [
      ['independent', 'Два незалежні лічильники', 'Кожен виклик createCounter створює окремий count.', 'function createCounter() {\n  let count = 0;\n  return () => ++count;\n}\nconst a = createCounter();\nconst b = createCounter();\nconsole.log(a(), a(), b());', 'Передбач результат. Потім заміни const b = createCounter() на const b = a і порівняй.'],
      ['multiplier', 'Функція з налаштуванням', 'Повернута функція використовує multiplier із зовнішньої функції.', 'function makeMultiplier(multiplier) {\n  return number => number * multiplier;\n}\nconst double = makeMultiplier(2);\nconst triple = makeMultiplier(3);\nconsole.log(double(5), triple(5));', 'Зміни множник або додай функцію, що множить на 4.']
    ]
  },
  {
    id: 'context',
    title: 'Контекст і this',
    subtitle: 'Простеж, як спосіб виклику визначає this.',
    explanation: 'У звичайному виклику club.show() значення this — club. Якщо передаєш метод для окремого виклику, bind створює функцію із заданим this.',
    code: `function showName() {
  return this.name;
}

const web = { name: "Веб", show: showName };
const robotics = { name: "Роботи", show: showName };

const action = web.show.bind(web);
const result = action();
console.log(web.show(), robotics.show(), result);`,
    experiment: 'Прив’яжи action до robotics, щоб окремий виклик повернув «Роботи».',
    hint: 'Зміни аргумент усередині bind(...).',
    check: v => v.result?.value === 'Роботи',
    success: 'Окремий виклик action() використав robotics як this.',
    reference: 'Function/bind',
    info: 'bind',
    points: [['Де шукати this?', 'Для звичайного методу спочатку подивись на виклик. У web.show() об’єкт перед крапкою — web.'], ['bind, call і apply', 'bind повертає функцію для подальшого виклику. call викликає одразу з аргументами через кому, apply — одразу зі списком аргументів у масиві.'], ['Стрілкова функція', 'Стрілка бере this із зовнішньої області. bind, call і apply не можуть змінити її this.']],
    cases: [
      ['detached', 'Окремий виклик методу', 'Лабораторія виконує код у строгому режимі. У цьому окремому виклику this дорівнює undefined.', 'function showName() {\n  return this.name;\n}\nconst club = { name: "Веб", show: showName };\nconsole.log(club.show());\nconst detached = club.show;\nconsole.log(detached());', 'Спочатку побачиш «Веб», а далі TypeError. Спробуй club.show.bind(club).', 'TypeError'],
      ['explicit', 'call і apply', 'Обидва методи одразу викликають функцію.', 'function greet(prefix, end) {\n  return prefix + this.name + end;\n}\nconst club = { name: "Веб" };\nconsole.log(greet.call(club, "Клуб ", "!"));\nconsole.log(greet.apply(club, ["Клуб ", "!"]));', 'Отримаєш два однакові повідомлення. Зміни аргументи для apply.'],
      ['arrow', 'Стрілка всередині методу', 'Стрілка зберігає доступ до this зовнішнього виклику.', 'function makeReader() {\n  return () => this.name;\n}\nconst web = { name: "Веб", makeReader };\nconst robotics = { name: "Роботи" };\nconst read = web.makeReader();\nconsole.log(read(), read.call(robotics));', 'Обидва виклики повернуть «Веб». Стрілка використовує this виклику web.makeReader().']
    ]
  }
];

export const nextLessons = topics.map(({ reference, info, points, cases, ...lesson }) => ({
  ...lesson,
  mdn: reference
    ? 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/' + reference
    : 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Closures',
  info: 'https://uk.javascript.info/' + info
}));

export const nextGuides = Object.fromEntries(topics.map(({ id, points, cases }) => [
  id,
  { points, cases: cases.map(([id, title, description, code, expectation, expectedError]) => ({
    id, title, description, code, expectation, expectedError
  })) }
]));
