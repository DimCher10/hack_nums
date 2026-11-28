'use strict';

const startButton = document.querySelector('.start');
const againButton = document.querySelector('.again');
const stopButton = document.querySelector('.stop');
const pauseButton = document.querySelector('.pause');
const pausedBlock = document.querySelector('.round-paused');
const retryButton = document.querySelector('.retry-mistakes');
const answerForm = document.querySelector('.answer-form');
const answerInput = document.querySelector('.answer-input');
const answerButton = document.querySelector('.answer-btn');
const taskText = document.querySelector('.task');
const feedback = document.querySelector('.feedback');
const arena = document.querySelector('.arena');
const idleBlock = document.querySelector('.round-idle');
const liveBlock = document.querySelector('.round-live');
const resultBlock = document.querySelector('.round-result');
const roundLabel = document.querySelector('.round-label');
const roundCounter = document.querySelector('.round-counter');
const timerText = document.querySelector('.timer-value');
const timerBox = document.querySelector('.timer');
const progress = document.querySelector('.bar');
const progressFill = document.querySelector('.bar span');
const comboText = document.querySelector('.combo');
const caption = document.querySelector('.arena-caption');
const correctText = document.querySelector('.correct-value');
const accuracyText = document.querySelector('.accuracy-value');
const bestText = document.querySelector('.combo-value');
const settingsForm = document.querySelector('.settings-form');
const settingsError = document.querySelector('.settings-error');
const minInput = document.querySelector('.range-min');
const maxInput = document.querySelector('.range-max');
const targetSelect = document.querySelector('.target');
const durationSelect = document.querySelector('.duration');
const levelButtons = document.querySelectorAll('[data-level]');
const operationButtons = document.querySelectorAll('[data-op]');
const settingControls = document.querySelectorAll('.settings-form button, .settings-form input, .settings-form select');
const trainTab = document.querySelector('.nav-train');
const statsTab = document.querySelector('.nav-stats');
const trainingView = document.querySelector('.training-view');
const statsView = document.querySelector('.stats-view');
const homeHistory = document.querySelector('.home-history');
const fullHistory = document.querySelector('.full-history');
const clearButton = document.querySelector('.clear-history');
const storageNotice = document.querySelector('.storage-note');
const helpDialog = document.querySelector('.help-dialog');
const toastBox = document.querySelector('.toast');

let settings = {
    level: 'medium',
    min: 2,
    max: 30,
    ops: ['+', '−', '×'],
    target: 10,
    duration: 60
};
let rounds = [];
let playing = false;
let waiting = false;
let paused = false;
let pauseStarted = 0;
let pausedTime = 0;
let reviewMode = false;
let reviewTasks = [];
let timer = null;
let nextTimer = null;
let toastTimer = null;
let startTime = 0;
let roundSettings = null;
let task = null;
let total = 0;
let correct = 0;
let combo = 0;
let bestCombo = 0;
let mistakes = [];

function validSettings(value) {
    if (!value || !Array.isArray(value.ops)) return false;
    if (value.level !== 'easy' && value.level !== 'medium' && value.level !== 'hard' && value.level !== 'custom') return false;
    if (!Number.isInteger(value.min) || !Number.isInteger(value.max)) return false;
    if (value.min < 1 || value.max > 999 || value.min > value.max) return false;
    if (value.target !== 5 && value.target !== 10 && value.target !== 20 && value.target !== 30) return false;
    if (value.duration !== 30 && value.duration !== 60 && value.duration !== 120 && value.duration !== 180) return false;
    if (value.ops.length < 1 || value.ops.length > 4) return false;
    for (let i = 0; i < value.ops.length; i++) {
        const op = value.ops[i];
        if (op !== '+' && op !== '−' && op !== '×' && op !== '÷') return false;
    }
    return true;
}

function validRound(value) {
    if (!value || !validSettings(value.settings)) return false;
    if (!Number.isFinite(value.date) || !Number.isFinite(value.elapsed)) return false;
    if (!Number.isInteger(value.total) || !Number.isInteger(value.correct) || !Number.isInteger(value.best)) return false;
    return value.total > 0 && value.total <= value.settings.target &&
        value.correct >= 0 && value.correct <= value.total &&
        value.best >= 0 && value.best <= value.correct &&
        value.elapsed >= 0 && value.elapsed <= value.settings.duration;
}

