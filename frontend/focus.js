// A duration is shared across visits. Each tab has its own countdown.
let refreshFocusTimer = () => {};

function focusDuration(minutes, seconds) {
    if (!Number.isInteger(minutes) || minutes < 0 || !Number.isInteger(seconds) || seconds < 0 || seconds > 59) return 0;
    const total = minutes * 60 + seconds;
    return Number.isSafeInteger(Date.now() + total * 1000) ? total : 0;
}

function formatFocus(seconds) {
    const parts = [Math.floor(seconds / 60) % 60, seconds % 60];
    if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600));
    return parts.map(value => String(value).padStart(2, "0")).join(":");
}

function setupTimer() {
    const dialog = byId("focusDialog");
    // The sidebar is hidden on phones and when collapsed.
    document.body.append(dialog);
    const play = byId("playTimer");
    const compact = byId("compactTimer");
    const minutes = byId("focusMinutes");
    const seconds = byId("focusSeconds");
    const presets = dialog.querySelectorAll("[data-minutes]");
    const saved = readTabValue("focusSession");
    let duration = 1500;
    try {
        const preferred = Number(localStorage.getItem("focusDuration"));
        if (focusDuration(Math.floor(preferred / 60), preferred % 60)) duration = preferred;
    } catch { /* The timer also works with storage disabled. */ }
    let remaining = duration;
    let end = 0;
    let interval;
    if (Number.isSafeInteger(saved?.duration) && saved.duration > 0 &&
        Number.isSafeInteger(saved.remaining) && saved.remaining > 0 && saved.remaining <= saved.duration &&
        Number.isSafeInteger(saved.end) && saved.end >= 0) {
        duration = saved.duration;
        remaining = saved.remaining;
        end = saved.end;
    }
    let paused = !end && Boolean(saved?.paused || remaining < duration);

    function updateForm() {
        const value = focusDuration(minutes.valueAsNumber, seconds.valueAsNumber);
        const changed = value !== duration;
        const active = Boolean(end || paused);
        for (const button of presets) {
            button.textContent = studyText("preset", button.dataset.minutes);
            button.setAttribute("aria-pressed", value === Number(button.dataset.minutes) * 60);
        }
        byId("focusHint").textContent = studyText(!value ? "timerInvalid" : active && changed ? "timerChange" : "timerHint");
        byId("focusHint").classList.toggle("danger", !value);
        byId("saveFocus").disabled = byId("startFocus").disabled = !value;
        byId("startFocus").textContent = studyText(active ? "restartTimer" : "startTimer");
        byId("saveFocus").hidden = !changed;
        byId("startFocus").hidden = active && !changed;
    }

    function tick() {
        if (end) {
            remaining = Math.min(duration, Math.max(0, Math.ceil((end - Date.now()) / 1000)));
            if (!remaining) {
                end = 0;
                clearInterval(interval);
                saveTabValue("focusSession", null);
                notifyStudy("timerDone");
                if (dialog.open) updateForm();
            }
        }
        const active = Boolean(end || paused);
        const time = formatFocus(remaining);
        byId("timer").textContent = byId("focusClock").textContent = time;
        byId("timer").classList.toggle("long-time", time.length > 5);
        const action = studyText(end ? "pauseTimer" : active ? "resumeTimer" : "startTimer");
        play.querySelector("path").setAttribute("d", end ? "M5 4h5v16H5zM14 4h5v16h-5z" : "M6 3v18l15-9z");
        play.setAttribute("aria-label", action);
        const status = !remaining ? studyText("timerDone")
            : active ? studyText(end ? "timerRunning" : "timerPaused") : "";
        if (byId("focusStatus").textContent !== status) byId("focusStatus").textContent = status;
        byId("toggleFocus").parentElement.hidden = !active;
        byId("toggleFocus").textContent = action;
        if (compact) {
            compact.querySelector("span").textContent = active ? time : "";
            compact.setAttribute("aria-label", studyText("focus") + " " + time);
        }
    }

    function sync() {
        clearInterval(interval);
        if (end) interval = setInterval(tick, 1000);
        saveTabValue("focusSession", end || paused ? {duration, remaining, end, paused} : null);
        tick();
        if (dialog.open) updateForm();
    }

    function toggle() {
        if (end) {
            tick();
            paused = remaining > 0;
            end = 0;
        } else {
            paused = false;
            end = Date.now() + (remaining || duration) * 1000;
        }
        sync();
    }

    function reset() {
        end = 0;
        paused = false;
        remaining = duration;
        sync();
    }

    function fill(value) {
        minutes.value = Math.floor(value / 60);
        seconds.value = value % 60;
        updateForm();
    }

    function open() {
        tick();
        fill(duration);
        dialog.showModal();
    }

    byId("editTimer").onclick = open;
    if (compact) compact.onclick = open;
    byId("closeTimer").onclick = () => dialog.close();
    byId("toggleFocus").onclick = play.onclick = toggle;
    byId("resetFocus").onclick = byId("resetTimer").onclick = reset;
    for (const button of presets) button.onclick = () => fill(Number(button.dataset.minutes) * 60);
    minutes.oninput = seconds.oninput = updateForm;
    byId("focusForm").onsubmit = event => {
        event.preventDefault();
        const value = focusDuration(minutes.valueAsNumber, seconds.valueAsNumber);
        if (!value || (value === duration && event.submitter !== byId("startFocus"))) return;
        duration = remaining = value;
        paused = false;
        try { localStorage.setItem("focusDuration", String(value)); } catch { /* In-memory only. */ }
        end = event.submitter === byId("startFocus") ? Date.now() + value * 1000 : 0;
        dialog.close();
        sync();
    };
    refreshFocusTimer = () => {
        tick();
        if (dialog.open) updateForm();
    };
    document.addEventListener("visibilitychange", tick);
    sync();
}
