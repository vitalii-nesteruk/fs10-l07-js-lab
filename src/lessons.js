import {nextLessons} from './next-lessons.js';

export const lessons=[
  {
    id:'variables',title:'Змінні',subtitle:'Дай значенню ім’я та простеж за зміною.',level:'Почни тут',
    explanation:'const забороняє переприсвоєння змінної. let дозволяє присвоїти їй нове значення. Спочатку обчислюється права частина виразу, потім результат зберігається зліва.',
    code:'const capacity = 12;\nlet registered = 8;\n\nregistered = registered + 1;\n\nconst freeSeats = capacity - registered;\nconsole.log("Вільних місць:", freeSeats);',
    experiment:'Зміни початкове registered так, щоб наприкінці залишилося 2 вільні місця. Місткість capacity залиш 12, а рядок додавання одного учасника — на місці.',
    hint:'Після додавання одного учасника registered має дорівнювати 10. Подумай, яким воно було до цього рядка.',
    check:v=>v.capacity?.value==='12'&&v.registered?.value==='10'&&v.freeSeats?.value==='2',
    success:'Так! Спочатку 9 учасників, потім 10. Залишилося 2 місця.',
    mdn:'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Variables',info:'https://uk.javascript.info/variables'
  },
  {
    id:'types',title:'Типи даних',subtitle:'Число й текст із цифрами поводяться по-різному.',
    explanation:'string — текст, number — число, boolean — true або false. typeof повертає назву типу. Це три базові типи для старту, а не повний перелік типів JavaScript.',
    code:'const price = "120";\nconst isOpen = "true";\n\nconsole.log(typeof price);\nconsole.log(typeof isOpen);\nconsole.log(price + 1);',
    experiment:'Зроби price числом 120, а isOpen — логічним true. Подивися, як зміняться типи та результат price + 1.',
    hint:'Лапки позначають текст. Числа та логічні true/false не потребують лапок.',
    check:v=>v.price?.type==='number'&&v.price.value==='120'&&v.isOpen?.type==='boolean'&&v.isOpen.value==='true',
    success:'Готово: price має тип number, isOpen — boolean, а 120 + 1 дає 121.',
    mdn:'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Variables',info:'https://uk.javascript.info/types'
  },
  {
    id:'operators',title:'Вирази й оператори',subtitle:'Отримай нове значення з наявних даних.',
    explanation:'Оператор * множить числа. + додає числа, а з рядком з’єднує текст (конкатенація). Вираз обчислюється в момент виконання — це не формула, що автоматично оновлюється як у таблиці.',
    code:'const price = 80;\nconst quantity = 3;\nconst total = price * quantity;\n\nconsole.log(total);\nconsole.log("Сума: " + total);',
    experiment:'Залиш ціну 80. Зміни кількість так, щоб загальна сума total дорівнювала 320.',
    hint:'Шукай quantity. Скільки разів потрібно взяти по 80?',
    check:v=>v.price?.value==='80'&&v.quantity?.value==='4'&&v.total?.value==='320',
    success:'Саме так: 80 × 4 = 320. Один результат використано як число та в повідомленні.',
    mdn:'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Math',info:'https://uk.javascript.info/operators'
  },
  {
    id:'conditions',title:'Умови',subtitle:'Той самий код, різні повідомлення.',
    explanation:'Порівняння freeSeats > 0 дає true або false. if виконує першу гілку, коли умова істинна. else виконується, коли вона хибна. = присвоює значення, === виконує строге порівняння.',
    code:'const capacity = 12;\nlet registered = 12;\nconst freeSeats = capacity - registered;\nlet message = "";\n\nif (freeSeats > 0) {\n  message = "Є місця: " + freeSeats;\n} else {\n  message = "Місць немає";\n}\n\nconsole.log(message);',
    experiment:'Залиш capacity = 12. Зміни registered так, щоб програма повідомила про одне вільне місце.',
    hint:'Між місткістю та кількістю учасників має бути різниця 1. Простеж за гілкою if у кроках.',
    check:v=>v.capacity?.value==='12'&&v.freeSeats?.value==='1'&&v.message?.value==='Є місця: 1',
    success:'Умова стала true: виконався if і з’явилося повідомлення про 1 місце.',
    mdn:'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Conditionals',info:'https://uk.javascript.info/ifelse'
  },
  {
    id:'functions',title:'Функції',subtitle:'Один опис дії, кілька викликів із різними даними.',
    explanation:'Параметри capacity та registered отримують значення під час виклику. return повертає результат і завершує поточний виклик. Оголошення функції ще не означає її запуск.',
    code:'function freePlaces(capacity, registered) {\n  const result = capacity - registered;\n  return result;\n}\n\nconst first = freePlaces(12, 8);\nconst second = freePlaces(20, 15);\n\nconsole.log(first, second);',
    experiment:'Додай третій виклик функції: збережи в const third кількість вільних місць для місткості 10 і 7 учасників. Виведи third через console.log.',
    hint:'За зразком first створи const third = freePlaces(10, 7). Переглянь кроки всередині цього виклику.',
    check:(v,data)=>v.third?.value==='3'&&data.steps.some(s=>s.event==='return'&&s.functionName==='freePlaces'&&s.returned?.value==='3')&&data.logs.some(l=>l.values.some(x=>x.type==='number'&&x.value==='3')),
    success:'Третій виклик повернув 3. Параметри функції щоразу отримували нові значення.',
    mdn:'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Functions',info:'https://uk.javascript.info/function-basics'
  },
  {
    id:'arrays',title:'Масиви',subtitle:'Кілька значень під одним ім’ям.',
    explanation:'Масив зберігає впорядкований набір. Індекс першого елемента — 0. length показує кількість елементів, push додає елемент у кінець. typeof масиву повертає object; масив — окремий різновид об’єкта.',
    code:'const scores = [5, 8, 10];\nscores.push(7);\n\nconst count = scores.length;\nconst first = scores[0];\n\nconsole.log(scores);\nconsole.log(count, first);',
    experiment:'Зміни перший бал на 9, зберігши решту елементів та push(7). Порівняй scores, count і first.',
    hint:'Перший елемент записано на початку [5, 8, 10]. const не забороняє змінювати вміст масиву — лише переприсвоювати саму змінну.',
    check:v=>v.scores?.kind==='array'&&v.scores.length===4&&v.scores.items.map(x=>x.value).join(',')==='9,8,10,7'&&v.first?.value==='9'&&v.count?.value==='4',
    success:'Масив містить [9, 8, 10, 7]. Перший елемент має індекс 0, кількість — 4.',
    mdn:'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Arrays',info:'https://uk.javascript.info/array'
  },
  {
    id:'loops',title:'Цикли',subtitle:'Одна дія повторюється для кожного елемента.',
    explanation:'for...of по черзі бере значення з масиву. sum накопичує результат. Переглядай кроки, щоб побачити поточний score і зміну суми після кожного повторення.',
    code:'const scores = [5, 8, 10];\nlet sum = 0;\n\nfor (const score of scores) {\n  sum = sum + score;\n}\n\nconsole.log(sum);',
    experiment:'Додай у масив ще один бал 7, щоб наприкінці sum дорівнювала 30. Сам цикл не змінюй.',
    hint:'Доповни список усередині квадратних дужок. Цикл сам виконає ще одне повторення.',
    check:v=>v.scores?.kind==='array'&&v.scores.items.map(x=>x.value).join(',')==='5,8,10,7'&&v.sum?.value==='30',
    success:'Чотири повторення дали 5 + 8 + 10 + 7 = 30. Новий елемент не потребував нового рядка додавання.',
    mdn:'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Loops',info:'https://uk.javascript.info/while-for'
  },
  ...nextLessons
];