function loadData() {
    try {
        const saved = localStorage.getItem('schet.v1');
        if (!saved) return;
        const data = JSON.parse(saved);
        if (validSettings(data.settings)) settings = data.settings;
        if (Array.isArray(data.history)) {
            for (let i = 0; i < data.history.length; i++) {
                if (validRound(data.history[i])) rounds.push(data.history[i]);
            }
            rounds = rounds.slice(-10);
        }
    } catch (error) {
        storageNotice.textContent = 'Не удалось прочитать сохранение. Можно тренироваться, но история может не сохраниться.';
        storageNotice.hidden = false;
    }
}

function saveData() {
    try {
        const data = { settings: settings, history: rounds };
        localStorage.setItem('schet.v1', JSON.stringify(data));
        storageNotice.hidden = true;
    } catch (error) {
        storageNotice.textContent = 'Браузер не разрешил сохранить данные. История доступна до закрытия вкладки.';
        storageNotice.hidden = false;
    }
}

function showMessage(text) {
    clearTimeout(toastTimer);
    toastBox.textContent = text;
    toastBox.hidden = false;
    toastTimer = setTimeout(function () {
        toastBox.hidden = true;
    }, 3000);
}

function formatTime(seconds) {
    seconds = Math.max(0, Math.ceil(seconds));
    const minutes = Math.floor(seconds / 60);
    let rest = String(seconds % 60);
    if (rest.length === 1) rest = '0' + rest;
    return '0' + minutes + ':' + rest;
}

function getAccuracy(right, answered) {
    if (answered === 0) return 0;
    return Math.round(right / answered * 100);
}

function levelName(level) {
    if (level === 'easy') return 'Легко';
    if (level === 'medium') return 'Средне';
    if (level === 'hard') return 'Сложно';
    return 'Свои настройки';
}

function showSettings() {
    minInput.value = settings.min;
    maxInput.value = settings.max;
    targetSelect.value = settings.target;
    durationSelect.value = settings.duration;
    for (let i = 0; i < levelButtons.length; i++) {
        const selected = levelButtons[i].getAttribute('data-level') === settings.level;
        levelButtons[i].classList.toggle('selected', selected);
        levelButtons[i].setAttribute('aria-pressed', selected);
    }
    for (let i = 0; i < operationButtons.length; i++) {
        const selected = settings.ops.includes(operationButtons[i].getAttribute('data-op'));
        operationButtons[i].classList.toggle('selected', selected);
        operationButtons[i].setAttribute('aria-pressed', selected);
    }
    if (!playing) {
        timerText.textContent = formatTime(settings.duration);
        if (!resultBlock.hidden) return;
        roundCounter.textContent = settings.target + ' примеров';
        progress.setAttribute('aria-valuemax', settings.target);
    }
}

function readSettings() {
    if (!settingsForm.reportValidity()) return false;
    const min = Number(minInput.value);
    const max = Number(maxInput.value);
    if (min > max) {
        settingsError.textContent = 'Начало диапазона должно быть не больше конца.';
        settingsError.hidden = false;
        return false;
    }
    settingsError.hidden = true;
    settings.min = min;
    settings.max = max;
    settings.target = Number(targetSelect.value);
    settings.duration = Number(durationSelect.value);
    saveData();
    return true;
}

function lockSettings(locked) {
    for (let i = 0; i < settingControls.length; i++) {
        settingControls[i].disabled = locked;
    }
}

