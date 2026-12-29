// Study timer: techniques (Pomodoro, 52/17, 90-minute block, Flowtime, Custom),
// focus/break phases, a break screen with activity ideas, and the "eat the frog" task picker.
//
// Everything lives in the browser. The whole timer is saved in localStorage so it survives
// reloads, and countdowns are stored as an end time so they stay correct in a background tab.
(function () {
    'use strict';

    const KEY = 'studySproutTimer';
    const VERSION = 2;
    const MAX_MINUTES = 600;
    const FLOW_BREAK_MIN = 60;       // seconds
    const FLOW_BREAK_MAX = 30 * 60;  // seconds

    // rest = break length in minutes. longRest/longEvery = a longer break every Nth round.
    const METHODS = {
        pomodoro: {
            name: 'Pomodoro',
            focus: 25,
            rest: 5,
            longRest: 20,
            longEvery: 4,
            desc: '25 minutes of focus, then a 5 minute break. Every 4th break is a longer 20 minutes.'
        },
        fiftytwo: {
            name: '52/17',
            focus: 52,
            rest: 17,
            desc: '52 minutes of focus, then a 17 minute break. Works best once you can hold your attention past 40 minutes.'
        },
        block90: {
            name: '90-minute block',
            focus: 90,
            rest: 20,
            desc: 'A deep stretch of up to 90 minutes, then a 20 minute break. Good for coding, writing, or heavy problem sets.'
        },
        flowtime: {
            name: 'Flowtime',
            flow: true,
            desc: 'Work on one task until your focus fades, then press "Take a break". Your break is one fifth of the time you worked.'
        },
        custom: {
            name: 'Custom',
            desc: 'Pick any length from 1 to 600 minutes. No scheduled break.'
        }
    };

    const CATEGORIES = [
        { id: 'all', label: 'All' },
        { id: 'games', label: 'Games' },
        { id: 'music', label: 'Music' },
        { id: 'read', label: 'Read' },
        { id: 'away', label: 'Away from screen' }
    ];

    const $ = (id) => document.getElementById(id);

    const modal = $('timer-modal');
    if (!modal) {
        return;
    }

    const setupView = $('timer-setup');
    const runView = $('timer-running');
    const methodSelect = $('timer-method');
    const methodDesc = $('timer-method-desc');
    const customRow = $('timer-custom');
    const minutesInput = $('timer-minutes');
    const frogSelect = $('timer-frog');
    const phaseEl = $('timer-phase');
    const big = $('timer-big');
    const status = $('timer-status');
    const frogLine = $('timer-frog-line');
    const pauseBtn = $('timer-pause');
    const takeBreakBtn = $('timer-take-break');
    const skipBreakBtn = $('timer-skip-break');
    const nextBtn = $('timer-next');
    const frogDoneBtn = $('timer-frog-done');
    const resetBtn = $('timer-reset');
    const breakPanel = $('timer-break');
    const filterBox = $('break-filters');
    const grid = $('break-grid');
    const surpriseBtn = $('break-surprise');
    const frogForm = $('frog-form');

    const dashDisplay = document.querySelector('.timer-display');
    const dashDefault = dashDisplay ? dashDisplay.textContent : '25:00';
    const baseTitle = document.title;

    let interval = null;
    let audioCtx = null;
    let breakFilter = 'all';
    let shownCards = [];
    let timer = load();

    /* ---------- saved state ---------- */

    function idleState() {
        return { v: VERSION, state: 'idle' };
    }

    function load() {
        try {
            const t = JSON.parse(localStorage.getItem(KEY));
            if (t && t.v === VERSION) {
                if (t.state === 'idle') {
                    return t;
                }
                const knownState = ['running', 'paused', 'ready', 'done'].indexOf(t.state) !== -1;
                const knownPhase = t.phase === 'focus' || t.phase === 'break';
                if (METHODS[t.method] && knownState && knownPhase) {
                    if (t.state !== 'running') {
                        return t;
                    }
                    const flowFocus = METHODS[t.method].flow && t.phase === 'focus';
                    if (flowFocus ? typeof t.startedAt === 'number' : typeof t.endAt === 'number') {
                        return t;
                    }
                }
            }
        } catch (e) {
            // fall through to idle
        }
        return idleState();
    }

    function save() {
        try {
            localStorage.setItem(KEY, JSON.stringify(timer));
        } catch (e) {
            // storage unavailable: the timer still works until the page reloads
        }
    }

    /* ---------- time helpers ---------- */

    function format(sec) {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }

    function method() {
        return METHODS[timer.method] || METHODS.custom;
    }

    function isFlowFocus() {
        return Boolean(method().flow) && timer.phase === 'focus';
    }

    function focusSeconds() {
        const m = method();
        return timer.method === 'custom' ? timer.customSec : m.focus * 60;
    }

    // Flowtime focus counts up. Everything else counts down.
    function elapsedSec() {
        if (timer.state === 'running') {
            return Math.max(0, Math.floor((Date.now() - timer.startedAt) / 1000));
        }
        return timer.elapsed || 0;
    }

    function secondsLeft() {
        if (timer.state === 'running') {
            if (typeof timer.endAt !== 'number') {
                return 0;
            }
            return Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
        }
        return timer.remaining || 0;
    }

    function displaySeconds() {
        const counting = timer.state === 'running' || timer.state === 'paused';
        if (counting && isFlowFocus()) {
            return elapsedSec();
        }
        return secondsLeft();
    }

    /* ---------- phase changes ---------- */

    function beginFocus(round) {
        timer.phase = 'focus';
        timer.round = round;
        timer.state = 'running';
        delete timer.remaining;
        if (method().flow) {
            timer.startedAt = Date.now();
            timer.elapsed = 0;
            delete timer.endAt;
        } else {
            timer.endAt = Date.now() + focusSeconds() * 1000;
            delete timer.startedAt;
        }
    }

    // A focus block ended: either start the break, or finish (custom has no break).
    function finishFocus() {
        const m = method();
        let sec = 0;

        timer.focusCompleted = (timer.focusCompleted || 0) + 1;
        timer.breakLong = false;

        if (m.flow) {
            sec = Math.min(FLOW_BREAK_MAX, Math.max(FLOW_BREAK_MIN, Math.round(elapsedSec() / 5)));
        } else if (m.rest) {
            timer.breakLong = Boolean(m.longRest && timer.round % m.longEvery === 0);
            sec = (timer.breakLong ? m.longRest : m.rest) * 60;
        }

        delete timer.startedAt;
        delete timer.elapsed;

        if (!sec) {
            timer.state = 'done';
            timer.remaining = 0;
            delete timer.endAt;
            return;
        }

        timer.phase = 'break';
        timer.state = 'running';
        timer.breakSec = sec;
        timer.endAt = Date.now() + sec * 1000;
        delete timer.remaining;
    }

    // A break ended: wait for the person to start the next round.
    function finishBreak() {
        timer.state = 'ready';
        timer.phase = 'focus';
        timer.round += 1;
        timer.remaining = method().flow ? 0 : focusSeconds();
        delete timer.endAt;
    }

    function advance() {
        if (timer.phase === 'focus') {
            finishFocus();
            if (timer.state === 'done') {
                alertUser("Time's up!", 'Nice work 🌱');
            } else {
                alertUser('Focus block done', 'Break time: ' + Math.round(timer.breakSec / 60) + ' min');
            }
        } else {
            finishBreak();
            alertUser("Break's over", 'Ready for round ' + timer.round + '?');
        }
        save();
    }

    /* ---------- ticking ---------- */

    function stopTicking() {
        if (interval) {
            clearInterval(interval);
            interval = null;
        }
    }

    function tick() {
        if (timer.state !== 'running') {
            stopTicking();
            return;
        }
        if (!isFlowFocus() && secondsLeft() <= 0) {
            advance();
        }
        render();
        if (timer.state !== 'running') {
            stopTicking();
        }
    }

    function startTicking() {
        stopTicking();
        interval = setInterval(tick, 250);
    }

    /* ---------- alerts (sound, notification, tab title) ---------- */

    // Browsers only allow sound after a click, so we set this up on Start.
    function primeAudio() {
        try {
            audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
            if (audioCtx.state === 'suspended') {
                audioCtx.resume();
            }
        } catch (e) {
            audioCtx = null;
        }
    }

    function beep() {
        if (!audioCtx) {
            return;
        }
        try {
            [0, 0.25, 0.5].forEach((delay) => {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                const t = audioCtx.currentTime + delay;
                osc.frequency.value = 880;
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                gain.gain.setValueAtTime(0.15, t);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
                osc.start(t);
                osc.stop(t + 0.22);
            });
        } catch (e) {
            // no sound, that's fine
        }
    }

    function askNotifyPermission() {
        try {
            if ('Notification' in window && Notification.permission === 'default') {
                Notification.requestPermission();
            }
        } catch (e) {
            // notifications unavailable
        }
    }

    function alertUser(title, body) {
        beep();
        try {
            if ('Notification' in window && Notification.permission === 'granted') {
                new Notification(title, { body: body });
            }
        } catch (e) {
            // some mobile browsers throw here
        }
    }

    function updateTitle(left) {
        if (timer.state === 'running') {
            document.title = format(left) + ' · ' + (timer.phase === 'break' ? 'Break' : 'Focus') + ' | ' + baseTitle;
        } else if (timer.state === 'ready') {
            document.title = "Break's over! | " + baseTitle;
        } else if (timer.state === 'done') {
            document.title = "Time's up! | " + baseTitle;
        } else {
            document.title = baseTitle;
        }
    }

    /* ---------- screen text ---------- */

    function phaseText() {
        if (timer.state === 'done') {
            return 'Session complete';
        }
        if (timer.state === 'ready') {
            return 'Break over · Round ' + timer.round + ' next';
        }
        if (timer.phase === 'break') {
            return timer.breakLong ? 'Long break' : 'Break';
        }
        return timer.method === 'custom' ? 'Focus' : method().name + ' · Round ' + timer.round;
    }

    function statusText() {
        if (timer.state === 'done') {
            return "Time's up! Nice work 🌱";
        }
        if (timer.state === 'ready') {
            return "Break's over. Start when you're ready.";
        }
        if (timer.state === 'paused') {
            return 'Paused';
        }
        if (timer.phase === 'break') {
            return 'Rest up. Pick something from the list below.';
        }
        return isFlowFocus() ? 'Work until your focus fades, then take a break.' : 'Stay focused!';
    }

    function render() {
        const idle = timer.state === 'idle';
        const active = timer.state === 'running' || timer.state === 'paused';
        const isBreak = !idle && timer.phase === 'break';
        const left = displaySeconds();

        setupView.hidden = !idle;
        runView.hidden = idle;

        phaseEl.textContent = idle ? '' : phaseText();
        big.textContent = format(left);
        status.textContent = idle ? '' : statusText();

        const showFrog = Boolean(timer.frog) && !timer.frogDone && !idle;
        frogLine.hidden = !showFrog;
        frogLine.textContent = showFrog ? '🐸 ' + timer.frog.title : '';

        pauseBtn.hidden = !active;
        pauseBtn.textContent = timer.state === 'paused' ? 'Resume' : 'Pause';
        takeBreakBtn.hidden = !(active && isFlowFocus());
        skipBreakBtn.hidden = !(active && isBreak);
        nextBtn.hidden = timer.state !== 'ready';
        nextBtn.textContent = 'Start round ' + timer.round;

        const focusJustEnded = isBreak || timer.state === 'ready' || timer.state === 'done';
        frogDoneBtn.hidden = !(showFrog && (timer.focusCompleted || 0) > 0 && focusJustEnded);

        if (timer.state === 'done') {
            resetBtn.textContent = 'New session';
        } else if (timer.state === 'ready') {
            resetBtn.textContent = 'End session';
        } else {
            resetBtn.textContent = 'Reset';
        }

        breakPanel.hidden = !isBreak;

        if (dashDisplay) {
            dashDisplay.textContent = idle ? dashDefault : format(left);
        }
        updateTitle(left);
    }

    /* ---------- break screen ---------- */

    function activities() {
        return Array.isArray(window.BREAK_ACTIVITIES) ? window.BREAK_ACTIVITIES : [];
    }

    function makeBadge(text) {
        const badge = document.createElement('span');
        badge.className = 'break-badge';
        badge.textContent = text;
        return badge;
    }

    function makeCard(activity) {
        let card;
        if (activity.url) {
            card = document.createElement('a');
            card.href = activity.url;
            card.target = '_blank';
            card.rel = 'noopener noreferrer';
            card.className = 'break-card';
        } else {
            card = document.createElement('div');
            card.className = 'break-card break-card-static';
        }

        const name = document.createElement('strong');
        name.textContent = activity.name;
        card.appendChild(name);

        const blurb = document.createElement('span');
        blurb.className = 'break-blurb';
        blurb.textContent = activity.blurb || '';
        card.appendChild(blurb);

        const badges = document.createElement('div');
        badges.className = 'break-badges';
        if (activity.daily) {
            badges.appendChild(makeBadge('Daily'));
        }
        if (activity.audio) {
            badges.appendChild(makeBadge('🎧 Headphones'));
        }
        if (!activity.url) {
            badges.appendChild(makeBadge('Away from screen'));
        }
        if (badges.childNodes.length) {
            card.appendChild(badges);
        }

        return card;
    }

    function buildGrid() {
        grid.innerHTML = '';
        shownCards = activities()
            .filter((a) => breakFilter === 'all' || a.category === breakFilter)
            .map((a) => {
                const el = makeCard(a);
                grid.appendChild(el);
                return { activity: a, el: el };
            });
    }

    function buildFilters() {
        filterBox.innerHTML = '';
        CATEGORIES.forEach((cat) => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'break-chip' + (cat.id === breakFilter ? ' active' : '');
            chip.textContent = cat.label;
            chip.addEventListener('click', () => {
                breakFilter = cat.id;
                buildFilters();
                buildGrid();
            });
            filterBox.appendChild(chip);
        });
    }

    function surprise() {
        if (!shownCards.length) {
            return;
        }
        const pick = shownCards[Math.floor(Math.random() * shownCards.length)];
        if (pick.activity.url) {
            window.open(pick.activity.url, '_blank', 'noopener,noreferrer');
        } else {
            pick.el.scrollIntoView({ block: 'nearest' });
            pick.el.classList.add('break-card-pick');
            setTimeout(() => pick.el.classList.remove('break-card-pick'), 2500);
        }
    }

    /* ---------- actions ---------- */

    function updateMethodUi() {
        const m = METHODS[methodSelect.value] || METHODS.custom;
        methodDesc.textContent = m.desc;
        customRow.hidden = methodSelect.value !== 'custom';
    }

    function start(opts) {
        opts = opts || {};
        primeAudio();
        askNotifyPermission();

        const id = opts.method || methodSelect.value;
        const next = {
            v: VERSION,
            state: 'idle',
            method: METHODS[id] ? id : 'custom',
            round: 1,
            focusCompleted: 0,
            frogDone: false,
            frog: null
        };

        if (next.method === 'custom') {
            let minutes = parseInt(opts.minutes || minutesInput.value, 10);
            if (!(minutes >= 1)) {
                minutes = 25;
            }
            minutes = Math.min(minutes, MAX_MINUTES);
            minutesInput.value = minutes;
            next.customSec = minutes * 60;
        }

        if (!opts.noFrog && frogSelect.value) {
            const opt = frogSelect.options[frogSelect.selectedIndex];
            next.frog = { id: frogSelect.value, title: opt.dataset.title || opt.textContent };
        }

        timer = next;
        beginFocus(1);
        save();
        startTicking();
        render();
    }

    function togglePause() {
        if (timer.state === 'running') {
            if (isFlowFocus()) {
                timer.elapsed = elapsedSec();
                delete timer.startedAt;
            } else {
                timer.remaining = secondsLeft();
                delete timer.endAt;
            }
            timer.state = 'paused';
            stopTicking();
        } else if (timer.state === 'paused') {
            if (isFlowFocus()) {
                timer.startedAt = Date.now() - (timer.elapsed || 0) * 1000;
            } else {
                timer.endAt = Date.now() + (timer.remaining || 0) * 1000;
            }
            timer.state = 'running';
            delete timer.remaining;
            startTicking();
        }
        save();
        render();
    }

    // Flowtime only: end the focus block now and start a break scaled to the time worked.
    function takeBreak() {
        if ((timer.state === 'running' || timer.state === 'paused') && isFlowFocus()) {
            finishFocus();
            save();
            startTicking();
            render();
        }
    }

    function skipBreak() {
        if ((timer.state === 'running' || timer.state === 'paused') && timer.phase === 'break') {
            finishBreak();
            save();
            stopTicking();
            render();
        }
    }

    function startNextRound() {
        primeAudio();
        beginFocus(timer.round);
        save();
        startTicking();
        render();
    }

    function reset() {
        timer = idleState();
        save();
        stopTicking();
        render();
    }

    // Mark the frog task complete. The page reloads, and the timer picks up where it left off.
    function completeFrog() {
        if (!timer.frog) {
            return;
        }
        timer.frogDone = true;
        save();
        frogForm.action = '/assignments/' + encodeURIComponent(timer.frog.id) + '/toggle';
        frogForm.submit();
    }

    // The home-page timer card: start a plain 60 minute session (or just open the timer).
    function quickStart() {
        if (timer.state === 'idle' || timer.state === 'done') {
            start({ method: 'custom', minutes: 60, noFrog: true });
        } else {
            render();
        }
        modal.showModal();
    }

    /* ---------- wiring ---------- */

    document.querySelectorAll('.open-timer').forEach((el) => {
        el.addEventListener('click', (e) => {
            e.preventDefault();
            render();
            modal.showModal();
        });
    });

    document.querySelectorAll('.quick-timer').forEach((el) => {
        el.addEventListener('click', quickStart);
        el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                quickStart();
            }
        });
    });

    document.querySelectorAll('.timer-preset').forEach((btn) => {
        btn.addEventListener('click', () => {
            minutesInput.value = btn.dataset.min;
        });
    });

    minutesInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            start();
        }
    });

    methodSelect.addEventListener('change', updateMethodUi);
    $('timer-start').addEventListener('click', () => start());
    pauseBtn.addEventListener('click', togglePause);
    takeBreakBtn.addEventListener('click', takeBreak);
    skipBreakBtn.addEventListener('click', skipBreak);
    nextBtn.addEventListener('click', startNextRound);
    frogDoneBtn.addEventListener('click', completeFrog);
    resetBtn.addEventListener('click', reset);
    surpriseBtn.addEventListener('click', surprise);

    modal.querySelector('.modal-close').addEventListener('click', () => modal.close());
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.close();
        }
    });

    buildFilters();
    buildGrid();
    updateMethodUi();

    if (timer.state === 'running') {
        startTicking();
        tick();
    }
    render();
})();
