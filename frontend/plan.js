let savedPlan = null;
let planLoading = true;
let planFailed = false;

function updatePlanProgress() {
    const plan = currentStudyPlan || savedPlan;
    const title = byId("planName");
    const hint = byId("planHint");
    byId("resumePlan").hidden = !savedPlan;
    if (!plan) {
        title.textContent = studyText("newPlan");
        hint.textContent = studyText(planFailed ? "retry" : "noPlan");
        return;
    }
    const total = plan.plan.days.reduce((sum, day) => sum + day.tasks.length, 0);
    const done = plan.completed.length;
    for (const day of byId("studyPlanDayList").children) {
        const count = day.querySelectorAll("input:checked").length;
        const totalTasks = day.querySelectorAll("input").length;
        day.querySelector(".day-count").textContent = count + "/" + totalTasks;
        day.classList.toggle("completed", count === totalTasks);
    }
    const next = plan.plan.days.find(day =>
        day.tasks.some((task, index) => !plan.completed.includes(day.day + "-" + index)));
    title.textContent = plan.plan.title;
    hint.textContent = next ? formatStudyPlanDayNumber(next.day) + " · " + done + "/" + total + " · " + next.focus
        : studyText("finished");
    byId("planProgress").textContent = (plan.id ? studyText("completed") : studyText("planNotSaved")) +
        " · " + done + " / " + total;
    byId("taskProgress").max = total;
    byId("taskProgress").value = done;
    byId("nextTask").hidden = !next;
    byId("deletePlan").hidden = !plan.id;
    byId("retryPlan").hidden = Boolean(plan.id);
}

function taskCheckbox(day, index, task) {
    const plan = currentStudyPlan;
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = plan.completed.includes(day + "-" + index);
    input.disabled = !plan.id;
    input.onchange = async () => {
        const done = input.checked;
        const boxes = studyPlanDayList.querySelectorAll("input");
        boxes.forEach(box => { box.disabled = true; });
        try {
            const result = await studyApi("plan/" + plan.id, "PATCH", {day, index, done});
            plan.completed = result.completed;
            boxes.forEach(box => { box.checked = plan.completed.includes(box.value); });
            updatePlanProgress();
            const daySection = input.closest("details");
            if (done && !daySection.querySelector("input:not(:checked)")) {
                const next = studyPlanDayList.querySelector("input:not(:checked)");
                if (next) next.closest("details").open = true;
            }
        } catch (error) {
            input.checked = !done;
            notifyStudy(studyError(error));
        } finally {
            boxes.forEach(box => { box.disabled = false; });
        }
    };
    input.value = day + "-" + index;
    label.append(input, studyElement("span", "", task));
    return label;
}

async function storePlan() {
    const plan = currentStudyPlan;
    try {
        const data = await studyApi("plan", "PUT", {
            plan: plan.plan, level: plan.level, daily_minutes: plan.dailyMinutes, previous_id: savedPlan?.id
        });
        plan.id = data.id;
        savedPlan = plan;
    } catch (error) {
        notifyStudy(studyError(error));
    }
}

function resumeSavedPlan() {
    if (savedPlan && !isGeneratingStudyPlan) {
        currentStudyPlan = savedPlan;
        renderStudyPlan();
    }
}

function jumpToTask() {
    const task = studyPlanDayList.querySelector("input:not(:checked)");
    if (task) {
        task.closest("details").open = true;
        task.scrollIntoView({block: "center"});
        task.focus({preventScroll: true});
    }
}

async function loadSavedPlan() {
    planLoading = true;
    studyPlanGenerateButton.disabled = true;
    try {
        const record = await studyApi("plan");
        planFailed = false;
        if (record) {
            savedPlan = { ...record, dailyMinutes: record.daily_minutes, durationDays: record.plan.days.length };
            resumeSavedPlan();
        }
    } catch {
        planFailed = true;
        showStudyPlanMessage("error", "error");
    } finally {
        planLoading = false;
        studyPlanGenerateButton.disabled = false;
        updatePlanProgress();
    }
}

function setupPlan() {
    byId("retryPlan").onclick = async () => {
        byId("retryPlan").disabled = true;
        studyPlanNewButton.disabled = true;
        await storePlan();
        renderStudyPlan();
        byId("retryPlan").disabled = false;
        studyPlanNewButton.disabled = false;
    };
    byId("resumePlan").onclick = resumeSavedPlan;
    byId("nextTask").onclick = jumpToTask;
    byId("planTask").onclick = async () => {
        if (planFailed) await loadSavedPlan();
        if (!currentStudyPlan) resumeSavedPlan();
        setActiveView("study-plan");
        jumpToTask();
    };
    byId("deletePlan").onclick = async () => {
        if (!confirm(studyText("deletePlanPrompt"))) return;
        try {
            await studyApi("plan/" + currentStudyPlan.id, "DELETE");
            savedPlan = null;
            resetStudyPlan();
        } catch (error) {
            notifyStudy(studyError(error));
        }
    };
    loadSavedPlan();
}