function randomNumber(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function makeTask(config) {
    const op = config.ops[randomNumber(0, config.ops.length - 1)];
    let a = randomNumber(config.min, config.max);
    let b = randomNumber(config.min, config.max);
    let answer = 0;
    if (op === '+') answer = a + b;
    if (op === '−') {
        if (a < b) {
            const temp = a;
            a = b;
            b = temp;
        }
        answer = a - b;
    }
    if (op === '×') answer = a * b;
    if (op === '÷') {
        // Сначала выбираем делитель и целый ответ, затем делимое.
        const half = Math.floor(config.max / 2);
        if (half >= config.min) b = randomNumber(config.min, half);
        let minAnswer = Math.ceil(config.min / b);
        const maxAnswer = Math.floor(config.max / b);
        if (maxAnswer >= 2) minAnswer = Math.max(2, minAnswer);
        answer = randomNumber(minAnswer, maxAnswer);
        a = b * answer;
    }
    return { a: a, b: b, op: op, answer: answer };
}

function updateCounters() {
    correctText.textContent = correct + ' / ' + total;
    accuracyText.textContent = total === 0 ? '— %' : getAccuracy(correct, total) + ' %';
    bestText.textContent = bestCombo + ' подряд';
    comboText.textContent = 'Серия ×' + combo;
    caption.textContent = 'Ошибок: ' + (total - correct);
    progressFill.style.width = total / roundSettings.target * 100 + '%';
    progress.setAttribute('aria-valuenow', total);
}

function nextTask() {
    if (!playing || paused) return;
    waiting = false;
    pauseButton.disabled = false;
    if (reviewMode) task = reviewTasks[total];
    else task = makeTask(roundSettings);
    taskText.textContent = task.a + ' ' + task.op + ' ' + task.b + ' = ?';
    roundCounter.textContent = 'Вопрос ' + (total + 1) + ' / ' + roundSettings.target;
    answerInput.value = '';
    answerInput.disabled = false;
    answerButton.disabled = false;
    feedback.textContent = '';
    feedback.className = 'feedback';
    arena.classList.remove('correct', 'wrong');
    answerInput.focus();
}

function elapsedTime() {
    let now = Date.now();
    if (paused) now = pauseStarted;
    return Math.max(0, (now - startTime - pausedTime) / 1000);
}

function togglePause() {
    if (!playing || waiting) return;
    if (!paused && elapsedTime() >= roundSettings.duration) {
        finishRound('time');
        return;
    }
    if (paused) {
        pausedTime += Date.now() - pauseStarted;
        paused = false;
        pauseButton.textContent = 'Пауза';
        pausedBlock.hidden = true;
        liveBlock.hidden = false;
        answerInput.disabled = false;
        answerButton.disabled = false;
        answerInput.focus();
    } else {
        pauseStarted = Date.now();
        paused = true;
        pauseButton.textContent = 'Продолжить';
        liveBlock.hidden = true;
        pausedBlock.hidden = false;
        answerInput.disabled = true;
        answerButton.disabled = true;
    }
    pauseButton.setAttribute('aria-pressed', paused);
}

function updateTimer() {
    if (!playing || paused) return;
    const left = Math.max(0, roundSettings.duration - elapsedTime());
    timerText.textContent = formatTime(left);
    timerBox.classList.toggle('urgent', left <= 10);
    if (left === 0) finishRound('time');
}

function startRound(problems) {
    if (playing) return;
    const isReview = Array.isArray(problems) && problems.length > 0;
    if (!isReview && !readSettings()) return;
    reviewMode = isReview;
    reviewTasks = [];
    let source = settings;
    if (reviewMode) {
        reviewTasks = problems.slice();
        source = roundSettings;
    }
    roundSettings = {
        level: source.level,
        min: source.min,
        max: source.max,
        ops: source.ops.slice(),
        target: source.target,
        duration: source.duration
    };
    if (reviewMode) roundSettings.target = reviewTasks.length;
    total = 0;
    correct = 0;
    combo = 0;
    bestCombo = 0;
    mistakes = [];
    playing = true;
    paused = false;
    pausedTime = 0;
    pauseStarted = 0;
    startTime = Date.now();
    pausedBlock.hidden = true;
    pauseButton.hidden = false;
    pauseButton.disabled = false;
    pauseButton.textContent = 'Пауза';
    pauseButton.setAttribute('aria-pressed', 'false');
    idleBlock.hidden = true;
    resultBlock.hidden = true;
    liveBlock.hidden = false;
    stopButton.hidden = false;
    roundLabel.textContent = reviewMode ? 'ПОВТОР ОШИБОК' : 'ТРЕНИРОВКА';
    progress.setAttribute('aria-valuemax', roundSettings.target);
    lockSettings(true);
    showView('training');
    updateCounters();
    nextTask();
    updateTimer();
    timer = setInterval(updateTimer, 200);
}

function checkAnswer(event) {
    event.preventDefault();
    if (!playing || waiting || paused) return;
    if (elapsedTime() >= roundSettings.duration) {
        finishRound('time');
        return;
    }
    const text = answerInput.value.trim();
    const answer = Number(text);
    if (text === '' || !Number.isInteger(answer) || Math.abs(answer) > 1000000) {
        feedback.textContent = 'Введи целое число.';
        feedback.className = 'feedback bad';
        return;
    }
    // Блокируем повторный Enter, пока показываем ответ.
    waiting = true;
    pauseButton.disabled = true;
    answerInput.disabled = true;
    answerButton.disabled = true;
    total++;
    const right = answer === task.answer;
    if (right) {
        correct++;
        combo++;
        bestCombo = Math.max(bestCombo, combo);
        feedback.textContent = 'Верно! Так держать.';
        feedback.className = 'feedback good';
        arena.classList.add('correct');
    } else {
        combo = 0;
        mistakes.push({ a: task.a, b: task.b, op: task.op, answer: task.answer, given: answer });
        feedback.textContent = 'Верный ответ: ' + task.answer;
        feedback.className = 'feedback bad';
        arena.classList.add('wrong');
    }
    updateCounters();
    if (total === roundSettings.target) {
        finishRound('complete');
        return;
    }
    let delay = 1000;
    if (right) delay = 350;
    nextTimer = setTimeout(function () {
        if (elapsedTime() >= roundSettings.duration) finishRound('time');
        else nextTask();
    }, delay);
}

function showMistakes() {
    const block = document.querySelector('.mistakes');
    const list = document.querySelector('.mistakes-list');
    list.textContent = '';
    block.hidden = mistakes.length === 0;
    block.open = false;
    document.querySelector('.mistakes-title').textContent = 'Разобрать ошибки (' + mistakes.length + ')';
    for (let i = 0; i < mistakes.length; i++) {
        const item = document.createElement('li');
        const wrong = document.createElement('span');
        const m = mistakes[i];
        item.textContent = m.a + ' ' + m.op + ' ' + m.b + ' = ' + m.answer;
        wrong.textContent = 'Твой ответ: ' + m.given;
        item.appendChild(wrong);
        list.appendChild(item);
    }
}

function finishRound(reason) {
    if (!playing) return;
    playing = false;
    waiting = false;
    clearInterval(timer);
    clearTimeout(nextTimer);
    const elapsed = Math.min(roundSettings.duration, elapsedTime());
    paused = false;
    pausedBlock.hidden = true;
    pauseButton.hidden = true;
    pauseButton.setAttribute('aria-pressed', 'false');
    if (reviewMode) {
        // Неотвеченные примеры тоже можно попробовать ещё раз.
        for (let i = total; i < reviewTasks.length; i++) {
            const problem = reviewTasks[i];
            mistakes.push({ a: problem.a, b: problem.b, op: problem.op, answer: problem.answer, given: 'не отвечено' });
        }
    }
    if (total > 0 && !reviewMode) {
        rounds.push({ date: Date.now(), settings: roundSettings, total: total, correct: correct, best: bestCombo, elapsed: elapsed, reason: reason });
        rounds = rounds.slice(-10);
        saveData();
    }
    lockSettings(false);
    arena.classList.remove('correct', 'wrong');
    timerBox.classList.remove('urgent');
    timerText.textContent = formatTime(roundSettings.duration - elapsed);
    liveBlock.hidden = true;
    stopButton.hidden = true;
    resultBlock.hidden = false;
    roundLabel.textContent = 'РАУНД ЗАВЕРШЁН';
    roundCounter.textContent = total + ' / ' + roundSettings.target;
    let title = reviewMode ? 'Повтор завершён!' : 'Раунд пройден!';
    if (correct === total && total > 0) title = 'Чистая работа!';
    if (reason === 'time') title = 'Время вышло';
    if (reason === 'manual') title = 'Тренировка завершена';
    document.querySelector('.result-title').textContent = title;
    document.querySelector('.result-correct').textContent = correct;
    document.querySelector('.result-total').textContent = 'из ' + total + ' верно';
    let pace = '—';
    if (total > 0) pace = (elapsed / total).toFixed(1);
    document.querySelector('.result-details').textContent = 'Точность ' + getAccuracy(correct, total) + '% · ' + elapsed.toFixed(1) + ' сек. · ' + pace + ' сек./ответ';
    caption.textContent = total > 0 ? 'Результат добавлен в историю' : 'Без ответов раунд не попадает в историю';
    if (reviewMode) caption.textContent = 'Повтор ошибок не влияет на историю';
    retryButton.hidden = mistakes.length === 0;
    showMistakes();
    renderHistory();
    againButton.focus();
}

function showEmpty(container) {
    const heading = document.createElement('h3');
    const hint = document.createElement('p');
    const block = document.createElement('div');
    block.className = 'empty';
    const text = document.createElement('div');
    heading.textContent = 'Здесь начнётся твой прогресс';
    hint.textContent = 'Заверши первый раунд, чтобы увидеть результат и график точности.';
    text.appendChild(heading);
    text.appendChild(hint);
    block.appendChild(text);
    container.appendChild(block);
}

function drawChart(container) {
    const chart = document.createElement('div');
    chart.className = 'history-chart';
    chart.setAttribute('role', 'img');
    let description = 'Точность последних раундов: ';
    for (let i = 0; i < rounds.length; i++) {
        const value = getAccuracy(rounds[i].correct, rounds[i].total);
        const column = document.createElement('div');
        const label = document.createElement('span');
        const bar = document.createElement('div');
        const number = document.createElement('span');
        column.className = 'chart-column';
        label.className = 'chart-value';
        label.textContent = value + '%';
        bar.className = 'chart-bar';
        bar.style.height = value * 1.05 + 'px';
        number.className = 'chart-label';
        number.textContent = i + 1;
        description += value + ' процентов, ';
        column.appendChild(label);
        column.appendChild(bar);
        column.appendChild(number);
        chart.appendChild(column);
    }
    chart.setAttribute('aria-label', description);
    container.appendChild(chart);
}

function addCell(row, value, header) {
    let cell;
    if (header) cell = document.createElement('th');
    else cell = document.createElement('td');
    cell.textContent = value;
    row.appendChild(cell);
    return cell;
}

function drawTable() {
    const wrapper = document.createElement('div');
    wrapper.className = 'table-wrap';
    const table = document.createElement('table');
    const head = document.createElement('thead');
    const headRow = document.createElement('tr');
    const titles = ['Раунд', 'Верно', 'Точность', 'Время', 'Темп', 'Серия'];
    for (let i = 0; i < titles.length; i++) addCell(headRow, titles[i], true);
    head.appendChild(headRow);
    table.appendChild(head);
    const body = document.createElement('tbody');
    for (let i = rounds.length - 1; i >= 0; i--) {
        const r = rounds[i];
        const row = document.createElement('tr');
        const date = new Date(r.date).toLocaleString('ru-RU');
        const cell = addCell(row, date, false);
        const info = document.createElement('div');
        info.className = 'round-level';
        info.textContent = levelName(r.settings.level) + ' · ' + r.settings.min + '–' + r.settings.max + ' · ' + r.settings.ops.join(' ') + ' · ' + r.settings.target + ' прим. / ' + r.settings.duration + ' с';
        cell.appendChild(info);
        addCell(row, r.correct + ' / ' + r.total, false);
        addCell(row, getAccuracy(r.correct, r.total) + '%', false);
        addCell(row, r.elapsed.toFixed(1) + ' с', false);
        addCell(row, (r.elapsed / r.total).toFixed(1) + ' с/ответ', false);
        addCell(row, '×' + r.best, false);
        body.appendChild(row);
    }
    table.appendChild(body);
    wrapper.appendChild(table);
    fullHistory.appendChild(wrapper);
}

function renderHistory() {
    homeHistory.textContent = '';
    fullHistory.textContent = '';
    clearButton.hidden = rounds.length === 0;
    let allAnswers = 0;
    let allCorrect = 0;
    let best = 0;
    for (let i = 0; i < rounds.length; i++) {
        allAnswers += rounds[i].total;
        allCorrect += rounds[i].correct;
        best = Math.max(best, rounds[i].best);
    }
    document.querySelector('.stats-count').textContent = rounds.length + ' / 10';
    document.querySelector('.stats-accuracy').textContent = allAnswers === 0 ? '—' : getAccuracy(allCorrect, allAnswers) + '%';
    document.querySelector('.stats-best').textContent = best + ' подряд';
    if (rounds.length === 0) {
        showEmpty(homeHistory);
        showEmpty(fullHistory);
        return;
    }
    drawChart(homeHistory);
    drawChart(fullHistory);
    drawTable();
}

function showView(view) {
    const stats = view === 'stats';
    trainingView.hidden = stats;
    statsView.hidden = !stats;
    trainTab.classList.toggle('active', !stats);
    statsTab.classList.toggle('active', stats);
    trainTab.setAttribute('aria-current', stats ? 'false' : 'page');
    statsTab.setAttribute('aria-current', stats ? 'page' : 'false');
    if (stats) renderHistory();
}

for (let i = 0; i < levelButtons.length; i++) {
    levelButtons[i].addEventListener('click', function () {
        settings.level = levelButtons[i].getAttribute('data-level');
        settings.min = 2;
        settings.max = 30;
        settings.ops = ['+', '−', '×'];
        if (settings.level === 'easy') {
            settings.min = 1;
            settings.max = 10;
            settings.ops = ['+', '−'];
        }
        if (settings.level === 'hard') {
            settings.max = 99;
            settings.ops = ['+', '−', '×', '÷'];
        }
        settingsError.hidden = true;
        showSettings();
        saveData();
    });
}

for (let i = 0; i < operationButtons.length; i++) {
    operationButtons[i].addEventListener('click', function () {
        const op = operationButtons[i].getAttribute('data-op');
        if (settings.ops.includes(op)) {
            if (settings.ops.length === 1) {
                showMessage('Оставь хотя бы одну операцию');
                return;
            }
            const newOps = [];
            for (let j = 0; j < settings.ops.length; j++) {
                if (settings.ops[j] !== op) newOps.push(settings.ops[j]);
            }
            settings.ops = newOps;
        } else {
            settings.ops.push(op);
        }
        settings.level = 'custom';
        showSettings();
        saveData();
    });
}

function changeRange() {
    if (!readSettings()) return;
    settings.level = 'custom';
    showSettings();
    saveData();
}

minInput.addEventListener('change', changeRange);
maxInput.addEventListener('change', changeRange);
targetSelect.addEventListener('change', function () {
    if (readSettings()) showSettings();
});
durationSelect.addEventListener('change', function () {
    if (readSettings()) showSettings();
});
settingsForm.addEventListener('submit', function (event) {
    event.preventDefault();
});
startButton.addEventListener('click', startRound);
againButton.addEventListener('click', startRound);
pauseButton.addEventListener('click', togglePause);
retryButton.addEventListener('click', function () {
    if (mistakes.length > 0) startRound(mistakes.slice());
});
answerForm.addEventListener('submit', checkAnswer);
stopButton.addEventListener('click', function () {
    finishRound('manual');
});
trainTab.addEventListener('click', function () {
    showView('training');
});
statsTab.addEventListener('click', function () {
    showView('stats');
});
document.querySelector('.back-train').addEventListener('click', function () {
    showView('training');
});
document.querySelector('.open-history').addEventListener('click', function () {
    showView('stats');
});
document.querySelector('.result-history').addEventListener('click', function () {
    showView('stats');
});
document.querySelector('.brand').addEventListener('click', function (event) {
    event.preventDefault();
    showView('training');
});
document.querySelector('.help').addEventListener('click', function () {
    helpDialog.showModal();
});
document.querySelector('.close-help').addEventListener('click', function () {
    helpDialog.close();
});
clearButton.addEventListener('click', function () {
    if (!confirm('Удалить историю всех раундов?')) return;
    rounds = [];
    saveData();
    renderHistory();
    showMessage('История очищена');
});

loadData();
showSettings();
renderHistory();
showView('training');
