"use strict";
const STORAGE_KEY = "kanban-tasks";
function getElement(selector) {
    const element = document.querySelector(selector);
    if (!element)
        throw new Error(`Element not found: ${selector}`);
    return element;
}
const dialog = getElement("#taskDialog");
const form = getElement("#taskForm");
const dialogTitle = getElement("#dialogTitle");
const titleInput = getElement("#title");
const descriptionInput = getElement("#description");
const charCount = getElement("#charCount");
const submitBtn = getElement("#submitBtn");
const prioritySelect = getElement("#priority");
const dueDateInput = getElement("#dueDate");
const columns = document.querySelectorAll(".column");
// ===== LocalStorage =====
function loadTasks() {
    try {
        const data = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
        return Array.isArray(data)
            ? data.map((t, i) => ({ ...t, number: t.number ?? i + 1 }))
            : [];
    }
    catch {
        return [];
    }
}
function saveTasks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}
let tasks = loadTasks();
let editingId = null;
function update() {
    saveTasks();
    render();
}
// ===== Read =====
function createElement(tag, text = "", className = "") {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = className;
    return element;
}
function createButton(label, icon, className, onClick) {
    const button = createElement("button", "", className);
    button.type = "button";
    button.title = label || className;
    button.append(createElement("i", "", icon), label);
    button.addEventListener("click", onClick);
    return button;
}
function timeAgo(time) {
    const minutes = Math.floor((Date.now() - time) / 60000);
    if (minutes < 1)
        return "Just now";
    if (minutes < 60)
        return `${minutes}m ago`;
    if (minutes < 1440)
        return `${Math.floor(minutes / 60)}h ago`;
    return `${Math.floor(minutes / 1440)}d ago`;
}
function formatDate(date) {
    return new Date(`${date}T00:00`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
    });
}
function moveTask(id, status) {
    tasks = tasks.map((t) => (t.id === id ? { ...t, status } : t));
    update();
}
function createMeta(icon, text) {
    const span = createElement("span");
    span.append(createElement("i", "", icon), text);
    return span;
}
function createCard(task) {
    const card = createElement("article", "", "card");
    card.draggable = true;
    card.addEventListener("dragstart", (e) => {
        e.dataTransfer?.setData("text/plain", task.id);
    });
    const top = createElement("div", "", "card-top");
    top.append(createElement("span", `#${String(task.number).padStart(3, "0")}`, "number"), createButton("", "fa-solid fa-pen", "edit", () => openDialog(task)), createButton("", "fa-solid fa-trash", "delete", () => deleteTask(task.id)));
    const meta = createElement("div", "", "meta");
    if (task.dueDate) {
        meta.append(createMeta("fa-regular fa-calendar", formatDate(task.dueDate)));
    }
    meta.append(createMeta("fa-regular fa-clock", timeAgo(Number(task.id))));
    const actions = createElement("div", "", "moves");
    if (task.status !== "todo") {
        actions.append(createButton("To Do", "fa-solid fa-rotate-left", "to-todo", () => moveTask(task.id, "todo")));
    }
    if (task.status !== "progress") {
        actions.append(createButton("Start", "fa-solid fa-play", "start", () => moveTask(task.id, "progress")));
    }
    if (task.status !== "done") {
        actions.append(createButton("Complete", "fa-solid fa-check", "complete", () => moveTask(task.id, "done")));
    }
    card.append(top, createElement("h3", task.title), createElement("p", task.description), createElement("span", task.priority, `badge ${task.priority}`), meta, actions);
    return card;
}
function createEmptyState() {
    const empty = createElement("div", "", "empty");
    empty.append(createElement("i", "", "fa-solid fa-folder-open"), createElement("p", "No tasks yet"), createElement("small", "Click + to add one"));
    return empty;
}
function render() {
    columns.forEach((column) => {
        const list = column.querySelector(".list");
        const count = column.querySelector(".count");
        if (!list || !count)
            return;
        const filtered = tasks.filter((t) => t.status === column.dataset.status);
        count.textContent = `${filtered.length} ${filtered.length === 1 ? "task" : "tasks"}`;
        list.replaceChildren(...(filtered.length ? filtered.map(createCard) : [createEmptyState()]));
    });
}
// ===== Create & Update =====
function openDialog(task) {
    form.reset();
    editingId = task?.id ?? null;
    dialogTitle.textContent = task ? "Edit Task" : "Create New Task";
    submitBtn.textContent = task ? "Save Changes" : "+ Add Task";
    if (task) {
        titleInput.value = task.title;
        descriptionInput.value = task.description;
        prioritySelect.value = task.priority;
        dueDateInput.value = task.dueDate;
    }
    showTitleError(false);
    clearDateError();
    updateCharCount();
    dialog.showModal();
}
form.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = titleInput.value.trim();
    const isDateValid = checkDueDate();
    showTitleError(!title);
    if (!title || !isDateValid)
        return;
    const task = {
        id: editingId ?? Date.now().toString(),
        number: tasks.find((t) => t.id === editingId)?.number ??
            Math.max(0, ...tasks.map((t) => t.number)) + 1,
        title,
        description: descriptionInput.value.trim(),
        status: tasks.find((t) => t.id === editingId)?.status ?? "todo",
        priority: prioritySelect.value,
        dueDate: dueDateInput.value,
    };
    tasks = editingId
        ? tasks.map((t) => (t.id === task.id ? task : t))
        : [...tasks, task];
    update();
    dialog.close();
});
function updateCharCount() {
    charCount.textContent = `${descriptionInput.value.length}/500`;
}
descriptionInput.addEventListener("input", updateCharCount);
getElement("#closeBtn").addEventListener("click", () => dialog.close());
// ===== Due Date =====
const dateError = createElement("small", "Due date cannot be in the past", "date-error");
dueDateInput.after(dateError);
function getToday() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
}
function checkDueDate() {
    const oldDate = tasks.find((t) => t.id === editingId)?.dueDate;
    const value = dueDateInput.value;
    const isPast = value !== "" && value < getToday() && value !== oldDate;
    dueDateInput.classList.toggle("invalid", isPast);
    dateError.hidden = !isPast;
    return !isPast;
}
function clearDateError() {
    dueDateInput.classList.remove("invalid");
    dateError.hidden = true;
}
dueDateInput.addEventListener("input", clearDateError);
// ===== Title =====
const titleError = createElement("small", "Task title is required", "date-error");
titleError.hidden = true;
titleInput.after(titleError);
form.noValidate = true;
function showTitleError(show) {
    titleInput.classList.toggle("invalid", show);
    titleError.hidden = !show;
}
titleInput.addEventListener("input", () => showTitleError(false));
// ===== Delete =====
function deleteTask(id) {
    if (!confirm("Delete this task?"))
        return;
    tasks = tasks.filter((t) => t.id !== id);
    update();
}
// ===== Drag & Drop =====
columns.forEach((column) => {
    column.addEventListener("dragover", (e) => {
        e.preventDefault();
        column.classList.add("over");
    });
    column.addEventListener("dragleave", () => column.classList.remove("over"));
    column.addEventListener("drop", (e) => {
        e.preventDefault();
        column.classList.remove("over");
        const id = e.dataTransfer?.getData("text/plain");
        if (id)
            moveTask(id, column.dataset.status);
    });
});
getElement("#addBtn").addEventListener("click", () => openDialog());
getElement("#cancelBtn").addEventListener("click", () => dialog.close());
render();
setInterval(render, 60000);
